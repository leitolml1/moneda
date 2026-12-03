import type { MarketAsset } from '../../api/types.js';
import { deriveRiskMap } from '../../lib/derived.js';
import { formatCompactUsd } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

export function RiskMap({ assets }: { assets: MarketAsset[] }) {
  const { t } = useI18n();
  const rows = deriveRiskMap(assets);

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between">
        <span className="font-title text-title-sm text-on-surface">{t('riskMap.title')}</span>
        <span className="rounded-xs bg-surface-elevated px-1 font-mono text-mono-xs text-warning">{t('riskMap.derived')}</span>
      </div>
      <div className="flex flex-col gap-2 font-mono text-mono-xs tabular-nums">
        {rows.map((row) => (
          <div key={row.symbol} className="flex items-center gap-2">
            <span className="w-8 text-text-secondary">{row.symbol}</span>
            <div className="flex h-2.5 flex-1 overflow-hidden rounded-xs bg-negative-tint">
              <div className="h-full bg-positive" style={{ width: `${row.longPct}%` }} />
              <div className="h-full bg-negative" style={{ width: `${100 - row.longPct}%` }} />
            </div>
            <span className="w-14 text-right text-on-surface">{formatCompactUsd(row.volumeUsd)}</span>
          </div>
        ))}
        {rows.length === 0 ? (
          <span className="font-mono text-mono-xs text-text-secondary">{t('riskMap.noData')}</span>
        ) : null}
      </div>
    </div>
  );
}
