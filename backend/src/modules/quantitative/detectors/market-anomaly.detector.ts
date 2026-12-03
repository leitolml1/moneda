import { BaseDetector, type DetectorConfig } from './detector-base.js';
import type { DetectorName, DetectorResult, MarketContext } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

interface MarketAnomalyDetectorConfig extends DetectorConfig {
  priceChangeThreshold: number;
  volumeSpikeThreshold: number;
  volatilityThreshold: number;
}

export class MarketAnomalyDetector extends BaseDetector {
  readonly name: DetectorName = 'market_anomaly';

  constructor(private readonly anomalyConfig: MarketAnomalyDetectorConfig) {
    super(anomalyConfig);
  }

  detect(
    asset: MarketAsset,
    indicators: IndicatorOutputs,
    _context: MarketContext,
    candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult {
    const { priceChangeThreshold, volumeSpikeThreshold, volatilityThreshold, minConfidence, enabled } = this.anomalyConfig;
    const conditions: string[] = [];
    const riskWarnings: string[] = [];

    if (!enabled) {
      return this.emptyResult(asset, conditions, riskWarnings, 0);
    }

    const priceChange24h = asset.percentChange24h ?? 0;
    const volumeRatio = indicators.volumeRatio7d ?? indicators.volumeRatio30d ?? 1;
    const volatility7d = indicators.volatility7d ?? 0;

    const isPriceAnomaly = Math.abs(priceChange24h) >= priceChangeThreshold;
    const isVolumeAnomaly = volumeRatio >= volumeSpikeThreshold;
    const isVolatilityAnomaly = volatility7d >= volatilityThreshold;

    const anomalyCount = [isPriceAnomaly, isVolumeAnomaly, isVolatilityAnomaly].filter(Boolean).length;

    if (isPriceAnomaly) {
      conditions.push(`Price change 24h ${(priceChange24h * 100).toFixed(1)}% exceeds ${(priceChangeThreshold * 100).toFixed(1)}%`);
    }
    if (isVolumeAnomaly) {
      conditions.push(`Volume ratio ${volumeRatio.toFixed(2)}x exceeds ${volumeSpikeThreshold}x`);
    }
    if (isVolatilityAnomaly) {
      conditions.push(`7d volatility ${(volatility7d * 100).toFixed(1)}% exceeds ${(volatilityThreshold * 100).toFixed(1)}%`);
    }

    if (anomalyCount === 0) {
      conditions.push('No significant anomalies detected');
    }

    const strength = anomalyCount / 3;
    const triggered = anomalyCount >= 2;

    const dataQuality = candles.length >= 30 ? 1 : candles.length / 30;
    const confidence = this.computeConfidence(triggered, strength, dataQuality);

    riskWarnings.push('Anomaly detection does not imply profitable opportunity');
    if (anomalyCount >= 2) {
      riskWarnings.push('Multiple anomalies may indicate market stress or manipulation');
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: triggered && confidence >= minConfidence,
      indicators: {
        priceChange24h,
        volumeRatio,
        volatility7d,
        anomalyCount,
      },
      conditions,
      riskWarnings,
      dataQuality: { candleCount: candles.length, minRequired: 30, quality: dataQuality },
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
