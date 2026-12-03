import type { DetectorName, DetectorResult, MarketContext } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';

export interface DetectorConfig {
  enabled: boolean;
  minConfidence: number;
}

export abstract class BaseDetector {
  protected readonly config: DetectorConfig;

  constructor(config: DetectorConfig) {
    this.config = config;
  }

  abstract get name(): DetectorName;

  abstract detect(
    asset: MarketAsset,
    indicators: ReturnType<typeof import('../indicators/indicator-engine.js')['IndicatorEngine']['prototype']['calculate']>,
    context: MarketContext,
    candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult;

  protected computeConfidence(triggered: boolean, strength: number, dataQuality: number): number {
    if (!triggered) return 0;
    return Math.min(100, Math.max(0, strength * 100 * dataQuality));
  }

  protected assessRiskLevel(volatility: number | null, volumeRatio: number | null, score: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME' {
    let risk = 0;
    if (volatility !== null && volatility > 0.1) risk += 2;
    if (volatility !== null && volatility > 0.2) risk += 2;
    if (volumeRatio !== null && volumeRatio > 5) risk += 1;
    if (score < 45) risk += 1;

    if (risk >= 5) return 'EXTREME';
    if (risk >= 3) return 'HIGH';
    if (risk >= 1) return 'MEDIUM';
    return 'LOW';
  }
}
