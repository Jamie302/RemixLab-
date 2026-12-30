import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Layers,
  Magnet,
  Minus,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { MediaAsset, TimelineClip } from '../types/editor';
import { ActiveClipSegment } from '../utils/canvasRenderer';
import { formatShortDuration } from '../utils/formatters';

interface TimelinePanelProps {
  clips: TimelineClip[];
  mainSegments: ActiveClipSegment[];
  overlayClips: TimelineClip[];
  assetsMap: Map<string, MediaAsset>;
  selectedClipId: string | null;
  currentTime: number;
  totalDuration: number;
  zoom: number;
  snapEnabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectClip: (id: string) => void;
  onSeek: (time: number) => void;
  onZoomChange: (zoom: number) => void;
  onToggleSnap: () => void;
  onSplitAtPlayhead: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTrimClip: (clipId: string, trimStart: number, trimEnd: number) => void;
  onMoveOverlay: (clipId: string, newStart: number) => void;
  onOpenMergeForClip: (clipId: string) => void;
  onQuickAddOverlay: () => void;
}

export function TimelinePanel({
  mainSegments,
  overlayClips,
  assetsMap,
  selectedClipId,
  currentTime,
  totalDuration,
  zoom,
  snapEnabled,
  canUndo,
  canRedo,
  onSelectClip,
  onSeek,
  onZoomChange,
  onToggleSnap,
  onSplitAtPlayhead,
  onDuplicateSelected,
  onDeleteSelected,
  onUndo,
  onRedo,
  onTrimClip,
  onMoveOverlay,
  onOpenMergeForClip,
  onQuickAddOverlay,
}: TimelinePanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [dragInfo, setDragInfo] = useState<{
    kind: 'trim-left' | 'trim-right' | 'move-overlay' | 'scrub';
    clipId?: string;
    startX: number;
    initStart?: number;
    initEnd?: number;
    maxDur?: number;
    speed?: number;
  } | null>(null);

  const pxPerSec = 72 * zoom;
  const paddedDuration = Math.max(totalDuration + 4, 14);
  const trackWidth = Math.max(760, Math.round(paddedDuration * pxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoom < 0.7 ? 2 : zoom > 1.6 ? 0.5 : 1;
    const ticks: number[] = [];
    for (let t = 0; t <= paddedDuration; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return ticks;
  }, [paddedDuration, zoom]);

  const timeFromClientX = (clientX: number): number => {
    if (!scrollRef.current) return 0;
    const rect = scrollRef.current.getBoundingClientRect();
    const x = clientX - rect.left + scrollRef.current.scrollLeft - 96; // subtract track header width
    let t = Math.max(0, x / pxPerSec);
    if (snapEnabled) {
      t = Math.round(t * 4) / 4; // quarter-second snap
    }
    return Math.min(Math.max(totalDuration, 0.2), t);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragInfo({ kind: 'scrub', startX: e.clientX });
    onSeek(timeFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragInfo) return;
    if (dragInfo.kind === 'scrub') {
      onSeek(timeFromClientX(e.clientX));
      return;
    }

    const dxSec = (e.clientX - dragInfo.startX) / pxPerSec;
    if (dragInfo.kind === 'trim-left' && dragInfo.clipId) {
      const speed = dragInfo.speed || 1;
      const initStart = dragInfo.initStart || 0;
      const initEnd = dragInfo.initEnd || 1;
      let nextStart = initStart + dxSec * speed;
      if (snapEnabled) nextStart = Math.round(nextStart * 10) / 10;
      nextStart = Math.max(0, Math.min(initEnd - 0.35, nextStart));
      onTrimClip(dragInfo.clipId, Number(nextStart.toFixed(2)), initEnd);
    } else if (dragInfo.kind === 'trim-right' && dragInfo.clipId) {
      const speed = dragInfo.speed || 1;
      const initStart = dragInfo.initStart || 0;
      const initEnd = dragInfo.initEnd || 1;
      const maxDur = dragInfo.maxDur || initEnd;
      let nextEnd = initEnd + dxSec * speed;
      if (snapEnabled) nextEnd = Math.round(nextEnd * 10) / 10;
      nextEnd = Math.max(initStart + 0.35, Math.min(maxDur, nextEnd));
      onTrimClip(dragInfo.clipId, initStart, Number(nextEnd.toFixed(2)));
    } else if (dragInfo.kind === 'move-overlay' && dragInfo.clipId) {
      const initStart = dragInfo.initStart || 0;
      let next = initStart + dxSec;
      if (snapEnabled) next = Math.round(next * 4) / 4;
      next = Math.max(0, Math.min(Math.max(0, totalDuration - 0.3), next));
      onMoveOverlay(dragInfo.clipId, Number(next.toFixed(2)));
    }
  };

  const handlePointerUp = () => {
    setDragInfo(null);
  };

  return (
    <section
      className="flex h-[228px] sm:h-[246px] shrink-0 flex-col border-t mood-transition select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Timeline Action Bar */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="flex h-7 w-7 items-center justify-center rounded-md cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="flex h-7 w-7 items-center justify-center rounded-md cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="mx-1 h-4 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--text-primary)' }}
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Split</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateSelected}
            disabled={!selectedClipId}
            title="Duplicate selected clip"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            title="Delete selected clip (Del)"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          <span className="mx-1 h-4 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <button
            type="button"
            onClick={onQuickAddOverlay}
            title="Add Green Screen Creator onto Overlay track"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
            style={{ color: 'var(--accent)' }}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Add Chroma Overlay</span>
          </button>
        </div>

        {/* Snap & Zoom */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle magnetic grid snapping"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition"
            style={{
              backgroundColor: snapEnabled ? 'var(--accent-soft)' : 'transparent',
              color: snapEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Snap</span>
          </button>

          <div className="flex items-center gap-1.5 w-28 sm:w-36">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))}
              aria-label="Zoom out timeline"
              className="p-0.5 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.1}
              value={zoom}
              onChange={(e) => onZoomChange(parseFloat(e.target.value))}
              aria-label="Timeline zoom"
              className="studio-slider"
            />
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(2.5, Number((zoom + 0.25).toFixed(2))))}
              aria-label="Zoom in timeline"
              className="p-0.5 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Multi-Track Canvas */}
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div className="relative flex flex-col" style={{ width: `${trackWidth + 96}px`, minHeight: '100%' }}>
          {/* Ruler Row */}
          <div className="flex h-7 shrink-0 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div
              className="sticky left-0 z-20 flex w-24 shrink-0 items-center px-3 text-[11px] font-medium border-r"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              Time
            </div>
            <div
              className="relative flex-1 cursor-ew-resize"
              onPointerDown={handleRulerPointerDown}
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-end"
                  style={{ left: `${t * pxPerSec}px` }}
                >
                  <span
                    className="mb-1 pl-1 text-[10px] font-mono-num"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t.toFixed(zoom > 1.6 ? 1 : 0)}s
                  </span>
                  <div
                    className="w-px h-2"
                    style={{ backgroundColor: 'var(--border-strong)' }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Track 1: Main Video */}
          <div
            className="flex h-[68px] shrink-0 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="sticky left-0 z-20 flex w-24 shrink-0 flex-col justify-center px-3 border-r"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Main Video
              </span>
              <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {mainSegments.length} clips
              </span>
            </div>
            <div className="relative flex-1">
              {mainSegments.map((seg, idx) => {
                const asset = assetsMap.get(seg.clip.assetId);
                const left = seg.start * pxPerSec;
                const width = Math.max(44, seg.duration * pxPerSec - 2);
                const isSelected = selectedClipId === seg.clip.id;
                const hasTransition = idx > 0 && seg.clip.transitionIn.type !== 'cut';
                const maxDur = asset?.duration || seg.clip.trimEnd;

                return (
                  <div key={seg.clip.id}>
                    <div
                      onClick={() => {
                        onSelectClip(seg.clip.id);
                        onSeek(Math.min(seg.end - 0.05, Math.max(seg.start, currentTime)));
                      }}
                      className="group absolute top-2 bottom-2 flex overflow-hidden rounded-md border cursor-pointer transition-colors"
                      style={{
                        left: `${left}px`,
                        width: `${width}px`,
                        backgroundColor: 'var(--track-video)',
                        borderColor: isSelected ? 'var(--accent)' : 'var(--track-video-border)',
                        boxShadow: isSelected ? '0 0 0 1px var(--accent)' : 'none',
                      }}
                    >
                      {/* Thumbnail repeat strip */}
                      {asset?.poster && (
                        <img
                          src={asset.poster}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="h-full w-11 shrink-0 object-cover opacity-85"
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col justify-between px-2 py-1">
                        <span
                          className="truncate text-[11px] font-medium"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {seg.clip.name}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                          <span>{formatShortDuration(seg.duration)}</span>
                          {seg.clip.speed !== 1 && (
                            <>
                              <span>·</span>
                              <span>{seg.clip.speed}x</span>
                            </>
                          )}
                          {seg.clip.lut.id !== 'none' && (
                            <>
                              <span>·</span>
                              <span>LUT</span>
                            </>
                          )}
                          {seg.clip.chroma.enabled && (
                            <>
                              <span>·</span>
                              <span>Key</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Trim Left Handle */}
                      <div
                        role="separator"
                        aria-label="Trim clip start"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          onSelectClip(seg.clip.id);
                          setDragInfo({
                            kind: 'trim-left',
                            clipId: seg.clip.id,
                            startX: e.clientX,
                            initStart: seg.clip.trimStart,
                            initEnd: seg.clip.trimEnd,
                            maxDur,
                            speed: seg.clip.speed,
                          });
                        }}
                        className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize bg-white/0 hover:bg-[var(--accent)]/60 transition-colors"
                      />

                      {/* Trim Right Handle */}
                      <div
                        role="separator"
                        aria-label="Trim clip end"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          onSelectClip(seg.clip.id);
                          setDragInfo({
                            kind: 'trim-right',
                            clipId: seg.clip.id,
                            startX: e.clientX,
                            initStart: seg.clip.trimStart,
                            initEnd: seg.clip.trimEnd,
                            maxDur,
                            speed: seg.clip.speed,
                          });
                        }}
                        className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize bg-white/0 hover:bg-[var(--accent)]/60 transition-colors"
                      />
                    </div>

                    {/* Transition Seam Button between clips */}
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip(seg.clip.id);
                          onOpenMergeForClip(seg.clip.id);
                        }}
                        title={`Transition: ${seg.clip.transitionIn.type} (click to edit)`}
                        className="absolute top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border cursor-pointer transition-transform hover:scale-110"
                        style={{
                          left: `${left}px`,
                          backgroundColor: hasTransition ? 'var(--accent)' : 'var(--bg-elevated)',
                          borderColor: hasTransition ? 'var(--accent)' : 'var(--border-strong)',
                          color: hasTransition ? 'var(--accent-fg)' : 'var(--text-muted)',
                        }}
                      >
                        <Wand2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Track 2: Chroma / Overlay */}
          <div
            className="flex h-[48px] shrink-0 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="sticky left-0 z-20 flex w-24 shrink-0 flex-col justify-center px-3 border-r"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Overlay
              </span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Chroma / PIP
              </span>
            </div>
            <div className="relative flex-1">
              {overlayClips.length === 0 && (
                <button
                  type="button"
                  onClick={onQuickAddOverlay}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] cursor-pointer hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  + Drop a chroma key or overlay clip here
                </button>
              )}
              {overlayClips.map((ov) => {
                const start = ov.overlayStart || 0;
                const dur = Math.max(0.2, (ov.trimEnd - ov.trimStart) / Math.max(0.25, ov.speed));
                const left = start * pxPerSec;
                const width = Math.max(44, dur * pxPerSec);
                const isSelected = selectedClipId === ov.id;
                return (
                  <div
                    key={ov.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      onSelectClip(ov.id);
                      setDragInfo({
                        kind: 'move-overlay',
                        clipId: ov.id,
                        startX: e.clientX,
                        initStart: start,
                      });
                    }}
                    className="absolute top-1.5 bottom-1.5 flex items-center gap-2 overflow-hidden rounded-md border px-2 cursor-grab active:cursor-grabbing"
                    style={{
                      left: `${left}px`,
                      width: `${width}px`,
                      backgroundColor: 'var(--track-overlay)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--track-overlay-border)',
                    }}
                  >
                    <Layers className="h-3 w-3 shrink-0" style={{ color: 'var(--text-primary)' }} aria-hidden="true" />
                    <span className="truncate text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>
                      {ov.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Track 3: Audio / Beat Waveform */}
          <div className="flex h-[46px] shrink-0">
            <div
              className="sticky left-0 z-20 flex w-24 shrink-0 flex-col justify-center px-3 border-r"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Audio
              </span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Beat Track
              </span>
            </div>
            <div className="relative flex-1">
              {mainSegments.map((seg) => {
                const asset = assetsMap.get(seg.clip.assetId);
                const left = seg.start * pxPerSec;
                const width = Math.max(40, seg.duration * pxPerSec - 2);
                const wave = asset?.waveform || [0.3, 0.6, 0.4, 0.8, 0.5];
                const barCount = Math.max(8, Math.min(wave.length, Math.floor(width / 5)));

                return (
                  <div
                    key={`aud-${seg.clip.id}`}
                    className="absolute top-1.5 bottom-1.5 flex items-end gap-[2px] overflow-hidden rounded-md border px-1.5 pb-1.5"
                    style={{
                      left: `${left}px`,
                      width: `${width}px`,
                      backgroundColor: 'var(--track-audio)',
                      borderColor: 'var(--track-audio-border)',
                      opacity: seg.clip.muted ? 0.35 : 0.92,
                    }}
                  >
                    {Array.from({ length: barCount }).map((_, i) => {
                      const val = wave[i % wave.length];
                      return (
                        <div
                          key={i}
                          className="flex-1 rounded-t-sm"
                          style={{
                            height: `${Math.max(16, Math.round(val * 86))}%`,
                            backgroundColor: 'var(--accent)',
                            opacity: 0.65,
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Playhead Vertical Line */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px]"
            style={{
              left: `${96 + currentTime * pxPerSec}px`,
              backgroundColor: 'var(--accent)',
            }}
          >
            <div
              className="h-3 w-3 -translate-x-[5px] rounded-b-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
