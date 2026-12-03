import { BaseDetector, type DetectorConfig } from './detector-base.js';
import type { DetectorName, DetectorResult } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

interface BreakoutDetectorConfig extends DetectorConfig {
  breakoutThreshold: number;
  volumeConfirmationMultiplier: number;
}

export class BreakoutDetector extends BaseDetector {
  readonly name: DetectorName = 'breakout';

  constructor(private readonly breakoutConfig: BreakoutDetectorConfig) {
    super(breakoutConfig);
  }

  detect(
    asset: MarketAsset,
    indicators: IndicatorOutputs,
    _context: unknown,
    candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult {
    const { breakoutThreshold, volumeConfirmationMultiplier, minConfidence, enabled } = this.breakoutConfig;
    const conditions: string[] = [];
    const riskWarnings: string[] = [];

    if (!enabled) {
      return this.emptyResult(asset, conditions, riskWarnings, 0);
    }

    const close = candles[candles.length - 1]?.price ?? asset.price;
    const recentCandles = candles.slice(0, -1).slice(-20);
    const recentHigh = recentCandles.length > 0 ? Math.max(...recentCandles.map((c) => c.price)) : close;
    const recentLow = recentCandles.length > 0 ? Math.min(...recentCandles.map((c) => c.price)) : close;

    const breakoutDistance = indicators.breakoutDistancePct ?? 0;
    const isBreakout = close >= recentHigh * (1 + breakoutThreshold / 100);
    const isNearResistance = close >= recentHigh * (1 - breakoutThreshold / 100) && close < recentHigh;

    const avgVolume = recentCandles.reduce((a, b) => a + b.volume, 0) / recentCandles.length;
    const currentVolume = candles[candles.length - 1]?.volume ?? asset.volume24h;
    const volumeConfirmed = currentVolume >= avgVolume * volumeConfirmationMultiplier;

    if (isBreakout) {
      conditions.push(`Price ${close.toFixed(2)} above recent high ${recentHigh.toFixed(2)}`);
    } else if (isNearResistance) {
      conditions.push(`Price ${close.toFixed(2)} near resistance ${recentHigh.toFixed(2)}`);
    } else {
      conditions.push(`Price ${close.toFixed(2)} below resistance ${recentHigh.toFixed(2)}`);
    }

    if (volumeConfirmed) {
      conditions.push(`Volume ${currentVolume.toFixed(0)} confirms breakout (${(currentVolume / avgVolume).toFixed(1)}x avg)`);
    } else {
      conditions.push(`Volume ${currentVolume.toFixed(0)} does not confirm breakout (${(currentVolume / avgVolume).toFixed(1)}x avg)`);
      riskWarnings.push('Breakout without volume confirmation may fail');
    }

    const rangePct = recentHigh > 0 ? (recentHigh - recentLow) / recentHigh : 0;
    const breakoutStrength = isBreakout ? Math.min(1, breakoutDistance / 10) : 0;
    const volumeStrength = volumeConfirmed ? 1 : 0.3;
    const strength = breakoutStrength * 0.6 + volumeStrength * 0.4;

    const triggered = isBreakout && volumeConfirmed && strength > 0.3;
    const dataQuality = candles.length >= 20 ? 1 : candles.length / 20;
    const confidence = this.computeConfidence(triggered, strength, dataQuality);

    if (rangePct < 0.05) {
      riskWarnings.push('Tight price range may lead to false breakout');
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: triggered && confidence >= minConfidence,
      indicators: {
        breakoutDistancePct: breakoutDistance,
        recentHigh: recentHigh,
        recentLow: recentLow,
        volumeRatio: avgVolume > 0 ? currentVolume / avgVolume : null,
      },
      conditions,
      riskWarnings,
      dataQuality: { candleCount: candles.length, minRequired: 20, quality: dataQuality },
    };
  }

  private emptyResult(asset: MarketAsset, conditions: string[], riskWarnings: string[], confidence: number): DetectorResult {
    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: false,
      indicators: {},
      conditions: ['Detector disabled'],
      riskWarnings,
      dataQuality: { enabled: false },
    };
  }
}
