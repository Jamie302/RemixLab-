import { useState } from 'react';
import { Check, Copy, Download, Link2, Lock, LogOut, RotateCcw, Shield, Store, X } from 'lucide-react';
import { MOODS } from '../data/sampleMedia';
import { SOCIAL_PROVIDER_LIST, SocialAuthState } from '../hooks/useSocialAuth';
import { MoodId } from '../types/editor';

export interface StudioSettings {
  ecoMode: boolean;
  showSafeZones: boolean;
  looping: boolean;
  parentalEnabled: boolean;
  parentalPin: string; // 4-digit PIN
  lockExports: boolean;
  lockUploads: boolean;
  lockReset: boolean;
}

const PLAY_LISTING = {
  appName: 'RemixLab',
  packageId: 'app.remixlab.studio',
  category: 'Video Players & Editors',
  contentRating: 'Everyone',
  shortDesc: 'Fast dark-mode video remix editor with .cube LUTs, chroma key & 4K export.',
  fullDesc: `RemixLab is a fast, lightweight vertical video remix studio built for TikTok, Reels, and Shorts creators. Edit locally with zero upload lag and smooth performance even on low-end devices.

Key features:
• Precision Clipping — Trim exact In/Out points with one-click hook presets (1.5s, 2.5s, 3.5s, Full).
• Multi-Track Timeline — Layer main video, green-screen overlays, and beat-synced audio tracks with razor split, snap, zoom, and undo/redo.
• Custom .cube 3D LUTs — Import real Adobe .cube LUT files or pick from 8 built-in cinematic color grades with live Before/After compare.
• Real-Time Chroma Key — Remove green or blue screens with canvas eyedropper, edge feathering, spill suppression, and backdrop replacement.
• Smart Merge Transitions — Hard Cut, Cross Dissolve, Zoom Punch, Whip Pan, Glitch Slice, Luma Wipe, and Beat Flash.
• Dark Mode Moods — Switch between Midnight, Cinema, Studio, and Velvet themes.
• Fast Local Export — Render 720p, 1080p, or 4K at 24/30/60 FPS with Eco Proxy mode for low-memory devices.
• Privacy First — Your videos and custom LUTs stay on your device.`,
  releaseNotes: 'Initial release featuring multi-track clipping, .cube LUT grading, chroma key, smart transitions, 4 dark moods, and local 4K export.',
};

interface StoreListingModalProps {
  open: boolean;
  onClose: () => void;
}

export function StoreListingModal({ open, onClose }: StoreListingModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!open) return null;

  const copyText = (field: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleDownloadKit = () => {
    const content = [
      `GOOGLE PLAY STORE LISTING — ${PLAY_LISTING.appName}`,
      `Package ID: ${PLAY_LISTING.packageId}`,
      `Category: ${PLAY_LISTING.category}`,
      `Content Rating: ${PLAY_LISTING.contentRating}`,
      '',
      `SHORT DESCRIPTION (${PLAY_LISTING.shortDesc.length}/80):`,
      PLAY_LISTING.shortDesc,
      '',
      `FULL DESCRIPTION (${PLAY_LISTING.fullDesc.length}/4000):`,
      PLAY_LISTING.fullDesc,
      '',
      'RELEASE NOTES:',
      PLAY_LISTING.releaseNotes,
      '',
      'REQUIRED GRAPHIC ASSETS:',
      '- App Icon: 512 x 512 PNG (included at public/pwa-512x512.png)',
      '- Feature Graphic: 1024 x 500 PNG/JPEG',
      '- Phone Screenshots: 2 to 8 vertical 9:16 PNG/JPEG captures',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'RemixLab_Google_Play_Listing.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-backdrop-enter"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="play-listing-title"
        className="flex max-h-[88vh] w-full max-w-xl flex-col gap-4 rounded-xl border p-5 shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="RemixLab Google Play icon"
              className="h-11 w-11 shrink-0 rounded-xl border"
              style={{ borderColor: 'var(--border-strong)' }}
            />
            <div>
              <h2 id="play-listing-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Store Listings for Google Play
              </h2>
              <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {PLAY_LISTING.packageId} · {PLAY_LISTING.category}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close store listing"
            className="rounded-md p-1 cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pr-1">
          {/* App Name & Short Desc */}
          {[
            { id: 'name', label: `App Name (${PLAY_LISTING.appName.length}/30)`, value: PLAY_LISTING.appName },
            { id: 'short', label: `Short Description (${PLAY_LISTING.shortDesc.length}/80)`, value: PLAY_LISTING.shortDesc },
            { id: 'notes', label: 'What’s New / Release Notes', value: PLAY_LISTING.releaseNotes },
          ].map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-1.5 rounded-lg border p-3"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  {item.label}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(item.id, item.value)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  {copiedField === item.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedField === item.id ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {item.value}
              </p>
            </div>
          ))}

          {/* Full Description */}
          <div
            className="flex flex-col gap-1.5 rounded-lg border p-3"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Full Description ({PLAY_LISTING.fullDesc.length}/4000)
              </span>
              <button
                type="button"
                onClick={() => copyText('full', PLAY_LISTING.fullDesc)}
                className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {copiedField === 'full' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedField === 'full' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre
              className="whitespace-pre-wrap font-sans text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {PLAY_LISTING.fullDesc}
            </pre>
          </div>

          <div
            className="rounded-lg border p-3 text-xs"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <p className="font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
              <Store className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>Play Console Graphic Checklist</span>
            </p>
            <p>512×512 PNG icon included (<span className="font-mono-num">public/pwa-512x512.png</span>) · Content Rating: Everyone · Data Safety: Local-only, no data collected.</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDownloadKit}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer hover:brightness-110 mood-transition"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Listing Kit (.txt)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsParentalModalProps {
  open: boolean;
  onClose: () => void;
  mood: MoodId;
  onChangeMood: (mood: MoodId) => void;
  settings: StudioSettings;
  onUpdateSettings: (next: Partial<StudioSettings>) => void;
  socialAuth?: SocialAuthState;
}

export function SettingsParentalModal({
  open,
  onClose,
  mood,
  onChangeMood,
  settings,
  onUpdateSettings,
  socialAuth,
}: SettingsParentalModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  if (!open) return null;

  const needsUnlock = settings.parentalEnabled && !unlocked;

  const handleUnlock = () => {
    if (pinInput === settings.parentalPin) {
      setUnlocked(true);
      setPinInput('');
      setPinError(null);
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  const handleEnableParental = () => {
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('Enter a 4-digit numeric PIN to enable parental controls.');
      return;
    }
    onUpdateSettings({
      parentalEnabled: true,
      parentalPin: pinInput,
      lockExports: true,
      lockReset: true,
    });
    setUnlocked(true);
    setPinInput('');
    setPinError(null);
  };

  const handleDisableParental = () => {
    onUpdateSettings({
      parentalEnabled: false,
      parentalPin: '',
      lockExports: false,
      lockUploads: false,
      lockReset: false,
    });
    setUnlocked(false);
    setPinInput('');
    setPinError(null);
  };

  const handleClose = () => {
    setUnlocked(false);
    setPinInput('');
    setPinError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-backdrop-enter"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="flex max-h-[88vh] w-full max-w-md flex-col gap-4 rounded-xl border p-5 shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="settings-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Settings &amp; Parental Controls
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Studio preferences saved locally on this device
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close settings"
            className="rounded-md p-1 cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
          {/* Studio Preferences */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Studio Preferences
            </h3>

            <div className="grid grid-cols-4 gap-1.5">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMood(m.id)}
                  className="flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-medium cursor-pointer mood-transition"
                  style={{
                    backgroundColor: mood === m.id ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: mood === m.id ? 'var(--accent)' : 'var(--border-subtle)',
                    color: mood === m.id ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.swatch }} />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {[
              {
                label: 'Eco Proxy preview (low-end devices)',
                checked: settings.ecoMode,
                onChange: (v: boolean) => onUpdateSettings({ ecoMode: v }),
              },
              {
                label: 'Show TikTok safe zone guides',
                checked: settings.showSafeZones,
                onChange: (v: boolean) => onUpdateSettings({ showSafeZones: v }),
              },
              {
                label: 'Loop timeline playback',
                checked: settings.looping,
                onChange: (v: boolean) => onUpdateSettings({ looping: v }),
              },
            ].map((row) => (
              <label key={row.label} className="flex items-center justify-between gap-3 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                <span>{row.label}</span>
                <input
                  type="checkbox"
                  checked={row.checked}
                  onChange={(e) => row.onChange(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>
            ))}
          </div>

          {/* Connected Accounts (OAuth 2.0) */}
          {socialAuth && (
            <div className="flex flex-col gap-2 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                <Link2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span>Connected Accounts</span>
              </h3>
              <div className="flex flex-col gap-1.5">
                {SOCIAL_PROVIDER_LIST.map((p) => {
                  const status = socialAuth.providers[p.id];
                  const linking = socialAuth.connectingProvider === p.id;
                  const err = socialAuth.errors[p.id];
                  return (
                    <div key={p.id} className="flex flex-col gap-1">
                      <div
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: status.connected ? '#10b981' : p.accent }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {p.label}
                            </p>
                            <p className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {status.connected
                                ? status.profile?.username
                                  ? `@${status.profile.username}`
                                  : status.profile?.displayName || 'Linked'
                                : 'Not linked'}
                            </p>
                          </div>
                        </div>
                        {status.connected ? (
                          <button
                            type="button"
                            onClick={() => socialAuth.disconnect(p.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer hover:bg-[var(--bg-hover)]"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          >
                            <LogOut className="h-3 w-3" aria-hidden="true" />
                            <span>Unlink</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={linking}
                            onClick={() => socialAuth.connect(p.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                          >
                            <span>{linking ? '...' : 'Link'}</span>
                          </button>
                        )}
                      </div>
                      {err && <p className="px-1 text-[10px] text-rose-400">{err}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Parental Controls */}
          <div className="flex flex-col gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                <Shield className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span>Parental Controls</span>
              </h3>
              <span className="text-[11px]" style={{ color: settings.parentalEnabled ? 'var(--accent)' : 'var(--text-muted)' }}>
                {settings.parentalEnabled ? 'Active' : 'Off'}
              </span>
            </div>

            {needsUnlock ? (
              <div
                className="flex flex-col gap-2.5 rounded-lg border p-3"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Enter your 4-digit PIN to modify parental controls.</span>
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    aria-label="Parental control PIN"
                    className="w-full rounded-md border px-3 py-1.5 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleUnlock}
                    className="shrink-0 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Unlock
                  </button>
                </div>
                {pinError && <p className="text-[11px] text-rose-400">{pinError}</p>}
              </div>
            ) : !settings.parentalEnabled ? (
              <div
                className="flex flex-col gap-2.5 rounded-lg border p-3"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Set a 4-digit PIN to guard video exports, external sharing, local uploads, or resetting studio data.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4-digit PIN"
                    aria-label="Create 4-digit parental PIN"
                    className="w-full rounded-md border px-3 py-1.5 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleEnableParental}
                    className="shrink-0 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Enable Lock
                  </button>
                </div>
                {pinError && <p className="text-[11px] text-rose-400">{pinError}</p>}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {[
                  {
                    label: 'Require PIN before exporting or sharing',
                    checked: settings.lockExports,
                    onChange: (v: boolean) => onUpdateSettings({ lockExports: v }),
                  },
                  {
                    label: 'Require PIN before importing local videos',
                    checked: settings.lockUploads,
                    onChange: (v: boolean) => onUpdateSettings({ lockUploads: v }),
                  },
                  {
                    label: 'Require PIN before resetting studio data',
                    checked: settings.lockReset,
                    onChange: (v: boolean) => onUpdateSettings({ lockReset: v }),
                  },
                ].map((row) => (
                  <label key={row.label} className="flex items-center justify-between gap-3 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                    <span>{row.label}</span>
                    <input
                      type="checkbox"
                      checked={row.checked}
                      onChange={(e) => row.onChange(e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={handleDisableParental}
                  className="mt-1 self-start text-xs underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Turn off parental controls
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResetDataModalProps {
  open: boolean;
  onClose: () => void;
  requirePin: boolean;
  expectedPin: string;
  onConfirmReset: () => void;
}

export function ResetDataModal({
  open,
  onClose,
  requirePin,
  expectedPin,
  onConfirmReset,
}: ResetDataModalProps) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirm = () => {
    if (requirePin && pin !== expectedPin) {
      setErr('Incorrect parental PIN.');
      return;
    }
    setPin('');
    setErr(null);
    onConfirmReset();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-backdrop-enter"
      onClick={() => {
        setPin('');
        setErr(null);
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-data-title"
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl border p-5 shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
            <h2 id="reset-data-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Reset Studio Data
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reset dialog"
            className="rounded-md p-1 cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          This restores the default sample timeline, removes imported custom <span className="font-mono-num">.cube</span> LUTs, resets mood and studio preferences, and clears saved local settings.
        </p>

        {requirePin && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Parental PIN required
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full rounded-md border px-3 py-1.5 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {err && <p className="text-[11px] text-rose-400">{err}</p>}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setPin('');
              setErr(null);
              onClose();
            }}
            className="rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-rose-500 transition-colors"
          >
            Reset All Data
          </button>
        </div>
      </div>
    </div>
  );
}

interface PinGateModalProps {
  open: boolean;
  actionLabel: string;
  expectedPin: string;
  onCancel: () => void;
  onSuccess: () => void;
}

export function PinGateModal({
  open,
  actionLabel,
  expectedPin,
  onCancel,
  onSuccess,
}: PinGateModalProps) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const submit = () => {
    if (pin === expectedPin) {
      setPin('');
      setErr(null);
      onSuccess();
    } else {
      setErr('Incorrect parental PIN.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-backdrop-enter"
      onClick={() => {
        setPin('');
        setErr(null);
        onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex w-full max-w-xs flex-col gap-3.5 rounded-xl border p-5 shadow-2xl animate-modal-enter"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Parental PIN Required
          </h2>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Enter the 4-digit PIN to {actionLabel}.
        </p>
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          placeholder="••••"
          className="w-full rounded-md border px-3 py-2 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        {err && <p className="text-[11px] text-rose-400">{err}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setPin('');
              setErr(null);
              onCancel();
            }}
            className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Verify
          </button>
        </div>
      </div>
    </div>
  );
}

