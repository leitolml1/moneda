import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.js';
import { renderWithQuery } from './test-utils.js';

vi.mock('../hooks/useCommandPalette.js', () => ({ useCommandPalette: () => ({ open: false, query: '', inputRef: { current: null }, openPalette: vi.fn(), closePalette: vi.fn(), setQuery: vi.fn() }) }));
vi.mock('../hooks/useClocks.js', () => ({ useClocks: () => ({ local: '00:00:00', nyc: '00:00', lon: '00:00', tyo: '00:00' }) }));
vi.mock('../api/queries.js', () => ({ useAssets: () => ({ data: { data: [] }, isFetching: false }) }));
vi.mock('../components/overview/CommandPalette.js', () => ({ CommandPalette: () => null }));
vi.mock('../components/layout/TopBar.js', () => ({ TopBar: () => <div data-testid="topbar" /> }));
vi.mock('../components/layout/Sidebar.js', () => ({ Sidebar: ({ route }: { route: string }) => <div data-testid="sidebar">{route}</div> }));
vi.mock('../components/layout/ViewTabs.js', () => ({ ViewTabs: () => <div data-testid="tabs" /> }));
vi.mock('../components/views/OverviewView.js', () => ({ OverviewView: () => <div>OVERVIEW_VIEW</div> }));
vi.mock('../components/views/ScannerView.js', () => ({ ScannerView: () => <div>SCANNER_VIEW</div> }));
vi.mock('../components/views/OpportunitiesView.js', () => ({ OpportunitiesView: () => <div>OPPORTUNITIES_VIEW</div> }));
vi.mock('../components/views/AIAnalystView.js', () => ({ AIAnalystView: () => <div>AI_VIEW</div> }));
vi.mock('../components/views/PaperTradingView.js', () => ({ PaperTradingView: () => <div>PAPER_VIEW</div> }));
vi.mock('../components/views/PerformanceView.js', () => ({ PerformanceView: () => <div>PERF_VIEW</div> }));
vi.mock('../components/views/PlaceholderView.js', () => ({ PlaceholderView: ({ route }: { route: string }) => <div>PLACEHOLDER_{route}</div> }));

describe('App routes', () => {
  beforeEach(() => { window.location.hash = '#overview'; });

  it('renders real views and placeholders by route', async () => {
    const cases: Array<[string, string]> = [
      ['#overview', 'OVERVIEW_VIEW'],
      ['#scanner', 'SCANNER_VIEW'],
      ['#opportunities', 'OPPORTUNITIES_VIEW'],
      ['#ai-analyst', 'AI_VIEW'],
      ['#paper-trading', 'PAPER_VIEW'],
      ['#performance', 'PERF_VIEW'],
      ['#watchlist', 'PLACEHOLDER_watchlist'],
      ['#settings', 'PLACEHOLDER_settings'],
    ];
    for (const [hash, text] of cases) {
      window.location.hash = hash;
      const { unmount } = renderWithQuery(<App />);
      expect(await screen.findByText(text)).toBeInTheDocument();
      unmount();
    }
  });
});
