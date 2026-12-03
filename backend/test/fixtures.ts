import type { MarketAsset } from '../src/modules/market-data/market-data.types.js';
import type {
  MarketContext,
  QuantitativeOpportunity,
} from '../src/modules/quantitative/quantitative.types.js';

export function makeAsset(overrides: Partial<MarketAsset> = {}): MarketAsset {
  return {
    cmcId: 1,
    name: 'Test Coin',
    symbol: 'TEST',
    slug: 'test-coin',
    rank: 10,
    price: 100,
    volume24h: 500_000_000,
    volumeChange24h: 0.2,
    marketCap: 10_000_000_000,
    fullyDilutedMarketCap: null,
    circulatingSupply: 100_000_000,
    totalSupply: 100_000_000,
    maxSupply: null,
    marketPairs: 500,
    dominance: 0.5,
    turnover: 0.05,
    percentChange1h: 0.01,
    percentChange24h: 0.03,
    percentChange7d: 0.08,
    percentChange30d: 0.15,
    percentChange60d: null,
    percentChange90d: null,
    percentChange1y: null,
    lastUpdated: '2026-11-22T12:00:00.000Z',
    ...overrides,
  };
}

export function makeContext(overrides: Partial<MarketContext> = {}): MarketContext {
  return {
    btc: {
      symbol: 'BTC',
      price: 60_000,
      percentChange24h: 0.01,
      percentChange7d: 0.02,
      volume24h: 30_000_000_000,
    },
    eth: {
      symbol: 'ETH',
      price: 3_000,
      percentChange24h: 0.015,
      percentChange7d: 0.03,
      volume24h: 15_000_000_000,
    },
    totalMarketCapUsd: 2_000_000_000_000,
    totalVolume24hUsd: 100_000_000_000,
    btcDominance: 50,
    ...overrides,
  };
}

export function makeCandles(
  count: number,
  options: { base?: number; dailyChange?: number; volume?: number; lastVolumeMultiplier?: number } = {},
): { timestamp: number; price: number; volume: number }[] {
  const { base = 100, dailyChange = 0.01, volume = 1_000_000, lastVolumeMultiplier = 1 } = options;

  return Array.from({ length: count }, (_, index) => ({
    timestamp: 1_700_000_000_000 + index * 86_400_000,
    price: base * (1 + dailyChange) ** index,
    volume: index === count - 1 ? volume * lastVolumeMultiplier : volume,
  }));
}

export function makeOpportunity(): QuantitativeOpportunity {
  const asset = makeAsset();

  return {
    symbol: asset.symbol,
    name: asset.name,
    cmcId: asset.cmcId,
    slug: asset.slug,
    rank: asset.rank,
    price: asset.price,
    volume24h: asset.volume24h,
    marketCap: asset.marketCap,
    lastUpdated: asset.lastUpdated,
    score: 72.5,
    classification: 'INTERESTING' as const,
    riskLevel: 'MEDIUM' as const,
    primaryDetector: 'momentum' as const,
    summary: 'test summary',
    detectedAt: '2026-11-22T12:00:00.000Z',
    dataFreshness: asset.lastUpdated ?? 'live',
    detectors: [
      {
        symbol: asset.symbol,
        name: asset.name,
        detector: 'momentum' as const,
        confidence: 80,
        triggered: true,
        indicators: { rsi14: 62, ema20: 101, ema50: 98 },
        conditions: ['EMA20 above EMA50'],
        riskWarnings: ['watch volatility'],
        dataQuality: { candleCount: 100, quality: 1 },
      },
    ],
    scoreBreakdown: {
      score: 72.5,
      classification: 'INTERESTING' as const,
      components: {
        volume: 60,
        momentum: 80,
        relativeStrength: 70,
        trend: 65,
        liquidity: 90,
        correlationAdjustment: 4.5,
      },
      penalties: { liquidity: 9 },
      missingComponents: [],
      correlationAdjustment: 4.5,
    },
  };
}
