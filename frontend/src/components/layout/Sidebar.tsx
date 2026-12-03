import {
  BarChart3,
  Bookmark,
  CandlestickChart,
  Crosshair,
  Radar,
  ScanSearch,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { Route } from '../../hooks/useHashRoute.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface SidebarProps {
  route: Route;
}

export function Sidebar({ route }: SidebarProps) {
  const { t } = useI18n();

  const nav: { route: Route; label: string; icon: typeof Radar }[] = [
    { route: 'overview', label: t('nav.overview'), icon: Radar },
    { route: 'scanner', label: t('nav.scanner'), icon: ScanSearch },
    { route: 'opportunities', label: t('nav.opportunities'), icon: Crosshair },
    { route: 'ai-analyst', label: t('nav.aiAnalyst'), icon: Sparkles },
    { route: 'watchlist', label: t('nav.watchlist'), icon: Bookmark },
    { route: 'paper-trading', label: t('nav.paperTrading'), icon: CandlestickChart },
    { route: 'performance', label: t('nav.performance'), icon: BarChart3 },
  ];

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-border bg-sidebar lg:w-44 lg:border-b-0 lg:border-r">
      <div>
        <div className="flex items-center gap-gutter-sm border-b border-border px-gutter-md py-gutter-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xs border border-primary bg-primary-tint">
            <span className="font-headline text-title-sm text-primary">C</span>
          </div>
          <div className="min-w-0">
            <div className="truncate font-headline text-label-md uppercase tracking-widest text-on-surface">
              Crypto
            </div>
            <div className="truncate font-mono text-label-sm uppercase tracking-widest text-text-secondary">
              {t('nav.terminal')}
            </div>
          </div>
        </div>

        <nav className="flex flex-row gap-gutter-xs overflow-x-auto p-gutter-sm lg:flex-col" aria-label={t('nav.views')}>
          <div className="hidden px-gutter-sm pb-1 pt-gutter-xs lg:block">
            <span className="font-label text-label-sm uppercase tracking-wider text-text-secondary">{t('nav.views')}</span>
          </div>
          {nav.map(({ route: target, label, icon: Icon }) => {
            const active = route === target;
            return (
              <a
                key={target}
                href={`#${target}`}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-gutter-sm rounded-xs px-gutter-sm py-1.5 transition-state ${
                  active
                    ? 'border border-primary bg-surface-elevated text-on-surface'
                    : 'border border-transparent text-text-secondary hover:bg-surface hover:text-on-surface'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${target === 'ai-analyst' ? 'text-ai-accent' : active ? 'text-primary' : ''}`}
                  aria-hidden="true"
                />
                <span className="font-body text-body-sm">{label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      <div className="hidden flex-col gap-gutter-xs border-t border-border p-gutter-sm lg:flex">
        <a
          href="#settings"
          className={`flex items-center gap-gutter-sm rounded-xs px-gutter-sm py-1.5 transition-state ${
            route === 'settings'
              ? 'bg-surface-elevated text-on-surface'
              : 'text-text-secondary hover:bg-surface hover:text-on-surface'
          }`}
        >
          <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-body text-body-sm">{t('nav.settings')}</span>
        </a>
        <div className="flex items-center gap-gutter-sm px-gutter-xs pt-gutter-xs">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-elevated">
            <span className="font-mono text-mono-xs">CO</span>
          </div>
          <div className="min-w-0">
            <div className="truncate font-title text-title-sm">Crypto Agent</div>
            <div className="truncate font-mono text-mono-xs text-text-secondary">CMC keyless · v0.1</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
