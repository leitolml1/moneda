import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OpportunitiesView } from '../components/views/OpportunitiesView.js';
import { useOpportunities, usePipelineRuns, useRunAnalysis } from '../api/queries.js';
import { makeOpportunity, renderWithQuery } from './test-utils.js';

vi.mock('../api/queries.js', () => ({ useOpportunities: vi.fn(), usePipelineRuns: vi.fn(), useRunAnalysis: vi.fn() }));

const opps = [
  makeOpportunity({ symbol: 'BTC', name: 'Bitcoin', classification: 'STRONG', riskLevel: 'LOW', score: 90 }),
  makeOpportunity({ symbol: 'ETH', name: 'Ethereum', cmcId: 2, classification: 'WATCHLIST', riskLevel: 'HIGH', score: 40, summary: 'ETH summary', detectors: [{ symbol: 'ETH', name: 'Ethereum', detector: 'volume_spike', confidence: 0.5, triggered: false, indicators: { volume: 1.2 }, conditions: [], riskWarnings: ['Risky'], dataQuality: {} }], scoreBreakdown: { score: 40, classification: 'WATCHLIST', components: { volume: 1, momentum: 1, relativeStrength: 1, trend: 1, liquidity: 1, correlationAdjustment: 0 }, penalties: {}, missingComponents: ['trend'], correlationAdjustment: 0 } }),
];

describe('OpportunitiesView', () => {
  beforeEach(() => {
    vi.mocked(useOpportunities).mockReset();
    vi.mocked(usePipelineRuns).mockReset();
    vi.mocked(useRunAnalysis).mockReset();
  });

  it('handles loading, error, empty and filters', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    vi.mocked(usePipelineRuns).mockReturnValue({ data: { data: [] }, isLoading: false, error: null } as any);
    vi.mocked(useRunAnalysis).mockReturnValue({ mutate: vi.fn(), isPending: false, error: null, data: null } as any);
    vi.mocked(useOpportunities).mockReturnValue({ isLoading: true, error: null, data: undefined, refetch } as any);
    const { unmount } = renderWithQuery(<OpportunitiesView />);
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    unmount();

    vi.mocked(useOpportunities).mockReturnValue({ isLoading: false, error: new Error('fail'), data: undefined, refetch } as any);
    const { unmount: u2 } = renderWithQuery(<OpportunitiesView />);
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
    u2();

    vi.mocked(useOpportunities).mockReturnValue({ isLoading: false, error: null, data: { data: opps }, refetch } as any);
    renderWithQuery(<OpportunitiesView />);
    await user.selectOptions(screen.getByLabelText(/filter by classification/i), 'WATCHLIST');
    expect(screen.getByText('ETH')).toBeInTheDocument();
    expect(screen.queryByText('BTC')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/filter by risk/i), 'LOW');
    expect(screen.getByText(/no opportunities match these filters/i)).toBeInTheDocument();
  });

  it('expands details, runs analysis, shows pipeline runs', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    vi.mocked(useOpportunities).mockReturnValue({ isLoading: false, error: null, data: { data: opps }, refetch: vi.fn() } as any);
    vi.mocked(usePipelineRuns).mockReturnValue({ data: { data: [{ id: 'r1', symbol: 'BTC', score: 90, classification: 'STRONG', detectedAt: '2026-11-23T00:00:00.000Z' }] }, isLoading: false, error: null } as any);
    vi.mocked(useRunAnalysis).mockReturnValue({ mutate, isPending: false, error: null, data: { data: { runId: 'run1', assetsProcessed: 10, opportunitiesFound: 2, status: 'COMPLETED' } } } as any);
    renderWithQuery(<OpportunitiesView />);

    await user.click(screen.getByRole('button', { name: /run analysis/i }));
    expect(mutate).toHaveBeenCalledWith(15);
    expect(screen.getByText(/Run run1/)).toBeInTheDocument();
    expect(screen.getByText(/Recent pipeline runs/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ETH/ }));
    expect(screen.getByText('ETH summary')).toBeInTheDocument();
    expect(screen.getByText(/Missing: trend/)).toBeInTheDocument();
    expect(screen.getByText(/Risky/)).toBeInTheDocument();
  });
});
