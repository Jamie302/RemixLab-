import React, { useEffect, useRef } from 'react';
import {
  Columns2,
  Grid3x3,
  Pause,
  Pipette,
  Play,
  Repeat,
  Scissors,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MOODS } from '../data/sampleMedia';
import { AspectRatioMode, MoodId, TimelineClip } from '../types/editor';
import { SwitchToAppButton } from './SwitchToAppButton';
import {
  ActiveClipSegment,
  RenderContextData,
  getDimensionsForAspect,
  renderFrame,
} from '../utils/canvasRenderer';
import { formatTimecode } from '../utils/formatters';

interface PreviewCanvasProps {
  mood: MoodId;
  onChangeMood: (mood: MoodId) => void;
  aspect: AspectRatioMode;
  onChangeAspect: (aspect: AspectRatioMode) => void;
  ecoMode: boolean;
  onToggleEcoMode: () => void;
  compareMode: boolean;
  onToggleCompareMode: () => void;
  compareSplit: number;
  onChangeCompareSplit: (v: number) => void;
  showSafeZones: boolean;
  onToggleSafeZones: () => void;
  eyedropperActive: boolean;
  onPickChromaColor: (hex: string) => void;
  onCancelEyedropper: () => void;
  playing: boolean;
  onTogglePlay: () => void;
  currentTime: number;
  totalDuration: number;
  onSeek: (time: number) => void;
  onSplitAtPlayhead: () => void;
  muted: boolean;
  onToggleMute: () => void;
  looping: boolean;
  onToggleLoop: () => void;
  mainSegments: ActiveClipSegment[];
  overlayClips: TimelineClip[];
  renderData: RenderContextData;
  renderTick: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function PreviewCanvas({
  mood,
  onChangeMood,
  aspect,
  onChangeAspect,
  ecoMode,
  onToggleEcoMode,
  compareMode,
  onToggleCompareMode,
  compareSplit,
  onChangeCompareSplit,
  showSafeZones,
  onToggleSafeZones,
  eyedropperActive,
  onPickChromaColor,
  onCancelEyedropper,
  playing,
  onTogglePlay,
  currentTime,
  totalDuration,
  onSeek,
  onSplitAtPlayhead,
  muted,
  onToggleMute,
  looping,
  onToggleLoop,
  mainSegments,
  overlayClips,
  renderData,
  renderTick,
}: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingCompareRef = useRef(false);

  // Target preview buffer resolution (smaller in Eco mode for zero-lag low-end performance)
  const previewTargetH = ecoMode ? 480 : 760;
  const dims = getDimensionsForAspect(aspect, previewTargetH);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== dims.width || canvas.height !== dims.height) {
      canvas.width = dims.width;
      canvas.height = dims.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderFrame({
      ctx,
      width: dims.width,
      height: dims.height,
      time: currentTime,
      mainSegments,
      overlayClips,
      data: renderData,
      compareMode,
      compareSplit,
      showSafeZones,
      ecoMode,
    });
  }, [
    dims.width,
    dims.height,
    currentTime,
    mainSegments,
    overlayClips,
    renderData,
    compareMode,
    compareSplit,
    showSafeZones,
    ecoMode,
    renderTick,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (eyedropperActive) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const px = Math.min(canvas.width - 1, Math.floor(nx * canvas.width));
        const py = Math.min(canvas.height - 1, Math.floor(ny * canvas.height));
        const pixel = ctx.getImageData(px, py, 1, 1).data;
        onPickChromaColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
      }
      return;
    }

    if (compareMode) {
      draggingCompareRef.current = true;
      onChangeCompareSplit(nx);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      onTogglePlay();
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingCompareRef.current || !compareMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    onChangeCompareSplit(nx);
  };

  const handleCanvasPointerUp = () => {
    draggingCompareRef.current = false;
  };

  const activeAspectClass =
    aspect === '9:16'
      ? 'aspect-[9/16] max-h-full w-auto max-w-full'
      : aspect === '1:1'
        ? 'aspect-square max-h-full w-auto max-w-full'
        : 'aspect-video w-full max-w-[780px] max-h-full';

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col mood-transition"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Slim Viewer Toolbar: Mood Switcher + Aspect + Quality / Compare */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 mood-transition"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Switchable Moods */}
        <div className="flex items-center gap-1" role="group" aria-label="Interface mood">
          {MOODS.map((m) => {
            const active = mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMood(m.id)}
                title={`Switch mood to ${m.label}`}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: m.swatch,
                    boxShadow: active ? `0 0 0 2px var(--bg-canvas), 0 0 0 3px ${m.swatch}` : 'none',
                  }}
                />
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right viewer utilities */}
        <div className="flex items-center gap-1.5">
          {/* Aspect Ratio Switcher */}
          <div
            className="flex items-center rounded-md p-0.5"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            role="group"
            aria-label="Aspect ratio"
          >
            {(['9:16', '1:1', '16:9'] as AspectRatioMode[]).map((r) => {
              const active = aspect === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeAspect(r)}
                  className="rounded px-2 py-1 text-[11px] font-mono-num font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition"
                  style={{
                    backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {r}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleCompareMode}
            title="Split Before / After compare"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition"
            style={{
              backgroundColor: compareMode ? 'var(--accent-soft)' : 'transparent',
              color: compareMode ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Compare</span>
          </button>

          <button
            type="button"
            onClick={onToggleSafeZones}
            title="Toggle TikTok safe zone guides"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition"
            style={{
              backgroundColor: showSafeZones ? 'var(--accent-soft)' : 'transparent',
              color: showSafeZones ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Guides</span>
          </button>

          <button
            type="button"
            onClick={onToggleEcoMode}
            title="Low-end device Eco Proxy mode (reduces preview buffer for zero lag)"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition"
            style={{
              backgroundColor: ecoMode ? 'var(--accent-soft)' : 'transparent',
              color: ecoMode ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">{ecoMode ? 'Eco Proxy' : 'Full Preview'}</span>
          </button>

          <SwitchToAppButton compact />
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 sm:p-5">
        {eyedropperActive && (
          <div
            className="absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-lg border px-3 py-1.5 text-xs font-medium animate-panel-enter"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            <Pipette className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>Click the video backdrop color to remove</span>
            <button
              type="button"
              onClick={onCancelEyedropper}
              className="underline cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
          </div>
        )}

        <div className="relative flex h-full w-full items-center justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className={`${activeAspectClass} rounded-lg border object-contain shadow-2xl transition-transform duration-150 ${
              eyedropperActive
                ? 'cursor-crosshair'
                : compareMode
                  ? 'cursor-ew-resize'
                  : 'cursor-pointer'
            }`}
            style={{
              borderColor: eyedropperActive ? 'var(--accent)' : 'var(--border-strong)',
              backgroundColor: '#050608',
            }}
          />
        </div>
      </div>

      {/* Transport Bar */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 border-t px-4 py-2 mood-transition"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1.5 font-mono-num text-xs">
          <span style={{ color: 'var(--text-primary)' }}>{formatTimecode(currentTime)}</span>
          <span style={{ color: 'var(--text-muted)' }}>/</span>
          <span style={{ color: 'var(--text-secondary)' }}>{formatTimecode(totalDuration)}</span>
          <span className="hidden sm:inline mx-1.5" style={{ color: 'var(--border-strong)' }}>
            ·
          </span>
          <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
            {dims.width}×{dims.height}
          </span>
        </div>

        {/* Center Playback Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Jump to start"
            aria-label="Jump to start"
            className="flex h-8 w-8 items-center justify-center rounded-md cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? 'Pause playback' : 'Start playback'}
            title="Play / Pause (Space)"
            className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer mood-transition hover:brightness-110 active:scale-95"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            {playing ? (
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 fill-current translate-x-[1px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeek(Math.max(0, totalDuration - 0.05))}
            title="Jump to end"
            aria-label="Jump to end"
            className="flex h-8 w-8 items-center justify-center rounded-md cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Right Transport Helpers */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Split</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop playback"
            aria-label="Toggle loop playback"
            className="flex h-8 w-8 items-center justify-center rounded-md cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
            style={{
              color: looping ? 'var(--accent)' : 'var(--text-secondary)',
              backgroundColor: looping ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title="Mute / Unmute audio"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-md cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
            style={{ color: muted ? 'var(--text-muted)' : 'var(--text-secondary)' }}
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
