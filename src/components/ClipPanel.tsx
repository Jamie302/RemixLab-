import React, { useRef } from 'react';
import { Layers, Plus, Scissors, Upload } from 'lucide-react';
import { MediaAsset, TimelineClip } from '../types/editor';
import { formatShortDuration, formatTimecode } from '../utils/formatters';

interface ClipPanelProps {
  assets: MediaAsset[];
  selectedClip: TimelineClip | null;
  selectedAsset: MediaAsset | null;
  onUploadFiles: (files: FileList) => void;
  onAddClip: (assetId: string, track: 'main' | 'overlay') => void;
  onTrimClip: (clipId: string, trimStart: number, trimEnd: number) => void;
  onSaveSubClip: (clipId: string, trimStart: number, trimEnd: number) => void;
}

export function ClipPanel({
  assets,
  selectedClip,
  selectedAsset,
  onUploadFiles,
  onAddClip,
  onTrimClip,
  onSaveSubClip,
}: ClipPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const maxDur = selectedAsset?.duration || 5;
  const trimStart = selectedClip?.trimStart ?? 0;
  const trimEnd = selectedClip?.trimEnd ?? maxDur;
  const rangeDur = Math.max(0.2, trimEnd - trimStart);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const applyPreset = (len: number) => {
    if (!selectedClip) return;
    if (len >= maxDur) {
      onTrimClip(selectedClip.id, 0, Number(maxDur.toFixed(2)));
    } else {
      const start = Math.min(trimStart, Math.max(0, maxDur - len));
      onTrimClip(selectedClip.id, Number(start.toFixed(2)), Number(Math.min(maxDur, start + len).toFixed(2)));
    }
  };

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-4 animate-panel-enter">
      {/* Section 1: Precision Quick Clipper */}
      <div className="flex flex-col gap-3 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Clip Trimmer
          </h2>
          {selectedClip && (
            <span className="font-mono-num text-xs" style={{ color: 'var(--accent)' }}>
              {formatShortDuration(rangeDur)}
            </span>
          )}
        </div>

        {selectedClip && selectedAsset ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              {selectedAsset.poster ? (
                <img
                  src={selectedAsset.poster}
                  alt={selectedClip.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-9 shrink-0 rounded object-cover border"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              ) : (
                <div
                  className="flex h-14 w-9 shrink-0 items-center justify-center rounded border text-[10px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
                >
                  MP4
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {selectedClip.name}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {selectedAsset.category} · {selectedAsset.bpm} BPM · Source {formatShortDuration(maxDur)}
                </p>
              </div>
            </div>

            {/* Visual Trim Window Bar */}
            <div
              className="relative h-8 w-full overflow-hidden rounded-md border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="absolute inset-y-0 border-x-2"
                style={{
                  left: `${(trimStart / maxDur) * 100}%`,
                  right: `${Math.max(0, 100 - (trimEnd / maxDur) * 100)}%`,
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                }}
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-2 font-mono-num text-[10px]" style={{ color: 'var(--text-primary)' }}>
                <span>IN {formatTimecode(trimStart)}</span>
                <span>OUT {formatTimecode(trimEnd)}</span>
              </div>
            </div>

            {/* In / Out Sliders */}
            <div className="flex flex-col gap-2.5">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>In Point</span>
                  <span className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                    {trimStart.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, trimEnd - 0.3)}
                  step={0.05}
                  value={trimStart}
                  onChange={(e) => onTrimClip(selectedClip.id, Number(e.target.value), trimEnd)}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>Out Point</span>
                  <span className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                    {trimEnd.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={Math.min(maxDur, trimStart + 0.3)}
                  max={maxDur}
                  step={0.05}
                  value={trimEnd}
                  onChange={(e) => onTrimClip(selectedClip.id, trimStart, Number(e.target.value))}
                  className="studio-slider"
                />
              </label>
            </div>

            {/* One-Click Hook Presets */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: '1.5s', val: 1.5 },
                { label: '2.5s', val: 2.5 },
                { label: '3.5s', val: 3.5 },
                { label: 'Full', val: maxDur },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.val)}
                  className="rounded-md border py-1.5 text-[11px] font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSaveSubClip(selectedClip.id, trimStart, trimEnd)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplicate Trimmed Sub-Clip</span>
            </button>
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Select any clip on the timeline to trim exact In and Out points.
          </p>
        )}
      </div>

      {/* Section 2: Upload Local Media */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-4 text-center mood-transition hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <Upload className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
          Import video or image
        </p>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          MP4, WebM, MOV, JPG · Runs locally
        </p>
      </div>

      {/* Section 3: Clip Library */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Remix Library
          </h3>
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {assets.length} assets
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="group relative flex flex-col overflow-hidden rounded-lg border mood-transition"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="relative aspect-[9/12] w-full overflow-hidden bg-black/40">
                {asset.kind === 'video' ? (
                  <video
                    src={asset.src}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={asset.poster || asset.src}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] font-mono-num text-white/90">
                  <span>{formatShortDuration(asset.duration)}</span>
                  <span>{asset.hasGreenScreen ? 'Chroma' : `${asset.bpm} BPM`}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 p-2">
                <p className="truncate text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {asset.name}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddClip(asset.id, 'main')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded py-1 text-[11px] font-medium cursor-pointer mood-transition hover:brightness-110"
                    style={{
                      backgroundColor: 'var(--bg-hover)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddClip(asset.id, 'overlay')}
                    title="Add to Overlay / Chroma track"
                    className="inline-flex items-center justify-center rounded px-2 py-1 text-[11px] cursor-pointer mood-transition hover:bg-[var(--accent-soft)]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Layers className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
