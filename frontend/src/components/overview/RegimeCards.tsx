import type { ReactNode } from 'react';
import type { MarketOverview, QuantitativeOpportunity } from '../../api/types.js';
import {
  deriveAgentSignals,
  deriveDominance,
  deriveRegime,
  deriveSentiment,
  type Tone,
} from '../../lib/derived.js';
import { formatCompactUsd, formatNumber, formatPct } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

interface RegimeCardsProps {
  overview: MarketOverview;
  opportunities: QuantitativeOpportunity[];
}

const TONE_TEXT: Record<Tone, string> = {
  positive: 'text-positive',
  negative: 'text-negative-text',
  warning: 'text-warning',
};

const TONE_BORDER: Record<Tone, string> = {
  positive: 'border-positive',
  negative: 'border-negative',
  warning: 'border-warning',
};

function CardShell({
  label,
  badge,
  children,
}: {
  label: string;
  badge: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-1.5 rounded-sm border border-border bg-surface p-gutter-sm">
      <div className="flex items-center justify-between gap-1">
        <span className="font-label text-label-sm uppercase text-text-secondary">{label}</span>
        <span className="rounded-xs bg-surface-elevated px-1 font-mono text-mono-xs text-warning">
          {badge}
        </span>
      </div>
      {children}
    </div>
  );
}

export function RegimeCards({ overview, opportunities }: RegimeCardsProps) {
  const { t } = useI18n();
  const regime = deriveRegime(overview.breadth);
  const sentiment = deriveSentiment(overview.breadth);
  const dominance = deriveDominance(overview.global);
  const signals = deriveAgentSignals(opportunities);
  const advance = overview.breadth.advancePct;

  const regimeLabel = regime.label === 'RISK-ON' ? t('regime.riskOn') : regime.label === 'RISK-OFF' ? t('regime.riskOff') : t('regime.neutral');
  const sentimentLabelMap: Record<string, string> = {
    'Extreme Fear': t('regime.extremeFear'),
    'Fear': t('regime.fear'),
    'Neutral': t('regime.neutral'),
    'Greed': t('regime.greed'),
    'Extreme Greed': t('regime.extremeGreed'),
  };
  const sentimentLabel = sentimentLabelMap[sentiment.label] ?? sentiment.label;

  return (
    <section className="flex flex-col gap-gutter-sm border-b border-border bg-canvas px-gutter-md py-gutter-sm" aria-label={t('regime.sectionLabel')}>
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-sm uppercase tracking-wider text-text-secondary">
            {t('regime.sectionLabel')}
          </span>
          <span className="rounded-xs border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-mono-xs text-warning">
            {t('regime.derivedReal')}
          </span>
        </div>
        <span className="hidden font-mono text-mono-xs text-text-secondary sm:inline">
          {t('regime.baskets')}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2 lg:grid-cols-5">
        <CardShell label={t('regime.marketRegime')} badge={t('regime.derived')}>
          <div className={`font-headline text-headline-md ${TONE_TEXT[regime.tone]}`}>{regimeLabel}</div>
          <div className="font-mono text-mono-xs tabular-nums text-text-secondary">{regime.detail}</div>
        </CardShell>

        <CardShell label={t('regime.breadthSentiment')} badge={t('regime.derived')}>
          <div className="flex items-center gap-gutter-sm">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${TONE_BORDER[sentiment.tone]}`}>
              <span className="font-mono text-metric-sm tabular-nums">{sentiment.value}</span>
            </div>
            <div className="min-w-0">
              <div className={`font-title text-title-sm ${TONE_TEXT[sentiment.tone]}`}>{sentimentLabel}</div>
              <div className="font-mono text-mono-xs tabular-nums text-text-secondary">
                {t('regime.breadthProxy')} • {formatPct(overview.breadth.medianChange24h, false)} {t('regime.median')}
              </div>
            </div>
          </div>
        </CardShell>

        <CardShell label={t('regime.cryptoDominance')} badge="CMC">
          <div className="flex flex-col gap-1 font-mono text-mono-xs tabular-nums">
            {dominance.map((row) => (
              <div key={row.symbol} className="flex items-center gap-2">
                <span className="w-7 text-text-secondary">{row.symbol}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-xs bg-surface-elevated">
                  <div className={`h-full ${row.color}`} style={{ width: row.width }} />
                </div>
                <span className="w-12 text-right text-on-surface">{row.value.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </CardShell>

        <CardShell label={t('regime.breadth24h')} badge={t('regime.derived')}>
          <div className="font-mono text-metric-md text-on-surface tabular-nums">
            {advance.toFixed(0)}% <span className="text-text-secondary">{t('regime.up')}</span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex h-1.5 w-full overflow-hidden rounded-xs bg-negative">
              <div className="h-full bg-positive" style={{ width: `${advance}%` }} />
            </div>
            <div className="font-mono text-mono-xs tabular-nums text-text-secondary">
              {formatNumber(overview.breadth.advancing)} ↑ • {formatNumber(overview.breadth.declining)} ↓ {t('regime.of')}{' '}
              {formatNumber(overview.breadth.scanned)}
            </div>
          </div>
        </CardShell>

        <CardShell label={t('regime.agent24hVol')} badge={t('regime.quant')}>
          <div className="font-mono text-mono-xs tabular-nums text-on-surface">
            {formatCompactUsd(signals.volumeUsd)} <span className="text-positive">{signals.signals} {t('regime.signals')}</span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="h-1.5 w-full overflow-hidden rounded-xs bg-surface-elevated">
              <div
                className="h-full bg-primary"
                style={{ width: `${signals.signals ? Math.round((signals.strong / signals.signals) * 100) : 0}%` }}
              />
            </div>
            <div className="font-mono text-mono-xs tabular-nums text-text-secondary">
              {signals.strong} {t('regime.strongScore')}
            </div>
          </div>
        </CardShell>
      </div>
    </section>
  );
}
