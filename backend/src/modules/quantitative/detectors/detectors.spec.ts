import { makeAsset, makeCandles, makeContext } from '../../../../test/fixtures.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';
import { BreakoutDetector } from './breakout.detector.js';
import { MarketAnomalyDetector } from './market-anomaly.detector.js';
import { MomentumDetector } from './momentum.detector.js';
import { RelativeStrengthDetector } from './relative-strength.detector.js';
import { VolumeSpikeDetector } from './volume-spike.detector.js';

function makeIndicators(overrides: Partial<IndicatorOutputs> = {}): IndicatorOutputs {
  return {
    ema20: 105,
    ema50: 100,
    rsi14: 55,
    return1d: 0.01,
    return7d: 0.08,
    return30d: 0.15,
    volatility7d: 0.02,
    volatility30d: 0.03,
    drawdown30d: -0.05,
    volumeRatio7d: 3,
    volumeRatio30d: 2.5,
    trendConsistency: 0.8,
    breakoutDistancePct: 10,
    ...overrides,
  };
}

describe('detectors', () => {
  const asset = makeAsset();
  const context = makeContext();

  it('volume spike triggers only above the configured ratio', () => {
    const detector = new VolumeSpikeDetector({
      enabled: true,
      minConfidence: 30,
      volumeSpikeThreshold: 2,
    });
    const candles = makeCandles(30, { lastVolumeMultiplier: 3 });

    const spike = detector.detect(asset, makeIndicators(), context, candles);
    expect(spike.triggered).toBe(true);
    expect(spike.confidence).toBeGreaterThan(30);
    expect(spike.conditions.join(' ')).toContain('2x');

    const quiet = detector.detect(asset, makeIndicators({ volumeRatio7d: 1 }), context, candles);
    expect(quiet.triggered).toBe(false);
    expect(quiet.confidence).toBe(0);
  });

  it('momentum detects bullish conditions and warns on overbought RSI', () => {
    const detector = new MomentumDetector({
      enabled: true,
      minConfidence: 30,
      rsiOverbought: 70,
      rsiOversold: 30,
      minReturn7d: 0.02,
    });
    const candles = makeCandles(60);

    const bullish = detector.detect(asset, makeIndicators(), context, candles);
    expect(bullish.triggered).toBe(true);
    expect(bullish.indicators.rsi14).toBe(55);

    const overbought = detector.detect(
      asset,
      makeIndicators({ ema20: 95, ema50: 100, rsi14: 82, return7d: -0.05, trendConsistency: -0.8 }),
      context,
      candles,
    );
    expect(overbought.triggered).toBe(false);
    expect(overbought.riskWarnings.join(' ')).toContain('overbought');
  });

  it('breakout uses resistance from candles before the current one', () => {
    const detector = new BreakoutDetector({
      enabled: true,
      minConfidence: 30,
      breakoutThreshold: 2,
      volumeConfirmationMultiplier: 1.5,
    });
    const candles = makeCandles(30, { dailyChange: 0, lastVolumeMultiplier: 3 });
    candles[candles.length - 1].price = 110;

    const breakout = detector.detect(asset, makeIndicators(), context, candles);
    expect(breakout.indicators.recentHigh).toBe(100);
    expect(breakout.triggered).toBe(true);

    const unconfirmed = detector.detect(asset, makeIndicators(), context, makeCandles(30));
    expect(unconfirmed.triggered).toBe(false);
    expect(unconfirmed.riskWarnings.join(' ')).toContain('without volume confirmation');
  });

  it('relative strength compares the asset with BTC and ETH', () => {
    const detector = new RelativeStrengthDetector({
      enabled: true,
      minConfidence: 30,
      minOutperformance: 0.02,
    });
    const candles = makeCandles(30);

    const strong = detector.detect(asset, makeIndicators(), context, candles);
    expect(strong.triggered).toBe(true);
    expect(strong.indicators.vsBtc).toBeCloseTo(0.06, 5);

    const noBenchmark = detector.detect(
      asset,
      makeIndicators(),
      makeContext({ btc: null, eth: null }),
      candles,
    );
    expect(noBenchmark.triggered).toBe(false);
    expect(noBenchmark.dataQuality.quality).toBe(0.5);
  });

  it('market anomaly needs at least two concurrent anomalies and never claims profitability', () => {
    const detector = new MarketAnomalyDetector({
      enabled: true,
      minConfidence: 25,
      priceChangeThreshold: 0.05,
      volumeSpikeThreshold: 2,
      volatilityThreshold: 0.1,
    });
    const candles = makeCandles(30);
    const movingAsset = makeAsset({ percentChange24h: 0.08 });

    const anomalous = detector.detect(movingAsset, makeIndicators(), context, candles);
    expect(anomalous.triggered).toBe(true);
    expect(anomalous.indicators.anomalyCount).toBe(2);
    expect(anomalous.riskWarnings.join(' ')).toContain('does not imply profitable opportunity');

    const normal = detector.detect(
      makeAsset({ percentChange24h: 0.01 }),
      makeIndicators({ volumeRatio7d: 1 }),
      context,
      candles,
    );
    expect(normal.triggered).toBe(false);
  });

  it('disabled detectors never trigger', () => {
    const detector = new VolumeSpikeDetector({
      enabled: false,
      minConfidence: 0,
      volumeSpikeThreshold: 2,
    });
    const result = detector.detect(asset, makeIndicators(), context, makeCandles(30));
    expect(result.triggered).toBe(false);
    expect(result.conditions).toEqual(['Detector disabled']);
  });
});
