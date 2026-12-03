import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScannerView } from '../components/views/ScannerView.js';
import { useAssets } from '../api/queries.js';
import { makeAsset, renderWithQuery } from './test-utils.js';

vi.mock('../api/queries.js', () => ({ useAssets: vi.fn() }));
vi.mock('../hooks/useHashRoute.js', () => ({ navigate: vi.fn() }));

const assets = [
  makeAsset({ symbol: 'BTC', name: 'Bitcoin', marketCap: 1000, rank: 1, percentChange24h: 2, percentChange7d: 1 }),
  makeAsset({ symbol: 'ETH', name: 'Ethereum', cmcId: 2, marketCap: 500, rank: 2, percentChange24h: -1, percentChange7d: 3 }),
  makeAsset({ symbol: 'SOL', name: 'Solana', cmcId: 3, marketCap: 200, rank: 3, percentChange24h: 0.5, percentChange7d: -2 }),
];

describe('ScannerView', () => {
  beforeEach(() => {
    vi.mocked(useAssets).mockReset();
    localStorage.setItem('moneda-lang', 'en');
  });

  it('shows loading and error states', async () => {
    vi.mocked(useAssets).mockReturnValue({ isLoading: true, error: null, data: undefined, refetch: vi.fn() } as any);
    const { unmount } = renderWithQuery(<ScannerView onSelectSymbol={vi.fn()} />);
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    unmount();

    const refetch = vi.fn();
    vi.mocked(useAssets).mockReturnValue({ isLoading: false, error: new Error('boom'), data: undefined, refetch } as any);
    renderWithQuery(<ScannerView onSelectSymbol={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('boom');
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it('filters, sorts, and supports keyboard selection', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    vi.mocked(useAssets).mockReturnValue({ isLoading: false, error: null, data: { data: assets }, refetch: vi.fn() } as any);
    renderWithQuery(<ScannerView onSelectSymbol={onSelect} />);

    await user.type(screen.getByPlaceholderText(/filter symbol or name/i), 'eth');
    expect(screen.getByText('ETH')).toBeInTheDocument();
    expect(screen.queryByText('SOL')).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText(/filter symbol or name/i));
    await user.click(screen.getByRole('button', { name: 'ASSET' }));
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('BTC');

    const ethRow = screen.getByRole('row', { name: /inspect eth/i });
    ethRow.focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('ETH');
  });
});
