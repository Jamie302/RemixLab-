import { useState } from 'react';
import { BookOpen, Check, Copy, Download, Film, Link2, Lock, LogOut, RotateCcw, Shield } from 'lucide-react';
import { MOODS } from '../data/sampleMedia';
import {
  SOCIAL_PROVIDER_LIST,
  SocialAuthState,
  SocialProvider,
} from '../hooks/useSocialAuth';
import { MoodId } from '../types/editor';
import { StudioSettings } from './FooterModals';

interface SettingsPageProps {
  mood: MoodId;
  onChangeMood: (mood: MoodId) => void;
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  socialAuth: SocialAuthState;
  onOpenReset: () => void;
  onOpenWiki: () => void;
}

export function SettingsPage({
  mood,
  onChangeMood,
  settings,
  onUpdateSettings,
  socialAuth,
  onOpenReset,
  onOpenWiki,
}: SettingsPageProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const needsUnlock = settings.parentalEnabled && !unlocked;

  const copyCallback = (provider: SocialProvider) => {
    const uri = `${origin}/auth/callback/${provider}`;
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedId(provider);
    setTimeout(() => setCopiedId(null), 1600);
  };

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

  return (
    <main
      className="flex min-h-0 flex-1 flex-col overflow-y-auto animate-panel-enter"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Settings
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Manage connected social accounts, workspace preferences, and parental controls.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWiki}
            className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Wiki Guide</span>
          </button>
        </div>

        {/* Connected Social Accounts (Secure OAuth 2.0) */}
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              <Link2 className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>Connected Social Accounts (OAuth 2.0)</span>
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Link Instagram, TikTok, Pinterest, and X to post exported remix clips directly. All tokens stay encrypted inside server-side sessions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SOCIAL_PROVIDER_LIST.map((item) => {
              const status = socialAuth.providers[item.id];
              const isConnecting = socialAuth.connectingProvider === item.id;
              const error = socialAuth.errors[item.id];
              const safeAvatar =
                status.profile?.avatarUrl && status.profile.avatarUrl.startsWith('https://')
                  ? status.profile.avatarUrl
                  : null;
              const callbackUrl = `${origin}/auth/callback/${item.id}`;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border p-4 mood-transition"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: status.connected ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.accent }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {item.label}
                        </h3>
                        <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                          {status.connected
                            ? status.profile?.username
                              ? `@${status.profile.username}`
                              : status.profile?.displayName || 'Linked'
                            : item.shortNote}
                        </p>
                      </div>
                    </div>

                    {safeAvatar && status.connected && (
                      <img
                        src={safeAvatar}
                        alt={status.profile?.displayName || item.label}
                        className="h-8 w-8 shrink-0 rounded-full object-cover border"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                    )}
                  </div>

                  {!status.configured && !socialAuth.loading && !status.connected && (
                    <div
                      className="flex flex-col gap-1.5 rounded-lg border px-2.5 py-2 text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span>
                        Secrets: <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>{item.secretHint}</span>
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <code className="truncate font-mono-num text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {callbackUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyCallback(item.id)}
                          className="inline-flex shrink-0 items-center gap-1 font-medium cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          {copiedId === item.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedId === item.id ? 'Copied' : 'Copy URI'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {error && <p className="text-[11px] text-rose-400">{error}</p>}

                  <div className="flex items-center justify-end gap-2">
                    {status.connected ? (
                      <button
                        type="button"
                        onClick={() => socialAuth.disconnect(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
                        style={{
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unlink</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isConnecting}
                        onClick={() => socialAuth.connect(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 mood-transition hover:brightness-110"
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isConnecting ? 'Waiting...' : `Connect ${item.label}`}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Studio Preferences */}
        <section
          className="flex flex-col gap-4 rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Studio Preferences
          </h2>

          <div className="flex flex-col gap-2">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Interface Mood
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMood(m.id)}
                  className="flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-medium cursor-pointer mood-transition"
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
          </div>

          <div className="flex flex-col gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            {[
              {
                label: 'Eco Proxy preview (optimized for low-end devices)',
                checked: settings.ecoMode,
                onChange: (v: boolean) => onUpdateSettings({ ecoMode: v }),
              },
              {
                label: 'Show TikTok safe zone guides on canvas',
                checked: settings.showSafeZones,
                onChange: (v: boolean) => onUpdateSettings({ showSafeZones: v }),
              },
              {
                label: 'Loop timeline playback automatically',
                checked: settings.looping,
                onChange: (v: boolean) => onUpdateSettings({ looping: v }),
              },
            ].map((row) => (
              <label key={row.label} className="flex items-center justify-between gap-4 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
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
        </section>

        {/* Parental Controls */}
        <section
          className="flex flex-col gap-4 rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              <Shield className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>Parental Controls</span>
            </h2>
            <span className="text-xs" style={{ color: settings.parentalEnabled ? 'var(--accent)' : 'var(--text-muted)' }}>
              {settings.parentalEnabled ? 'Active' : 'Off'}
            </span>
          </div>

          {needsUnlock ? (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <p className="flex flex-1 items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Enter your 4-digit PIN to edit parental controls.</span>
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  aria-label="Parental PIN"
                  className="w-28 rounded-md border px-3 py-1.5 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleUnlock}
                  className="rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Unlock
                </button>
              </div>
            </div>
          ) : !settings.parentalEnabled ? (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <p className="flex-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Set a 4-digit PIN to lock exports, local media imports, and studio resets.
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
                  className="w-32 rounded-md border px-3 py-1.5 text-center font-mono-num text-sm tracking-widest outline-none focus:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleEnableParental}
                  className="rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Enable Lock
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {[
                {
                  label: 'Require PIN before exporting or posting clips',
                  checked: settings.lockExports,
                  onChange: (v: boolean) => onUpdateSettings({ lockExports: v }),
                },
                {
                  label: 'Require PIN before importing local media files',
                  checked: settings.lockUploads,
                  onChange: (v: boolean) => onUpdateSettings({ lockUploads: v }),
                },
                {
                  label: 'Require PIN before resetting studio data',
                  checked: settings.lockReset,
                  onChange: (v: boolean) => onUpdateSettings({ lockReset: v }),
                },
              ].map((row) => (
                <label key={row.label} className="flex items-center justify-between gap-4 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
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
                className="self-start text-xs underline cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Turn off parental controls
              </button>
            </div>
          )}
          {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
        </section>

        {/* TikTok Review Demo Video */}
        <section
          className="flex flex-col gap-3 rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                <Film className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span>App Review Demo Video</span>
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Walkthrough MP4 showcasing RemixLab editing, watermark, Settings OAuth linking, Export &amp; Share, and Privacy/Terms pages. For final TikTok submission, append your live sandbox OAuth sign-in and TikTok inbox clip confirmation.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href="/demo/remixlab-tiktok-review-demo.mp4"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Video</span>
              </a>
              <a
                href="/demo/remixlab-tiktok-review-demo.mp4"
                download="RemixLab_TikTok_Review_Demo.mp4"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer hover:brightness-110 mood-transition"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download Demo (.mp4)</span>
              </a>
            </div>
          </div>
          <video
            src="/demo/remixlab-tiktok-review-demo.mp4"
            controls
            playsInline
            preload="metadata"
            className="w-full max-w-2xl rounded-lg border bg-black"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {[
              { id: 'privacy-url', label: 'Privacy Policy URL', path: '/privacy' },
              { id: 'terms-url', label: 'Terms of Service URL', path: '/terms' },
            ].map((item) => {
              const fullUrl = `${origin}${item.path}`;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>
                      {item.label}
                    </div>
                    <a
                      href={item.path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate font-mono-num text-[11px] underline hover:brightness-110"
                      style={{ color: 'var(--accent)' }}
                    >
                      {fullUrl}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(fullUrl).catch(() => {});
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1600);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    {copiedId === item.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Data Management */}
        <section
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Reset Studio Data
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Restore the default sample timeline, clear custom LUTs, watermark, and local preferences.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-400 cursor-pointer hover:bg-rose-500/20 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Studio Data</span>
          </button>
        </section>
      </div>
    </main>
  );
}
