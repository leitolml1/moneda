import { LayoutGrid, PanelRight, RefreshCw, Search } from 'lucide-react';
import type { Clocks } from '../../hooks/useClocks.js';
import { useI18n } from '../../i18n/I18nProvider.js';
import { LanguageSwitcher } from '../../i18n/LanguageSwitcher.js';
import { NotificationBell } from './NotificationBell.js';

interface TopBarProps {
  clocks: Clocks;
  onOpenCommand: () => void;
  onTogglePanel: () => void;
  onSync: () => void;
  syncing: boolean;
  panelOpen: boolean;
}

export function TopBar({
  clocks,
  onOpenCommand,
  onTogglePanel,
  onSync,
  syncing,
  panelOpen,
}: TopBarProps) {
  const { t } = useI18n();

  return (
    <header className="flex h-10 shrink-0 items-center justify-between gap-gutter-md border-b border-border bg-sidebar px-gutter-md">
      <div className="flex items-center gap-gutter-md font-mono text-mono-xs tabular-nums">
        <span className="text-on-surface">
          <span className="text-text-secondary">{t('topbar.local')} </span>
          {clocks.local}
        </span>
        <span className="hidden text-text-secondary md:inline">
          NYC <span className="text-on-surface">{clocks.nyc}</span>
        </span>
        <span className="hidden text-text-secondary lg:inline">
          LON <span className="text-on-surface">{clocks.lon}</span>
        </span>
        <span className="hidden text-text-secondary xl:inline">
          TYO <span className="text-on-surface">{clocks.tyo}</span>
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenCommand}
        className="hidden w-72 items-center justify-between gap-gutter-md rounded-xs border border-border bg-surface px-gutter-md py-1 text-text-secondary transition-state hover:border-primary sm:flex lg:w-96"
        aria-label={t('topbar.openCommandSearch')}
      >
        <span className="flex min-w-0 items-center gap-gutter-sm">
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate font-body text-body-sm">{t('topbar.searchPlaceholder')}</span>
        </span>
        <kbd className="shrink-0 rounded-xs border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-mono-xs">
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-gutter-xs">
        <LanguageSwitcher />
        <button
          type="button"
          aria-label={t('topbar.toggleCompactGrid')}
          className="inline-flex h-7 w-7 items-center justify-center rounded-xs border border-border bg-surface text-text-secondary transition-state hover:text-on-surface"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onTogglePanel}
          aria-label={t('topbar.toggleDrillInPanel')}
          aria-pressed={panelOpen}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-xs border transition-state ${
            panelOpen
              ? 'border-primary bg-primary-tint text-on-primary-container'
              : 'border-border bg-surface text-text-secondary hover:text-on-surface'
          }`}
        >
          <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onSync}
          aria-label={t('topbar.syncFeed')}
          className="inline-flex h-7 w-7 items-center justify-center rounded-xs border border-border bg-surface text-text-secondary transition-state hover:text-on-surface"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
        <NotificationBell />
      </div>
    </header>
  );
}
