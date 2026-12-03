import { afterEach, describe, expect, it, vi } from 'vitest';
import { get, patch, post } from '../api/client.js';
import { getAgentStatus, sendAgentMessage } from '../api/agent.js';
import { getBacktest, getBacktests, getPerformance, runBacktest } from '../api/backtesting.js';
import { getAsset, getAssets, getDiagnostics, getOverview } from '../api/market.js';
import { getNotifications, getUnreadCount, markAllAsRead, markAsRead } from '../api/notifications.js';
import { closePosition, getPortfolio, getTrades, openPosition, updatePrices } from '../api/paper-trading.js';
import { getOpportunities, getOpportunity, getPipelineRuns, runAnalysis } from '../api/quantitative.js';

vi.mock('../api/client.js', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

describe('API modules', () => {
  afterEach(() => vi.clearAllMocks());

  it('market module builds URLs', async () => {
    await getOverview();
    await getAssets(25);
    await getAsset('btc', true);
    await getDiagnostics();
    expect(get).toHaveBeenNthCalledWith(1, '/market/overview', undefined);
    expect(get).toHaveBeenNthCalledWith(2, '/market/assets?limit=25', undefined);
    expect(get).toHaveBeenNthCalledWith(3, '/market/assets/BTC?includeChart=true', undefined);
    expect(get).toHaveBeenNthCalledWith(4, '/market/diagnostics', undefined);
  });

  it('quantitative module builds URLs and bodies', async () => {
    await getOpportunities(50);
    await getOpportunity('eth');
    await getPipelineRuns(5);
    await runAnalysis(12);
    expect(get).toHaveBeenNthCalledWith(1, '/quantitative/opportunities/top?limit=50', undefined);
    expect(get).toHaveBeenNthCalledWith(2, '/quantitative/opportunities/ETH', undefined);
    expect(get).toHaveBeenNthCalledWith(3, '/quantitative/pipeline/runs?limit=5', undefined);
    expect(post).toHaveBeenCalledWith('/quantitative/analyze', { limit: 12 });
  });

  it('paper trading module builds URLs and bodies', async () => {
    await getPortfolio();
    await openPosition({ symbol: 'BTC', amount: 0.1, stopLoss: 90 });
    await closePosition('pos-1');
    await getTrades();
    await updatePrices();
    expect(get).toHaveBeenNthCalledWith(1, '/paper-trading/portfolio');
    expect(post).toHaveBeenNthCalledWith(1, '/paper-trading/positions', { symbol: 'BTC', amount: 0.1, stopLoss: 90 });
    expect(patch).toHaveBeenCalledWith('/paper-trading/positions/pos-1/close', {});
    expect(get).toHaveBeenNthCalledWith(2, '/paper-trading/trades');
    expect(post).toHaveBeenNthCalledWith(2, '/paper-trading/positions/update-prices', {});
  });

  it('notifications module builds URLs', async () => {
    await getNotifications();
    await getUnreadCount();
    await markAsRead('n1');
    await markAllAsRead();
    expect(get).toHaveBeenNthCalledWith(1, '/notifications');
    expect(get).toHaveBeenNthCalledWith(2, '/notifications/unread-count');
    expect(patch).toHaveBeenNthCalledWith(1, '/notifications/n1/read', {});
    expect(patch).toHaveBeenNthCalledWith(2, '/notifications/read-all', {});
  });

  it('backtesting module builds URLs and bodies', async () => {
    await getBacktests();
    await getBacktest('b1');
    await getPerformance();
    await runBacktest({ symbol: 'BTC', startDate: '2026-01-01', endDate: '2026-02-01', initialCapital: 1000, strategy: 'buy_and_hold' });
    expect(get).toHaveBeenNthCalledWith(1, '/backtests');
    expect(get).toHaveBeenNthCalledWith(2, '/backtests/b1');
    expect(get).toHaveBeenNthCalledWith(3, '/backtests/performance');
    expect(post).toHaveBeenCalledWith('/backtests', { symbol: 'BTC', startDate: '2026-01-01', endDate: '2026-02-01', initialCapital: 1000, strategy: 'buy_and_hold' });
  });

  it('agent module builds URLs and bodies', async () => {
    await getAgentStatus();
    await sendAgentMessage({ message: 'hi', history: [], contextSymbol: 'BTC' });
    expect(get).toHaveBeenCalledWith('/agent/status', undefined);
    expect(post).toHaveBeenCalledWith('/agent/chat', { message: 'hi', history: [], contextSymbol: 'BTC' });
  });
});
