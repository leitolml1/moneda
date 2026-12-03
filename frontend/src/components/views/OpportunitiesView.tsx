import { ChevronDown, Play, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOpportunities, usePipelineRuns, useRunAnalysis } from '../../api/queries.js';
import type { Classification, QuantitativeOpportunity, RiskLevel } from '../../api/types.js';
import { Button } from '../ui/button.js';
import { Badge } from '../ui/badge.js';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { formatPrice, formatTime } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

const CLASSIFICATIONS: (Classification | 'ALL')[] = ['ALL', 'STRONG', 'INTERESTING', 'WATCHLIST', 'DISCARDED'];
const RISKS: (RiskLevel | 'ALL')[] = ['ALL', 'LOW', 'MEDIUM', 'HIGH', 'EXTREME'];

const CLASS_BADGE: Record<Classification, 'default' | 'secondary' | 'outline'> = {
  STRONG: 'default',
  INTERESTING: 'secondary',
  WATCHLIST: 'secondary',
  DISCARDED: 'outline',
};

const RISK_BADGE: Record<RiskLevel, 'default' | 'secondary' | 'destructive'> = {
  LOW: 'default',
  MEDIUM: 'secondary',
  HIGH: 'destructive',
  EXTREME: 'destructive',
};

export function OpportunitiesView() {
  const { t } = useI18n();
  const { data, error, isLoading, refetch } = useOpportunities(100);
  const runs = usePipelineRuns(10);
  const analysis = useRunAnalysis();
  const [classification, setClassification] = useState<Classification | 'ALL'>('ALL');
  const [risk, setRisk] = useState<RiskLevel | 'ALL'>('ALL');
  const [expanded, setExpanded] = useState<string | null>(null);

  const opportunities = data?.data ?? [];
  const visible = useMemo(
    () =>
      opportunities.filter(
        (item) =>
          (classification === 'ALL' || item.classification === classification) &&
          (risk === 'ALL' || item.riskLevel === risk),
      ),
    [classification, opportunities, risk],
  );

  if (error) {
    return <div className="p-gutter-md"><ErrorState error={error} onRetry={() => void refetch()} /></div>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4 px-6">
          <div>
            <CardTitle className="text-sm font-semibold tracking-tight">{t('opp.title')}</CardTitle>
            <p className="font-mono text-mono-xs text-text-muted">
              {t('opp.subtitle', { count: opportunities.length })}
            </p>
          </div>
          <Button
            variant="default"
            size="sm"
            onClick={() => analysis.mutate(15)}
            disabled={analysis.isPending}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {analysis.isPending ? t('opp.running') : t('opp.runAnalysis')}
          </Button>
        </CardHeader>
        {analysis.error ? <ErrorState error={analysis.error} compact /> : null}
        {analysis.data ? (
          <div className="bg-positive-tint border border-positive/20 p-3 px-6 font-mono text-xs text-positive">
            {t('opp.runResult', {
              runId: analysis.data.data.runId,
              assets: analysis.data.data.assetsProcessed,
              opps: analysis.data.data.opportunitiesFound,
              status: analysis.data.data.status,
            })}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 p-4 px-6 border-t border-border/60">
          <select
            value={classification}
            onChange={(event) => setClassification(event.target.value as Classification | 'ALL')}
            aria-label={t('opp.filterClassification')}
            className="rounded-xs border border-border bg-transparent px-3 py-1.5 text-xs font-mono text-on-surface focus:border-primary"
          >
            {CLASSIFICATIONS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select
            value={risk}
            onChange={(event) => setRisk(event.target.value as RiskLevel | 'ALL')}
            aria-label={t('opp.filterRisk')}
            className="rounded-xs border border-border bg-transparent px-3 py-1.5 text-xs font-mono text-on-surface focus:border-primary"
          >
            {RISKS.map((item) => (
              <option key={item} value={item}>{t('opp.riskPrefix')} {item}</option>
            ))}
          </select>
        </div>
      </Card>

      <div className="min-h-0 flex-1 overflow-auto rounded-sm border border-border bg-surface">
        {isLoading ? (
          <div className="flex flex-col gap-gutter-sm p-6">
            {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-16" />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center font-mono text-xs text-text-muted">{t('opp.noMatch')}</div>
        ) : (
          <table className="w-full border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr>
                <th className="border-b border-border/60 px-4 py-3 text-left text-text-muted uppercase">{t('opp.asset')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase">{t('opp.price')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase">{t('opp.score')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-center text-text-muted uppercase">{t('opp.class')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase">{t('opp.risk')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase hidden lg:table-cell">{t('opp.detector')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase hidden lg:table-cell">{t('opp.volume')}</th>
                <th className="border-b border-border/60 px-4 py-3 text-right text-text-muted uppercase hidden lg:table-cell">{t('opp.detected')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <OpportunityRow
                  key={item.symbol}
                  item={item}
                  expanded={expanded === item.symbol}
                  onToggle={() => setExpanded((current) => (current === item.symbol ? null : item.symbol))}
                  missingLabel={t('opp.missing')}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Card className="mt-4">
        <CardHeader className="flex items-center gap-2 py-3 px-6">
          <Sparkles className="h-3.5 w-3.5 text-ai-accent" aria-hidden="true" />
          <CardTitle className="text-sm font-semibold tracking-tight">{t('opp.recentRuns')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {runs.error ? (
            <ErrorState error={runs.error} compact />
          ) : runs.isLoading ? (
            <Skeleton className="h-10 mx-4 px-6" />
          ) : (runs.data?.data ?? []).length === 0 ? (
            <div className="p-4 px-6 font-mono text-xs text-text-muted">{t('opp.noRuns')}</div>
          ) : (
            <div className="flex flex-wrap gap-2 p-4 px-6">
              {(runs.data?.data ?? []).map((row) => (
                <div
                  key={row.id}
                  className="rounded-xs border border-border bg-canvas px-3 py-1.5 font-mono text-xs"
                >
                  <span className="text-on-surface">{row.symbol}</span>{' '}
                  <span className="text-primary">{row.score.toFixed(1)}</span>{' '}
                  <span className="text-text-muted">{row.classification}</span>{' '}
                  <span className="text-text-muted">{formatTime(row.detectedAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function OpportunityRow({
  item,
  expanded,
  onToggle,
  missingLabel,
}: {
  item: QuantitativeOpportunity;
  expanded: boolean;
  onToggle: () => void;
  missingLabel: string;
}) {
  return (
    <>
      <tr className="border-b border-border/60 group">
        <td className="px-4 py-3" colSpan={8}>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="flex w-full items-center gap-2 px-0 py-0 text-left transition-state hover:bg-surface-elevated/50"
          >
            <span className="font-mono text-xs text-on-surface">{item.symbol}</span>
            <span className="ml-1 text-text-muted">{item.name}</span>
            <span className="ml-auto text-right text-text-muted">{formatPrice(item.price)}</span>
            <Badge variant={CLASS_BADGE[item.classification]}>{item.classification}</Badge>
            <Badge variant={RISK_BADGE[item.riskLevel]}>{item.riskLevel}</Badge>
            <span className="ml-auto flex items-center gap-1 hidden lg:inline">
              <ChevronDown
                className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''} ${expanded ? 'text-primary' : 'text-text-muted'}`}
                aria-hidden="true"
              />
            </span>
          </button>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={8} className="px-4 pb-3 pt-1 bg-canvas">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {item.detectors.map((detector) => (
                <div
                  key={detector.detector}
                  className="rounded-xs border border-border bg-surface p-3"
                >
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className="font-mono text-xs uppercase text-on-surface">
                      {detector.detector.replaceAll('_', ' ')}
                    </span>
                    <span className={`font-mono text-xs ${detector.triggered ? 'text-positive' : 'text-text-muted'}`}>
                      {(detector.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 font-mono text-xs text-text-muted">
                    {Object.entries(detector.indicators).map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-2">
                        <span>{key}</span>
                        <span className="tabular-nums text-on-surface">
                          {value === null ? '—' : Number(value).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {detector.riskWarnings.length ? (
                    <p className="mt-2 font-mono text-xs text-warning">
                      {detector.riskWarnings.join(' • ')}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="mt-3 font-mono text-xs text-on-surface">{item.summary}</p>
            {item.scoreBreakdown.missingComponents.length ? (
              <p className="mt-1 font-mono text-xs text-text-muted">
                {missingLabel}: {item.scoreBreakdown.missingComponents.join(', ')}
              </p>
            ) : null}
          </td>
        </tr>
      )}
    </>
  );
}
