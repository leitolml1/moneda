import { get, post, patch } from './client.js';

export interface PortfolioSummary {
  id: string;
  name: string;
  virtualCapital: string;
  availableBalance: string;
  totalEquity: string;
  totalInvested: string;
  totalCurrentValue: string;
  totalPnL: string;
  totalPnLpct: string;
  createdAt: string;
  updatedAt: string;
}

export interface PositionRow {
  id: string;
  symbol: string;
  amount: string;
  entryPrice: string;
  currentPrice: string;
  stopLoss: string | null;
  takeProfit: string | null;
  status: string;
  pnl: string;
  pnlPct: string;
  openedAt: string;
  closedAt: string | null;
}

export interface TradeRow {
  id: string;
  type: string;
  symbol: string;
  price: string;
  amount: string;
  totalValue: string;
  fee: string | null;
  executedAt: string;
}

export interface OpenPositionRequest {
  symbol: string;
  amount: number;
  stopLoss?: number;
  takeProfit?: number;
}

export interface ClosePositionRequest {
  positionId: string;
}

export function getPortfolio() {
  return get<{ data: { portfolio: PortfolioSummary; positions: PositionRow[]; recentTrades: TradeRow[] } }>(
    '/paper-trading/portfolio',
  );
}

export function openPosition(body: OpenPositionRequest) {
  return post<{ data: unknown }>('/paper-trading/positions', body);
}

export function closePosition(positionId: string) {
  return patch<{ data: unknown }>(`/paper-trading/positions/${encodeURIComponent(positionId)}/close`, {});
}

export function getTrades() {
  return get<{ data: TradeRow[] }>('/paper-trading/trades');
}

export function updatePrices() {
  return post<{ data: { updated: number } }>('/paper-trading/positions/update-prices', {});
}
