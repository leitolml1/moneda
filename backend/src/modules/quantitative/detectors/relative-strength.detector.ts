import { BaseDetector, type DetectorConfig } from './detector-base.js';
import type { DetectorName, DetectorResult, MarketContext } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

interface RelativeStrengthDetectorConfig extends DetectorConfig {
  minOutperformance: number;
}

export class RelativeStrengthDetector extends BaseDetector {
  readonly name: DetectorName = 'relative_strength';

  constructor(private readonly rsConfig: RelativeStrengthDetectorConfig) {
    super(rsConfig);
  }

  detect(
    asset: MarketAsset,
    indicators: IndicatorOutputs,
    context: MarketContext,
    _candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult {
    const { minOutperformance, minConfidence, enabled } = this.rsConfig;
    const conditions: string[] = [];
    const riskWarnings: string[] = [];

    if (!enabled) {
      return this.emptyResult(asset, conditions, riskWarnings, 0);
    }

    const btc = context.btc;
    const eth = context.eth;
    const assetReturn7d = indicators.return7d ?? 0;

    let vsBtc = 0;
    let vsEth = 0;

    if (btc && btc.percentChange7d !== null) {
      vsBtc = assetReturn7d - btc.percentChange7d;
      conditions.push(`vs BTC 7d: ${(vsBtc * 100).toFixed(1)}%`);
      if (vsBtc > minOutperformance) {
        conditions.push('Outperforming BTC over 7d');
      } else if (vsBtc < -minOutperformance) {
        conditions.push('Underperforming BTC over 7d');
      }
    }

    if (eth && eth.percentChange7d !== null) {
      vsEth = assetReturn7d - eth.percentChange7d;
      conditions.push(`vs ETH 7d: ${(vsEth * 100).toFixed(1)}%`);
    }

    const strength = Math.min(1, Math.max(0, (vsBtc + vsEth) / (2 * minOutperformance) + 0.5));
    const triggered = vsBtc > minOutperformance || (vsEth > minOutperformance && vsBtc > 0);

    const dataQuality = btc && eth ? 1 : 0.5;
    const confidence = this.computeConfidence(triggered, strength, dataQuality);

    if (btc && Math.abs(btc.percentChange24h ?? 0) > 0.1) {
      riskWarnings.push('BTC high volatility may distort relative strength signals');
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: triggered && confidence >= minConfidence,
      indicators: {
        vsBtc,
        vsEth,
      },
      conditions,
      riskWarnings,
      dataQuality: { btcAvailable: !!btc, ethAvailable: !!eth, quality: dataQuality },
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
