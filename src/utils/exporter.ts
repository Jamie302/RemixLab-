import { ExportOptions, ExportProgress, TimelineClip } from '../types/editor';
import { beatAudio } from './audioEngine';
import {
  ActiveClipSegment,
  RenderContextData,
  getDimensionsForAspect,
  getTotalTimelineDuration,
  renderFrame,
} from './canvasRenderer';

export interface ExportResult {
  blob: Blob;
  url: string;
  extension: string;
  mimeType: string;
  width: number;
  height: number;
  elapsedMs: number;
  codecLabel: string;
}

function pickBestCodec(preferMp4 = true): { mimeType: string; extension: string; label: string } {
  const candidates = preferMp4
    ? [
        { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', label: 'H.264 MP4' },
        { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'VP9 WebM' },
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'VP8 WebM' },
        { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'VP9 WebM' },
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'VP8 WebM' },
        { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
      ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', extension: 'webm', label: 'WebM' };
}

function getTargetHeight(
  quality: ExportOptions['quality'],
  aspect: ExportOptions['aspect'],
  ecoRender: boolean
): number {
  if (aspect === '9:16') {
    if (quality === '4k') return ecoRender ? 2560 : 3840;
    if (quality === '1080p') return 1920;
    return 1280;
  }
  if (aspect === '1:1') {
    if (quality === '4k') return ecoRender ? 1440 : 2160;
    if (quality === '1080p') return 1080;
    return 720;
  }
  // 16:9
  if (quality === '4k') return ecoRender ? 1440 : 2160;
  if (quality === '1080p') return 1080;
  return 720;
}

export async function exportTimelineVideo(params: {
  options: ExportOptions;
  clips: TimelineClip[];
  mainSegments: ActiveClipSegment[];
  overlayClips: TimelineClip[];
  data: RenderContextData;
  signal: AbortSignal;
  onProgress: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const { options, clips, mainSegments, overlayClips, data, signal, onProgress } = params;
  const totalDuration = Math.max(0.5, getTotalTimelineDuration(clips));
  const targetHeight = getTargetHeight(options.quality, options.aspect, options.ecoRender);
  const { width, height } = getDimensionsForAspect(options.aspect, targetHeight);
  const fps = options.fps;
  const totalFrames = Math.max(1, Math.round(totalDuration * fps));

  const codec = pickBestCodec(true);
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize export canvas context.');

  const videoBitrate =
    options.quality === '4k' ? 18_000_000 : options.quality === '1080p' ? 8_000_000 : 4_000_000;

  const stream = offscreen.captureStream(fps);
  if (options.includeAudio) {
    const audioStream = beatAudio.getExportStream();
    if (audioStream) {
      audioStream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
  }

  const recorderOpts: MediaRecorderOptions = {
    videoBitsPerSecond: videoBitrate,
    ...(codec.mimeType ? { mimeType: codec.mimeType } : {}),
  };

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, recorderOpts);
  } catch {
    recorder = new MediaRecorder(stream);
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const startedAt = performance.now();
  beatAudio.reset();

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let aborted = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      stream.getVideoTracks().forEach((t) => t.stop());
    };

    const onAbort = () => {
      aborted = true;
      cleanup();
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      reject(new Error('Export cancelled.'));
    };

    signal.addEventListener('abort', onAbort, { once: true });

    recorder.onerror = () => {
      cleanup();
      signal.removeEventListener('abort', onAbort);
      reject(new Error('Video encoder encountered an error on this device. Try 1080p or Eco Render.'));
    };

    recorder.onstop = () => {
      cleanup();
      signal.removeEventListener('abort', onAbort);
      if (aborted) return;
      const mimeType = recorder.mimeType || codec.mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const elapsedMs = performance.now() - startedAt;
      resolve({
        blob,
        url,
        extension: mimeType.includes('mp4') ? 'mp4' : 'webm',
        mimeType,
        width,
        height,
        elapsedMs,
        codecLabel: codec.label,
      });
    };

    // Start recording in real-time synchronized steps so audio + video align accurately
    recorder.start(120);

    const frameLoop = () => {
      if (aborted) return;
      const elapsedSec = (performance.now() - startedAt) / 1000;
      const currentTime = Math.min(totalDuration, elapsedSec);

      // Sync any uploaded <video> clips to current timeline time
      const seg = mainSegments.find((s) => currentTime >= s.start && currentTime < s.end) || mainSegments[mainSegments.length - 1];
      if (seg) {
        const asset = data.assetsMap.get(seg.clip.assetId);
        if (asset?.kind === 'video') {
          const v = data.videosCache.get(asset.id);
          if (v) {
            const target = seg.clip.trimStart + (currentTime - seg.start) * seg.clip.speed;
            if (Math.abs(v.currentTime - target) > 0.12) {
              v.currentTime = target;
            }
            if (v.paused) v.play().catch(() => {});
          }
        } else if (options.includeAudio && asset) {
          beatAudio.triggerAtTime(currentTime, asset.bpm, seg.clip.muted ? 0 : seg.clip.volume / 100);
        }
      }

      renderFrame({
        ctx,
        width,
        height,
        time: currentTime,
        mainSegments,
        overlayClips,
        data,
        compareMode: false,
        compareSplit: 0.5,
        showSafeZones: false,
        ecoMode: options.ecoRender,
        isExport: true,
      });

      const pct = Math.min(99, Math.round((currentTime / totalDuration) * 100));
      onProgress({
        phase: 'rendering',
        percent: pct,
        renderedFrames: Math.min(totalFrames, Math.round(currentTime * fps)),
        totalFrames,
        elapsedMs: performance.now() - startedAt,
        codecLabel: codec.label,
      });

      if (currentTime >= totalDuration) {
        onProgress({
          phase: 'finalizing',
          percent: 99,
          renderedFrames: totalFrames,
          totalFrames,
          elapsedMs: performance.now() - startedAt,
          codecLabel: codec.label,
        });
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 120);
        return;
      }

      rafId = requestAnimationFrame(frameLoop);
    };

    rafId = requestAnimationFrame(frameLoop);
  });
}
