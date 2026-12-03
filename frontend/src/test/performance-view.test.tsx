import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PerformanceView } from '../components/views/PerformanceView.js';
import { getBacktests, getPerformance, runBacktest } from '../api/backtesting.js';
import { renderWithQuery } from './test-utils.js';

vi.mock('../api/backtesting.js', () => ({
  getBacktests: vi.fn(),
  getPerformance: vi.fn(),
  runBacktest: vi.fn(),
}));

const perf = { data: { totalBacktests: 2, completedBacktests: 1, averageReturnPct: 5.5, averageWinRate: 60, averageProfitFactor: 1.5, averageMaxDrawdownPct: 10 } };
const backtests = { data: [{ id: 'b1', name: 'BT1', symbol: 'BTC', startDate: '2026-01-01', endDate: '2026-02-01', initialCapital: '10000', status: 'COMPLETED', createdAt: '2026-01-01', completedAt: '2026-02-01', result: { totalReturnPct: '12.3', totalReturnUsd: '1230', winRate: '55', profitFactor: '1.2', maxDrawdownPct: '8', maxDrawdownUsd: '800', averageReturnPct: '1', totalTrades: 2, winningTrades: 1, losingTrades: 1, totalFees: '1', totalSlippage: '1' } }] };

describe('PerformanceView', () => {
  beforeEach(() => {
    localStorage.setItem('moneda-lang', 'en');
    vi.mocked(getBacktests).mockReset();
    vi.mocked(getPerformance).mockReset();
    vi.mocked(runBacktest).mockReset();
  });

  it('shows loading, error, and retry', async () => {
    vi.mocked(getPerformance).mockResolvedValue(perf as any);
    vi.mocked(getBacktests).mockImplementation(() => new Promise(() => {}));
    const { unmount } = renderWithQuery(<PerformanceView />);
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    unmount();

    vi.mocked(getBacktests).mockRejectedValue(new Error('perf fail'));
    renderWithQuery(<PerformanceView />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/perf fail/i), { timeout: 8000 });
  });

  it('renders metrics/history and runs backtest with default dates initialized', async () => {
    const user = userEvent.setup();
    vi.mocked(getPerformance).mockResolvedValue(perf as any);
    vi.mocked(getBacktests).mockResolvedValue(backtests as any);
    vi.mocked(runBacktest).mockResolvedValue({ data: backtests.data[0] } as any);

    renderWithQuery(<PerformanceView />);
    expect(await screen.findByText('Performance & Backtesting')).toBeInTheDocument();
    expect(screen.getByText('5.50%')).toBeInTheDocument();
    expect(screen.getByText('BT1')).toBeInTheDocument();
    expect(screen.getAllByText('+12.3%').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /run backtest/i }));
    const start = screen.getByLabelText(/start date/i) as HTMLInputElement;
    const end = screen.getByLabelText(/end date/i) as HTMLInputElement;
    expect(start.value).not.toBe('');
    expect(end.value).not.toBe('');
    await user.clear(screen.getByRole('textbox', { name: /symbol/i }));
    await user.type(screen.getByRole('textbox', { name: /symbol/i }), 'eth');
    await user.click(screen.getByRole('button', { name: /^execute$/i }));

    await waitFor(() => expect(runBacktest).toHaveBeenCalled());
    expect(vi.mocked(runBacktest).mock.calls[0][0]).toMatchObject({ symbol: 'ETH', initialCapital: 10000, strategy: 'buy_and_hold' });
    expect(vi.mocked(runBacktest).mock.calls[0][0].startDate).toBe(start.value);
    expect(vi.mocked(runBacktest).mock.calls[0][0].endDate).toBe(end.value);
  });
});
