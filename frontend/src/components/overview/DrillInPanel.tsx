import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.js';
import { Badge } from '../ui/badge.js';
import { CandleChart } from '../ui/candle-chart.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import type { AssetWithChart, QuantitativeOpportunity } from '../../api/types.js';
import { formatPct, formatPrice, toneForChange } from '../../lib/format.js';
import { useAgentChat, type ChatEntry } from '../../hooks/useAgentChat.js';
import { Button } from '../ui/button.js';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.js';

interface DrillInPanelProps {
  symbol: string | null;
  asset?: AssetWithChart;
  opportunity?: QuantitativeOpportunity;
  loading: boolean;
  error?: unknown;
}

function toCandleData(points: Array<{ timestamp: number; price: number; volume?: number; marketCap?: number }>) {
  return points.map((p) => ({
    time: new Date(p.timestamp).toISOString().slice(0, 10),
    open: p.price,
    high: p.price,
    low: p.price,
    close: p.price,
  }));
}

export function DrillInPanel({ symbol, asset, opportunity, loading, error }: DrillInPanelProps) {
  const { t } = useI18n();
  const { messages, pending: chatPending, send: sendChat } = useAgentChat(symbol);

  const [verdictOpen, setVerdictOpen] = useState(false);
  const [verdictPending, setVerdictPending] = useState(false);
  const [verdictError, setVerdictError] = useState<string | null>(null);

  if (!symbol) {
    return (
      <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
        <div className="font-title text-title-sm text-on-surface">{t('drill.assetDrillIn')}</div>
        <div className="flex h-14 items-center justify-center rounded-xs border border-border bg-canvas font-mono text-mono-xs text-text-secondary">
          {t('drill.clickHeatmap')}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="border-b border-border pb-gutter-md">
        <ErrorState error={error} compact />
      </div>
    );
  }

  const change = asset.percentChange24h;
  const tone = toneForChange(change);
  const positive = tone === 'positive';
  const changeClass =
    tone === 'positive' ? 'text-positive' : tone === 'negative' ? 'text-negative-text' : 'text-text-secondary';

  const candleData = asset.chart ? toCandleData(asset.chart.points) : [];

  const sendVerdict = () => {
    const prompt = t('drill.verdictQuestion', {
      symbol: asset.symbol,
      name: asset.name,
      price: asset.price.toFixed(4),
      change24h: asset.percentChange24h ?? 'N/A',
      change7d: asset.percentChange7d ?? 'N/A',
      score: opportunity?.score ?? 'N/A',
      riskLevel: opportunity?.riskLevel ?? 'N/A',
      volume24h: asset.volume24h.toLocaleString(),
      marketCap: asset.marketCap.toLocaleString(),
    });
    setVerdictPending(true);
    setVerdictError(null);
    void sendChat(prompt).then(() => {
      setVerdictPending(false);
      setVerdictOpen(true);
    }).catch((cause) => {
      setVerdictError(cause instanceof Error ? cause.message : String(cause));
      setVerdictPending(false);
    });
  };

  const latestAssistant = [...messages].reverse().find((m: ChatEntry) => m.role === 'assistant' && !m.pending);

  return (
    <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-gutter-sm">
          <span className="font-title text-title-sm text-on-surface">{asset.symbol} • {t('drill.drillIn')}</span>
          <Badge variant={positive ? 'default' : 'destructive'}>
            {asset.chart?.range ?? '1D'}
          </Badge>
        </div>
        <span className="font-mono text-mono-xs text-text-secondary">{asset.name}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-gutter-sm">
          <span className="font-mono text-metric-lg tabular-nums text-on-surface">{formatPrice(asset.price)}</span>
          <span className={`font-mono text-metric-sm tabular-nums ${changeClass}`}>
            {formatPct(change, false)}
          </span>
        </div>
        <span className="font-mono text-mono-xs text-text-secondary">{t('drill.clickHeatmapShort')}</span>
      </div>

      <Card className="h-64">
        <CardHeader className="p-0">
          <CardTitle className="text-xs text-text-muted uppercase tracking-wider">{t('drill.priceChart')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0 h-full">
          {candleData.length > 0 ? (
            <CandleChart data={candleData} />
          ) : (
            <div className="flex h-full items-center justify-center rounded-xs border border-border bg-canvas font-mono text-mono-xs text-text-secondary">
              {t('drill.noChartData')}
            </div>
          )}
        </CardContent>
      </Card>

      {opportunity ? (
        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="rounded-xs border border-border bg-surface p-gutter-sm">
            <div className="font-mono text-metric-lg text-on-surface">{t('drill.score')} {opportunity.score.toFixed(1)}/100</div>
          </div>
          <div className="rounded-xs border border-border bg-surface p-gutter-sm">
            <div className="text-xs text-text-muted uppercase tracking-wider">{t('drill.risk')}</div>
            <div className={`font-mono text-metric-sm ${opportunity.riskLevel === 'LOW' ? 'text-positive' : opportunity.riskLevel === 'MEDIUM' ? 'text-warning' : 'text-negative-text'}`}>
              {opportunity.riskLevel}
            </div>
          </div>
        </div>
      ) : (
        <p className="font-mono text-mono-xs text-text-secondary">
          {t('drill.noQuantSignal')}
        </p>
      )}

      <div className="rounded-xs border border-border bg-surface p-gutter-sm">
        <div className="flex items-center justify-between mb-gutter-sm">
          <span className="font-mono text-mono-xs uppercase text-text-muted">{t('drill.aiVerdict')}</span>
          <Button
            size="sm"
            onClick={sendVerdict}
            disabled={verdictPending || chatPending}
            className={verdictOpen ? 'bg-ai-tint border-ai-accent text-on-ai-tint' : ''}
          >
            {verdictPending ? t('drill.analyzing') : verdictOpen ? t('drill.verdictLoaded') : t('drill.invest')}
          </Button>
        </div>
        {verdictError && (
          <div className="rounded-xs border border-destructive/40 bg-destructive-tint p-gutter-xs font-mono text-mono-xs text-destructive">
            {verdictError}
          </div>
        )}
        {latestAssistant && verdictOpen && (
          <div className="mt-gutter-sm rounded-xs border border-border bg-canvas p-gutter-sm font-body text-body-sm text-on-surface">
            <div className="flex items-center gap-gutter-xs mb-gutter-xs">
              <Sparkles className="h-3 w-3 text-ai-accent" aria-hidden="true" />
              <span className="font-semibold text-xs text-on-surface">{t('drill.analystAnalysis')}</span>
            </div>
            <div className="whitespace-pre-wrap">{latestAssistant.content}</div>
          </div>
        )}
        {!latestAssistant && !verdictOpen && (
          <p className="font-mono text-mono-xs text-text-muted">
            {t('drill.verdictPrompt')}
          </p>
        )}
      </div>
    </div>
  );
}
