import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Search,
  X,
} from 'lucide-react';
import { EffectsSubTab, WorkspaceTab } from '../types/editor';

interface WikiPageProps {
  onNavigateStudio: (tab: WorkspaceTab, effectsSubTab?: EffectsSubTab) => void;
  onTriggerChromaDemo: () => void;
  onOpenExport: () => void;
}

type ArticleId =
  | 'getting-started'
  | 'clipping'
  | 'timeline'
  | 'color-luts'
  | 'chroma-key'
  | 'merge-export';

interface WikiArticle {
  id: ArticleId;
  category: string;
  title: string;
  summary: string;
  readTime: string;
  keywords: string[];
}

const ARTICLES: WikiArticle[] = [
  {
    id: 'getting-started',
    category: 'Basics',
    title: 'Getting Started',
    summary: 'Learn the core RemixLab workflow from importing clips to exporting a 4K vertical edit.',
    readTime: '2 min read',
    keywords: ['intro', 'start', 'workflow', 'mood', 'eco proxy', 'low-end', 'speed'],
  },
  {
    id: 'clipping',
    category: 'Editing',
    title: 'Video Clipping & Media',
    summary: 'Trim exact In and Out points, import local videos, and build hook-ready sub-clips.',
    readTime: '2 min read',
    keywords: ['clip', 'trim', 'import', 'upload', 'mp4', 'webm', 'mov', 'hook', 'sub-clip'],
  },
  {
    id: 'timeline',
    category: 'Editing',
    title: 'Timeline & Shortcuts',
    summary: 'Master multi-track editing, razor splits, drag-to-trim handles, and keyboard shortcuts.',
    readTime: '3 min read',
    keywords: ['timeline', 'split', 'razor', 'snap', 'zoom', 'undo', 'redo', 'keyboard', 'shortcut', 'space'],
  },
  {
    id: 'color-luts',
    category: 'Color & FX',
    title: 'Color Grading & .cube LUTs',
    summary: 'Shape contrast and tone, import custom Adobe .cube 3D LUTs, and compare Before / After.',
    readTime: '3 min read',
    keywords: ['lut', 'cube', 'color', 'grade', 'exposure', 'contrast', 'saturation', 'grain', 'vignette', 'compare'],
  },
  {
    id: 'chroma-key',
    category: 'Color & FX',
    title: 'Chroma Key & Overlays',
    summary: 'Remove green or blue screens cleanly using the eyedropper, feathering, and spill suppression.',
    readTime: '2 min read',
    keywords: ['chroma', 'green screen', 'key', 'eyedropper', 'spill', 'backdrop', 'overlay', 'pip', 'blend'],
  },
  {
    id: 'merge-export',
    category: 'Delivery',
    title: 'Smart Merge, Export & Android',
    summary: 'Apply beat-synced transitions, render 720p to 4K video, share instantly, or build the Android APK.',
    readTime: '3 min read',
    keywords: ['merge', 'transition', 'export', '4k', '1080p', '60fps', 'share', 'android', 'apk', 'pwa', 'offline'],
  },
];

const SHORTCUTS = [
  { key: 'Space', action: 'Play or pause timeline preview' },
  { key: 'S', action: 'Split active clip at the playhead' },
  { key: 'Delete / Backspace', action: 'Remove the selected clip' },
  { key: 'Ctrl / Cmd + Z', action: 'Undo last timeline edit' },
  { key: 'Ctrl / Cmd + Shift + Z', action: 'Redo undone edit' },
  { key: '← / →', action: 'Nudge playhead backward or forward by 0.1s' },
];

const TRANSITIONS = [
  { name: 'Hard Cut', timing: '0.00s', bestFor: 'Sharp on-beat jump cuts and rapid montages' },
  { name: 'Cross Dissolve', timing: '0.45s', bestFor: 'Smooth calm transitions between B-roll scenes' },
  { name: 'Zoom Punch', timing: '0.35s', bestFor: 'High-energy hook openers and dance drops' },
  { name: 'Whip Pan', timing: '0.30s', bestFor: 'Fast travel cuts and camera motion matches' },
  { name: 'Glitch Slice', timing: '0.28s', bestFor: 'Edgy remix edits and beat-switch reveals' },
  { name: 'Luma Wipe', timing: '0.40s', bestFor: 'Clean diagonal curtain reveals between looks' },
  { name: 'Beat Flash', timing: '0.25s', bestFor: 'Exposure pops locked to drum hits' },
];

const FAQS = [
  {
    q: 'Are my uploaded videos sent to a server?',
    a: 'No. RemixLab processes all video playback, color grading, chroma keying, and exports directly inside your browser using local object URLs and canvas rendering.',
  },
  {
    q: 'Why does Eco Proxy mode feel smoother on older devices?',
    a: 'Eco Proxy lowers the live preview buffer to 480p height and simplifies per-pixel grain and tint passes while keeping your final exported video at your chosen full resolution.',
  },
  {
    q: 'Can I reuse custom .cube LUT files later?',
    a: 'Yes. Imported .cube files under ~350 KB are saved in your browser storage automatically so they remain ready whenever you reopen RemixLab.',
  },
  {
    q: 'How do I get the standalone Android app?',
    a: 'Click Switch to App in the viewer toolbar to download the GitHub Actions APK workflow or use the standalone Kotlin project located inside the android/ folder.',
  },
];

export function WikiPage({
  onNavigateStudio,
  onTriggerChromaDemo,
  onOpenExport,
}: WikiPageProps) {
  const [activeId, setActiveId] = useState<ArticleId>('getting-started');
  const [query, setQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ARTICLES;
    return ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  const activeIndex = ARTICLES.findIndex((a) => a.id === activeId);
  const activeArticle = ARTICLES[activeIndex] || ARTICLES[0];
  const prevArticle = activeIndex > 0 ? ARTICLES[activeIndex - 1] : null;
  const nextArticle = activeIndex < ARTICLES.length - 1 ? ARTICLES[activeIndex + 1] : null;

  const renderArticleContent = () => {
    switch (activeArticle.id) {
      case 'getting-started':
        return (
          <div className="flex flex-col gap-6">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              RemixLab is a fast, local-first vertical video remix studio built for short-form creators. Everything runs directly in your browser or packaged Android app with zero upload wait times.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  step: '01. Import & Trim',
                  text: 'Upload MP4, WebM, MOV, or image clips—or start immediately with the bundled sample footage—and dial in crisp In and Out points.',
                },
                {
                  step: '02. Layer & Grade',
                  text: 'Stack green-screen overlays, apply built-in or custom .cube 3D LUTs, add kinetic captions, and fine-tune exposure and grain.',
                },
                {
                  step: '03. Merge & Export',
                  text: 'Connect clips with beat-synced transitions, preview before/after grades, and export up to 4K with instant download and sharing.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-lg border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {item.step}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateStudio('clip')}
                className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Open Clip Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigateStudio('effects', 'lut')}
                className="rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                Explore LUT Grades
              </button>
            </div>

            <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
                Switchable Dark Moods & Performance
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Use the mood selector above the preview canvas to switch seamlessly between{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Midnight</strong>,{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Cinema</strong>,{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Studio</strong>, and{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Velvet</strong>. If you are editing on an older phone or laptop, toggle{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Eco Proxy</strong> to lower the live preview buffer while preserving full export quality.
              </p>
            </div>

            <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
                Frequently Asked Questions
              </h3>
              <div className="flex flex-col divide-y rounded-lg border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                {FAQS.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={faq.q} className="px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 text-left text-sm font-medium cursor-pointer"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className="h-4 w-4 shrink-0 transition-transform duration-200"
                          style={{
                            color: 'var(--text-muted)',
                            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          }}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {faq.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'clipping':
        return (
          <div className="flex flex-col gap-5">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              The <strong style={{ color: 'var(--text-primary)' }}>Clip</strong> tab brings together local media import, the Remix Library, and a precision In/Out trimmer built for tight TikTok pacing.
            </p>

            <div className="flex flex-col gap-4 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Importing Local Video & Images
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Drag and drop files directly onto the upload zone or click to browse your device. Supported formats include <span className="font-mono-num">MP4</span>, <span className="font-mono-num">WebM</span>, <span className="font-mono-num">MOV</span>, <span className="font-mono-num">JPG</span>, and <span className="font-mono-num">PNG</span>. Video files are automatically appended to the main timeline with audio synced to their playback speed.
              </p>
            </div>

            <div className="flex flex-col gap-4 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Using Hook Presets & Sub-Clips
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Adjust the <strong style={{ color: 'var(--text-primary)' }}>In Point</strong> and <strong style={{ color: 'var(--text-primary)' }}>Out Point</strong> sliders to lock onto the exact beat or action frame. Use the quick presets (<span className="font-mono-num">1.5s</span>, <span className="font-mono-num">2.5s</span>, <span className="font-mono-num">3.5s</span>, or <span className="font-mono-num">Full</span>) for instant hook pacing, then click <strong style={{ color: 'var(--text-primary)' }}>Duplicate Trimmed Sub-Clip</strong> to stamp a reusable copy onto the timeline.
              </p>
              <button
                type="button"
                onClick={() => onNavigateStudio('clip')}
                className="self-start rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Go to Clip Trimmer
              </button>
            </div>
          </div>
        );

      case 'timeline':
        return (
          <div className="flex flex-col gap-6">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              The multi-track timeline stays docked along the bottom of the studio so you can scrub, split, layer, and trim without switching screens.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  title: 'Main Video Track',
                  desc: 'Holds your primary vertical sequence with thumbnail previews, drag-to-trim side handles, and clickable transition seam icons between clips.',
                },
                {
                  title: 'Overlay / Chroma Track',
                  desc: 'Layer green-screen creators or picture-in-picture shots directly above your main video. Drag overlay blocks left or right to re-time them.',
                },
                {
                  title: 'Audio Beat Track',
                  desc: 'Displays a synchronized waveform groove matched to each clip BPM, dimming automatically whenever a clip is muted.',
                },
              ].map((t) => (
                <div
                  key={t.title}
                  className="rounded-lg border p-4"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {t.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Keyboard Shortcuts
              </h3>
              <div
                className="overflow-x-auto rounded-lg border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="px-4 py-2.5 font-medium">Shortcut</th>
                      <th className="px-4 py-2.5 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {SHORTCUTS.map((s) => (
                      <tr key={s.key} style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-4 py-2.5 font-mono-num whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                          {s.key}
                        </td>
                        <td className="px-4 py-2.5" style={{ color: 'var(--text-secondary)' }}>
                          {s.action}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'color-luts':
        return (
          <div className="flex flex-col gap-5">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Shape every clip individually with primary color controls and true trilinear Adobe <span className="font-mono-num">.cube</span> 3D LUT support—complete with live Before / After comparison directly on the canvas.
            </p>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Importing Custom .cube LUT Files
              </h3>
              <ol className="flex flex-col gap-2 text-sm leading-relaxed list-decimal list-inside" style={{ color: 'var(--text-secondary)' }}>
                <li>Select any clip on the timeline.</li>
                <li>Open <strong style={{ color: 'var(--text-primary)' }}>Effects → LUT</strong> and click <strong style={{ color: 'var(--text-primary)' }}>Import .cube LUT</strong>.</li>
                <li>Choose any standard 3D <span className="font-mono-num">.cube</span> file (17³, 33³, or 64³). It applies immediately with trilinear color interpolation.</li>
                <li>Fine-tune strength with the <strong style={{ color: 'var(--text-primary)' }}>LUT Intensity</strong> slider, or download the built-in sample <span className="font-mono-num">.cube</span> file to inspect and edit.</li>
              </ol>
            </div>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Primary Color & Compare Split
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Use the <strong style={{ color: 'var(--text-primary)' }}>Color</strong> tab to adjust Exposure, Contrast, Saturation, Temperature, Tint, Vignette, and Film Grain. Toggle <strong style={{ color: 'var(--text-primary)' }}>Compare</strong> in the viewer toolbar and drag the white divider across the preview to inspect RAW versus GRADED pixels side by side.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateStudio('effects', 'lut')}
                  className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Open LUT Panel
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateStudio('effects', 'color')}
                  className="rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                >
                  Open Color Controls
                </button>
              </div>
            </div>
          </div>
        );

      case 'chroma-key':
        return (
          <div className="flex flex-col gap-5">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              RemixLab includes a real pixel-level chroma key engine with edge feathering, green/blue spill suppression, and an interactive canvas eyedropper.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              {[
                { label: 'Similarity', desc: 'Expands the color range removed around the selected key color. Start around 30–40% for clean green screens.' },
                { label: 'Edge Feather', desc: 'Softens alpha transitions around hair and shoulders so cutouts blend naturally with the backdrop.' },
                { label: 'Spill Suppression', desc: 'Neutralizes reflected green or blue fringe light along subject edges without muting skin tones.' },
              ].map((ctrl) => (
                <div
                  key={ctrl.label}
                  className="rounded-lg border p-4"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {ctrl.label}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {ctrl.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Using the Eyedropper & Backdrops
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                For clips on the <strong style={{ color: 'var(--text-primary)' }}>Overlay</strong> track, transparent areas automatically reveal the main video underneath. For main-track clips, choose any replacement backdrop: <strong style={{ color: 'var(--text-primary)' }}>Scene Clip</strong>, <strong style={{ color: 'var(--text-primary)' }}>Blurred Frame</strong>, <strong style={{ color: 'var(--text-primary)' }}>Solid Color</strong>, or <strong style={{ color: 'var(--text-primary)' }}>Transparent</strong>.
              </p>
              <button
                type="button"
                onClick={onTriggerChromaDemo}
                className="self-start rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Try Green Screen Demo
              </button>
            </div>
          </div>
        );

      case 'merge-export':
        return (
          <div className="flex flex-col gap-6">
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Merge multiple clips with energetic transitions, export up to 4K directly in the browser, or build RemixLab as a standalone Android APK.
            </p>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Available Merge Transitions
              </h3>
              <div
                className="overflow-x-auto rounded-lg border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="px-4 py-2.5 font-medium">Transition</th>
                      <th className="px-4 py-2.5 font-medium">Default Timing</th>
                      <th className="px-4 py-2.5 font-medium">Best For</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {TRANSITIONS.map((t) => (
                      <tr key={t.name} style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                          {t.name}
                        </td>
                        <td className="px-4 py-2.5 font-mono-num whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                          {t.timing}
                        </td>
                        <td className="px-4 py-2.5" style={{ color: 'var(--text-secondary)' }}>
                          {t.bestFor}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Exporting & Sharing
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Select a platform preset (<strong style={{ color: 'var(--text-primary)' }}>TikTok Vertical</strong>, <strong style={{ color: 'var(--text-primary)' }}>TikTok 4K Master</strong>, <strong style={{ color: 'var(--text-primary)' }}>Reels</strong>, <strong style={{ color: 'var(--text-primary)' }}>Shorts</strong>, <strong style={{ color: 'var(--text-primary)' }}>Square</strong>, or <strong style={{ color: 'var(--text-primary)' }}>Widescreen</strong>), choose <span className="font-mono-num">720p</span>, <span className="font-mono-num">1080p</span>, or <span className="font-mono-num">4K</span> at <span className="font-mono-num">24/30/60 FPS</span>, and click <strong style={{ color: 'var(--text-primary)' }}>Start Fast Export</strong>. The encoder automatically picks H.264 MP4 when supported by your browser or falls back cleanly to VP9/VP8 WebM.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer mood-transition hover:brightness-110"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Open Export Modal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateStudio('merge')}
                  className="rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                >
                  Open Merge Tools
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Standalone Android APK Project
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                The repository includes a Kotlin Android Studio project at <span className="font-mono-num">android/</span> (<span className="font-mono-num">app.remixlab.studio</span>) with hardware-accelerated WebView, <span className="font-mono-num">largeHeap</span> enabled for 4K editing, dark edge-to-edge system bars, and native Gallery video picking. Push to GitHub and run <span className="font-mono-num">.github/workflows/build-android-apk.yml</span> to download a compiled debug APK without installing Android Studio.
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <main
      className="flex min-h-0 flex-1 flex-col md:flex-row overflow-hidden animate-panel-enter"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Left Sidebar Navigation & Search */}
      <aside
        className="flex w-full md:w-[272px] shrink-0 flex-col border-b md:border-b-0 md:border-r overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="p-4 border-b shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
          <h1 className="text-sm font-semibold mb-2.5" style={{ color: 'var(--text-primary)' }}>
            RemixLab Wiki
          </h1>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides, shortcuts, LUTs..."
              aria-label="Search wiki articles"
              className="w-full rounded-lg border py-1.5 pl-8 pr-8 text-xs outline-none focus:border-[var(--accent)] mood-transition"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <nav
          aria-label="Wiki articles"
          className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto p-3"
        >
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              No articles match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((article) => {
              const isActive = article.id === activeArticle.id;
              return (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => setActiveId(article.id)}
                  className="flex shrink-0 flex-col items-start rounded-lg px-3 py-2 text-left cursor-pointer mood-transition whitespace-nowrap md:whitespace-normal"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="text-xs font-semibold">{article.title}</span>
                  <span
                    className="hidden md:inline mt-0.5 text-[11px]"
                    style={{ color: isActive ? 'var(--text-secondary)' : 'var(--text-muted)' }}
                  >
                    {article.category} · {article.readTime}
                  </span>
                </button>
              );
            })
          )}
        </nav>
      </aside>

      {/* Main Article Viewport */}
      <article className="min-h-0 flex-1 overflow-y-auto px-5 py-7 sm:px-10 sm:py-10">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <header className="flex flex-col gap-2 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {activeArticle.category}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {activeArticle.readTime}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
            >
              {activeArticle.title}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {activeArticle.summary}
            </p>
          </header>

          {renderArticleContent()}

          {/* Prev / Next Article Navigation */}
          <footer
            className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-6"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {prevArticle ? (
              <button
                type="button"
                onClick={() => setActiveId(prevArticle.id)}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{prevArticle.title}</span>
              </button>
            ) : (
              <span />
            )}

            {nextArticle && (
              <button
                type="button"
                onClick={() => setActiveId(nextArticle.id)}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer mood-transition hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <span>{nextArticle.title}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </footer>
        </div>
      </article>
    </main>
  );
}
