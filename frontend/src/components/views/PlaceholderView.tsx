import { Construction, ExternalLink } from 'lucide-react';
import type { Route } from '../../hooks/useHashRoute.js';
import { useI18n } from '../../i18n/I18nProvider.js';

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

export function PlaceholderView({ route }: { route: Route }) {
  const { t } = useI18n();
  const contentByRoute: Record<string, { title: string; detail: string }> = {
    watchlist: { title: t('placeholder.watchlistTitle'), detail: t('placeholder.watchlistDetail') },
    'paper-trading': { title: t('placeholder.paperTitle'), detail: t('placeholder.paperDetail') },
    performance: { title: t('placeholder.performanceTitle'), detail: t('placeholder.performanceDetail') },
    settings: { title: t('placeholder.settingsTitle'), detail: t('placeholder.settingsDetail') },
  };

  const content = contentByRoute[route] ?? {
    title: t('placeholder.comingSoon'),
    detail: t('placeholder.notAvailable'),
  };

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-gutter-md">
      <div className="flex max-w-md flex-col items-center gap-gutter-sm rounded-lg border border-border bg-surface p-gutter-xl text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xs border border-warning/50 bg-warning-tint">
          <Construction className="h-5 w-5 text-warning" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-md text-on-surface">{content.title}</h1>
        <p className="font-body text-body-sm text-text-secondary">{content.detail}</p>
        <a
          href={`${API_URL}/docs`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-xs border border-border bg-surface-elevated px-gutter-sm py-1 font-mono text-mono-xs text-on-surface transition-state hover:border-primary"
        >
          {t('placeholder.viewApi')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
