import type { MarketAsset, QuantitativeOpportunity } from '../../api/types.js';
import { matchesFilter, type FilterId } from '../../lib/categories.js';
import { pickHeatmapAssets } from '../../lib/derived.js';
import { formatPct, formatPrice, toneForChange } from '../../lib/format.js';
import { navigate } from '../../hooks/useHashRoute.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface HeatmapProps {
  assets: MarketAsset[];
  opportunities: QuantitativeOpportunity[];
  filter: FilterId;
  selectedSymbol: string | null;
  onSelect: (symbol: string) => void;
}

type TileSize = 'hero' | 'medium' | 'small';

function Tile({
  asset,
  size,
  selected,
  opportunity,
  onSelect,
}: {
  asset: MarketAsset;
  size: TileSize;
  selected: boolean;
  opportunity: boolean;
  onSelect: (symbol: string) => void;
}) {
  const change = asset.percentChange24h;
  const tone = toneForChange(change);
  const positive = tone === 'positive';
  const tint = positive ? 'bg-positive-tint' : tone === 'negative' ? 'bg-negative-tint' : 'bg-surface';
  const changeClass = positive ? 'text-positive' : tone === 'negative' ? 'text-negative-text' : 'text-text-secondary';
  const hero = size === 'hero';
  const medium = size === 'medium';

  const iconUrl = asset.cmcId
    ? `https://s2.coinmarketcap.com/static/img/coins/64x64/${asset.cmcId}.png`
    : null;

  return (
    <button
      type="button"
      data-heatmap-symbol={asset.symbol}
      onClick={() => onSelect(asset.symbol)}
      onDoubleClick={() => {
        onSelect(asset.symbol);
        navigate('ai-analyst');
      }}
      aria-pressed={selected}
      className={`${tint} flex flex-col justify-between rounded-xs p-gutter-sm text-left transition-state hover:border-primary ${
        hero ? 'min-h-40 p-gutter-md lg:col-span-4' : medium ? 'min-h-20' : 'min-h-16'
      } ${selected ? 'border-2 border-primary' : 'border border-border'}`}
    >
      <div className="flex items-center gap-gutter-xs mb-gutter-xs">
        {iconUrl ? (
          <img
            src={iconUrl}
            alt={asset.symbol}
            width={hero ? 32 : medium ? 24 : 18}
            height={hero ? 32 : medium ? 24 : 18}
            className="rounded-sm"
            decoding="async"
          />
        ) : null}
        <div className={hero ? 'font-headline text-headline-lg text-on-surface' : 'font-title text-title-sm text-on-surface'}>
          {asset.symbol}
        </div>
      </div>
      {hero || medium ? (
        <div className="truncate font-mono text-mono-xs text-text-secondary">{asset.name}</div>
      ) : null}
      <div className={`flex items-baseline justify-between gap-2 ${hero ? '' : 'mt-2'}`}>
        {hero ? (
          <span className="font-mono text-mono-xs tabular-nums text-text-secondary">{formatPrice(asset.price)}</span>
        ) : null}
        {opportunity ? (
          <span className="rounded-xs border border-ai-accent/50 px-1 font-mono text-mono-xs text-ai-accent">
            OPP
          </span>
        ) : null}
        <span
          className={`self-end font-mono tabular-nums ${changeClass} ${
            hero ? 'text-metric-lg' : 'text-metric-sm'
          }`}
        >
          {formatPct(change, false)}
        </span>
      </div>
    </button>
  );
}

export function Heatmap({ assets, opportunities, filter, selectedSymbol, onSelect }: HeatmapProps) {
  const { t } = useI18n();
  const visible = pickHeatmapAssets(assets)
    .filter((asset) => matchesFilter(asset, filter, opportunities));

  if (visible.length === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-xs border border-border bg-surface font-mono text-mono-xs text-text-secondary">
        {t('overview.noAssetsFilter')}
      </div>
    );
  }

  const heroes = visible.slice(0, 2);
  const medium = visible.slice(2, 8);
  const small = visible.slice(8);
  const isOpportunity = (symbol: string) =>
    opportunities.some(
      (item) => item.symbol.toUpperCase() === symbol.toUpperCase() && item.classification !== 'DISCARDED',
    );

  return (
    <div className="flex flex-col gap-gutter-xs">
      {heroes.length || medium.length ? (
        <div className="grid grid-cols-1 gap-gutter-xs lg:grid-cols-12">
          {heroes.map((asset) => (
            <Tile
              key={asset.symbol}
              asset={asset}
              size="hero"
              selected={selectedSymbol === asset.symbol}
              opportunity={isOpportunity(asset.symbol)}
              onSelect={onSelect}
            />
          ))}
          {medium.length ? (
            <div className="grid grid-cols-2 gap-gutter-xs sm:grid-cols-3 lg:col-span-4">
              {medium.map((asset) => (
                <Tile
                  key={asset.symbol}
                  asset={asset}
                  size="medium"
                  selected={selectedSymbol === asset.symbol}
                  opportunity={isOpportunity(asset.symbol)}
                  onSelect={onSelect}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {small.length ? (
        <div className="grid grid-cols-2 gap-gutter-xs sm:grid-cols-4 lg:grid-cols-8">
          {small.map((asset) => (
            <Tile
              key={asset.symbol}
              asset={asset}
              size="small"
              selected={selectedSymbol === asset.symbol}
              opportunity={isOpportunity(asset.symbol)}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
