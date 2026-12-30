import React, { useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Pipette,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BlendMode,
  ChromaBgMode,
  EffectsSubTab,
  FitMode,
  LutPreset,
  MediaAsset,
  TimelineClip,
  WatermarkConfig,
  WatermarkPosition,
} from '../types/editor';
import { generateSampleCubeFile } from '../utils/lutParser';

interface EffectsPanelProps {
  subTab: EffectsSubTab;
  onChangeSubTab: (tab: EffectsSubTab) => void;
  selectedClip: TimelineClip | null;
  assets: MediaAsset[];
  allLuts: LutPreset[];
  eyedropperActive: boolean;
  onToggleEyedropper: () => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onUploadCubeLut: (file: File) => Promise<void>;
  onDeleteCustomLut: (lutId: string) => void;
  onLoadChromaDemo: () => void;
  watermark: WatermarkConfig;
  onUpdateWatermark: (patch: Partial<WatermarkConfig>) => void;
  onUploadWatermarkImage: (file: File) => void;
}

const SUB_TABS: { id: EffectsSubTab; label: string }[] = [
  { id: 'color', label: 'Color' },
  { id: 'lut', label: 'LUT' },
  { id: 'chroma', label: 'Chroma' },
  { id: 'transform', label: 'Motion' },
  { id: 'text', label: 'Text' },
  { id: 'watermark', label: 'Mark' },
];

const WATERMARK_POSITIONS: { id: WatermarkPosition; label: string }[] = [
  { id: 'top-left', label: 'Top L' },
  { id: 'top-right', label: 'Top R' },
  { id: 'center', label: 'Center' },
  { id: 'bottom-left', label: 'Bot L' },
  { id: 'bottom-right', label: 'Bot R' },
];

export function EffectsPanel({
  subTab,
  onChangeSubTab,
  selectedClip,
  assets,
  allLuts,
  eyedropperActive,
  onToggleEyedropper,
  onUpdateClip,
  onUploadCubeLut,
  onDeleteCustomLut,
  onLoadChromaDemo,
  watermark,
  onUpdateWatermark,
  onUploadWatermarkImage,
}: EffectsPanelProps) {
  const lutInputRef = useRef<HTMLInputElement | null>(null);
  const wmInputRef = useRef<HTMLInputElement | null>(null);
  const [lutError, setLutError] = useState<string | null>(null);

  if (!selectedClip && subTab !== 'watermark') {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        Select a clip on the timeline to customize color grading, LUTs, chroma key, motion, text, or watermark.
      </div>
    );
  }

  const update = (fn: (c: TimelineClip) => TimelineClip) => {
    if (selectedClip) onUpdateClip(selectedClip.id, fn);
  };

  const handleCubeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLutError(null);
    try {
      await onUploadCubeLut(file);
    } catch (err) {
      setLutError(err instanceof Error ? err.message : 'Invalid .cube LUT file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSampleCube = () => {
    const raw = generateSampleCubeFile('RemixLab Sunset Teal');
    const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'RemixLab_Sunset_Teal.cube';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSlider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onChange: (v: number) => void
  ) => (
    <label className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-primary)' }}>
          {value > 0 && min < 0 ? '+' : ''}
          {step < 1 ? value.toFixed(2) : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider"
      />
    </label>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden animate-panel-enter">
      {/* Sub-Tab Segmented Switcher */}
      <div
        className="flex shrink-0 items-center gap-1 border-b p-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {SUB_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSubTab(t.id)}
              className="flex-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer mood-transition"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <span className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            {subTab === 'watermark' ? 'Custom Watermark' : selectedClip?.name}
          </span>
          <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
            {subTab === 'watermark'
              ? 'All Clips & Export'
              : selectedClip?.track === 'overlay'
                ? 'Overlay Track'
                : 'Main Track'}
          </span>
        </div>

        {/* COLOR TAB */}
        {subTab === 'color' && selectedClip && (
          <div className="flex flex-col gap-3.5 animate-panel-enter">
            {renderSlider('Exposure', selectedClip.color.exposure, -50, 50, 1, '', (v) =>
              update((c) => ({ ...c, color: { ...c.color, exposure: v } }))
            )}
            {renderSlider('Contrast', selectedClip.color.contrast, -50, 50, 1, '', (v) =>
              update((c) => ({ ...c, color: { ...c.color, contrast: v } }))
            )}
            {renderSlider('Saturation', selectedClip.color.saturation, -100, 100, 1, '', (v) =>
              update((c) => ({ ...c, color: { ...c.color, saturation: v } }))
            )}
            {renderSlider('Temperature', selectedClip.color.temperature, -50, 50, 1, '', (v) =>
              update((c) => ({ ...c, color: { ...c.color, temperature: v } }))
            )}
            {renderSlider('Tint', selectedClip.color.tint, -50, 50, 1, '', (v) =>
              update((c) => ({ ...c, color: { ...c.color, tint: v } }))
            )}
            {renderSlider('Vignette', selectedClip.color.vignette, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, color: { ...c.color, vignette: v } }))
            )}
            {renderSlider('Film Grain', selectedClip.color.grain, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, color: { ...c.color, grain: v } }))
            )}

            <button
              type="button"
              onClick={() =>
                update((c) => ({
                  ...c,
                  color: {
                    exposure: 0,
                    contrast: 0,
                    saturation: 0,
                    temperature: 0,
                    tint: 0,
                    vignette: 0,
                    grain: 0,
                  },
                }))
              }
              className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Color</span>
            </button>
          </div>
        )}

        {/* LUT TAB */}
        {subTab === 'lut' && selectedClip && (
          <div className="flex flex-col gap-4 animate-panel-enter">
            {/* Import Custom .cube 3D LUT */}
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => lutInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import .cube LUT</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSampleCube}
                  title="Download a sample 17³ .cube 3D LUT file"
                  className="inline-flex items-center justify-center rounded-lg border px-2.5 py-2 cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <input
                ref={lutInputRef}
                type="file"
                accept=".cube"
                className="hidden"
                onChange={handleCubeFile}
              />
              {lutError && (
                <p className="text-[11px] text-rose-400">{lutError}</p>
              )}
            </div>

            {/* Intensity Slider */}
            {renderSlider('LUT Intensity', selectedClip.lut.intensity, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, lut: { ...c.lut, intensity: v } }))
            )}

            {/* LUT Preset Grid */}
            <div className="grid grid-cols-2 gap-2">
              {allLuts.map((lut) => {
                const active = selectedClip.lut.id === lut.id;
                return (
                  <div
                    key={lut.id}
                    className="group relative flex flex-col overflow-hidden rounded-lg border cursor-pointer mood-transition"
                    style={{
                      backgroundColor: active ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                    onClick={() => update((c) => ({ ...c, lut: { ...c.lut, id: lut.id } }))}
                  >
                    <div
                      className="h-10 w-full"
                      style={{
                        background: `linear-gradient(135deg, ${lut.swatchFrom}, ${lut.swatchTo})`,
                      }}
                    />
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {lut.name}
                        </p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {lut.isCustom ? `3D ${lut.cubeSize}³` : lut.category}
                        </p>
                      </div>
                      {lut.isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCustomLut(lut.id);
                          }}
                          title="Delete custom LUT"
                          className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CHROMA KEY TAB */}
        {subTab === 'chroma' && selectedClip && (
          <div className="flex flex-col gap-4 animate-panel-enter">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Enable Chroma Key
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={selectedClip.chroma.enabled}
                onClick={() =>
                  update((c) => ({ ...c, chroma: { ...c.chroma, enabled: !c.chroma.enabled } }))
                }
                className="relative h-6 w-11 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: selectedClip.chroma.enabled ? 'var(--accent)' : 'var(--bg-hover)',
                }}
              >
                <span
                  className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150"
                  style={{
                    transform: selectedClip.chroma.enabled ? 'translateX(20px)' : 'translateX(0)',
                  }}
                />
              </button>
            </div>

            {!selectedClip.chroma.enabled && (
              <button
                type="button"
                onClick={onLoadChromaDemo}
                className="rounded-lg border py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                Try Green Screen Demo
              </button>
            )}

            {/* Key Color Picker & Eyedropper */}
            <div className="flex flex-col gap-2">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Key Color
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={selectedClip.chroma.color}
                  onChange={(e) =>
                    update((c) => ({
                      ...c,
                      chroma: { ...c.chroma, enabled: true, color: e.target.value },
                    }))
                  }
                  aria-label="Chroma key color"
                  className="h-9 w-11 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
                <button
                  type="button"
                  onClick={onToggleEyedropper}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer mood-transition"
                  style={{
                    backgroundColor: eyedropperActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: eyedropperActive ? 'var(--accent)' : 'var(--border-subtle)',
                    color: eyedropperActive ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  <Pipette className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{eyedropperActive ? 'Picking...' : 'Eyedropper'}</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Green', color: '#19ee2c' },
                  { label: 'Blue', color: '#0047ff' },
                  { label: 'Black', color: '#0a0a0a' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      update((c) => ({
                        ...c,
                        chroma: { ...c.chroma, enabled: true, color: preset.color },
                      }))
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border py-1 text-[11px] cursor-pointer hover:bg-[var(--bg-hover)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: preset.color }} />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {renderSlider('Similarity', selectedClip.chroma.similarity, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, chroma: { ...c.chroma, similarity: v } }))
            )}
            {renderSlider('Edge Feather', selectedClip.chroma.smoothness, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, chroma: { ...c.chroma, smoothness: v } }))
            )}
            {renderSlider('Spill Suppression', selectedClip.chroma.spill, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, chroma: { ...c.chroma, spill: v } }))
            )}

            {/* Replacement Background (for Main Track clips) */}
            {selectedClip.track === 'main' && (
              <div className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Backdrop Replacement
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'asset', label: 'Scene Clip' },
                    { id: 'blur', label: 'Blurred Frame' },
                    { id: 'solid', label: 'Solid Color' },
                    { id: 'checker', label: 'Transparent' },
                  ] as { id: ChromaBgMode; label: string }[]).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        update((c) => ({ ...c, chroma: { ...c.chroma, bgMode: mode.id } }))
                      }
                      className="rounded-md border py-1.5 text-[11px] font-medium cursor-pointer mood-transition"
                      style={{
                        backgroundColor:
                          selectedClip.chroma.bgMode === mode.id
                            ? 'var(--accent-soft)'
                            : 'var(--bg-elevated)',
                        borderColor:
                          selectedClip.chroma.bgMode === mode.id
                            ? 'var(--accent)'
                            : 'var(--border-subtle)',
                        color:
                          selectedClip.chroma.bgMode === mode.id
                            ? 'var(--accent)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {selectedClip.chroma.bgMode === 'solid' && (
                  <input
                    type="color"
                    value={selectedClip.chroma.bgColor}
                    onChange={(e) =>
                      update((c) => ({ ...c, chroma: { ...c.chroma, bgColor: e.target.value } }))
                    }
                    className="h-8 w-full cursor-pointer rounded border bg-transparent p-0.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                )}

                {selectedClip.chroma.bgMode === 'asset' && (
                  <select
                    value={selectedClip.chroma.bgAssetId || ''}
                    onChange={(e) =>
                      update((c) => ({ ...c, chroma: { ...c.chroma, bgAssetId: e.target.value } }))
                    }
                    className="w-full rounded-md border px-2.5 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {assets
                      .filter((a) => a.id !== selectedClip.assetId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            )}
          </div>
        )}

        {/* TRANSFORM / MOTION TAB */}
        {subTab === 'transform' && selectedClip && (
          <div className="flex flex-col gap-3.5 animate-panel-enter">
            {renderSlider('Speed', selectedClip.speed, 0.25, 4, 0.05, 'x', (v) =>
              update((c) => ({ ...c, speed: v }))
            )}
            {renderSlider('Scale', selectedClip.transform.scale, 0.5, 2.5, 0.02, 'x', (v) =>
              update((c) => ({ ...c, transform: { ...c.transform, scale: v } }))
            )}
            {renderSlider('Position X', selectedClip.transform.offsetX, -60, 60, 1, '%', (v) =>
              update((c) => ({ ...c, transform: { ...c.transform, offsetX: v } }))
            )}
            {renderSlider('Position Y', selectedClip.transform.offsetY, -60, 60, 1, '%', (v) =>
              update((c) => ({ ...c, transform: { ...c.transform, offsetY: v } }))
            )}
            {renderSlider('Rotation', selectedClip.transform.rotation, -180, 180, 1, '°', (v) =>
              update((c) => ({ ...c, transform: { ...c.transform, rotation: v } }))
            )}
            {renderSlider('Opacity', selectedClip.transform.opacity, 0, 100, 1, '%', (v) =>
              update((c) => ({ ...c, transform: { ...c.transform, opacity: v } }))
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  update((c) => ({
                    ...c,
                    transform: { ...c.transform, flipX: !c.transform.flipX },
                  }))
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: selectedClip.transform.flipX ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: selectedClip.transform.flipX ? 'var(--accent)' : 'var(--border-subtle)',
                  color: selectedClip.transform.flipX ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Flip H</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  update((c) => ({
                    ...c,
                    transform: { ...c.transform, flipY: !c.transform.flipY },
                  }))
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: selectedClip.transform.flipY ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: selectedClip.transform.flipY ? 'var(--accent)' : 'var(--border-subtle)',
                  color: selectedClip.transform.flipY ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Flip V</span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Framing Fit
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['cover', 'contain', 'blur-bg'] as FitMode[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => update((c) => ({ ...c, transform: { ...c.transform, fitMode: f } }))}
                    className="rounded-md border py-1.5 text-[11px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: selectedClip.transform.fitMode === f ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selectedClip.transform.fitMode === f ? 'var(--accent)' : 'var(--border-subtle)',
                      color: selectedClip.transform.fitMode === f ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {f === 'blur-bg' ? 'Blur BG' : f === 'cover' ? 'Fill' : 'Fit'}
                  </button>
                ))}
              </div>
            </div>

            {selectedClip.track === 'overlay' && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Blend Mode
                </span>
                <select
                  value={selectedClip.transform.blendMode}
                  onChange={(e) =>
                    update((c) => ({
                      ...c,
                      transform: { ...c.transform, blendMode: e.target.value as BlendMode },
                    }))
                  }
                  className="w-full rounded-md border px-2.5 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="source-over">Normal</option>
                  <option value="screen">Screen</option>
                  <option value="multiply">Multiply</option>
                  <option value="overlay">Overlay</option>
                  <option value="soft-light">Soft Light</option>
                </select>
              </div>
            )}
          </div>
        )}

        {/* TEXT CAPTION TAB */}
        {subTab === 'text' && selectedClip && (
          <div className="flex flex-col gap-3.5 animate-panel-enter">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Show Caption
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={selectedClip.text.enabled}
                onClick={() =>
                  update((c) => ({ ...c, text: { ...c.text, enabled: !c.text.enabled } }))
                }
                className="relative h-6 w-11 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: selectedClip.text.enabled ? 'var(--accent)' : 'var(--bg-hover)',
                }}
              >
                <span
                  className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150"
                  style={{
                    transform: selectedClip.text.enabled ? 'translateX(20px)' : 'translateX(0)',
                  }}
                />
              </button>
            </div>

            <textarea
              rows={2}
              value={selectedClip.text.text}
              onChange={(e) =>
                update((c) => ({
                  ...c,
                  text: { ...c.text, enabled: true, text: e.target.value },
                }))
              }
              placeholder="Write hook caption..."
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />

            {renderSlider('Size', selectedClip.text.fontSize, 24, 76, 1, 'px', (v) =>
              update((c) => ({ ...c, text: { ...c.text, fontSize: v } }))
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Position
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['top', 'center', 'bottom'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => update((c) => ({ ...c, text: { ...c.text, position: pos } }))}
                    className="rounded-md border py-1.5 text-[11px] font-medium capitalize cursor-pointer"
                    style={{
                      backgroundColor: selectedClip.text.position === pos ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selectedClip.text.position === pos ? 'var(--accent)' : 'var(--border-subtle)',
                      color: selectedClip.text.position === pos ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Style
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['impact', 'clean', 'box'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => update((c) => ({ ...c, text: { ...c.text, style: st } }))}
                    className="rounded-md border py-1.5 text-[11px] font-medium capitalize cursor-pointer"
                    style={{
                      backgroundColor: selectedClip.text.style === st ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selectedClip.text.style === st ? 'var(--accent)' : 'var(--border-subtle)',
                      color: selectedClip.text.style === st ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Entrance Animation
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['pop', 'slide', 'fade', 'none'] as const).map((anim) => (
                  <button
                    key={anim}
                    type="button"
                    onClick={() => update((c) => ({ ...c, text: { ...c.text, animation: anim } }))}
                    className="rounded-md border py-1.5 text-[11px] font-medium capitalize cursor-pointer"
                    style={{
                      backgroundColor: selectedClip.text.animation === anim ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selectedClip.text.animation === anim ? 'var(--accent)' : 'var(--border-subtle)',
                      color: selectedClip.text.animation === anim ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {anim}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM WATERMARK TAB */}
        {subTab === 'watermark' && (
          <div className="flex flex-col gap-3.5 animate-panel-enter">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Enable Watermark
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={watermark.enabled}
                onClick={() => onUpdateWatermark({ enabled: !watermark.enabled })}
                className="relative h-6 w-11 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: watermark.enabled ? 'var(--accent)' : 'var(--bg-hover)',
                }}
              >
                <span
                  className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150"
                  style={{
                    transform: watermark.enabled ? 'translateX(20px)' : 'translateX(0)',
                  }}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {([
                { id: 'text', label: 'Text Handle' },
                { id: 'image', label: 'Logo Image' },
              ] as const).map((item) => {
                const active = watermark.kind === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateWatermark({ kind: item.id, enabled: true })}
                    className="rounded-md border py-1.5 text-[11px] font-semibold cursor-pointer mood-transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {watermark.kind === 'text' ? (
              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  maxLength={40}
                  value={watermark.text}
                  onChange={(e) => onUpdateWatermark({ text: e.target.value, enabled: true })}
                  placeholder="@yourhandle"
                  aria-label="Watermark text"
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <input
                      type="color"
                      value={watermark.color}
                      onChange={(e) => onUpdateWatermark({ color: e.target.value, enabled: true })}
                      aria-label="Watermark text color"
                      className="h-7 w-9 cursor-pointer rounded border bg-transparent p-0.5"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <span>Text Color</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                    <input
                      type="checkbox"
                      checked={watermark.shadow}
                      onChange={(e) => onUpdateWatermark({ shadow: e.target.checked })}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <span>Drop shadow</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => wmInputRef.current?.click()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{watermark.imageSrc ? 'Replace Logo Image' : 'Upload PNG / JPG / SVG'}</span>
                </button>
                <input
                  ref={wmInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadWatermarkImage(file);
                    e.target.value = '';
                  }}
                />
                {watermark.imageSrc && (
                  <div
                    className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={watermark.imageSrc}
                        alt="Watermark preview"
                        className="h-8 w-8 shrink-0 rounded object-contain bg-black/40 p-0.5"
                      />
                      <span className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {watermark.imageName || 'Custom Logo'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWatermark({ imageSrc: null, imageName: undefined, kind: 'text' })
                      }
                      aria-label="Remove watermark logo"
                      className="p-1 cursor-pointer hover:opacity-100 opacity-75"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={watermark.shadow}
                    onChange={(e) => onUpdateWatermark({ shadow: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span>Drop shadow</span>
                </label>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Placement
              </span>
              <div className="grid grid-cols-5 gap-1">
                {WATERMARK_POSITIONS.map((p) => {
                  const active = watermark.position === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdateWatermark({ position: p.id, enabled: true })}
                      className="rounded-md border py-1.5 text-[10px] font-medium whitespace-nowrap cursor-pointer mood-transition"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {renderSlider('Size', watermark.size, 12, 100, 1, '%', (v) =>
              onUpdateWatermark({ size: v, enabled: true })
            )}
            {renderSlider('Opacity', watermark.opacity, 10, 100, 1, '%', (v) =>
              onUpdateWatermark({ opacity: v, enabled: true })
            )}
            {renderSlider('Edge Margin', watermark.margin, 0, 12, 1, '%', (v) =>
              onUpdateWatermark({ margin: v, enabled: true })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
