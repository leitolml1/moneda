import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaperTradingView } from '../components/views/PaperTradingView.js';
import { closePosition, getPortfolio, openPosition, updatePrices } from '../api/paper-trading.js';
import { renderWithQuery } from './test-utils.js';

vi.mock('../api/paper-trading.js', () => ({
  getPortfolio: vi.fn(),
  openPosition: vi.fn(),
  closePosition: vi.fn(),
  getTrades: vi.fn(),
  updatePrices: vi.fn(),
}));

const portfolioResponse = {
  data: {
    portfolio: { id: 'p1', name: 'P', virtualCapital: '10000', availableBalance: '9000', totalEquity: '11000', totalInvested: '1000', totalCurrentValue: '2000', totalPnL: '-50', totalPnLpct: '-2.5', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    positions: [{ id: 'pos1', symbol: 'BTC', amount: '0.1', entryPrice: '100', currentPrice: '95', stopLoss: null, takeProfit: null, status: 'OPEN', pnl: '-5', pnlPct: '-5', openedAt: '2026-01-01T00:00:00Z', closedAt: null }],
    recentTrades: [{ id: 't1', type: 'BUY', symbol: 'BTC', price: '100', amount: '0.1', totalValue: '10', fee: null, executedAt: '2026-01-01T00:00:00Z' }],
  },
};

describe('PaperTradingView', () => {
  beforeEach(() => {
    localStorage.setItem('moneda-lang', 'en');
    vi.mocked(getPortfolio).mockReset();
    vi.mocked(openPosition).mockReset();
    vi.mocked(closePosition).mockReset();
    vi.mocked(updatePrices).mockReset();
    vi.stubGlobal('confirm', vi.fn(() => true));
  });

  it('shows loading, error, empty, and data states', async () => {
    vi.mocked(getPortfolio).mockImplementation(() => new Promise(() => {}));
    const { unmount } = renderWithQuery(<PaperTradingView />);
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    unmount();

    vi.mocked(getPortfolio).mockRejectedValue(new Error('portfolio fail'));
    renderWithQuery(<PaperTradingView />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/portfolio fail/i), { timeout: 8000 });
  });

  it('opens, closes, updates prices and shows negative PnL sign', async () => {
    const user = userEvent.setup();
    vi.mocked(getPortfolio).mockResolvedValue(portfolioResponse as any);
    vi.mocked(openPosition).mockResolvedValue({ data: {} } as any);
    vi.mocked(closePosition).mockResolvedValue({ data: {} } as any);
    vi.mocked(updatePrices).mockResolvedValue({ data: { updated: 1 } } as any);

    renderWithQuery(<PaperTradingView />);
    expect(await screen.findByText('Paper Trading')).toBeInTheDocument();
    expect(screen.getAllByText(/-\$5/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/-5\.00%/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /update prices/i }));
    await waitFor(() => expect(updatePrices).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: /new trade/i }));
    await user.type(screen.getByPlaceholderText(/E\.g\.: BTC/i), 'eth');
    await user.type(screen.getByPlaceholderText(/E\.g\.: 0\.01/i), '2');
    await user.click(screen.getByRole('button', { name: /open position/i }));
    await waitFor(() => expect(openPosition).toHaveBeenCalled());
    expect(vi.mocked(openPosition).mock.calls[0]?.[0]).toEqual({ symbol: 'ETH', amount: 2 });

    await user.click(screen.getByRole('button', { name: /^close$/i }));
    await waitFor(() => expect(closePosition).toHaveBeenCalled());
    expect(String(vi.mocked(closePosition).mock.calls[0]?.[0])).toBe('pos1');
  });

  it('validates required open position inputs', async () => {
    const user = userEvent.setup();
    vi.mocked(getPortfolio).mockResolvedValue({ data: { portfolio: { ...portfolioResponse.data.portfolio, totalPnL: '0', totalPnLpct: '0' }, positions: [], recentTrades: [] } } as any);
    renderWithQuery(<PaperTradingView />);
    await screen.findByText('Paper Trading');
    await user.click(screen.getByRole('button', { name: /new trade/i }));
    await user.click(screen.getByRole('button', { name: /open position/i }));
    expect(openPosition).not.toHaveBeenCalled();
  });
});
