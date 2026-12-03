import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { I18nProvider } from '../i18n/I18nProvider.js';
import type { AssetWithChart, MarketAsset, MarketOverview, QuantitativeOpportunity } from '../api/types.js';

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
}

export function renderWithQuery(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  const queryClient = createTestQueryClient();
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <I18nProvider>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </I18nProvider>
    );
  }
  return { ...render(ui, { wrapper: Wrapper, ...options }), queryClient };
}

export function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function makeAsset(overrides: Partial<MarketAsset> = {}): MarketAsset {
  return {
    cmcId: 1, name: 'Bitcoin', symbol: 'BTC', slug: 'bitcoin', rank: 1, price: 100,
    volume24h: 1_000_000_000, volumeChange24h: null, marketCap: 1_000_000_000_000,
    fullyDilutedMarketCap: null, circulatingSupply: null, totalSupply: null, maxSupply: null,
    marketPairs: null, dominance: null, turnover: null, percentChange1h: null,
    percentChange24h: 1.2, percentChange7d: -0.5, percentChange30d: null, percentChange60d: null,
    percentChange90d: null, percentChange1y: null, lastUpdated: null, ...overrides,
  };
}

export function makeOverview(overrides: Partial<MarketOverview> = {}): MarketOverview {
  return {
    generatedAt: '2026-11-23T00:00:00.000Z',
    global: {
      totalMarketCapUsd: 2_000_000_000_000, totalVolume24hUsd: 50_000_000_000,
      totalMarketCapYesterdayUsd: null, marketCapChange24hPct: 1, volumeChange24hPct: -2,
      btcDominance: 58.9, ethDominance: 10.1, btcDominanceChange24hPct: 0.1,
      ethDominanceChange24hPct: 0.1, activeCryptocurrencies: 8000, activeMarketPairs: 100000, lastUpdated: null,
    },
    breadth: { scanned: 100, advancing: 71, declining: 29, unchanged: 0, advancePct: 71, medianChange24h: 0.65, medianChange7d: -6 },
    topGainers24h: [], topLosers24h: [], topVolume: [],
    btc: makeAsset(), eth: makeAsset({ symbol: 'ETH', name: 'Ethereum', cmcId: 2, slug: 'ethereum' }),
    ...overrides,
  };
}

export function makeOpportunity(overrides: Partial<QuantitativeOpportunity> = {}): QuantitativeOpportunity {
  return {
    symbol: 'BTC', name: 'Bitcoin', cmcId: 1, slug: 'bitcoin', rank: 1, price: 100,
    volume24h: 2_000_000_000, marketCap: 1_000_000_000_000, lastUpdated: null, score: 82,
    classification: 'STRONG', riskLevel: 'LOW', primaryDetector: 'momentum', summary: 'Strong momentum',
    detectors: [{
      symbol: 'BTC', name: 'Bitcoin', detector: 'momentum', confidence: 0.9, triggered: true,
      indicators: { rsi: 62 }, conditions: ['RSI above 60'], riskWarnings: [], dataQuality: {},
    }],
    scoreBreakdown: {
      score: 82, classification: 'STRONG',
      components: { volume: 10, momentum: 20, relativeStrength: 15, trend: 20, liquidity: 10, correlationAdjustment: 0 },
      penalties: {}, missingComponents: [], correlationAdjustment: 0,
    },
    detectedAt: '2026-11-23T00:00:00.000Z', dataFreshness: 'live', ...overrides,
  };
}

export function makeAssetWithChart(overrides: Partial<AssetWithChart> = {}): AssetWithChart {
  return {
    ...makeAsset(),
    chart: { cmcId: 1, range: '1Y', points: [{ timestamp: 1, price: 100, volume: 1, marketCap: 1 }, { timestamp: 2, price: 110, volume: 1, marketCap: 1 }], fetchedAt: '2026-11-23T00:00:00.000Z' },
    ...overrides,
  };
}

export const cacheMeta = { fetchedAt: '2026-11-23T00:00:00.000Z', stale: false, source: 'coinmarketcap' as const, mode: 'keyless' as const, warnings: [] };
