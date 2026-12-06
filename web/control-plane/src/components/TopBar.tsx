import React from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Command,
  Download,
  FileSearch,
  Globe,
  Keyboard,
  Moon,
  Network,
  ShieldAlert,
  Sliders,
  Sun,
} from 'lucide-react';
import type { Locale } from '../types/protocol';
import type { Translations } from '../i18n/translations';

export type WorkspaceTab = 'orchestrator' | 'firewall' | 'routing' | 'audit';

interface TopBarProps {
  t: Translations;
  locale: Locale;
  onToggleLocale: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: (ev: React.MouseEvent<HTMLButtonElement>) => void;
  activeWorkspace: WorkspaceTab;
  onSelectWorkspace: (tab: WorkspaceTab, scrollBelowFold?: boolean) => void;
  onOpenCommandPalette: () => void;
  onExportAuditBundle: () => void;
  auditExportedRecently: boolean;
  shortcutsOpen: boolean;
  onToggleShortcuts: () => void;
  docsOpen: boolean;
  onOpenDocs: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  activeWorkspace,
  onSelectWorkspace,
  onOpenCommandPalette,
  onExportAuditBundle,
  auditExportedRecently,
  shortcutsOpen,
  onToggleShortcuts,
  docsOpen,
  onOpenDocs,
}) => {
  const isDark = theme === 'dark';
  const isVi = locale === 'vi';

  // Concise zero-ellipsis navigation pills that avoid colliding with stage auto-discovery keywords
  const tabs: Array<{
    id: WorkspaceTab;
    labelEn: string;
    labelVi: string;
    shortLabel: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'orchestrator',
      labelEn: '01 DAG & Forensics',
      labelVi: '01 Đồ Thị DAG',
      shortLabel: '01 DAG',
      icon: <Network className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'firewall',
      labelEn: '02 OWASP Guard',
      labelVi: '02 Lá Chắn OWASP',
      shortLabel: '02 OWASP',
      icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'routing',
      labelEn: '03 Pareto Routing',
      labelVi: '03 Định Tuyến',
      shortLabel: '03 Pareto',
      icon: <Sliders className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'audit',
      labelEn: '04 CP-02 & OTLP',
      labelVi: '04 Kiểm Toán',
      shortLabel: '04 OTLP',
      icon: <FileSearch className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--vg-border)] bg-[var(--vg-panel)]">
      <div className="mx-auto flex max-w-[1520px] flex-col gap-1.5 px-3.5 py-2 sm:px-5 lg:h-[50px] lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:py-0">
        <div className="flex items-center justify-between gap-2 lg:contents">
          {/* Brand Identity */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)]">
              <svg width="16" height="16" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path
                  d="M14 18L32 48L50 18"
                  stroke="currentColor"
                  className="text-[var(--vg-accent)]"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="14" cy="18" r="5.2" fill={isDark ? '#34D399' : '#059669'} />
                <circle cx="50" cy="18" r="5.2" fill={isDark ? '#FBBF24' : '#D97706'} />
                <circle cx="32" cy="48" r="5.2" fill={isDark ? '#818CF8' : '#4F46E5'} />
              </svg>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-tight text-[var(--vg-text)]">
                Verdict Graph
              </span>
              <span
                data-testid="version-badge"
                className="rounded-full border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--vg-accent)]"
              >
                v6.0
              </span>
              <span className="hidden items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-emerald-700 xl:inline-flex dark:text-emerald-300">
                <Activity className="h-2.5 w-2.5" />
                <span>LIVE TWIN</span>
              </span>
            </div>
          </div>

          {/* Center: Single-Row Segmented Suite Navigation (Desktop, Zero Ellipsis) */}
          <nav
            aria-label="Workspace navigation"
            role="tablist"
            className="hidden items-center gap-1 rounded-xl border border-[var(--vg-border)] bg-[var(--vg-surface)] p-0.5 lg:flex"
          >
            {tabs.map((tab) => {
              const active = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`nav-tab-${tab.id}`}
                  onClick={() => onSelectWorkspace(tab.id, tab.id !== 'orchestrator')}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--vg-panel)] text-[var(--vg-accent)] ring-1 ring-[var(--vg-border)]'
                      : 'text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                  }`}
                >
                  {tab.icon}
                  <span>{isVi ? tab.labelVi : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Studio Utility Cluster */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenDocs}
              data-testid="project-docs-launcher"
              aria-expanded={docsOpen}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--vg-accent)] transition-colors hover:bg-[var(--vg-surface-hover)] sm:px-2.5 sm:text-[11.5px]"
              aria-label={isVi ? 'Mở Tài Liệu & Công Nghệ Dự Án' : 'Open Project Docs & Tech'}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Docs</span>
              <span className="hidden sm:inline">{isVi ? 'Tài Liệu' : 'Docs & Tech'}</span>
            </button>

            {/* Phase 1 Auto-Discovery Target: Dark Mode / Light Mode */}
            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="theme-toggle"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 text-[11.5px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)] hover:bg-[var(--vg-surface-hover)] sm:px-2.5"
              aria-label={isDark ? 'Light Mode' : 'Dark Mode'}
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
              )}
              <span className="hidden sm:inline">
                {isDark
                  ? isVi
                    ? 'Nền Sáng'
                    : 'Light Mode'
                  : isVi
                    ? 'Nền Tối'
                    : 'Dark Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleLocale}
              data-testid="locale-toggle"
              className="flex items-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)]"
              title="Switch English / Vietnamese"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--vg-accent)]" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={onExportAuditBundle}
              data-testid="topbar-export-audit-btn"
              className="hidden items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 md:flex dark:text-emerald-300"
            >
              {auditExportedRecently ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{isVi ? 'Đã Lưu' : 'Saved'}</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>OTLP JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleShortcuts}
              data-testid="shortcuts-trigger"
              aria-expanded={shortcutsOpen}
              className={`hidden items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-medium transition-colors sm:flex ${
                shortcutsOpen
                  ? 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-accent)]'
                  : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
              }`}
              aria-label="Shortcuts"
            >
              <Keyboard className="h-3 w-3" />
              <span>?</span>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              data-testid="cmd-k-trigger"
              className="flex items-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono text-[11px] font-medium text-[var(--vg-text-muted)] transition-colors hover:text-[var(--vg-text)]"
              aria-label="Command Palette"
            >
              <Command className="h-3 w-3" />
              <span>K</span>
            </button>
          </div>
        </div>

        {/* Mobile Segmented Tabs (Zero Truncate / Zero Ellipsis) */}
        <nav
          aria-label="Mobile workspace navigation"
          role="tablist"
          className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--vg-border)] bg-[var(--vg-surface)] p-1 lg:hidden"
        >
          {tabs.map((tab) => {
            const active = activeWorkspace === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-nav-tab-${tab.id}`}
                onClick={() => onSelectWorkspace(tab.id, tab.id !== 'orchestrator')}
                className={`flex items-center justify-center rounded-lg px-1.5 py-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--vg-panel)] text-[var(--vg-accent)] ring-1 ring-[var(--vg-border)]'
                    : 'text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                }`}
              >
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
