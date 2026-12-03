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
  getPortfolio,
  openPosition,
  closePosition,
  updatePrices,
} from '../../api/paper-trading.js';
import { formatPrice, formatPct, formatCompactUsd } from '../../lib/format.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { useI18n } from '../../i18n/I18nProvider.js';

export function PaperTradingView() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [openSymbol, setOpenSymbol] = useState('');
  const [openAmount, setOpenAmount] = useState('');
  const [openStopLoss, setOpenStopLoss] = useState('');
  const [openTakeProfit, setOpenTakeProfit] = useState('');
  const [openDialog, setOpenDialog] = useState(false);

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['paper-trading', 'portfolio'],
    queryFn: getPortfolio,
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: 1,
  });

  const openMutation = useMutation({
    mutationFn: openPosition,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['paper-trading', 'portfolio'] });
      void queryClient.invalidateQueries({ queryKey: ['paper-trading', 'trades'] });
      setOpenDialog(false);
      setOpenSymbol('');
      setOpenAmount('');
      setOpenStopLoss('');
      setOpenTakeProfit('');
    },
  });

  const closeMutation = useMutation({
    mutationFn: closePosition,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['paper-trading', 'portfolio'] });
      void queryClient.invalidateQueries({ queryKey: ['paper-trading', 'trades'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: updatePrices,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['paper-trading', 'portfolio'] });
    },
  });

  const portfolio = data?.data.portfolio;
  const positions = data?.data.positions ?? [];
  const trades = data?.data.recentTrades ?? [];

  const handleOpenSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseFloat(openAmount);
    if (!openSymbol || !amount || amount <= 0) return;

    const payload: any = { symbol: openSymbol.toUpperCase(), amount };
    if (openStopLoss) payload.stopLoss = parseFloat(openStopLoss);
    if (openTakeProfit) payload.takeProfit = parseFloat(openTakeProfit);

    void openMutation.mutate(payload);
  };

  const handleClose = (positionId: string) => {
    if (!confirm(t('pt.closeConfirm'))) return;
    void closeMutation.mutate(positionId);
  };

  const handleUpdatePrices = () => {
    void updateMutation.mutate();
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

  const totalPnLTone = Number(portfolio?.totalPnL ?? 0) >= 0 ? 'text-positive' : 'text-negative-text';
  const pnLSign = Number(portfolio?.totalPnL ?? 0) >= 0 ? '+' : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">{t('pt.title')}</h1>
          <p className="font-mono text-mono-xs text-text-secondary">
            {t('pt.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenDialog(true)}
          disabled={openMutation.isPending}
          className="inline-flex items-center gap-gutter-sm rounded-xs border border-primary bg-primary-tint px-gutter-md py-1.5 font-mono text-mono-xs text-on-primary-container transition-state disabled:opacity-50 hover:border-on-primary-container"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {t('pt.newTrade')}
        </button>
      </div>

      <div className="grid gap-gutter-sm sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('pt.virtualCapital')} value={formatCompactUsd(Number(portfolio?.virtualCapital ?? 0))} />
        <StatCard label={t('pt.availableBalance')} value={formatCompactUsd(Number(portfolio?.availableBalance ?? 0))} />
        <StatCard label={t('pt.totalEquity')} value={formatCompactUsd(Number(portfolio?.totalEquity ?? 0))} />
        <StatCard
          label={t('pt.totalPnl')}
          value={`${pnLSign}${formatCompactUsd(Math.abs(Number(portfolio?.totalPnL ?? 0)))}`}
          tone={totalPnLTone}
        />
      </div>

      <div className="flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={handleUpdatePrices}
          disabled={updateMutation.isPending}
          className="inline-flex items-center gap-1 rounded-xs border border-border bg-surface px-gutter-sm py-1 font-mono text-mono-xs text-on-surface transition-state hover:border-primary disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {updateMutation.isPending ? t('pt.updating') : t('pt.updatePrices')}
        </button>
        <span className="font-mono text-mono-xs text-text-muted">
          {t('pt.lastUpdate')}: {portfolio ? new Date(portfolio.updatedAt).toLocaleTimeString() : '-'}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-sm border border-border bg-surface">
        <div className="p-gutter-md">
          <h2 className="font-title text-title-sm text-on-surface mb-gutter-sm">{t('pt.openPositions')}</h2>
          {positions.length === 0 ? (
            <div className="text-center py-gutter-md font-mono text-mono-xs text-text-secondary">
              {t('pt.noPositions')}
            </div>
          ) : (
            <table className="w-full border-collapse font-mono text-mono-xs">
              <thead>
                <tr>
                  <th className="text-left pb-1 text-text-secondary">{t('pt.symbol')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.amount')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.entry')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.current')}</th>
                  <th className="text-right pb-1 text-text-secondary">PnL</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.pnlPct')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.action')}</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((pos) => {
                  const pnl = Number(pos.pnl);
                  const tone = pnl >= 0 ? 'text-positive' : 'text-negative-text';
                  return (
                    <tr key={pos.id} className="border-b border-border/60">
                      <td className="px-gutter-sm py-1 text-on-surface">{pos.symbol}</td>
                      <td className="px-gutter-sm py-1 text-right">{pos.amount}</td>
                      <td className="px-gutter-sm py-1 text-right">{formatPrice(Number(pos.entryPrice))}</td>
                      <td className="px-gutter-sm py-1 text-right">{formatPrice(Number(pos.currentPrice))}</td>
                      <td className={`px-gutter-sm py-1 text-right ${tone}`}>
                        {pnl >= 0 ? '+' : '-'}{formatCompactUsd(Math.abs(pnl))}
                      </td>
                      <td className={`px-gutter-sm py-1 text-right ${tone}`}>
                        {formatPct(Number(pos.pnlPct), true)}
                      </td>
                      <td className="px-gutter-sm py-1 text-right">
                        <button
                          type="button"
                          onClick={() => handleClose(pos.id)}
                          disabled={closeMutation.isPending}
                          className="text-xs text-negative-text hover:text-negative underline-offset-4"
                        >
                          {t('pt.close')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="border-t border-border bg-canvas p-gutter-md">
          <h2 className="font-title text-title-sm text-on-surface mb-gutter-sm">{t('pt.recentTrades')}</h2>
          {trades.length === 0 ? (
            <div className="text-center py-gutter-md font-mono text-mono-xs text-text-secondary">
              {t('pt.noTrades')}
            </div>
          ) : (
            <table className="w-full border-collapse font-mono text-mono-xs">
              <thead>
                <tr>
                  <th className="text-left pb-1 text-text-secondary">{t('pt.type')}</th>
                  <th className="text-left pb-1 text-text-secondary">{t('pt.symbol')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.price')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.amount')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.value')}</th>
                  <th className="text-right pb-1 text-text-secondary">{t('pt.date')}</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((tr) => {
                  const tone = tr.type === 'BUY' ? 'text-primary' : 'text-text-secondary';
                  return (
                    <tr key={tr.id} className="border-b border-border/60">
                      <td className="px-gutter-sm py-1">
                        <span className={`font-bold ${tone}`}>{tr.type}</span>
                      </td>
                      <td className="px-gutter-sm py-1 text-on-surface">{tr.symbol}</td>
                      <td className="px-gutter-sm py-1 text-right">{formatPrice(Number(tr.price))}</td>
                      <td className="px-gutter-sm py-1 text-right">{tr.amount}</td>
                      <td className="px-gutter-sm py-1 text-right">{formatCompactUsd(Number(tr.totalValue))}</td>
                      <td className="px-gutter-sm py-1 text-right text-text-secondary">
                        {new Date(tr.executedAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {openDialog && (
        <OpenPositionDialog
          open={openDialog}
          onClose={() => setOpenDialog(false)}
          symbol={openSymbol}
          amount={openAmount}
          stopLoss={openStopLoss}
          takeProfit={openTakeProfit}
          onSymbolChange={setOpenSymbol}
          onAmountChange={setOpenAmount}
          onStopLossChange={setOpenStopLoss}
          onTakeProfitChange={setOpenTakeProfit}
          onSubmit={handleOpenSubmit}
          pending={openMutation.isPending}
          error={openMutation.error}
          t={t}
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

function OpenPositionDialog({
  open,
  onClose,
  symbol,
  amount,
  stopLoss,
  takeProfit,
  onSymbolChange,
  onAmountChange,
  onStopLossChange,
  onTakeProfitChange,
  onSubmit,
  pending,
  error,
  t,
}: {
  open: boolean;
  onClose: () => void;
  symbol: string;
  amount: string;
  stopLoss: string;
  takeProfit: string;
  onSymbolChange: (v: string) => void;
  onAmountChange: (v: string) => void;
  onStopLossChange: (v: string) => void;
  onTakeProfitChange: (v: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  pending: boolean;
  error: unknown;
  t: (k: any, v?: any) => string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="bg-surface border border-border rounded-sm p-gutter-md w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between mb-gutter-sm">
          <h2 className="font-title text-title-sm text-on-surface">{t('pt.newSimTrade')}</h2>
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
            <label htmlFor="pt-symbol" className="font-label text-label-sm uppercase text-text-secondary">{t('pt.symbol')}</label>
            <input
              id="pt-symbol"
              value={symbol}
              onChange={(e) => onSymbolChange(e.target.value)}
              placeholder={t('pt.symbolPlaceholder')}
              className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="pt-amount" className="font-label text-label-sm uppercase text-text-secondary">{t('pt.amount')}</label>
            <input
              id="pt-amount"
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
              type="number"
              step="any"
              placeholder={t('pt.amountPlaceholder')}
              className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
            />
          </div>
          <div className="grid gap-gutter-sm sm:grid-cols-2">
            <div>
              <label className="font-label text-label-sm uppercase text-text-secondary">{t('pt.stopLoss')}</label>
              <input
                value={stopLoss}
                onChange={(e) => onStopLossChange(e.target.value)}
                type="number"
                step="any"
                placeholder={t('pt.pricePlaceholder')}
                className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              />
            </div>
            <div>
              <label className="font-label text-label-sm uppercase text-text-secondary">{t('pt.takeProfit')}</label>
              <input
                value={takeProfit}
                onChange={(e) => onTakeProfitChange(e.target.value)}
                type="number"
                step="any"
                placeholder={t('pt.pricePlaceholder')}
                className="w-full rounded-xs border border-border bg-transparent px-gutter-sm py-1 font-mono text-mono-xs text-on-surface focus:border-primary"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center justify-center gap-1 rounded-xs border border-primary bg-primary-tint px-gutter-md py-1.5 font-mono text-mono-xs text-on-primary-container transition-state disabled:opacity-50 hover:border-on-primary-container"
          >
            {pending ? t('pt.executing') : <><Play className="h-3.5 w-3.5" aria-hidden="true" /> {t('pt.openPosition')}</>}
          </button>
        </form>
      </div>
    </div>
  );
}
