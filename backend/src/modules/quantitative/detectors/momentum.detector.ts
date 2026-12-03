import { BaseDetector, type DetectorConfig } from './detector-base.js';
import type { DetectorName, DetectorResult } from '../quantitative.types.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

interface MomentumDetectorConfig extends DetectorConfig {
  rsiOverbought: number;
  rsiOversold: number;
  minReturn7d: number;
}

export class MomentumDetector extends BaseDetector {
  readonly name: DetectorName = 'momentum';

  constructor(private readonly momentumConfig: MomentumDetectorConfig) {
    super(momentumConfig);
  }

  detect(
    asset: MarketAsset,
    indicators: IndicatorOutputs,
    _context: unknown,
    candles: { timestamp: number; price: number; volume: number }[],
  ): DetectorResult {
    const { rsiOverbought, rsiOversold, minReturn7d, minConfidence, enabled } = this.momentumConfig;
    const conditions: string[] = [];
    const riskWarnings: string[] = [];

    if (!enabled) {
      return this.emptyResult(asset, conditions, riskWarnings, 0);
    }

    const rsi = indicators.rsi14 ?? 50;
    const ema20 = indicators.ema20 ?? null;
    const ema50 = indicators.ema50 ?? null;
    const return7d = indicators.return7d ?? 0;
    const return1d = indicators.return1d ?? 0;
    const trendConsistency = indicators.trendConsistency ?? 0;

    const close = candles[candles.length - 1]?.price ?? asset.price;
    const prevClose = candles[candles.length - 2]?.price ?? close;
    const priceUp = close > prevClose;

    let bullishSignals = 0;
    let bearishSignals = 0;

    if (ema20 !== null && ema50 !== null && ema20 > ema50) {
      bullishSignals += 1;
      conditions.push('EMA20 above EMA50 (bullish trend)');
    } else if (ema20 !== null && ema50 !== null && ema20 < ema50) {
      bearishSignals += 1;
      conditions.push('EMA20 below EMA50 (bearish trend)');
    }

    if (rsi > rsiOverbought) {
      bearishSignals += 1;
      conditions.push(`RSI ${rsi.toFixed(1)} above overbought ${rsiOverbought}`);
      riskWarnings.push('RSI in overbought territory, potential reversal');
    } else if (rsi < rsiOversold) {
      bullishSignals += 1;
      conditions.push(`RSI ${rsi.toFixed(1)} below oversold ${rsiOversold}`);
    } else if (rsi > 50 && rsi <= rsiOverbought) {
      bullishSignals += 0.5;
      conditions.push(`RSI ${rsi.toFixed(1)} in bullish zone`);
    }

    if (return7d >= minReturn7d) {
      bullishSignals += 1;
      conditions.push(`7d return ${(return7d * 100).toFixed(1)}% exceeds ${(minReturn7d * 100).toFixed(1)}%`);
    } else if (return7d <= -minReturn7d) {
      bearishSignals += 1;
      conditions.push(`7d return ${(return7d * 100).toFixed(1)}% below -${(minReturn7d * 100).toFixed(1)}%`);
    }

    if (priceUp) bullishSignals += 0.5;
    else bearishSignals += 0.5;

    if (trendConsistency > 0.5) {
      bullishSignals += 1;
      conditions.push('Trend consistency bullish');
    } else if (trendConsistency < -0.5) {
      bearishSignals += 1;
      conditions.push('Trend consistency bearish');
    }

    const totalSignals = bullishSignals + bearishSignals;
    const strength = totalSignals > 0 ? (bullishSignals - bearishSignals) / totalSignals : 0;
    const triggered = bullishSignals > bearishSignals && strength > 0.2;

    const dataQuality = candles.length >= 50 ? 1 : candles.length / 50;
    const confidence = this.computeConfidence(triggered, Math.abs(strength), dataQuality);

    return {
      symbol: asset.symbol,
      name: asset.name,
      detector: this.name,
      confidence,
      triggered: triggered && confidence >= minConfidence,
      indicators: {
        rsi14: rsi,
        ema20: ema20 ?? null,
        ema50: ema50 ?? null,
        return7d: return7d,
        return1d: return1d,
        trendConsistency: trendConsistency,
      },
      conditions,
      riskWarnings,
      dataQuality: { candleCount: candles.length, minRequired: 50, quality: dataQuality },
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
