import { BaseDetector, type DetectorConfig } from './detector-base.js';
import type { DetectorName, DetectorResult } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

interface VolumeDetectorConfig extends DetectorConfig {
  volumeSpikeThreshold: number;
}

export class VolumeSpikeDetector extends BaseDetector {
  readonly name: DetectorName = 'volume_spike';

  constructor(private readonly volumeConfig: VolumeDetectorConfig) {
    super(volumeConfig);
  }

  detect(
    asset: MarketAsset,
    indicators: IndicatorOutputs,
    _context: unknown,
    candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult {
    const { volumeSpikeThreshold, minConfidence, enabled } = this.volumeConfig;
    const conditions: string[] = [];
    const riskWarnings: string[] = [];

    if (!enabled) {
      return this.emptyResult(asset, conditions, riskWarnings, 0);
    }

    const volumeRatio = indicators.volumeRatio7d ?? indicators.volumeRatio30d ?? 1;
    const avgVolume = candles.slice(-7).reduce((a, b) => a + b.volume, 0) / Math.min(7, candles.length);
    const currentVolume = candles[candles.length - 1]?.volume ?? asset.volume24h;

    const spikeDetected = volumeRatio >= volumeSpikeThreshold && currentVolume > 0;

    if (spikeDetected) {
      conditions.push(`Volume ratio ${volumeRatio.toFixed(2)}x exceeds threshold ${volumeSpikeThreshold}x`);
    } else {
      conditions.push(`Volume ratio ${volumeRatio.toFixed(2)}x below threshold ${volumeSpikeThreshold}x`);
    }

    const dataQuality = candles.length >= 7 ? 1 : candles.length / 7;
    const strength = Math.min(1, (volumeRatio - 1) / (volumeSpikeThreshold - 1));
    const confidence = this.computeConfidence(spikeDetected, strength, dataQuality);

    if (volumeRatio > 10) {
      riskWarnings.push('Extremely high volume ratio may indicate abnormal speculation');
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: spikeDetected && confidence >= minConfidence,
      indicators: {
        volumeRatio: volumeRatio,
        currentVolume: currentVolume,
        avgVolume: avgVolume,
      },
      conditions,
      riskWarnings,
      dataQuality: { candleCount: candles.length, minRequired: 7, quality: dataQuality },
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
