import type { MarketAsset } from '../../market-data/market-data.types.js';
import type {
  DetectorName,
  DetectorResult,
  OpportunityScoreResult,
  ScoringComponents,
} from '../quantitative.types.js';

interface ScoringConfig {
  volumeWeight: number;
  momentumWeight: number;
  relativeStrengthWeight: number;
  trendWeight: number;
  liquidityWeight: number;
  thresholdStrong: number;
  thresholdInteresting: number;
  thresholdWatchlist: number;
}

export class ScoringEngine {
  constructor(private readonly config: ScoringConfig) {}

  score(
    asset: MarketAsset,
    detectors: DetectorResult[],
    indicators: Record<string, number | null>,
    context: { btcVolume24h: number | null; totalVolume24h: number },
  ): OpportunityScoreResult {
    const volumeComponent = this.scoreVolume(detectors, indicators);
    const momentumComponent = this.scoreMomentum(detectors, indicators);
    const relativeStrengthComponent = this.scoreRelativeStrength(detectors, indicators);
    const trendComponent = this.scoreTrend(detectors, indicators);
    const liquidityComponent = this.scoreLiquidity(asset, context);

    const rawScore =
      volumeComponent * this.config.volumeWeight +
      momentumComponent * this.config.momentumWeight +
      relativeStrengthComponent * this.config.relativeStrengthWeight +
      trendComponent * this.config.trendWeight +
      liquidityComponent * this.config.liquidityWeight;

    const hasDetector = (name: DetectorName) => detectors.some((detector) => detector.detector === name);
    const missingVolume = volumeComponent === 0 || !hasDetector('volume_spike');
    const missingMomentum = momentumComponent === 0 || !hasDetector('momentum');
    const missingRelativeStrength =
      relativeStrengthComponent === 0 || !hasDetector('relative_strength');
    const missingTrend = trendComponent === 0 || !hasDetector('breakout');
    const missingLiquidity = liquidityComponent === 0;

    const penalties: Record<string, number> = {};
    if (missingVolume) penalties.volume = this.config.volumeWeight * 100;
    if (missingMomentum) penalties.momentum = this.config.momentumWeight * 100;
    if (missingRelativeStrength) penalties.relativeStrength = this.config.relativeStrengthWeight * 100;
    if (missingTrend) penalties.trend = this.config.trendWeight * 100;
    if (liquidityComponent < 50) penalties.liquidity = 50 - liquidityComponent;

    const penaltyTotal = Object.values(penalties).reduce((a, b) => a + b, 0);
    const finalScore = Math.max(0, Math.min(100, rawScore - penaltyTotal * 0.5));

    const missingComponents: string[] = [];
    if (missingVolume) missingComponents.push('volume');
    if (missingMomentum) missingComponents.push('momentum');
    if (missingRelativeStrength) missingComponents.push('relativeStrength');
    if (missingTrend) missingComponents.push('trend');
    if (missingLiquidity) missingComponents.push('liquidity');

    const components: ScoringComponents = {
      volume: volumeComponent,
      momentum: momentumComponent,
      relativeStrength: relativeStrengthComponent,
      trend: trendComponent,
      liquidity: liquidityComponent,
      correlationAdjustment: penaltyTotal * 0.5,
    };

    const classification = this.classify(finalScore);

    return {
      score: Math.round(finalScore * 100) / 100,
      classification,
      components,
      penalties,
      missingComponents,
      correlationAdjustment: Math.round(components.correlationAdjustment * 100) / 100,
    };
  }

  private scoreVolume(detectors: DetectorResult[], indicators: Record<string, number | null>): number {
    const volumeDetector = detectors.find((d) => d.detector === 'volume_spike');
    if (!volumeDetector) return 0;

    const volumeRatio = indicators.volumeRatio ?? indicators.volumeRatio7d ?? 1;
    const base = volumeDetector.confidence / 100;
    const volumeBoost = Math.min(1, Math.max(0, (volumeRatio - 1) / 4));

    return Math.round(Math.min(100, base * 100 * 0.7 + volumeBoost * 30));
  }

  private scoreMomentum(detectors: DetectorResult[], indicators: Record<string, number | null>): number {
    const momentumDetector = detectors.find((d) => d.detector === 'momentum');
    if (!momentumDetector) return 0;

    const rsi = indicators.rsi14 ?? 50;
    const rsiScore = rsi >= 40 && rsi <= 70 ? 100 : Math.max(0, 100 - Math.abs(rsi - 55) * 4);
    const momentumScore = (momentumDetector.confidence / 100) * 70 + (rsiScore / 100) * 30;

    return Math.round(Math.min(100, momentumScore));
  }

  private scoreRelativeStrength(detectors: DetectorResult[], _indicators: Record<string, number | null>): number {
    const rsDetector = detectors.find((d) => d.detector === 'relative_strength');
    if (!rsDetector) return 0;

    return Math.round(Math.min(100, (rsDetector.confidence / 100) * 100));
  }

  private scoreTrend(detectors: DetectorResult[], indicators: Record<string, number | null>): number {
    const breakoutDetector = detectors.find((d) => d.detector === 'breakout');
    const trendConsistency = indicators.trendConsistency ?? 0;

    let breakoutScore = 0;
    if (breakoutDetector) {
      breakoutScore = breakoutDetector.confidence;
    }

    const trendScore = trendConsistency > 0 ? trendConsistency * 100 : Math.max(0, (1 + trendConsistency) * 50);

    return Math.round(Math.min(100, breakoutScore * 0.6 + trendScore * 0.4));
  }

  private scoreLiquidity(
    asset: MarketAsset,
    _context: { btcVolume24h: number | null; totalVolume24h: number },
  ): number {
    const volume24h = asset.volume24h;
    const marketCap = asset.marketCap;

    let score = 50;

    if (volume24h > 1_000_000) score += 25;
    else if (volume24h > 100_000) score += 15;
    else if (volume24h > 10_000) score += 5;
    else score -= 20;

    if (marketCap > 1_000_000_000) score += 25;
    else if (marketCap > 100_000_000) score += 15;
    else if (marketCap > 10_000_000) score += 5;
    else score -= 20;

    const turnover = asset.turnover;
    if (turnover !== null && turnover > 0) {
      if (turnover > 20) score += 10;
      else if (turnover > 5) score += 5;
      else score -= 5;
    }

    return Math.round(Math.max(0, Math.min(100, score)));
  }

  private classify(score: number): 'STRONG' | 'INTERESTING' | 'WATCHLIST' | 'DISCARDED' {
    if (score >= this.config.thresholdStrong) return 'STRONG';
    if (score >= this.config.thresholdInteresting) return 'INTERESTING';
    if (score >= this.config.thresholdWatchlist) return 'WATCHLIST';
    return 'DISCARDED';
  }
}
