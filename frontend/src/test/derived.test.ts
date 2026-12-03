import { describe, expect, it } from 'vitest';
import type {
  GlobalMarket,
  MarketAsset,
  MarketBreadth,
  QuantitativeOpportunity,
} from '../api/types.js';
import {
  deriveAgentSignals,
  deriveDominance,
  deriveRegime,
  deriveRiskMap,
  deriveSentiment,
  pickHeatmapAssets,
} from '../lib/derived.js';

const breadth: MarketBreadth = {
  scanned: 100,
  advancing: 71,
  declining: 29,
  unchanged: 0,
  advancePct: 71,
  medianChange24h: 0.65,
  medianChange7d: -6,
};

const global: GlobalMarket = {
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
};

function asset(symbol: string, marketCap: number, change = 0): MarketAsset {
  return {
    cmcId: symbol.length,
    name: symbol,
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

function opportunity(symbol: string, score: number, classification: QuantitativeOpportunity['classification']): QuantitativeOpportunity {
  return {
    symbol,
    name: symbol,
    cmcId: 1,
    slug: symbol.toLowerCase(),
    rank: 1,
    price: 100,
    volume24h: 2e9,
    marketCap: 1e10,
    lastUpdated: null,
    score,
    classification,
    riskLevel: 'MEDIUM',
    primaryDetector: 'momentum',
    summary: '',
    detectors: [],
    scoreBreakdown: {
      score,
      classification,
      components: { volume: 0, momentum: 0, relativeStrength: 0, trend: 0, liquidity: 0, correlationAdjustment: 0 },
      penalties: {},
      missingComponents: [],
      correlationAdjustment: 0,
    },
    detectedAt: '2026-11-23T00:00:00.000Z',
    dataFreshness: 'live',
  };
}

describe('derived market metrics', () => {
  it('derives regime and sentiment from breadth', () => {
    expect(deriveRegime(breadth).label).toBe('RISK-ON');
    expect(deriveRegime({ ...breadth, advancePct: 20 }).label).toBe('RISK-OFF');
    expect(deriveRegime({ ...breadth, advancePct: 50 }).label).toBe('NEUTRAL');
    expect(deriveSentiment(breadth).value).toBeGreaterThan(50);
    expect(deriveSentiment({ ...breadth, advancePct: 1, medianChange24h: -20 }).label).toBe('Extreme Fear');
  });

  it('derives dominance rows that sum to 100', () => {
    const rows = deriveDominance(global);
    expect(rows.map((row) => row.symbol)).toEqual(['BTC', 'ETH', 'ALT']);
    expect(rows.reduce((total, row) => total + row.value, 0)).toBeCloseTo(100);
  });

  it('derives risk map from real 24h changes', () => {
    const rows = deriveRiskMap([asset('BTC', 1e12, 2), asset('ETH', 4e11, -2), asset('SOL', 1e11, 1)]);
    expect(rows.map((row) => row.symbol)).toEqual(['BTC', 'ETH', 'SOL']);
    expect(rows[0].longPct).toBeGreaterThan(rows[1].longPct);
  });

  it('summarizes active signals and ranks heatmap assets', () => {
    const signals = deriveAgentSignals([
      opportunity('BTC', 90, 'STRONG'),
      opportunity('ETH', 60, 'WATCHLIST'),
      opportunity('SOL', 20, 'DISCARDED'),
    ]);
    expect(signals.signals).toBe(2);
    expect(signals.strong).toBe(1);
    expect(signals.volumeUsd).toBe(4e9);

    const picked = pickHeatmapAssets([asset('BTC', 1e12), asset('ETH', 4e11), asset('SOL', 1e11)], 2);
    expect(picked.map((item) => item.symbol)).toEqual(['BTC', 'ETH']);
  });
});
