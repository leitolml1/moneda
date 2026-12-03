import type { AssetChange } from '../../api/types.js';
import { formatPct, formatPrice, toneForChange } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface TopMoversProps {
  gainers: AssetChange[];
  losers: AssetChange[];
  onSelect: (symbol: string) => void;
}

function MiniBars({ positive, count }: { positive: boolean; count: number }) {
  const heights = [6, 8, 10, 12];
  return (
    <span className="inline-flex h-3 items-end gap-0.5" aria-hidden="true">
      {heights.map((height, index) => (
        <span
          key={height}
          className={`w-1 rounded-xs ${positive && index < count ? 'bg-positive' : !positive && index < count ? 'bg-negative' : 'bg-surface-elevated'}`}
          style={{ height: `${positive ? height : heights[heights.length - 1 - index]}px` }}
        />
      ))}
    </span>
  );
}

function MoverRow({
  asset,
  positive,
  strength,
  onSelect,
}: {
  asset: AssetChange;
  positive: boolean;
  strength: number;
  onSelect: (symbol: string) => void;
}) {
  const value = asset.percentChange24h;
  const tone = toneForChange(value);
  const valueClass =
    tone === 'positive' ? 'text-positive' : tone === 'negative' ? 'text-negative-text' : 'text-text-secondary';
  return (
    <button
      type="button"
      onClick={() => onSelect(asset.symbol)}
      className="flex items-center justify-between rounded-xs px-1 py-1 text-left transition-state hover:bg-surface"
    >
      <span className="flex items-center gap-2">
        <MiniBars positive={positive} count={strength} />
        <span className="font-mono text-mono-xs text-on-surface">
          {asset.symbol} <span className="text-text-secondary">{formatPrice(asset.price)}</span>
        </span>
      </span>
      <span className={`font-mono text-mono-xs tabular-nums ${valueClass}`}>{formatPct(value, false)}</span>
    </button>
  );
}

export function TopMovers({ gainers, losers, onSelect }: TopMoversProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
      <div className="flex items-center justify-between">
        <span className="font-title text-title-sm text-on-surface">{t('movers.title')}</span>
        <span className="font-mono text-mono-xs text-text-secondary">24H</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-label text-label-sm uppercase text-positive">{t('movers.gainers')}</span>
        {gainers.slice(0, 3).map((asset, index) => (
          <MoverRow key={asset.symbol} asset={asset} positive strength={4 - index} onSelect={onSelect} />
        ))}
      </div>

      <div className="flex flex-col gap-1.5 pt-1">
        <span className="font-label text-label-sm uppercase text-negative-text">{t('movers.losers')}</span>
        {losers.slice(0, 3).map((asset, index) => (
          <MoverRow key={asset.symbol} asset={asset} positive={false} strength={4 - index} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}
