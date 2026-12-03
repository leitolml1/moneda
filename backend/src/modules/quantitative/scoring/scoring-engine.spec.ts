import { makeAsset } from '../../../../test/fixtures.js';
import type { DetectorResult, DetectorName } from '../quantitative.types.js';
import { ScoringEngine } from './scoring-engine.js';

const config = {
  volumeWeight: 0.25,
  momentumWeight: 0.25,
  relativeStrengthWeight: 0.2,
  trendWeight: 0.15,
  liquidityWeight: 0.15,
  thresholdStrong: 80,
  thresholdInteresting: 65,
  thresholdWatchlist: 45,
};

function detection(detector: DetectorName, confidence: number): DetectorResult {
  return {
    symbol: 'TEST',
    name: 'Test Coin',
    detector,
    confidence,
    triggered: confidence > 0,
    indicators: {},
    conditions: [],
    riskWarnings: [],
    dataQuality: {},
  };
}

const allDetectors = (confidence: number): DetectorResult[] => [
  detection('volume_spike', confidence),
  detection('momentum', confidence),
  detection('relative_strength', confidence),
  detection('market_anomaly', confidence),
  detection('breakout', confidence),
];

const indicators = {
  volumeRatio: 5,
  rsi14: 55,
  trendConsistency: 1,
};

const context = { btcVolume24h: 30_000_000_000, totalVolume24h: 100_000_000_000 };

describe('ScoringEngine', () => {
  it('applies configured weights to fully triggered components', () => {
    const result = new ScoringEngine(config).score(
      makeAsset({ turnover: 10 }),
      allDetectors(100),
      indicators,
      context,
    );

    expect(result.score).toBe(100);
    expect(result.classification).toBe('STRONG');
    expect(result.components.volume).toBe(100);
    expect(result.components.momentum).toBe(100);
    expect(result.components.liquidity).toBe(100);
    expect(result.penalties).toEqual({});
  });

  it('penalizes and reports missing components', () => {
    const result = new ScoringEngine(config).score(makeAsset(), [], indicators, context);

    expect(result.score).toBe(0);
    expect(result.classification).toBe('DISCARDED');
    expect(result.missingComponents).toEqual(
      expect.arrayContaining(['volume', 'momentum', 'relativeStrength', 'trend']),
    );
    expect(result.penalties.volume).toBe(25);
    expect(result.components.correlationAdjustment).toBeGreaterThan(0);
  });

  it('uses configurable classification thresholds', () => {
    const engine = new ScoringEngine({ ...config, thresholdInteresting: 85, thresholdStrong: 95 });
    const result = engine.score(makeAsset(), allDetectors(80), { ...indicators, volumeRatio: 1 }, context);

    expect(result.score).toBeGreaterThanOrEqual(45);
    expect(result.score).toBeLessThan(85);
    expect(result.classification).toBe('WATCHLIST');
  });

  it('penalizes illiquid assets', () => {
    const illiquid = makeAsset({ volume24h: 1_000, marketCap: 1_000, turnover: 0 });
    const result = new ScoringEngine(config).score(illiquid, allDetectors(100), indicators, context);

    expect(result.components.liquidity).toBe(10);
    expect(result.penalties.liquidity).toBe(40);
    expect(result.score).toBeLessThan(100);
  });

  it('never produces NaN when indicators are missing', () => {
    const result = new ScoringEngine(config).score(makeAsset(), allDetectors(50), {}, context);
    expect(Number.isNaN(result.score)).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
