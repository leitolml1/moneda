import { AlertTriangle, RotateCw } from 'lucide-react';
import { ApiError } from '../../api/client.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({ error, onRetry, compact = false }: ErrorStateProps) {
  const { t } = useI18n();
  const apiError = error instanceof ApiError ? error : null;
  const code = apiError?.body.code ?? t('common.error').toUpperCase();
  const message = apiError?.body.message ?? (error instanceof Error ? error.message : 'Unexpected error');

  return (
    <div
      role="alert"
      className={`rounded-xs border border-negative/40 bg-negative-tint text-on-surface ${compact ? 'p-gutter-sm' : 'p-gutter-md'}`}
    >
      <div className="flex items-start gap-gutter-sm">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-negative-text" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="font-mono text-mono-xs uppercase tracking-wider text-negative-text">{code}</div>
          <p className="mt-1 font-body text-body-sm text-on-surface">{message}</p>
          {apiError?.body.requestId ? (
            <p className="mt-1 font-mono text-mono-xs text-text-secondary">
              request {apiError.body.requestId}
            </p>
          ) : null}
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1 rounded-xs border border-border bg-surface px-gutter-sm py-1 font-mono text-mono-xs text-on-surface transition-state hover:border-primary"
          >
            <RotateCw className="h-3 w-3" aria-hidden="true" />
            {t('common.retry')}
          </button>
        ) : null}
      </div>
    </div>
  );
}
