import { Download } from 'lucide-react';
import { WorkspaceTab } from '../types/editor';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenExport: () => void;
}

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'clip', label: 'Clip' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'effects', label: 'Effects' },
  { id: 'merge', label: 'Merge' },
  { id: 'settings', label: 'Settings' },
];

export function TopBar({ activeTab, onSelectTab, onOpenExport }: TopBarProps) {
  return (
    <header
      className="flex h-14 shrink-0 items-center justify-between gap-4 sm:gap-8 border-b px-4 sm:px-6 mood-transition"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Zone 1: Single text element wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('timeline')}
        className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-sm"
        style={{ color: 'var(--text-primary)' }}
      >
        RemixLab
      </button>

      {/* Zone 2: 4 clean single-line navigation tabs */}
      <nav aria-label="Workspace modes" className="flex items-center gap-1 sm:gap-5 overflow-x-auto no-scrollbar">
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="relative px-2.5 sm:px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
              style={{
                color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {tab.label}
              <span
                className="pointer-events-none absolute inset-x-2.5 -bottom-[11px] h-[2px] rounded-full transition-all duration-200"
                style={{
                  backgroundColor: 'var(--accent)',
                  opacity: isActive ? 1 : 0,
                  transform: isActive ? 'scaleX(1)' : 'scaleX(0.4)',
                }}
              />
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer mood-transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--accent)]"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
}
