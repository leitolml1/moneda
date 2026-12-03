import { Radar } from 'lucide-react';
import type { Route } from '../../hooks/useHashRoute.js';
import { useI18n } from '../../i18n/I18nProvider.js';

export function ViewTabs({ route }: { route: Route }) {
  const { t } = useI18n();

  const tabs: { route: Route; label: string }[] = [
    { route: 'overview', label: t('tabs.overview') },
    { route: 'scanner', label: t('tabs.scanner') },
    { route: 'opportunities', label: t('tabs.opportunities') },
    { route: 'ai-analyst', label: t('tabs.aiAnalyst') },
    { route: 'paper-trading', label: t('tabs.paperTrading') },
  ];

  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-gutter-md overflow-x-auto border-b border-border bg-canvas px-gutter-md">
      <div className="flex shrink-0 items-center gap-gutter-md">
        {tabs.map((tab) => {
          const active = route === tab.route;
          return (
            <a
              key={tab.route}
              href={`#${tab.route}`}
              className={`font-mono text-mono-xs transition-state ${
                active
                  ? 'inline-flex items-center gap-1.5 rounded-xs border border-border bg-surface-elevated px-gutter-sm py-1 text-on-surface'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              {active ? <Radar className="h-3 w-3 text-primary" aria-hidden="true" /> : null}
              {tab.label}
            </a>
          );
        })}
      </div>
      <div className="flex shrink-0 items-center gap-gutter-sm">
        <span className="font-label text-label-sm uppercase text-primary">{t('tabs.radar')}</span>
        <span className="font-body text-body-sm text-on-surface">{t('tabs.marketSweep')}</span>
      </div>
    </div>
  );
}
