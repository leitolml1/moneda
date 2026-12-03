import { Search } from 'lucide-react';
import type { RefObject } from 'react';
import type { MarketAsset } from '../../api/types.js';
import { formatPct, toneForChange } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface CommandPaletteProps {
  open: boolean;
  query: string;
  onQuery: (query: string) => void;
  onClose: () => void;
  assets: MarketAsset[];
  onSelect: (symbol: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

export function CommandPalette({
  open,
  query,
  onQuery,
  onClose,
  assets,
  onSelect,
  inputRef,
}: CommandPaletteProps) {
  const { t } = useI18n();
  if (!open) return null;

  const normalized = query.trim().toUpperCase();
  const results = assets
    .filter(
      (asset) =>
        !normalized ||
        asset.symbol.toUpperCase().includes(normalized) ||
        asset.name.toUpperCase().includes(normalized),
    )
    .slice(0, 8);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/80 px-gutter-lg pt-24"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('cmd.searchLabel')}
        className="flex w-full max-w-lg flex-col gap-gutter-sm rounded border border-border bg-surface p-gutter-md"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-gutter-sm border-b border-border pb-gutter-sm">
          <Search className="h-4 w-4 text-primary" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={t('cmd.placeholder')}
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface outline-none placeholder:text-text-secondary focus:ring-0"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-xs border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-mono-xs text-text-secondary hover:text-on-surface"
          >
            ESC
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {results.map((asset) => {
            const tone = toneForChange(asset.percentChange24h);
            return (
              <button
                key={asset.symbol}
                type="button"
                onClick={() => onSelect(asset.symbol)}
                className="flex items-center justify-between rounded-sm px-gutter-sm py-gutter-sm text-left transition-state hover:bg-surface-elevated"
              >
                <span className="font-body text-body-sm text-on-surface">
                  {asset.symbol} — {asset.name}
                </span>
                <span
                  className={`font-mono text-mono-xs ${
                    tone === 'positive' ? 'text-positive' : tone === 'negative' ? 'text-negative-text' : 'text-text-secondary'
                  }`}
                >
                  {formatPct(asset.percentChange24h, false)}
                </span>
              </button>
            );
          })}
          {results.length === 0 ? (
            <span className="px-gutter-sm py-gutter-sm font-mono text-mono-xs text-text-secondary">
              {t('cmd.noMatching')}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
