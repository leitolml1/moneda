import { ArrowDown, ArrowUp, Search, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { navigate } from '../../hooks/useHashRoute.js';
import { useAssets } from '../../api/queries.js';
import type { MarketAsset } from '../../api/types.js';
import { Button } from '../ui/button.js';
import { Badge } from '../ui/badge.js';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { formatCompactUsd, formatNumber, formatPrice, toneForChange } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

type SortKey = 'rank' | 'symbol' | 'price' | 'percentChange24h' | 'percentChange7d' | 'volume24h' | 'marketCap';

interface ScannerViewProps {
  onSelectSymbol: (symbol: string) => void;
}

export function ScannerView({ onSelectSymbol }: ScannerViewProps) {
  const { t } = useI18n();
  const { data, error, isLoading, refetch } = useAssets(100);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('marketCap');
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc');

  const columns: { key: SortKey; label: string; align?: 'right' }[] = [
    { key: 'rank', label: '#' },
    { key: 'symbol', label: t('scanner.asset') },
    { key: 'price', label: t('scanner.price'), align: 'right' },
    { key: 'percentChange24h', label: '24H', align: 'right' },
    { key: 'percentChange7d', label: '7D', align: 'right' },
    { key: 'volume24h', label: t('scanner.vol24h'), align: 'right' },
    { key: 'marketCap', label: t('scanner.marketCap'), align: 'right' },
  ];

  const rows = useMemo(() => {
    const normalized = query.trim().toUpperCase();
    const filtered = (data?.data ?? []).filter(
      (asset) => !normalized || asset.symbol.includes(normalized) || asset.name.toUpperCase().includes(normalized),
    );
    return [...filtered].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      let result: number;
      if (typeof left === 'string' || typeof right === 'string') {
        result = String(left ?? '').localeCompare(String(right ?? ''));
      } else {
        result = (left ?? -Infinity) - (right ?? -Infinity);
      }
      return direction === 'asc' ? result : -result;
    });
  }, [data, direction, query, sortKey]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setDirection(key === 'symbol' ? 'asc' : 'desc');
    }
  };

  if (error) {
    return <div className="p-gutter-md"><ErrorState error={error} onRetry={() => void refetch()} /></div>;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-sm p-gutter-md">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4 px-6">
          <div>
            <CardTitle className="text-sm font-semibold tracking-tight">{t('scanner.title')}</CardTitle>
            <p className="font-mono text-mono-xs text-text-muted">{t('scanner.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isLoading} aria-label={t('common.retry')}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <div className="flex items-center gap-2 rounded-xs border border-border bg-transparent px-2 py-1">
              <Search className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('scanner.filterPlaceholder')}
                className="w-40 bg-transparent font-mono text-mono-xs text-on-surface outline-none placeholder:text-text-muted"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-auto">
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full border-collapse font-mono text-mono-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-surface-elevated">
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={`border-b border-border px-4 py-3 font-label text-xs uppercase text-text-muted ${
                        column.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="flex items-center gap-1 text-text-muted hover:text-on-surface transition-state"
                      >
                        {column.label}
                        {sortKey === column.key ? (
                          direction === 'asc' ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                        ) : null}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((asset) => (
                  <ScannerRow key={asset.symbol} asset={asset} onSelect={onSelectSymbol} inspectLabel={t('scanner.inspect', { symbol: asset.symbol })} />
                ))}
              </tbody>
            </table>
            {rows.length === 0 ? (
              <div className="p-8 text-center font-mono text-xs text-text-muted">{t('scanner.noMatching')}</div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ScannerRow({ asset, onSelect, inspectLabel }: { asset: MarketAsset; onSelect: (symbol: string) => void; inspectLabel: string }) {
  const tone24 = toneForChange(asset.percentChange24h);
  const tone7 = toneForChange(asset.percentChange7d);
  const toneClass = (tone: ReturnType<typeof toneForChange>) =>
    tone === 'positive' ? 'text-positive' : tone === 'negative' ? 'text-negative-text' : 'text-text-secondary';

  const changeBadge = (tone: ReturnType<typeof toneForChange>, value: number | null) => {
    if (value === null) return <Badge variant="secondary">—</Badge>;
    const strValue = String(value);
    const sign = strValue.startsWith('-') ? '' : '+';
    const variant = tone === 'positive' ? 'default' : tone === 'negative' ? 'destructive' : 'secondary';
    return <Badge variant={variant}>{sign}{strValue}</Badge>;
  };

  return (
    <tr
      tabIndex={0}
      aria-label={inspectLabel}
      className="cursor-pointer border-b border-border/60 transition-state hover:bg-surface-elevated"
      onClick={() => {
        onSelect(asset.symbol);
        navigate('overview');
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(asset.symbol);
          navigate('overview');
        }
      }}
    >
      <td className="px-4 py-3 text-text-muted">{formatNumber(asset.rank)}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-on-surface">{asset.symbol}</span>
          <span className="ml-1 text-text-muted">{asset.name}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-right text-on-surface">{formatPrice(asset.price)}</td>
      <td className={`px-4 py-3 text-right ${toneClass(tone24)}`}>{changeBadge(tone24, asset.percentChange24h)}</td>
      <td className={`px-4 py-3 text-right ${toneClass(tone7)}`}>{changeBadge(tone7, asset.percentChange7d)}</td>
      <td className="px-4 py-3 text-right text-on-surface">{formatCompactUsd(asset.volume24h)}</td>
      <td className="px-4 py-3 text-right text-on-surface">{formatCompactUsd(asset.marketCap)}</td>
    </tr>
  );
}
