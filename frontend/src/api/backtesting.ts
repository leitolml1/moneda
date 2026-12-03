import { get, post } from './client.js';

export interface BacktestRow {
  id: string;
  name: string;
  symbol: string;
  startDate: string;
  endDate: string;
  initialCapital: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
  result?: {
    totalReturnPct: string;
    totalReturnUsd: string;
    winRate: string;
    profitFactor: string;
    maxDrawdownPct: string;
    maxDrawdownUsd: string;
    averageReturnPct: string;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    totalFees: string;
    totalSlippage: string;
  } | null;
}

export interface PerformanceSummary {
  totalBacktests: number;
  completedBacktests: number;
  averageReturnPct: number | null;
  averageWinRate: number | null;
  averageProfitFactor: number | null;
  averageMaxDrawdownPct: number | null;
}

export interface RunBacktestRequest {
  name?: string;
  symbol: string;
  startDate: string;
  endDate: string;
  initialCapital: number;
  strategy?: 'buy_and_hold' | 'ema_cross';
}

export function getBacktests() {
  return get<{ data: BacktestRow[] }>('/backtests');
}

export function getBacktest(id: string) {
  return get<{ data: BacktestRow }>(`/backtests/${encodeURIComponent(id)}`);
}

export function getPerformance() {
  return get<{ data: PerformanceSummary }>('/backtests/performance');
}

export function runBacktest(body: RunBacktestRequest) {
  return post<{ data: BacktestRow }>('/backtests', body);
}
