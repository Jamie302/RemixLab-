import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SwitchToAppButtonProps {
  compact?: boolean;
}

const BUILD_WORKFLOW_YML = `name: Build RemixLab Android APK
on:
  push:
    branches: [ main, master ]
  workflow_dispatch:
jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install && npm run build
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.10.2
      - working-directory: android
        run: gradle assembleDebug --no-daemon
      - uses: actions/upload-artifact@v4
        with:
          name: RemixLab-Android-APK
          path: android/app/build/outputs/apk/debug/*.apk
`;

export function AppInstallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isInstallable, isAndroid, isIOS, install } = usePWAInstall();
  const [mode, setMode] = useState<'android-apk' | 'quick-install'>('android-apk');
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  if (!open) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
  const androidIntentUrl =
    typeof window !== 'undefined'
      ? `intent://${window.location.host}${window.location.pathname}#Intent;scheme=${window.location.protocol.replace(':', '')};package=com.android.chrome;end`
      : '';

  const buildCmd = 'npm install && npm run build && cd android && gradle assembleDebug';

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyCmd = () => {
    navigator.clipboard?.writeText(buildCmd).catch(() => {});
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  const handleDownloadWorkflow = () => {
    const blob = new Blob([BUILD_WORKFLOW_YML], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'build-android-apk.yml';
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
        aria-labelledby="switch-app-title"
        className="flex w-full max-w-md flex-col gap-4 rounded-xl border p-5 shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="RemixLab app icon"
              className="h-11 w-11 shrink-0 rounded-xl border"
              style={{ borderColor: 'var(--border-strong)' }}
            />
            <div>
              <h2 id="switch-app-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                RemixLab Android App
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Standalone Kotlin project + quick mobile install
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app dialog"
            className="rounded-md p-1 cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-canvas)' }}>
          <button
            type="button"
            onClick={() => setMode('android-apk')}
            className="flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer mood-transition"
            style={{
              backgroundColor: mode === 'android-apk' ? 'var(--bg-elevated)' : 'transparent',
              color: mode === 'android-apk' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            Standalone APK
          </button>
          <button
            type="button"
            onClick={() => setMode('quick-install')}
            className="flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer mood-transition"
            style={{
              backgroundColor: mode === 'quick-install' ? 'var(--bg-elevated)' : 'transparent',
              color: mode === 'quick-install' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            Instant Phone Install
          </button>
        </div>

        {mode === 'android-apk' ? (
          <div className="flex flex-col gap-3 animate-panel-enter">
            <div
              className="rounded-lg border p-3 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <p className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Ready to compile into RemixLab.apk
              </p>
              <p>
                A standalone Kotlin Android Studio project is included in <span className="font-mono-num">android/</span> with hardware-accelerated rendering, <span className="font-mono-num">largeHeap</span> for 4K video edits, native Gallery video picker, and share-from-TikTok intent support.
              </p>
            </div>

            <div
              className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <code className="truncate font-mono-num text-[11px]" style={{ color: 'var(--text-primary)' }}>
                {buildCmd}
              </code>
              <button
                type="button"
                onClick={handleCopyCmd}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {copiedCmd ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              No Android Studio? Push this repo to GitHub and run the included workflow (<span className="font-mono-num">.github/workflows/build-android-apk.yml</span>) under the Actions tab to download your compiled APK.
            </p>

            <button
              type="button"
              onClick={handleDownloadWorkflow}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download APK Workflow (.yml)</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 animate-panel-enter">
            {isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold cursor-pointer mood-transition hover:brightness-110"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>Install &amp; Open App</span>
              </button>
            ) : (
              <>
                {isAndroid && androidIntentUrl && (
                  <a
                    href={androidIntentUrl}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold mood-transition hover:brightness-110"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Open in Android Chrome</span>
                  </a>
                )}
                <div
                  className="rounded-lg border p-3 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {isIOS ? (
                    <>
                      <p className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                        Add to iPhone or iPad
                      </p>
                      <p>1. Tap Share in Safari.</p>
                      <p className="mt-1">2. Tap Add to Home Screen.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                        Quick install on Android
                      </p>
                      <p>1. Open this link in Chrome on your phone.</p>
                      <p className="mt-1">2. Tap Menu (⋮) → Install app or Add to Home screen.</p>
                    </>
                  )}
                </div>
              </>
            )}

            <div className="flex items-center gap-2">
              <div
                className="min-w-0 flex-1 truncate rounded-lg border px-2.5 py-2 font-mono-num text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {appUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SwitchToAppButton({ compact = false }: SwitchToAppButtonProps) {
  const { isInstalled } = usePWAInstall();
  const [openGuide, setOpenGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenGuide(true)}
        title="Get standalone Android APK or switch to mobile app"
        className={`inline-flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer mood-transition border hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'
        }`}
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Switch to App</span>
      </button>

      <AppInstallModal open={openGuide} onClose={() => setOpenGuide(false)} />
    </>
  );
}
