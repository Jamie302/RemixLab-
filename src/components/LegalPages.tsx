import { ArrowLeft, ExternalLink } from 'lucide-react';

interface LegalPageProps {
  kind: 'privacy' | 'terms';
  onBack: () => void;
  onSwitch: (kind: 'privacy' | 'terms') => void;
}

const LAST_UPDATED = 'December 29, 2026';

export function LegalPage({ kind, onBack, onSwitch }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';

  return (
    <main
      className="flex min-h-0 flex-1 flex-col overflow-y-auto animate-panel-enter"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:text-[var(--text-primary)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Studio</span>
            </button>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              RemixLab Video Remix Studio · Last updated {LAST_UPDATED}
            </p>
          </div>

          <div
            className="flex items-center rounded-lg p-0.5 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => onSwitch('privacy')}
              className="rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer mood-transition"
              style={{
                backgroundColor: isPrivacy ? 'var(--accent-soft)' : 'transparent',
                color: isPrivacy ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitch('terms')}
              className="rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer mood-transition"
              style={{
                backgroundColor: !isPrivacy ? 'var(--accent-soft)' : 'transparent',
                color: !isPrivacy ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              Terms of Service
            </button>
          </div>
        </div>

        {isPrivacy ? (
          <article className="flex flex-col gap-5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                1. Local-First Video Editing
              </h2>
              <p>
                RemixLab processes video clipping, color grading, custom <code className="font-mono-num text-xs">.cube</code> LUTs, chroma key compositing, custom watermarks, and video exports directly on your device in the browser. Imported media files are not uploaded to RemixLab servers unless you explicitly click to post an exported clip to a connected social account.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                2. Social Account Linking &amp; OAuth 2.0 Data
              </h2>
              <p>
                When you choose to connect a third-party platform (such as TikTok, Instagram, Pinterest, or X) using OAuth 2.0, RemixLab requests only the permissions needed to display your connected profile and publish clips you expressly approve:
              </p>
              <ul className="list-disc pl-5 flex flex-col gap-1.5">
                <li>
                  <strong style={{ color: 'var(--text-primary)' }}>TikTok</strong> (<code className="font-mono-num text-xs">user.info.basic</code>, <code className="font-mono-num text-xs">video.upload</code>, <code className="font-mono-num text-xs">video.publish</code>): Used to display your creator nickname/username/avatar, query your publishing preferences (<code className="font-mono-num text-xs">creator_info</code>), and upload/post videos you submit.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-primary)' }}>Instagram, Pinterest, and X</strong>: Used only to display your linked username/avatar and upload videos you explicitly share.
                </li>
              </ul>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                3. Token Security &amp; Retention
              </h2>
              <p>
                OAuth access tokens and refresh tokens are exchanged and kept exclusively on the server inside temporary session memory tied to an <code className="font-mono-num text-xs">HttpOnly; Secure; SameSite=None</code> cookie. Tokens are never exposed to client-side JavaScript, never logged, and automatically expire after 7 days (or sooner if the provider revokes them).
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                4. Unlinking &amp; Deleting Your Data
              </h2>
              <p>
                You can unlink any connected account immediately from <strong style={{ color: 'var(--text-primary)' }}>Settings &gt; Connected Social Accounts</strong> or inside the <strong style={{ color: 'var(--text-primary)' }}>Export &amp; Share</strong> dialog. Unlinking removes your session credentials from RemixLab. You can also clear all local preferences, custom LUTs, watermarks, and studio data anytime via <strong style={{ color: 'var(--text-primary)' }}>Reset Studio Data</strong> in the footer, and revoke RemixLab access directly in your TikTok, Instagram, Pinterest, or X account security settings.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                5. Third-Party Policies &amp; Contact
              </h2>
              <p>
                Content posted to third-party platforms is governed by that platform&apos;s own privacy policy, including the{' '}
                <a
                  href="https://www.tiktok.com/legal/page/row/privacy-policy/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline"
                  style={{ color: 'var(--accent)' }}
                >
                  TikTok Privacy Policy <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                . RemixLab does not sell, rent, or share personal information with data brokers or advertisers. For privacy requests, contact the app administrator listed in the developer portal listing.
              </p>
            </section>
          </article>
        ) : (
          <article className="flex flex-col gap-5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                1. Acceptance of Terms
              </h2>
              <p>
                By accessing or using RemixLab, you agree to these Terms of Service and to comply with the applicable terms and community guidelines of any social platform you connect to RemixLab.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                2. Your Content &amp; Responsibilities
              </h2>
              <p>
                You retain full ownership of the videos, images, audio, LUTs, watermarks, and captions you import or create in RemixLab. Before posting any clip to TikTok, Instagram, Pinterest, or X, you confirm that you have the rights to use all visual and audio elements and that your post complies with platform rules, including copyright and commercial content disclosure requirements.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                3. TikTok Music &amp; Branded Content Rules
              </h2>
              <p>
                When posting directly to TikTok through RemixLab, you agree to TikTok&apos;s{' '}
                <a
                  href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Music Usage Confirmation <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>{' '}
                and, when disclosing promotional or sponsored posts, TikTok&apos;s{' '}
                <a
                  href="https://www.tiktok.com/legal/page/global/bc-policy/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Branded Content Policy <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                . You must never use RemixLab to automate spam, mislead viewers, or post content without explicit user confirmation.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                4. Third-Party APIs &amp; Availability
              </h2>
              <p>
                Social account linking and direct publishing depend on third-party APIs (TikTok, Instagram, Pinterest, and X). Platform limits—such as private draft restrictions on unaudited apps, maximum video duration, supported codecs, or processing delays—are controlled by each provider.
              </p>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                5. Service Provided As-Is
              </h2>
              <p>
                RemixLab is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or fitness for a particular purpose. We may update these terms as features or third-party integration policies change.
              </p>
            </section>
          </article>
        )}
      </div>
    </main>
  );
}
