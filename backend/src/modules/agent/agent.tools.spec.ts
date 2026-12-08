import type { AppConfigService } from '../../config/app-config.service.js';
import type { MarketDataService } from '../market-data/market-data.service.js';
import type { CacheResult, MarketOverview } from '../market-data/market-data.types.js';
import type { PipelineService } from '../quantitative/pipeline/pipeline.service.js';
import type { QuantitativeService } from '../quantitative/quantitative.service.js';
import type {
  DetectorName,
  DetectorResult,
  QuantitativeOpportunity,
} from '../quantitative/quantitative.types.js';
import { AgentTools } from './agent.tools.js';

function makeConfig(values: Record<string, unknown> = {}): AppConfigService {
  const merged: Record<string, unknown> = {
    DATABASE_URL: 'postgresql://test',
    ANALYSIS_CACHE_TTL_SECONDS: 180,
    ...values,
  };

  return {
    get: (key: string) => merged[key],
  } as unknown as AppConfigService;
}

function makeDetector(
  detector: DetectorName,
  overrides: Partial<DetectorResult> = {},
): DetectorResult {
  return {
    symbol: 'SOL',
    name: 'Solana',
    detector,
    confidence: 80,
    triggered: true,
    indicators: { rsi14: 62, return7d: 0.08, volumeRatio: 3 },
    conditions: [`${detector} condition`],
    riskWarnings: [],
    dataQuality: { quality: 1 },
    ...overrides,
  };
}

function makeOpportunity(
  symbol: string,
  score: number,
  overrides: Partial<QuantitativeOpportunity> = {},
): QuantitativeOpportunity {
  const classification = score >= 80 ? 'STRONG' : score >= 65 ? 'INTERESTING' : score >= 45 ? 'WATCHLIST' : 'DISCARDED';

  return {
    symbol,
    name: `${symbol} Name`,
    cmcId: symbol.length,
    slug: symbol.toLowerCase(),
    rank: 10,
    price: 100,
    volume24h: 1_000_000_000,
    marketCap: 10_000_000_000,
    lastUpdated: '2026-11-23T10:00:00.000Z',
    score,
    classification,
    riskLevel: 'MEDIUM',
    primaryDetector: 'momentum',
    summary: `${symbol} summary`,
    detectors: [makeDetector('momentum', { symbol, name: `${symbol} Name` })],
    scoreBreakdown: {
      score,
      classification,
      components: {
        volume: 50,
        momentum: 70,
        relativeStrength: 60,
        trend: 55,
        liquidity: 90,
        correlationAdjustment: 0,
      },
      penalties: {},
      missingComponents: [],
      correlationAdjustment: 0,
    },
    detectedAt: '2026-11-23T10:05:00.000Z',
    dataFreshness: '2026-11-23T10:00:00.000Z',
    ...overrides,
  };
}

const sol = makeOpportunity('SOL', 82, {
  primaryDetector: 'breakout',
  detectors: [
    makeDetector('momentum', { symbol: 'SOL', name: 'Solana', confidence: 84 }),
    makeDetector('volume_spike', {
      symbol: 'SOL',
      name: 'Solana',
      confidence: 76,
      indicators: { volumeRatio: 4.2, currentVolume: 4_000_000, avgVolume: 1_000_000 },
    }),
    makeDetector('breakout', {
      symbol: 'SOL',
      name: 'Solana',
      confidence: 70,
      triggered: false,
      conditions: ['Price 99.00 below resistance 120.00'],
    }),
  ],
});

const avax = makeOpportunity('AVAX', 71, {
  riskLevel: 'LOW',
  primaryDetector: 'breakout',
  detectors: [
    makeDetector('momentum', { symbol: 'AVAX', name: 'Avalanche', confidence: 60 }),
    makeDetector('breakout', {
      symbol: 'AVAX',
      name: 'Avalanche',
      confidence: 82,
      conditions: ['Price 112.00 above recent high 100.00'],
    }),
  ],
});

const near = makeOpportunity('NEAR', 55, {
  primaryDetector: 'breakout',
  detectors: [
    makeDetector('momentum', { symbol: 'NEAR', name: 'NEAR', confidence: 40, triggered: false }),
    makeDetector('breakout', {
      symbol: 'NEAR',
      name: 'NEAR',
      confidence: 0,
      triggered: false,
      conditions: ['Price 9.80 near resistance 10.00'],
      riskWarnings: ['Breakout without volume confirmation may fail'],
    }),
  ],
});

const eth = makeOpportunity('ETH', 62, {
  riskLevel: 'HIGH',
  detectors: [
    makeDetector('momentum', {
      symbol: 'ETH',
      name: 'Ethereum',
      confidence: 50,
      indicators: { rsi14: 45, return7d: 0.02, volatility7d: 0.12 },
    }),
    makeDetector('volume_spike', {
      symbol: 'ETH',
      name: 'Ethereum',
      confidence: 0,
      triggered: false,
    }),
  ],
});

const doge = makeOpportunity('DOGE', 30, {
  detectors: [
    makeDetector('volume_spike', {
      symbol: 'DOGE',
      name: 'Dogecoin',
      confidence: 91,
      conditions: ['Volume ratio 12.00x exceeds threshold 2x'],
      indicators: { volumeRatio: 12, currentVolume: 9_000_000, avgVolume: 750_000 },
    }),
  ],
});

const analysis = [sol, avax, near, eth, doge];

const overview: MarketOverview = {
  generatedAt: '2026-11-23T10:05:00.000Z',
  global: {
    totalMarketCapUsd: 2_000_000_000_000,
    totalVolume24hUsd: 100_000_000_000,
    totalMarketCapYesterdayUsd: null,
    marketCapChange24hPct: 1.2,
    volumeChange24hPct: -3,
    btcDominance: 58.5,
    ethDominance: 10.2,
    btcDominanceChange24hPct: 0.1,
    ethDominanceChange24hPct: 0.1,
    activeCryptocurrencies: 8_000,
    activeMarketPairs: 100_000,
    lastUpdated: '2026-11-23T10:00:00.000Z',
  },
  breadth: {
    scanned: 100,
    advancing: 60,
    declining: 40,
    unchanged: 0,
    advancePct: 60,
    medianChange24h: 0.5,
    medianChange7d: -1.5,
  },
  topGainers24h: [],
  topLosers24h: [],
  topVolume: [],
  btc: null,
  eth: null,
};

const overviewResult: CacheResult<MarketOverview> = {
  value: overview,
  fetchedAt: '2026-11-23T10:05:00.000Z',
  stale: false,
  warnings: [],
};

function makeServices(overrides: {
  databaseUrl?: string | null;
  analysis?: QuantitativeOpportunity[];
  history?: Awaited<ReturnType<PipelineService['getRecentOpportunities']>>;
} = {}) {
  const analyzeAssets = vi.fn().mockResolvedValue(overrides.analysis ?? analysis);
  const getRecentOpportunities = vi.fn().mockResolvedValue(overrides.history ?? []);
  const getOpportunityById = vi.fn();
  const marketData = {
    getOverview: vi.fn().mockResolvedValue(overviewResult),
  } as unknown as MarketDataService;
  const quantitative = {
    analyzeAssets,
    getOpportunityBySymbol: vi.fn().mockResolvedValue(sol),
  } as unknown as QuantitativeService;
  const pipeline = {
    getRecentOpportunities,
    getOpportunityById,
  } as unknown as PipelineService;
  const config = makeConfig({
    DATABASE_URL: overrides.databaseUrl === null ? undefined : (overrides.databaseUrl ?? 'postgresql://test'),
  });

  return {
    marketData,
    quantitative,
    pipeline,
    config,
    mocks: { analyzeAssets, getRecentOpportunities, getOpportunityById },
  };
}

describe('AgentTools', () => {
  it('returns ranked opportunities excluding discarded assets by default', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_top_opportunities', { limit: 2 }, context);

    expect(result.ok).toBe(true);
    const data = result.payload.data as { rows: { symbol: string; score: number }[] };
    expect(data.rows.map((row) => row.symbol)).toEqual(['SOL', 'AVAX']);
    expect(result.citations[0]?.source).toBe('quantitative-engine');
    expect(result.citations[0]?.symbols).toEqual(['SOL', 'AVAX']);
  });

  it('includes discarded assets only when requested', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute(
      'get_top_opportunities',
      { limit: 10, include_discarded: true },
      context,
    );

    const data = result.payload.data as { rows: { symbol: string }[] };
    expect(data.rows.some((row) => row.symbol === 'DOGE')).toBe(true);
  });

  it('returns only triggered volume anomalies ordered by confidence', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_volume_anomalies', { limit: 5 }, context);

    const data = result.payload.data as { signals: { symbol: string }[] };
    expect(data.signals.map((signal) => signal.symbol)).toEqual(['DOGE', 'SOL']);
    expect(result.warnings.join(' ')).toContain('no implica');
  });

  it('separates confirmed breakouts from potential candidates', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_breakout_candidates', { limit: 5 }, context);

    const data = result.payload.data as {
      confirmedBreakouts: { symbol: string; confirmed: boolean }[];
      potentialCandidates: { symbol: string; confirmed: boolean }[];
    };

    expect(data.confirmedBreakouts.map((row) => row.symbol)).toEqual(['AVAX']);
    expect(data.confirmedBreakouts.every((row) => row.confirmed)).toBe(true);
    expect(data.potentialCandidates.map((row) => row.symbol)).toEqual(['NEAR']);
    expect(data.potentialCandidates.every((row) => !row.confirmed)).toBe(true);
  });

  it('compares two assets with deterministic deltas', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute(
      'compare_assets',
      { symbol_a: 'sol', symbol_b: 'eth' },
      context,
    );

    const data = result.payload.data as {
      assets: { symbol: string }[];
      comparison: { higherScore: string; scoreDelta: number; lowerRisk: string };
    };

    expect(data.assets.map((asset) => asset.symbol)).toEqual(['SOL', 'ETH']);
    expect(data.comparison.higherScore).toBe('SOL');
    expect(data.comparison.scoreDelta).toBe(20);
    expect(data.comparison.lowerRisk).toBe('SOL');
  });

  it('reports aggregate market risk from real data', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_market_risk', {}, context);

    const data = result.payload.data as {
      riskCounts: Record<string, number>;
      highRiskAssets: { symbol: string }[];
    };

    expect(data.riskCounts.HIGH).toBe(1);
    expect(data.highRiskAssets.map((asset) => asset.symbol)).toContain('ETH');
    expect(result.warnings.join(' ')).toContain('no es una probabilidad');
  });

  it('falls back to live analysis when persistence is disabled', async () => {
    const services = makeServices({ databaseUrl: null });
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_signal_history', { limit: 3 }, context);

    const data = result.payload.data as { mode: string; reason: string };
    expect(data.mode).toBe('live-fallback');
    expect(data.reason).toContain('DATABASE_URL');
    expect(services.mocks.getRecentOpportunities).not.toHaveBeenCalled();
    expect(result.warnings.join(' ')).toContain('no histórico');
  });

  it('returns persisted signal history when the database is available', async () => {
    const services = makeServices({
      history: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          symbol: 'SOL',
          name: 'Solana',
          score: 82,
          classification: 'STRONG',
          riskLevel: 'MEDIUM',
          primaryDetector: 'BREAKOUT',
          detectedAt: new Date('2026-11-23T10:00:00.000Z'),
          summary: 'persisted',
        },
      ],
    });
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('get_signal_history', { limit: 5 }, context);

    const data = result.payload.data as { mode: string; rows: { symbol: string }[] };
    expect(data.mode).toBe('persisted');
    expect(data.rows[0]?.symbol).toBe('SOL');
    expect(result.citations[0]?.source).toBe('pipeline-history');
    expect(services.mocks.analyzeAssets).not.toHaveBeenCalled();
  });

  it('explains live opportunities by symbol', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute(
      'explain_opportunity',
      { symbol: 'sol' },
      context,
    );

    expect(result.ok).toBe(true);
    const data = result.payload.data as { mode: string; opportunity: { symbol: string } };
    expect(data.mode).toBe('live');
    expect(data.opportunity.symbol).toBe('SOL');
  });

  it('rejects invalid tool arguments without throwing', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'es');
    const result = await tools.execute('explain_opportunity', {}, context);

    expect(result.ok).toBe(false);
    expect(result.summary).toContain('Argumentos inválidos');
    expect(result.payload.error).toBe('TOOL_ERROR');
  });

  it('rejects unknown tools', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const result = await tools.execute('drop_database', {}, tools.createContext(undefined, 'es'));

    expect(result.ok).toBe(false);
    expect(result.payload.error).toBe('UNKNOWN_TOOL');
  });

  it('reuses one analysis snapshot across tools and contexts within the TTL', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );

    await tools.execute('get_top_opportunities', {}, tools.createContext(undefined, 'es'));
    await tools.execute('get_momentum_signals', {}, tools.createContext(undefined, 'es'));

    expect(services.mocks.analyzeAssets).toHaveBeenCalledTimes(1);
  });

  it('localizes citations, warnings and summaries in English', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const context = tools.createContext(undefined, 'en');

    const overviewResult = await tools.execute('get_market_overview', {}, context);
    expect(overviewResult.summary).toContain('Market breadth');
    expect(overviewResult.citations[0]?.label).toBe('CoinMarketCap market data');

    const topResult = await tools.execute('get_top_opportunities', { limit: 2 }, context);
    expect(topResult.summary).toContain('opportunities');
    expect(topResult.warnings.join(' ')).toContain('not a probability of profit');
    expect(topResult.citations[0]?.label).toBe('Deterministic quantitative engine');
  });

  it('returns the English live fallback warning when persistence is disabled', async () => {
    const services = makeServices({ databaseUrl: null });
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const result = await tools.execute(
      'get_signal_history',
      { limit: 3 },
      tools.createContext(undefined, 'en'),
    );

    expect(result.summary).toContain('No persisted history');
    expect(result.warnings.join(' ')).toContain('current analysis, not historical');
  });

  it('reports invalid tool arguments in English', async () => {
    const services = makeServices();
    const tools = new AgentTools(
      services.marketData,
      services.quantitative,
      services.pipeline,
      services.config,
    );
    const result = await tools.execute(
      'explain_opportunity',
      {},
      tools.createContext(undefined, 'en'),
    );

    expect(result.ok).toBe(false);
    expect(result.summary).toContain('Invalid arguments');
  });
});
