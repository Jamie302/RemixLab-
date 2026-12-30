import { BookOpen, Download, FileText, RotateCcw, Shield, Store } from 'lucide-react';

interface FooterProps {
  parentalEnabled: boolean;
  onOpenWiki: () => void;
  onOpenInstall: () => void;
  onOpenStoreListing: () => void;
  onOpenSettings: () => void;
  onOpenReset: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

export function Footer({
  parentalEnabled,
  onOpenWiki,
  onOpenInstall,
  onOpenStoreListing,
  onOpenSettings,
  onOpenReset,
  onOpenPrivacy,
  onOpenTerms,
}: FooterProps) {
  return (
    <footer
      className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t px-4 py-1.5 text-[11px] mood-transition"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold whitespace-nowrap shrink-0" style={{ color: 'var(--text-muted)' }}>
          RemixLab
        </span>

        <a
          href="/wiki"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onOpenWiki();
          }}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Wiki</span>
        </a>

        <button
          type="button"
          onClick={onOpenInstall}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Install</span>
        </button>

        <button
          type="button"
          onClick={onOpenStoreListing}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Store Listings for Google Play</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <a
          href="/privacy"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onOpenPrivacy();
          }}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Privacy Policy</span>
        </a>

        <a
          href="/terms"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onOpenTerms();
          }}
          className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          Terms of Service
        </a>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
          style={{ color: parentalEnabled ? 'var(--accent)' : 'var(--text-secondary)' }}
        >
          <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{parentalEnabled ? 'Settings & Parental Controls (On)' : 'Settings & Parental Controls'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenReset}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-rose-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-sm"
        >
          <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Reset Studio Data</span>
        </button>
      </div>
    </footer>
  );
}
