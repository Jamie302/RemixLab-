import { ArrowDown, ArrowUp, Shuffle, Trash2, Wand2 } from 'lucide-react';
import { TRANSITION_OPTIONS } from '../data/sampleMedia';
import { MediaAsset, TimelineClip, TransitionType } from '../types/editor';
import { formatShortDuration } from '../utils/formatters';

interface MergePanelProps {
  clips: TimelineClip[];
  assetsMap: Map<string, MediaAsset>;
  selectedClipId: string | null;
  onSelectClip: (id: string) => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onApplyTransitionAll: (type: TransitionType, duration: number) => void;
  onReorderMainClip: (clipId: string, direction: 'up' | 'down') => void;
  onDeleteClip: (clipId: string) => void;
  onAutoRemixMontage: () => void;
}

export function MergePanel({
  clips,
  assetsMap,
  selectedClipId,
  onSelectClip,
  onUpdateClip,
  onApplyTransitionAll,
  onReorderMainClip,
  onDeleteClip,
  onAutoRemixMontage,
}: MergePanelProps) {
  const mainClips = clips.filter((c) => c.track === 'main');
  const activeClip =
    mainClips.find((c) => c.id === selectedClipId) ||
    (mainClips.length > 1 ? mainClips[1] : mainClips[0]) ||
    null;

  const activeTrans = activeClip?.transitionIn || { type: 'cut' as TransitionType, duration: 0 };

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-4 animate-panel-enter">
      {/* Smart Merge Actions */}
      <div className="flex flex-col gap-2.5 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Smart Merge & Transitions
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Pick a clip seam transition, adjust timing, or build a beat-synced remix sequence in one click.
        </p>
        <button
          type="button"
          onClick={onAutoRemixMontage}
          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110 active:scale-[0.98]"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Auto-Build Beat Remix</span>
        </button>
      </div>

      {/* Transition Picker for Selected Clip */}
      {activeClip && (
        <div className="flex flex-col gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Transition into {activeClip.name}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {TRANSITION_OPTIONS.map((t) => {
              const selected = activeTrans.type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    onUpdateClip(activeClip.id, (c) => ({
                      ...c,
                      transitionIn: {
                        type: t.id,
                        duration: t.id === 'cut' ? 0 : activeTrans.duration > 0 ? activeTrans.duration : t.defaultDuration,
                      },
                    }))
                  }
                  className="flex items-center justify-between rounded-lg border px-3 py-2 text-left cursor-pointer mood-transition"
                  style={{
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <p
                      className="text-xs font-semibold"
                      style={{ color: selected ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {t.label}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {t.desc}
                    </p>
                  </div>
                  <Wand2
                    className="h-3.5 w-3.5 shrink-0 ml-2"
                    style={{ color: selected ? 'var(--accent)' : 'var(--text-muted)' }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {activeTrans.type !== 'cut' && (
            <label className="flex flex-col gap-1.5 mt-1">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>Duration</span>
                <span className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                  {activeTrans.duration.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                min={0.12}
                max={1.0}
                step={0.02}
                value={activeTrans.duration}
                onChange={(e) =>
                  onUpdateClip(activeClip.id, (c) => ({
                    ...c,
                    transitionIn: { ...c.transitionIn, duration: parseFloat(e.target.value) },
                  }))
                }
                className="studio-slider"
              />
            </label>
          )}

          <button
            type="button"
            onClick={() =>
              onApplyTransitionAll(
                activeTrans.type,
                activeTrans.type === 'cut' ? 0 : Math.max(0.2, activeTrans.duration)
              )
            }
            className="inline-flex w-full items-center justify-center rounded-lg border py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            Apply to All Merged Clips
          </button>
        </div>
      )}

      {/* Sequence Order Manager */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Sequence Order
          </h3>
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {mainClips.length} clips
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {mainClips.map((clip, idx) => {
            const asset = assetsMap.get(clip.assetId);
            const dur = Math.max(0.2, (clip.trimEnd - clip.trimStart) / Math.max(0.25, clip.speed));
            const selected = clip.id === selectedClipId;
            return (
              <div
                key={clip.id}
                onClick={() => onSelectClip(clip.id)}
                className="flex items-center gap-2.5 rounded-lg border p-2 cursor-pointer mood-transition"
                style={{
                  backgroundColor: selected ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <span className="font-mono-num w-4 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {idx + 1}
                </span>
                {asset?.poster && (
                  <img
                    src={asset.poster}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-10 w-7 shrink-0 rounded object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    {clip.name}
                  </p>
                  <p className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {formatShortDuration(dur)} · {idx === 0 ? 'Start' : clip.transitionIn.type}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderMainClip(clip.id, 'up');
                    }}
                    aria-label="Move clip earlier"
                    className="p-1 rounded hover:bg-[var(--bg-canvas)] disabled:opacity-25 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === mainClips.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderMainClip(clip.id, 'down');
                    }}
                    aria-label="Move clip later"
                    className="p-1 rounded hover:bg-[var(--bg-canvas)] disabled:opacity-25 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteClip(clip.id);
                    }}
                    aria-label="Remove clip"
                    className="p-1 rounded hover:bg-rose-500/20 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
