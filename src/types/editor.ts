export type MoodId = 'midnight' | 'cinema' | 'studio' | 'velvet';

export type WorkspaceTab =
  | 'clip'
  | 'timeline'
  | 'effects'
  | 'merge'
  | 'settings'
  | 'wiki'
  | 'privacy'
  | 'terms';

export type EffectsSubTab = 'color' | 'lut' | 'chroma' | 'transform' | 'text' | 'watermark';

export type AspectRatioMode = '9:16' | '1:1' | '16:9';

export type ProxyMode = 'auto' | 'full' | 'eco';

export type TransitionType =
  | 'cut'
  | 'dissolve'
  | 'zoom-punch'
  | 'whip-pan'
  | 'glitch-slice'
  | 'luma-wipe'
  | 'beat-flash';

export type FitMode = 'cover' | 'contain' | 'blur-bg';

export type BlendMode = 'source-over' | 'screen' | 'multiply' | 'overlay' | 'soft-light';

export type ChromaBgMode = 'checker' | 'solid' | 'blur' | 'asset';

export type ExportQuality = '720p' | '1080p' | '4k';

export interface MoodDefinition {
  id: MoodId;
  label: string;
  swatch: string;
  bg: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'sample' | 'video' | 'image';
  src: string;
  poster?: string;
  duration: number; // seconds
  width: number;
  height: number;
  category: string;
  bpm: number;
  hasGreenScreen?: boolean;
  motionStyle: 'push' | 'pan' | 'pulse' | 'float' | 'none';
  captionHint?: string;
  waveform: number[];
}

export interface ColorAdjustments {
  exposure: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -100 to 100
  temperature: number; // -50 to 50
  tint: number; // -50 to 50
  vignette: number; // 0 to 100
  grain: number; // 0 to 100
}

export interface LutConfig {
  id: string; // 'none' | preset id | custom lut id
  intensity: number; // 0 to 100
}

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string; // hex #00ff00
  similarity: number; // 0 to 100
  smoothness: number; // 0 to 100
  spill: number; // 0 to 100
  bgMode: ChromaBgMode;
  bgColor: string;
  bgAssetId: string | null;
}

export interface ClipTransform {
  scale: number; // 0.5 to 3
  offsetX: number; // -100 to 100 (% of frame)
  offsetY: number; // -100 to 100
  rotation: number; // -180 to 180 deg
  flipX: boolean;
  flipY: boolean;
  opacity: number; // 0 to 100
  blendMode: BlendMode;
  fitMode: FitMode;
}

export interface TextOverlay {
  enabled: boolean;
  text: string;
  position: 'top' | 'center' | 'bottom';
  style: 'impact' | 'clean' | 'box';
  color: string;
  fontSize: number; // 24 to 76
  animation: 'pop' | 'slide' | 'fade' | 'none';
}

export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';

export interface WatermarkConfig {
  enabled: boolean;
  kind: 'text' | 'image';
  text: string;
  imageSrc: string | null;
  imageName?: string;
  position: WatermarkPosition;
  size: number; // 12 to 100
  opacity: number; // 10 to 100
  margin: number; // 0 to 12 (% of min dimension)
  color: string;
  shadow: boolean;
}

export interface TransitionConfig {
  type: TransitionType;
  duration: number; // 0.1 to 1.2s
}

export interface TimelineClip {
  id: string;
  assetId: string;
  track: 'main' | 'overlay';
  name: string;
  trimStart: number; // source in point (sec)
  trimEnd: number; // source out point (sec)
  speed: number; // 0.25 to 4
  volume: number; // 0 to 100
  muted: boolean;
  color: ColorAdjustments;
  lut: LutConfig;
  chroma: ChromaKeyConfig;
  transform: ClipTransform;
  text: TextOverlay;
  transitionIn: TransitionConfig;
  overlayStart?: number; // absolute start time on timeline for overlay track
}

export interface LutPreset {
  id: string;
  name: string;
  category: string;
  isCustom?: boolean;
  swatchFrom: string;
  swatchTo: string;
  // Built-in parametric look used when no .cube array is attached
  matrix?: {
    brightness: number;
    contrast: number;
    saturate: number;
    sepia: number;
    hueRotate: number;
    rGain: number;
    gGain: number;
    bGain: number;
    shadowTint: [number, number, number];
    highlightTint: [number, number, number];
  };
  cubeRaw?: string; // stored serialized .cube text for localStorage persistence
  cubeSize?: number;
}

export interface ParsedLut3D {
  title: string;
  size: number;
  data: Float32Array; // length size*size*size*3, normalized 0..1
  domainMin: [number, number, number];
  domainMax: [number, number, number];
}

export interface ExportOptions {
  presetId: string;
  quality: ExportQuality;
  fps: 24 | 30 | 60;
  aspect: AspectRatioMode;
  hardwareAccel: boolean;
  ecoRender: boolean;
  includeAudio: boolean;
}

export interface ExportProgress {
  phase: 'idle' | 'rendering' | 'finalizing' | 'done' | 'error';
  percent: number;
  renderedFrames: number;
  totalFrames: number;
  elapsedMs: number;
  codecLabel: string;
  error?: string;
}

export function createDefaultColor(): ColorAdjustments {
  return {
    exposure: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    tint: 0,
    vignette: 0,
    grain: 0,
  };
}

export function createDefaultChroma(enabled = false): ChromaKeyConfig {
  return {
    enabled,
    color: '#19ee2c',
    similarity: 34,
    smoothness: 18,
    spill: 45,
    bgMode: 'blur',
    bgColor: '#0e1018',
    bgAssetId: 'street-dance',
  };
}

export function createDefaultTransform(): ClipTransform {
  return {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    flipX: false,
    flipY: false,
    opacity: 100,
    blendMode: 'source-over',
    fitMode: 'cover',
  };
}

export function createDefaultText(hint = ''): TextOverlay {
  return {
    enabled: false,
    text: hint || 'Watch this drop',
    position: 'bottom',
    style: 'impact',
    color: '#ffffff',
    fontSize: 48,
    animation: 'pop',
  };
}

export function createDefaultWatermark(): WatermarkConfig {
  return {
    enabled: false,
    kind: 'text',
    text: '@remixlab',
    imageSrc: null,
    position: 'bottom-right',
    size: 32,
    opacity: 80,
    margin: 5,
    color: '#ffffff',
    shadow: true,
  };
}
