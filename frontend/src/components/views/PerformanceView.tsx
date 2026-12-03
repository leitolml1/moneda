import {
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  useState,
} from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getBacktests,
  getPerformance,
  runBacktest,
  type RunBacktestRequest,
} from '../../api/backtesting.js';
import { formatCompactUsd } from '../../lib/format.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { useI18n } from '../../i18n/I18nProvider.js';

export function PerformanceView() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('BTC');
  const [startDate, setStartDate] = useState(thirtyDaysAgo);
  const [endDate, setEndDate] = useState(today);
  const [initialCapital, setInitialCapital] = useState('10000');
  const [strategy, setStrategy] = useState<'buy_and_hold' | 'ema_cross'>('buy_and_hold');
  const [runDialog, setRunDialog] = useState(false);

  const { data: perfData, error: perfError, refetch: refetchPerf } = useQuery({
    queryKey: ['backtests', 'performance'],
    queryFn: getPerformance,
    staleTime: 60_000,
    retry: 1,
  });

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['backtests', 'list'],
    queryFn: getBacktests,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const runMutation = useMutation({
    mutationFn: runBacktest,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['backtests', 'list'] });
      void queryClient.invalidateQueries({ queryKey: ['backtests', 'performance'] });
      setRunDialog(false);
      setName('');
      setSymbol('BTC');
      setStartDate(thirtyDaysAgo);
      setEndDate(today);
      setInitialCapital('10000');
      setStrategy('buy_and_hold');
    },
  });

  const backtests = data?.data ?? [];

  const handleRunSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!symbol || !startDate || !endDate) return;

    const payload: RunBacktestRequest = {
      name: name || `Backtest ${symbol}`,
      symbol: symbol.toUpperCase(),
      startDate,
      endDate,
      initialCapital: parseFloat(initialCapital) || 10000,
      strategy,
    };

    void runMutation.mutate(payload);
  };

  if (error || perfError) {
    return (
      <div className="p-gutter-md">
        <ErrorState
          error={error ?? perfError}
          onRetry={() => {
            void refetch();
            void refetchPerf();
          }}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-sm p-gutter-md">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const perf = perfData?.data;
  const completedBacktests = backtests.filter((b) => b.status === 'COMPLETED');
  const bestReturn = completedBacktests.reduce<number | null>((best, bt) => {
    const value = bt.result ? Number(bt.result.totalReturnPct) : null;
    if (value === null || Number.isNaN(value)) return best;
    return best === null || value > best ? value : best;
  }, null);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">{t('perf.title')}</h1>
          <p className="font-mono text-mono-xs text-text-secondary">
            {t('perf.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRunDialog(true)}
          disabled={runMutation.isPending}
          className="inline-flex items-center gap-gutter-sm rounded-xs border border-primary bg-primary-tint px-gutter-md py-1.5 font-mono text-mono-xs text-on-primary-container transition-state disabled:opacity-50 hover:border-on-primary-container"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {t('perf.runBacktest')}
        </button>
      </div>

      <div className="grid gap-gutter-sm sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('perf.totalBacktests')} value={String(perf?.totalBacktests ?? 0)} />
        <StatCard label={t('perf.completed')} value={String(perf?.completedBacktests ?? 0)} />
        <StatCard
          label={t('perf.avgReturn')}
          value={perf?.averageReturnPct !== null && perf?.averageReturnPct !== undefined ? `${perf.averageReturnPct.toFixed(2)}%` : '-'}
          tone={(perf?.averageReturnPct ?? 0) >= 0 ? 'text-positive' : 'text-negative-text'}
        />
        <StatCard
          label={t('perf.avgWinRate')}
          value={perf?.averageWinRate !== null && perf?.averageWinRate !== undefined ? `${perf.averageWinRate.toFixed(2)}%` : '-'}
        />
      </div>

      <div className="grid gap-gutter-sm sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('perf.avgProfitFactor')} value={perf?.averageProfitFactor !== null && perf?.averageProfitFactor !== undefined ? perf.averageProfitFactor.toFixed(2) : '-'} />
        <StatCard
          label={t('perf.avgDrawdown')}
          value={perf?.averageMaxDrawdownPct !== null && perf?.averageMaxDrawdownPct !== undefined ? `-${perf.averageMaxDrawdownPct.toFixed(2)}%` : '-'}
          tone="text-negative-text"
        />
        <StatCard label={t('perf.symbolsAnalyzed')} value={String(new Set(backtests.map((b) => b.symbol)).size)} />
        <StatCard label={t('perf.bestResult')} value={bestReturn !== null ? `${bestReturn >= 0 ? '+' : ''}${bestReturn.toFixed(2)}%` : '—'} tone={bestReturn !== null ? (bestReturn >= 0 ? 'text-positive' : 'text-negative-text') : undefined} />
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-sm border border-border bg-surface">
        <div className="p-gutter-md">
          <div className="flex items-center justify-between mb-gutter-sm">
            <h2 className="font-title text-title-sm text-on-surface">{t('perf.history')}</h2>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1 rounded-xs border border-border bg-surface px-gutter-sm py-1 font-mono text-mono-xs text-on-surface transition-state hover:border-primary"
              aria-label={t('common.retry')}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {backtests.length === 0 ? (
            <div className="text-center py-gutter-md font-mono text-mono-xs text-text-secondary">
              {t('perf.noBacktests')}
            </div>
          ) : (
            <table className="w-full border-collapse font-mono text-mono-xs">
              <thead>
                <tr>
                  <th className="text-left pb-1 text-text-secondary">{t('perf.name')}</th>
                  <th className="text-left pb-1 text-text-secondary">{t('perf.symbol')}</th>
                  <th className="text-left pb-1 text-text-secondary">{t('perf.range')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('perf.capital')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('perf.return')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('perf.winRate')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('perf.drawdown')}</th>
                  <th className="text-left pb-1 text-text-secondary">{t('perf.status')}</th>
                </tr>
              </thead>
              <tbody>
                {backtests.map((bt) => {
                  const result = bt.result;
                  const returnPct = result ? Number(result.totalReturnPct) : null;
                  const tone = returnPct !== null && returnPct >= 0 ? 'text-positive' : 'text-negative-text';
                  const sign = returnPct !== null && returnPct >= 0 ? '+' : '';
                  return (
                    <tr key={bt.id} className="border-b border-border/60">
                      <td className="px-gutter-sm py-1 text-on-surface">{bt.name}</td>
                      <td className="px-gutter-sm py-1 text-on-surface">{bt.symbol}</td>
                      <td className="px-gutter-sm py-1 text-text-secondary">
                        {new Date(bt.startDate).toLocaleDateString()} -{' '}
                        {new Date(bt.endDate).toLocaleDateString()}
                      </td>
                      <td className="px-gutter-sm py-1 text-right">{formatCompactUsd(Number(bt.initialCapital))}</td>
                      <td className={`px-gutter-sm py-1 text-right ${tone}`}>
                        {result ? `${sign}${result.totalReturnPct}%` : '-'}
                      </td>
                      <td className="px-gutter-sm py-1 text-right">
                        {result ? `${result.winRate}%` : '-'}
                      </td>
                      <td className="px-gutter-sm py-1 text-right text-text-secondary">
                        {result ? `-${result.maxDrawdownPct}%` : '-'}
                      </td>
                      <td className="px-gutter-sm py-1">
                        <span
                          className={`font-mono text-mono-xs px-1.5 py-0.5 rounded-xs ${
                            bt.status === 'COMPLETED'
                              ? 'border-positive/40 bg-positive-tint text-positive'
                              : bt.status === 'FAILED'
                                ? 'border-negative/40 bg-negative-tint text-negative-text'
                                : 'border-border bg-surface text-text-secondary'
                          }`}
                        >
                          {bt.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {runDialog && (
        <RunBacktestDialog
          open={runDialog}
          onClose={() => setRunDialog(false)}
          name={name}
          symbol={symbol}
          startDate={startDate}
          endDate={endDate}
          initialCapital={initialCapital}
          strategy={strategy}
          onNameChange={setName}
          onSymbolChange={setSymbol}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onInitialCapitalChange={setInitialCapital}
          onStrategyChange={setStrategy}
          onSubmit={handleRunSubmit}
          pending={runMutation.isPending}
          error={runMutation.error}
          t={t}
          today={today}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-sm border border-border bg-surface p-gutter-sm">
      <div className="font-label text-label-sm uppercase text-text-secondary">{label}</div>
      <div className={`font-mono text-metric-md tabular-nums ${tone ?? 'text-on-surface'}`}>{value}</div>
    </div>
  );
}

function RunBacktestDialog({
  open,
  onClose,
  name,
  symbol,
  startDate,
  endDate,
  initialCapital,
  strategy,
  onNameChange,
  onSymbolChange,
  onStartDateChange,
  onEndDateChange,
  onInitialCapitalChange,
  onStrategyChange,
  onSubmit,
  pending,
  error,
  t,
  today,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  symbol: string;
  startDate: string;
  endDate: string;
  initialCapital: string;
  strategy: 'buy_and_hold' | 'ema_cross';
  onNameChange: (v: string) => void;
  onSymbolChange: (v: string) => void;
  onStartDateChange: (v: string) => void;
  onEndDateChange: (v: string) => void;
  onInitialCapitalChange: (v: string) => void;
  onStrategyChange: (v: 'buy_and_hold' | 'ema_cross') => void;
  onSubmit: (event: React.FormEvent) => void;
  pending: boolean;
  error: unknown;
  t: (k: any, v?: any) => string;
  today: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="bg-surface border border-border rounded-sm p-gutter-md w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between mb-gutter-sm">
          <h2 className="font-title text-title-sm text-on-surface">{t('perf.runDialog')}</h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-on-surface">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {Boolean(error) && (
          <div className="mb-gutter-sm rounded-xs border border-negative/40 bg-negative-tint p-gutter-sm font-mono text-mono-xs text-negative-text">
            {error instanceof Error ? error.message : String(error)}
          </div>
        )}

        <form onSubmit={onSubmit} className="flex flex-col gap-gutter-sm">
          <div>
            <label htmlFor="bt-name" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.name')}</label>
            <input
              id="bt-name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder={t('perf.namePlaceholder')}
              className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
            />
          </div>
          <div className="grid gap-gutter-sm sm:grid-cols-2">
            <div>
              <label htmlFor="bt-symbol" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.symbol')}</label>
              <input
                id="bt-symbol"
                value={symbol}
                onChange={(e) => onSymbolChange(e.target.value)}
                placeholder="BTC"
                className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              />
            </div>
            <div>
              <label htmlFor="bt-strategy" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.strategy')}</label>
              <select
                id="bt-strategy"
                value={strategy}
                onChange={(e) => onStrategyChange(e.target.value as 'buy_and_hold' | 'ema_cross')}
                className="w-full rounded-xs border border-border bg-surface px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              >
                <option value="buy_and_hold">Buy & Hold</option>
                <option value="ema_cross">EMA Cross</option>
              </select>
            </div>
          </div>
          <div className="grid gap-gutter-sm sm:grid-cols-2">
            <div>
              <label htmlFor="bt-start" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.startDate')}</label>
              <input
                id="bt-start"
                value={startDate}
                onChange={(e) => onStartDateChange(e.target.value)}
                type="date"
                max={today}
                className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              />
            </div>
            <div>
              <label htmlFor="bt-end" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.endDate')}</label>
              <input
                id="bt-end"
                value={endDate}
                onChange={(e) => onEndDateChange(e.target.value)}
                type="date"
                max={today}
                className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label htmlFor="bt-capital" className="font-label text-label-sm uppercase text-text-secondary">{t('perf.initialCapital')}</label>
            <input
              id="bt-capital"
              value={initialCapital}
              onChange={(e) => onInitialCapitalChange(e.target.value)}
              type="number"
              placeholder="10000"
              className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center justify-center gap-1 rounded-xs border border-primary bg-primary-tint px-gutter-md py-1.5 font-mono text-mono-xs text-on-primary-container transition-state disabled:opacity-50 hover:border-on-primary-container"
          >
            {pending ? t('pt.executing') : <><Play className="h-3.5 w-3.5" aria-hidden="true" /> {t('perf.execute')}</>}
          </button>
        </form>
      </div>
    </div>
  );
}
