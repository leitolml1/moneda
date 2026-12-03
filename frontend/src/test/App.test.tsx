import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.js';
import { getAgentStatus } from '../api/agent.js';
import { getAsset, getAssets, getOverview } from '../api/market.js';
import { getOpportunities, getOpportunity, getPipelineRuns } from '../api/quantitative.js';
import type {
  AssetWithChart,
  MarketAsset,
  MarketOverview,
  QuantitativeOpportunity,
} from '../api/types.js';
import { I18nProvider } from '../i18n/I18nProvider.js';

vi.mock('../api/agent.js', () => ({
  getAgentStatus: vi.fn(),
  sendAgentMessage: vi.fn(),
}));

vi.mock('../api/market.js', () => ({
  getOverview: vi.fn(),
  getAssets: vi.fn(),
  getAsset: vi.fn(),
  getDiagnostics: vi.fn(),
}));

vi.mock('../api/quantitative.js', () => ({
  getOpportunities: vi.fn(),
  getOpportunity: vi.fn(),
  getPipelineRuns: vi.fn(),
  runAnalysis: vi.fn(),
}));

function makeAsset(symbol: string, marketCap: number, change = 0): MarketAsset {
  return {
    cmcId: symbol.length,
    name: `${symbol} Name`,
    symbol,
    slug: symbol.toLowerCase(),
    rank: 1,
    price: 100,
    volume24h: 1e9,
    volumeChange24h: null,
    marketCap,
    fullyDilutedMarketCap: null,
    circulatingSupply: null,
    totalSupply: null,
    maxSupply: null,
    marketPairs: null,
    dominance: null,
    turnover: null,
    percentChange1h: null,
    percentChange24h: change,
    percentChange7d: null,
    percentChange30d: null,
    percentChange60d: null,
    percentChange90d: null,
    percentChange1y: null,
    lastUpdated: null,
  };
}

const assets = [
  makeAsset('BTC', 1e12, 1.2),
  makeAsset('ETH', 4e11, -0.8),
  makeAsset('SEI', 1e9, -14.45),
];

const overview: MarketOverview = {
  generatedAt: '2026-11-23T00:00:00.000Z',
  global: {
    totalMarketCapUsd: 2e12,
    totalVolume24hUsd: 5e10,
    totalMarketCapYesterdayUsd: null,
    marketCapChange24hPct: 1,
    volumeChange24hPct: -2,
    btcDominance: 58.9,
    ethDominance: 10.1,
    btcDominanceChange24hPct: 0.1,
    ethDominanceChange24hPct: 0.1,
    activeCryptocurrencies: 8000,
    activeMarketPairs: 100000,
    lastUpdated: null,
  },
  breadth: {
    scanned: 100,
    advancing: 71,
    declining: 29,
    unchanged: 0,
    advancePct: 71,
    medianChange24h: 0.65,
    medianChange7d: -6,
  },
  topGainers24h: [
    {
      symbol: 'BTC',
      name: 'Bitcoin',
      price: 100,
      percentChange24h: 1.2,
      percentChange7d: null,
      volume24h: 1e9,
      marketCap: 1e12,
    },
  ],
  topLosers24h: [
    {
      symbol: 'SEI',
      name: 'Sei',
      price: 100,
      percentChange24h: -14.45,
      percentChange7d: null,
      volume24h: 1e9,
      marketCap: 1e9,
    },
  ],
  topVolume: [],
  btc: assets[0],
  eth: assets[1],
};

const opportunity: QuantitativeOpportunity = {
  symbol: 'BTC',
  name: 'Bitcoin',
  cmcId: 1,
  slug: 'bitcoin',
  rank: 1,
  price: 100,
  volume24h: 2e9,
  marketCap: 1e12,
  lastUpdated: null,
  score: 82,
  classification: 'STRONG',
  riskLevel: 'LOW',
  primaryDetector: 'momentum',
  summary: 'Strong momentum',
  detectors: [],
  scoreBreakdown: {
    score: 82,
    classification: 'STRONG',
    components: { volume: 0, momentum: 0, relativeStrength: 0, trend: 0, liquidity: 0, correlationAdjustment: 0 },
    penalties: {},
    missingComponents: [],
    correlationAdjustment: 0,
  },
  detectedAt: '2026-11-23T00:00:00.000Z',
  dataFreshness: 'live',
};

const meta = {
  fetchedAt: '2026-11-23T00:00:00.000Z',
  stale: false,
  source: 'coinmarketcap' as const,
  mode: 'keyless' as const,
  warnings: [],
};

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </I18nProvider>,
  );
}

describe('App', () => {
  beforeEach(() => {
    localStorage.setItem('moneda-lang', 'en');
    window.location.hash = '#overview';
    vi.mocked(getOverview).mockResolvedValue({ data: overview, meta });
    vi.mocked(getAssets).mockResolvedValue({ data: assets, meta });
    vi.mocked(getAsset).mockResolvedValue({
      data: {
        ...assets[2],
        chart: {
          cmcId: 3,
          range: '1Y',
          points: [
            { timestamp: 1, price: 0.5, volume: 1, marketCap: 1 },
            { timestamp: 2, price: 0.4, volume: 1, marketCap: 1 },
          ],
          fetchedAt: '2026-11-23T00:00:00.000Z',
        },
      } satisfies AssetWithChart,
      meta,
    });
    vi.mocked(getOpportunities).mockResolvedValue({ data: [opportunity], count: 1 });
    vi.mocked(getOpportunity).mockResolvedValue({ data: opportunity });
    vi.mocked(getPipelineRuns).mockResolvedValue({ data: [], count: 0 });
    vi.mocked(getAgentStatus).mockResolvedValue({
      data: {
        configured: true,
        model: 'llama-3.3-70b-versatile',
        language: 'es',
        tools: ['get_market_overview'],
        maxToolRounds: 4,
        disclaimer: 'No es asesoramiento financiero.',
      },
    });
  });

  it('renders the overview with live data and allows drill-in', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByText(/REGIME BASKETS/i)).toBeInTheDocument();
    expect((await screen.findAllByRole('button', { name: /BTC/ })).length).toBeGreaterThan(0);
    expect(screen.getByText(/Top Movers/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /SEI/ })[0]);

    await waitFor(() => {
      expect(screen.getByText(/SEI.*drill-in/)).toBeInTheDocument();
    });
    expect(screen.getByText(/Score 82\.0\/100/)).toBeInTheDocument();
  });

  it('opens the command palette with Ctrl+K', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText(/REGIME BASKETS/i);

    await user.keyboard('{Control>}k{/Control}');

    expect(await screen.findByRole('dialog', { name: /command search/i })).toBeInTheDocument();
  });

  it('renders the AI analyst on its route', async () => {
    window.location.hash = '#ai-analyst';
    renderApp();

    expect(await screen.findByRole('heading', { name: 'AI Analyst' })).toBeInTheDocument();
    expect(await screen.findByText(/Groq online/i)).toBeInTheDocument();
  });
});
