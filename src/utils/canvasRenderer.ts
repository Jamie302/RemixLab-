import {
  AspectRatioMode,
  LutPreset,
  MediaAsset,
  ParsedLut3D,
  TimelineClip,
  WatermarkConfig,
} from '../types/editor';
import { sampleLut3D } from './lutParser';

export interface ActiveClipSegment {
  clip: TimelineClip;
  start: number;
  end: number;
  duration: number;
}

export interface RenderContextData {
  assetsMap: Map<string, MediaAsset>;
  imagesCache: Map<string, HTMLImageElement>;
  videosCache: Map<string, HTMLVideoElement>;
  lutsMap: Map<string, LutPreset>;
  parsedLutsCache: Map<string, ParsedLut3D>;
  watermark?: WatermarkConfig;
  watermarkImage?: HTMLImageElement | null;
}

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  time: number;
  mainSegments: ActiveClipSegment[];
  overlayClips: TimelineClip[];
  data: RenderContextData;
  compareMode: boolean; // split-screen before/after
  compareSplit: number; // 0..1
  showSafeZones: boolean;
  ecoMode: boolean; // low-end device optimization
  isExport?: boolean;
}

// Reusable scratch canvas for chroma key / pixel grading to avoid GC pressure on low-end devices
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

let layerCanvas: HTMLCanvasElement | null = null;
let layerCtx: CanvasRenderingContext2D | null = null;

function getScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx! };
}

function getLayer(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!layerCanvas) {
    layerCanvas = document.createElement('canvas');
    layerCtx = layerCanvas.getContext('2d');
  }
  if (layerCanvas.width !== w || layerCanvas.height !== h) {
    layerCanvas.width = w;
    layerCanvas.height = h;
  }
  return { canvas: layerCanvas, ctx: layerCtx! };
}

export function getDimensionsForAspect(aspect: AspectRatioMode, targetHeight: number): { width: number; height: number } {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  if (aspect === '1:1') {
    const s = even(targetHeight);
    return { width: s, height: s };
  }
  if (aspect === '16:9') {
    const h = even(targetHeight);
    return { width: even((h * 16) / 9), height: h };
  }
  // 9:16 vertical
  const h = even(targetHeight);
  return { width: even((h * 9) / 16), height: h };
}

export function buildMainSegments(clips: TimelineClip[]): ActiveClipSegment[] {
  const segments: ActiveClipSegment[] = [];
  let cursor = 0;
  for (const clip of clips) {
    if (clip.track !== 'main') continue;
    const rawDur = Math.max(0.2, clip.trimEnd - clip.trimStart);
    const dur = Math.max(0.2, rawDur / Math.max(0.25, clip.speed));
    segments.push({
      clip,
      start: cursor,
      end: cursor + dur,
      duration: dur,
    });
    cursor += dur;
  }
  return segments;
}

export function getTotalTimelineDuration(clips: TimelineClip[]): number {
  const mainEnd = buildMainSegments(clips).reduce((max, s) => Math.max(max, s.end), 0);
  const overlayEnd = clips
    .filter((c) => c.track === 'overlay')
    .reduce((max, c) => {
      const dur = Math.max(0.2, (c.trimEnd - c.trimStart) / Math.max(0.25, c.speed));
      return Math.max(max, (c.overlayStart || 0) + dur);
    }, 0);
  return Math.max(mainEnd, overlayEnd, 0);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getSourceElement(
  asset: MediaAsset | undefined,
  data: RenderContextData
): { el: HTMLImageElement | HTMLVideoElement | null; sw: number; sh: number } {
  if (!asset) return { el: null, sw: 0, sh: 0 };
  if (asset.kind === 'video') {
    const v = data.videosCache.get(asset.id);
    if (v && v.readyState >= 2 && v.videoWidth > 0) {
      return { el: v, sw: v.videoWidth, sh: v.videoHeight };
    }
    return { el: null, sw: 0, sh: 0 };
  }
  const img = data.imagesCache.get(asset.id);
  if (img && img.complete && img.naturalWidth > 0) {
    return { el: img, sw: img.naturalWidth, sh: img.naturalHeight };
  }
  return { el: null, sw: 0, sh: 0 };
}

function buildFilterString(clip: TimelineClip, lutPreset: LutPreset | undefined, skipEffects: boolean): string {
  if (skipEffects) return 'none';
  const c = clip.color;
  let brightness = 1 + c.exposure / 100;
  let contrast = 1 + c.contrast / 100;
  let saturate = 1 + c.saturation / 100;
  let sepia = 0;
  let hueRotate = c.tint * 0.6;

  // Apply warm/cool temperature approximation in fast GPU filter path
  if (c.temperature > 0) {
    sepia += c.temperature * 0.005;
  } else if (c.temperature < 0) {
    hueRotate += c.temperature * 0.25;
  }

  // Blend built-in parametric LUT when no .cube file is used
  if (lutPreset && lutPreset.id !== 'none' && lutPreset.matrix && !lutPreset.cubeRaw) {
    const t = clip.lut.intensity / 100;
    const m = lutPreset.matrix;
    brightness *= 1 + (m.brightness - 1) * t;
    contrast *= 1 + (m.contrast - 1) * t;
    saturate *= 1 + (m.saturate - 1) * t;
    sepia += m.sepia * t;
    hueRotate += m.hueRotate * t;
  }

  const parts: string[] = [];
  if (Math.abs(brightness - 1) > 0.005) parts.push(`brightness(${Math.max(0.1, brightness).toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.005) parts.push(`contrast(${Math.max(0.1, contrast).toFixed(3)})`);
  if (Math.abs(saturate - 1) > 0.005) parts.push(`saturate(${Math.max(0, saturate).toFixed(3)})`);
  if (sepia > 0.005) parts.push(`sepia(${Math.min(1, sepia).toFixed(3)})`);
  if (Math.abs(hueRotate) > 0.2) parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);

  return parts.length ? parts.join(' ') : 'none';
}

function drawFittedMedia(
  ctx: CanvasRenderingContext2D,
  el: HTMLImageElement | HTMLVideoElement,
  sw: number,
  sh: number,
  w: number,
  h: number,
  fitMode: TimelineClip['transform']['fitMode']
) {
  if (fitMode === 'blur-bg') {
    const bgScale = Math.max(w / sw, h / sh) * 1.12;
    const bw = sw * bgScale;
    const bh = sh * bgScale;
    ctx.save();
    ctx.filter = 'blur(22px) brightness(0.65)';
    ctx.drawImage(el, (w - bw) / 2, (h - bh) / 2, bw, bh);
    ctx.restore();

    const fgScale = Math.min(w / sw, h / sh);
    const fw = sw * fgScale;
    const fh = sh * fgScale;
    ctx.drawImage(el, (w - fw) / 2, (h - fh) / 2, fw, fh);
    return;
  }

  const scale = fitMode === 'contain' ? Math.min(w / sw, h / sh) : Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function getProceduralMotion(
  asset: MediaAsset | undefined,
  localProgress: number, // 0..1
  timeSec: number
): { scale: number; x: number; y: number } {
  if (!asset || asset.kind === 'video') {
    return { scale: 1, x: 0, y: 0 };
  }
  const bpmBeat = (timeSec * (asset.bpm || 120)) / 60;
  switch (asset.motionStyle) {
    case 'pulse': {
      const pulse = Math.pow(Math.max(0, Math.sin(bpmBeat * Math.PI)), 6) * 0.032;
      return {
        scale: 1.03 + localProgress * 0.08 + pulse,
        x: Math.sin(localProgress * Math.PI) * 0.012,
        y: -localProgress * 0.015,
      };
    }
    case 'pan': {
      return {
        scale: 1.12,
        x: (localProgress - 0.5) * 0.075,
        y: Math.sin(localProgress * Math.PI) * -0.018,
      };
    }
    case 'float': {
      return {
        scale: 1.02 + Math.sin(timeSec * 1.6) * 0.015,
        x: Math.sin(timeSec * 1.1) * 0.01,
        y: Math.cos(timeSec * 1.4) * 0.012,
      };
    }
    case 'push':
    default: {
      return {
        scale: 1.0 + localProgress * 0.11,
        x: 0,
        y: (localProgress - 0.5) * -0.025,
      };
    }
  }
}

/**
 * Applies pixel-level Chroma Key + optional 3D LUT / parametric color split-toning.
 * Scales down working buffer during eco/low-end preview to keep 60 FPS with zero lag.
 */
function applyPixelPipeline(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  lutPreset: LutPreset | undefined,
  parsedLut: ParsedLut3D | undefined,
  ecoMode: boolean,
  isExport: boolean
): void {
  const needsChroma = clip.chroma.enabled;
  const needs3DLut = Boolean(parsedLut && clip.lut.intensity > 0);
  const needsMatrixTint = Boolean(
    lutPreset &&
      lutPreset.id !== 'none' &&
      lutPreset.matrix &&
      !parsedLut &&
      clip.lut.intensity > 0 &&
      !ecoMode
  );
  const needsTempTint = Math.abs(clip.color.temperature) > 8 && !ecoMode;

  if (!needsChroma && !needs3DLut && !needsMatrixTint && !needsTempTint) return;

  // Dynamic resolution scaling for smooth real-time playback on low-end hardware
  const scaleFactor = isExport ? (needs3DLut ? 0.5 : 0.75) : ecoMode ? 0.45 : needs3DLut ? 0.55 : 0.65;
  const pw = Math.max(64, Math.round(w * scaleFactor));
  const ph = Math.max(64, Math.round(h * scaleFactor));

  const { canvas: sc, ctx: sctx } = getScratch(pw, ph);
  sctx.clearRect(0, 0, pw, ph);
  sctx.drawImage(targetCtx.canvas, 0, 0, pw, ph);

  const imgData = sctx.getImageData(0, 0, pw, ph);
  const d = imgData.data;

  const [kr, kg, kb] = hexToRgb(clip.chroma.color);
  // Similarity maps 0..100 -> color distance threshold
  const sim = (clip.chroma.similarity / 100) * 230;
  const smooth = Math.max(1, (clip.chroma.smoothness / 100) * 140);
  const spillAmt = clip.chroma.spill / 100;
  const keyIsGreen = kg >= kr && kg >= kb;
  const keyIsBlue = kb > kr && kb > kg;

  const lutMix = clip.lut.intensity / 100;
  const lutOut: [number, number, number] = [0, 0, 0];

  const m = needsMatrixTint ? lutPreset!.matrix! : null;
  const tempWarmth = clip.color.temperature / 50;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];
    let a = d[i + 3];

    if (needsChroma && a > 0) {
      // Euclidean RGB distance weighted slightly toward green/blue luminance stability
      const dr = r - kr;
      const dg = g - kg;
      const db = b - kb;
      const dist = Math.sqrt(dr * dr * 0.9 + dg * dg * 1.15 + db * db * 0.95);

      if (dist < sim) {
        a = 0;
      } else if (dist < sim + smooth) {
        const edge = (dist - sim) / smooth;
        a = Math.round(a * edge * edge);
      }

      // Spill suppression on semi-transparent edges and foreground fringe
      if (a > 0 && spillAmt > 0) {
        if (keyIsGreen) {
          const maxRB = Math.max(r, b);
          if (g > maxRB) {
            g = Math.round(g - (g - maxRB) * spillAmt * 0.85);
          }
        } else if (keyIsBlue) {
          const maxRG = Math.max(r, g);
          if (b > maxRG) {
            b = Math.round(b - (b - maxRG) * spillAmt * 0.85);
          }
        }
      }
    }

    if (a > 0 && needs3DLut && parsedLut) {
      sampleLut3D(parsedLut, r / 255, g / 255, b / 255, lutOut);
      r = Math.round(r * (1 - lutMix) + lutOut[0] * 255 * lutMix);
      g = Math.round(g * (1 - lutMix) + lutOut[1] * 255 * lutMix);
      b = Math.round(b * (1 - lutMix) + lutOut[2] * 255 * lutMix);
    } else if (a > 0 && m) {
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const sw = (1 - luma) * lutMix;
      const hw = luma * lutMix;
      r = Math.min(255, Math.max(0, r * (1 + (m.rGain - 1) * lutMix) + m.shadowTint[0] * sw + m.highlightTint[0] * hw));
      g = Math.min(255, Math.max(0, g * (1 + (m.gGain - 1) * lutMix) + m.shadowTint[1] * sw + m.highlightTint[1] * hw));
      b = Math.min(255, Math.max(0, b * (1 + (m.bGain - 1) * lutMix) + m.shadowTint[2] * sw + m.highlightTint[2] * hw));
    }

    if (a > 0 && needsTempTint) {
      r = Math.min(255, Math.max(0, r + tempWarmth * 18));
      b = Math.min(255, Math.max(0, b - tempWarmth * 18));
    }

    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = a;
  }

  sctx.putImageData(imgData, 0, 0);
  targetCtx.clearRect(0, 0, w, h);
  targetCtx.drawImage(sc, 0, 0, w, h);
}

function drawVignetteAndGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  time: number,
  ecoMode: boolean
) {
  if (clip.color.vignette > 0) {
    const strength = (clip.color.vignette / 100) * 0.78;
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${strength.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (clip.color.grain > 0 && !ecoMode) {
    const count = Math.round((clip.color.grain / 100) * 550);
    const seed = Math.floor(time * 24);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const rx = ((Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 93.9898 + seed * 12.345) * 23421.631) % 1 + 1) % 1;
      const bright = i % 2 === 0;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(rx * w, ry * h, 2, 2);
    }
    ctx.restore();
  }
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  localTime: number
) {
  const t = clip.text;
  if (!t.enabled || !t.text.trim()) return;

  const progress = Math.min(1, localTime / 0.32);
  const ease = 1 - Math.pow(1 - progress, 3);

  let scale = 1;
  let alpha = 1;
  let yOffset = 0;

  if (t.animation === 'pop') {
    scale = 0.72 + ease * 0.28 + Math.sin(ease * Math.PI) * 0.06;
    alpha = Math.min(1, progress * 1.4);
  } else if (t.animation === 'slide') {
    yOffset = (1 - ease) * h * 0.045;
    alpha = ease;
  } else if (t.animation === 'fade') {
    alpha = ease;
  }

  const fontSize = Math.round((t.fontSize / 1080) * w * 1.05);
  ctx.save();
  ctx.globalAlpha = alpha;
  const baseY = t.position === 'top' ? h * 0.16 : t.position === 'center' ? h * 0.5 : h * 0.76;
  ctx.translate(w / 2, baseY + yOffset);
  ctx.scale(scale, scale);

  ctx.font = `700 ${Math.max(16, fontSize)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxLineWidth = w * 0.82;
  const words = t.text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxLineWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineH = fontSize * 1.18;
  const totalH = lines.length * lineH;
  const startY = -totalH / 2 + lineH / 2;

  lines.forEach((ln, idx) => {
    const ly = startY + idx * lineH;
    if (t.style === 'box') {
      const mw = ctx.measureText(ln).width;
      const padX = fontSize * 0.38;
      const padY = fontSize * 0.16;
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath();
      ctx.roundRect(-mw / 2 - padX, ly - fontSize / 2 - padY, mw + padX * 2, fontSize + padY * 2, fontSize * 0.2);
      ctx.fill();
    } else if (t.style === 'impact') {
      ctx.lineWidth = Math.max(3, fontSize * 0.14);
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineJoin = 'round';
      ctx.strokeText(ln, 0, ly);
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = fontSize * 0.25;
      ctx.shadowOffsetY = 2;
    }

    ctx.fillStyle = t.color;
    ctx.fillText(ln, 0, ly);
  });

  ctx.restore();
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  wm: WatermarkConfig | undefined,
  wmImage: HTMLImageElement | null | undefined
) {
  if (!wm || !wm.enabled) return;

  const shortSide = Math.min(w, h);
  const pad = (wm.margin / 100) * shortSide;
  const alpha = Math.max(0.05, Math.min(1, wm.opacity / 100));

  ctx.save();
  ctx.globalAlpha = alpha;

  if (wm.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = Math.max(4, shortSide * 0.016);
    ctx.shadowOffsetY = Math.max(1, shortSide * 0.004);
  }

  if (wm.kind === 'image' && wmImage && wmImage.complete && wmImage.naturalWidth > 0) {
    const targetW = shortSide * (0.08 + (wm.size / 100) * 0.34);
    const ratio = wmImage.naturalHeight / wmImage.naturalWidth;
    const dw = targetW;
    const dh = targetW * ratio;

    let x = pad;
    let y = pad;
    if (wm.position === 'top-right') {
      x = w - dw - pad;
      y = pad;
    } else if (wm.position === 'bottom-left') {
      x = pad;
      y = h - dh - pad;
    } else if (wm.position === 'bottom-right') {
      x = w - dw - pad;
      y = h - dh - pad;
    } else if (wm.position === 'center') {
      x = (w - dw) / 2;
      y = (h - dh) / 2;
    }

    ctx.drawImage(wmImage, x, y, dw, dh);
    ctx.restore();
    return;
  }

  const label = wm.text.trim();
  if (!label) {
    ctx.restore();
    return;
  }

  const fontSize = Math.max(12, Math.round(shortSide * (0.022 + (wm.size / 100) * 0.068)));
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = wm.color || '#ffffff';

  let x = pad;
  let y = pad;
  if (wm.position === 'top-left') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    x = pad;
    y = pad;
  } else if (wm.position === 'top-right') {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    x = w - pad;
    y = pad;
  } else if (wm.position === 'bottom-left') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    x = pad;
    y = h - pad;
  } else if (wm.position === 'bottom-right') {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    x = w - pad;
    y = h - pad;
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    x = w / 2;
    y = h / 2;
  }

  ctx.fillText(label, x, y);
  ctx.restore();
}

function renderClipToLayer(
  lctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  localTime: number,
  clipDuration: number,
  data: RenderContextData,
  options: { skipEffects: boolean; ecoMode: boolean; isExport: boolean; drawBgForChroma: boolean }
) {
  lctx.save();
  lctx.clearRect(0, 0, w, h);

  const asset = data.assetsMap.get(clip.assetId);
  const { el, sw, sh } = getSourceElement(asset, data);
  const lutPreset = data.lutsMap.get(clip.lut.id);
  const parsedLut = lutPreset ? data.parsedLutsCache.get(lutPreset.id) : undefined;

  if (!el || sw === 0 || sh === 0) {
    // Graceful dark fallback canvas
    const grad = lctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#141722');
    grad.addColorStop(1, '#0b0c12');
    lctx.fillStyle = grad;
    lctx.fillRect(0, 0, w, h);
    lctx.fillStyle = 'rgba(255,255,255,0.45)';
    lctx.font = `500 ${Math.round(w * 0.04)}px "Plus Jakarta Sans", sans-serif`;
    lctx.textAlign = 'center';
    lctx.fillText(clip.name, w / 2, h / 2);
    lctx.restore();
    return;
  }

  const progress = Math.max(0, Math.min(1, localTime / Math.max(0.1, clipDuration)));
  const motion = getProceduralMotion(asset, progress, localTime);
  const tr = clip.transform;

  // Draw foreground transformed media with fast GPU filters
  lctx.save();
  lctx.filter = buildFilterString(clip, lutPreset, options.skipEffects);
  lctx.translate(w / 2 + (tr.offsetX / 100) * w + motion.x * w, h / 2 + (tr.offsetY / 100) * h + motion.y * h);
  lctx.rotate((tr.rotation * Math.PI) / 180);
  const totalScale = tr.scale * (clip.track === 'main' ? motion.scale : 1 + (motion.scale - 1) * 0.35);
  lctx.scale(tr.flipX ? -totalScale : totalScale, tr.flipY ? -totalScale : totalScale);
  lctx.translate(-w / 2, -h / 2);
  drawFittedMedia(lctx, el, sw, sh, w, h, tr.fitMode);
  lctx.restore();

  // Pixel pipeline for Chroma Key & 3D LUT / split-toning
  if (!options.skipEffects) {
    applyPixelPipeline(lctx, w, h, clip, lutPreset, parsedLut, options.ecoMode, options.isExport);
  }

  // If this is a MAIN track clip with chroma key enabled, composite the chosen replacement backdrop behind it
  if (options.drawBgForChroma && clip.chroma.enabled && !options.skipEffects) {
    lctx.save();
    lctx.globalCompositeOperation = 'destination-over';
    const mode = clip.chroma.bgMode;
    if (mode === 'solid') {
      lctx.fillStyle = clip.chroma.bgColor;
      lctx.fillRect(0, 0, w, h);
    } else if (mode === 'blur') {
      lctx.filter = 'blur(26px) brightness(0.65)';
      drawFittedMedia(lctx, el, sw, sh, w, h, 'cover');
      lctx.filter = 'none';
    } else if (mode === 'asset' && clip.chroma.bgAssetId) {
      const bgAsset = data.assetsMap.get(clip.chroma.bgAssetId);
      const bgSrc = getSourceElement(bgAsset, data);
      if (bgSrc.el) {
        drawFittedMedia(lctx, bgSrc.el, bgSrc.sw, bgSrc.sh, w, h, 'cover');
      } else {
        lctx.fillStyle = '#0d0f18';
        lctx.fillRect(0, 0, w, h);
      }
    }
    lctx.restore();
  }

  if (!options.skipEffects) {
    drawVignetteAndGrain(lctx, w, h, clip, localTime, options.ecoMode);
  }

  lctx.restore();
}

function drawSafeZones(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = Math.max(1, w * 0.0025);
  ctx.setLineDash([6, 6]);

  // Top TikTok header safe area
  ctx.beginPath();
  ctx.moveTo(0, h * 0.11);
  ctx.lineTo(w, h * 0.11);
  ctx.stroke();

  // Bottom caption safe area
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w, h * 0.78);
  ctx.stroke();

  // Right rail icon column
  ctx.beginPath();
  ctx.moveTo(w * 0.84, h * 0.42);
  ctx.lineTo(w * 0.84, h * 0.78);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.font = `500 ${Math.max(10, Math.round(w * 0.026))}px "JetBrains Mono", monospace`;
  ctx.fillText('SAFE ZONE', w * 0.04, h * 0.11 - 6);
  ctx.fillText('CAPTION AREA', w * 0.04, h * 0.78 + Math.max(12, w * 0.032));
  ctx.restore();
}

function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const size = Math.max(12, Math.round(w / 28));
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const even = (Math.floor(x / size) + Math.floor(y / size)) % 2 === 0;
      ctx.fillStyle = even ? '#1c1f29' : '#282c38';
      ctx.fillRect(x, y, size, size);
    }
  }
}

export function renderFrame(opts: RenderFrameOptions): void {
  const { ctx, width: w, height: h, time, mainSegments, overlayClips, data } = opts;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  if (mainSegments.length === 0) {
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = `500 ${Math.max(14, Math.round(w * 0.038))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Add a clip to start remixing', w / 2, h / 2);
    ctx.restore();
    return;
  }

  // Locate active main segment
  let segIndex = mainSegments.findIndex((s) => time >= s.start && time < s.end);
  if (segIndex === -1) {
    segIndex = time >= mainSegments[mainSegments.length - 1].end ? mainSegments.length - 1 : 0;
  }

  const activeSeg = mainSegments[segIndex];
  const prevSeg = segIndex > 0 ? mainSegments[segIndex - 1] : null;
  const localTime = Math.max(0, time - activeSeg.start);

  const transType = activeSeg.clip.transitionIn.type;
  const transDur = transType === 'cut' ? 0 : Math.min(activeSeg.duration * 0.65, activeSeg.clip.transitionIn.duration);
  const inTransition = Boolean(prevSeg && transDur > 0.01 && localTime < transDur);
  const tProg = inTransition ? Math.max(0, Math.min(1, localTime / transDur)) : 1;

  // Background checkerboard when chroma key with 'checker' is active
  if (activeSeg.clip.chroma.enabled && activeSeg.clip.chroma.bgMode === 'checker') {
    drawCheckerboard(ctx, w, h);
  } else {
    ctx.fillStyle = '#090a0e';
    ctx.fillRect(0, 0, w, h);
  }

  const drawMainStack = (targetCtx: CanvasRenderingContext2D, skipEffects: boolean) => {
    const { canvas: lc, ctx: lctx } = getLayer(w, h);

    if (inTransition && prevSeg) {
      const prevLocal = Math.max(0, prevSeg.duration - 0.04);
      const ease = 1 - Math.pow(1 - tProg, 3);

      // Draw outgoing clip
      renderClipToLayer(lctx, w, h, prevSeg.clip, prevLocal, prevSeg.duration, data, {
        skipEffects,
        ecoMode: opts.ecoMode,
        isExport: Boolean(opts.isExport),
        drawBgForChroma: true,
      });

      targetCtx.save();
      if (transType === 'dissolve') {
        targetCtx.drawImage(lc, 0, 0, w, h);
      } else if (transType === 'whip-pan') {
        targetCtx.drawImage(lc, -ease * w, 0, w, h);
      } else if (transType === 'zoom-punch') {
        const s = 1 + ease * 0.45;
        targetCtx.globalAlpha = 1 - ease;
        targetCtx.translate(w / 2, h / 2);
        targetCtx.scale(s, s);
        targetCtx.drawImage(lc, -w / 2, -h / 2, w, h);
      } else {
        targetCtx.drawImage(lc, 0, 0, w, h);
      }
      targetCtx.restore();

      // Draw incoming clip with transition geometry
      renderClipToLayer(lctx, w, h, activeSeg.clip, localTime, activeSeg.duration, data, {
        skipEffects,
        ecoMode: opts.ecoMode,
        isExport: Boolean(opts.isExport),
        drawBgForChroma: true,
      });

      targetCtx.save();
      targetCtx.globalAlpha = (activeSeg.clip.transform.opacity / 100);
      if (transType === 'dissolve') {
        targetCtx.globalAlpha *= ease;
        targetCtx.drawImage(lc, 0, 0, w, h);
      } else if (transType === 'whip-pan') {
        targetCtx.drawImage(lc, (1 - ease) * w, 0, w, h);
      } else if (transType === 'zoom-punch') {
        const s = 1.38 - ease * 0.38;
        targetCtx.globalAlpha *= ease;
        targetCtx.translate(w / 2, h / 2);
        targetCtx.scale(s, s);
        targetCtx.drawImage(lc, -w / 2, -h / 2, w, h);
      } else if (transType === 'luma-wipe') {
        targetCtx.beginPath();
        const edge = ease * (w + h * 0.35);
        targetCtx.moveTo(0, 0);
        targetCtx.lineTo(edge, 0);
        targetCtx.lineTo(edge - h * 0.35, h);
        targetCtx.lineTo(0, h);
        targetCtx.closePath();
        targetCtx.clip();
        targetCtx.drawImage(lc, 0, 0, w, h);
      } else if (transType === 'glitch-slice') {
        targetCtx.drawImage(lc, 0, 0, w, h);
        const slices = 7;
        const sh = h / slices;
        for (let i = 0; i < slices; i++) {
          const offset = Math.sin(tProg * Math.PI * 5 + i * 2.1) * (1 - tProg) * w * 0.08;
          targetCtx.drawImage(lc, 0, i * sh, w, sh, offset, i * sh, w, sh);
        }
      } else if (transType === 'beat-flash') {
        targetCtx.drawImage(lc, 0, 0, w, h);
        const flash = Math.pow(1 - tProg, 2) * 0.85;
        targetCtx.fillStyle = `rgba(255,255,255,${flash.toFixed(3)})`;
        targetCtx.fillRect(0, 0, w, h);
      }
      targetCtx.restore();
    } else {
      renderClipToLayer(lctx, w, h, activeSeg.clip, localTime, activeSeg.duration, data, {
        skipEffects,
        ecoMode: opts.ecoMode,
        isExport: Boolean(opts.isExport),
        drawBgForChroma: true,
      });
      targetCtx.save();
      targetCtx.globalAlpha = activeSeg.clip.transform.opacity / 100;
      targetCtx.drawImage(lc, 0, 0, w, h);
      targetCtx.restore();
    }

    // Draw active OVERLAY / CHROMA track clips on top
    for (const ov of overlayClips) {
      const ovStart = ov.overlayStart || 0;
      const ovDur = Math.max(0.2, (ov.trimEnd - ov.trimStart) / Math.max(0.25, ov.speed));
      if (time >= ovStart && time < ovStart + ovDur) {
        renderClipToLayer(lctx, w, h, ov, time - ovStart, ovDur, data, {
          skipEffects,
          ecoMode: opts.ecoMode,
          isExport: Boolean(opts.isExport),
          drawBgForChroma: false, // overlay reveals main video underneath!
        });
        targetCtx.save();
        targetCtx.globalAlpha = ov.transform.opacity / 100;
        targetCtx.globalCompositeOperation = ov.transform.blendMode;
        targetCtx.drawImage(lc, 0, 0, w, h);
        targetCtx.restore();
      }
    }
  };

  if (opts.compareMode && !opts.isExport) {
    const splitX = Math.round(w * opts.compareSplit);
    // Left side: original raw (skip effects)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();
    drawMainStack(ctx, true);
    ctx.restore();

    // Right side: graded & keyed
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, w - splitX, h);
    ctx.clip();
    drawMainStack(ctx, false);
    ctx.restore();

    // Clean vertical compare divider
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(splitX - 1, 0, 2, h);
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.font = `600 ${Math.max(10, Math.round(w * 0.025))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('RAW', 12, 26);
    ctx.textAlign = 'right';
    ctx.fillText('GRADED', w - 12, 26);
    ctx.restore();
  } else {
    drawMainStack(ctx, false);
  }

  // Kinetic text overlay on active main clip
  drawTextOverlay(ctx, w, h, activeSeg.clip, localTime);

  // Persistent custom watermark (rendered on both preview and exported video)
  drawWatermark(ctx, w, h, data.watermark, data.watermarkImage);

  // TikTok safe zone guides (preview only)
  if (opts.showSafeZones && !opts.isExport) {
    drawSafeZones(ctx, w, h);
  }

  ctx.restore();
}
