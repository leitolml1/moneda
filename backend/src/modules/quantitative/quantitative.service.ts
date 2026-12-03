import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service.js';
import type { RiskLevel } from '../../generated/prisma/client.js';
import { MarketDataService } from '../market-data/market-data.service.js';
import type { MarketAsset, MarketOverview } from '../market-data/market-data.types.js';
import type { BaseDetector } from './detectors/detector-base.js';
import { BreakoutDetector } from './detectors/breakout.detector.js';
import { MarketAnomalyDetector } from './detectors/market-anomaly.detector.js';
import { MomentumDetector } from './detectors/momentum.detector.js';
import { RelativeStrengthDetector } from './detectors/relative-strength.detector.js';
import { VolumeSpikeDetector } from './detectors/volume-spike.detector.js';
import { IndicatorEngine } from './indicators/indicator-engine.js';
import { ScoringEngine } from './scoring/scoring-engine.js';
import type {
  DetectorName,
  DetectorResult,
  MarketContext,
  OpportunityScoreResult,
  QuantitativeOpportunity,
} from './quantitative.types.js';

@Injectable()
export class QuantitativeService {
  private readonly logger = new Logger(QuantitativeService.name);
  private readonly indicatorEngine = new IndicatorEngine();
  private readonly detectors: Record<DetectorName, BaseDetector>;
  private readonly scoringEngine: ScoringEngine;

  constructor(
    private readonly marketData: MarketDataService,
    private readonly config: AppConfigService,
  ) {
    const minConfidence = this.config.get('DETECTOR_MIN_CONFIDENCE');

    this.detectors = {
      volume_spike: new VolumeSpikeDetector({
        enabled: true,
        minConfidence,
        volumeSpikeThreshold: this.config.get('DETECTOR_VOLUME_SPIKE_THRESHOLD'),
      }),
      momentum: new MomentumDetector({
        enabled: true,
        minConfidence,
        rsiOverbought: this.config.get('DETECTOR_RSI_OVERBOUGHT'),
        rsiOversold: this.config.get('DETECTOR_RSI_OVERSOLD'),
        minReturn7d: this.config.get('DETECTOR_MIN_RETURN_7D'),
      }),
      breakout: new BreakoutDetector({
        enabled: true,
        minConfidence,
        breakoutThreshold: this.config.get('DETECTOR_BREAKOUT_THRESHOLD'),
        volumeConfirmationMultiplier: this.config.get('DETECTOR_VOLUME_CONFIRMATION_MULTIPLIER'),
      }),
      relative_strength: new RelativeStrengthDetector({
        enabled: true,
        minConfidence,
        minOutperformance: this.config.get('DETECTOR_MIN_OUTPERFORMANCE'),
      }),
      market_anomaly: new MarketAnomalyDetector({
        enabled: true,
        minConfidence,
        priceChangeThreshold: this.config.get('DETECTOR_PRICE_CHANGE_THRESHOLD'),
        volumeSpikeThreshold: this.config.get('DETECTOR_VOLUME_SPIKE_THRESHOLD'),
        volatilityThreshold: this.config.get('DETECTOR_VOLATILITY_THRESHOLD'),
      }),
    };

    this.scoringEngine = new ScoringEngine({
      volumeWeight: this.config.get('SCORE_WEIGHT_VOLUME'),
      momentumWeight: this.config.get('SCORE_WEIGHT_MOMENTUM'),
      relativeStrengthWeight: this.config.get('SCORE_WEIGHT_RELATIVE_STRENGTH'),
      trendWeight: this.config.get('SCORE_WEIGHT_TREND'),
      liquidityWeight: this.config.get('SCORE_WEIGHT_LIQUIDITY'),
      thresholdStrong: this.config.get('SCORE_THRESHOLD_STRONG'),
      thresholdInteresting: this.config.get('SCORE_THRESHOLD_INTERESTING'),
      thresholdWatchlist: this.config.get('SCORE_THRESHOLD_WATCHLIST'),
    });
  }

  resolveAnalysisLimit(limit?: number): number {
    const requested = limit ?? this.config.get('ANALYSIS_ASSET_LIMIT');
    return Math.min(requested, this.config.get('ANALYSIS_ENRICH_LIMIT'));
  }

  async analyzeAssets(limit?: number): Promise<QuantitativeOpportunity[]> {
    this.assertChartsEnabled();

    const effectiveLimit = this.resolveAnalysisLimit(limit);
    const assetsResult = await this.marketData.getTopAssets(effectiveLimit);
    const overviewResult = await this.marketData.getOverview();
    const context = this.buildMarketContext(overviewResult.value);
    const opportunities: QuantitativeOpportunity[] = [];

    for (const asset of assetsResult.value.slice(0, effectiveLimit)) {
      try {
        const opportunity = await this.analyzeAsset(asset, context);
        if (opportunity) {
          opportunities.push(opportunity);
        }
      } catch (error) {
        this.logger.warn(
          `Failed to analyze ${asset.symbol}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    opportunities.sort((a, b) => b.score - a.score);
    return opportunities;
  }

  async analyzeAsset(
    asset: MarketAsset,
    context: MarketContext,
  ): Promise<QuantitativeOpportunity | null> {
    this.assertChartsEnabled();

    const candles = await this.fetchCandles(asset.cmcId);
    if (candles.length < 20) {
      this.logger.warn(`Insufficient candles for ${asset.symbol}: ${candles.length}`);
      return null;
    }

    const closes = candles.map((c) => c.price);
    const volumes = candles.map((c) => c.volume);
    const indicators = this.indicatorEngine.calculate({ closes, volumes, highs: closes, lows: closes });

    const detectorResults: DetectorResult[] = Object.values(this.detectors).map((detector) =>
      detector.detect(asset, indicators, context, candles),
    );

    const indicatorsFlat: Record<string, number | null> = {
      ema20: indicators.ema20,
      ema50: indicators.ema50,
      rsi14: indicators.rsi14,
      return1d: indicators.return1d,
      return7d: indicators.return7d,
      return30d: indicators.return30d,
      volatility7d: indicators.volatility7d,
      volatility30d: indicators.volatility30d,
      drawdown30d: indicators.drawdown30d,
      volumeRatio7d: indicators.volumeRatio7d,
      volumeRatio30d: indicators.volumeRatio30d,
      trendConsistency: indicators.trendConsistency,
      breakoutDistancePct: indicators.breakoutDistancePct,
      volumeRatio: indicators.volumeRatio7d ?? indicators.volumeRatio30d ?? 1,
    };

    const scoreResult = this.scoringEngine.score(asset, detectorResults, indicatorsFlat, {
      btcVolume24h: context.btc?.volume24h ?? null,
      totalVolume24h: context.totalVolume24hUsd,
    });

    return {
      symbol: asset.symbol,
      name: asset.name,
      cmcId: asset.cmcId,
      slug: asset.slug,
      rank: asset.rank,
      price: asset.price,
      volume24h: asset.volume24h,
      marketCap: asset.marketCap,
      lastUpdated: asset.lastUpdated,
      score: scoreResult.score,
      classification: scoreResult.classification,
      riskLevel: this.assessRiskLevel(scoreResult, indicatorsFlat),
      primaryDetector: this.selectPrimaryDetector(detectorResults),
      summary: this.buildSummary(asset, scoreResult, detectorResults),
      detectors: detectorResults,
      scoreBreakdown: scoreResult,
      detectedAt: new Date().toISOString(),
      dataFreshness: asset.lastUpdated ?? 'live',
    };
  }

  private assertChartsEnabled(): void {
    if (!this.config.get('ANALYSIS_ENABLE_CHARTS')) {
      throw new ServiceUnavailableException({
        code: 'CHARTS_DISABLED',
        message: 'Historical chart analysis is disabled (ANALYSIS_ENABLE_CHARTS=false)',
      });
    }
  }

  private async fetchCandles(
    cmcId: number,
  ): Promise<{ timestamp: number; price: number; volume: number }[]> {
    const chartResult = await this.marketData.getChart(cmcId, this.config.get('ANALYSIS_CHART_RANGE'));
    return chartResult.value.points.map((p) => ({
      timestamp: p.timestamp,
      price: p.price,
      volume: p.volume,
    }));
  }

  private buildMarketContext(overview: MarketOverview): MarketContext {
    const toBenchmark = (asset: MarketAsset | null) =>
      asset
        ? {
            symbol: asset.symbol,
            price: asset.price,
            percentChange24h: asset.percentChange24h,
            percentChange7d: asset.percentChange7d,
            volume24h: asset.volume24h,
          }
        : null;

    return {
      btc: toBenchmark(overview.btc),
      eth: toBenchmark(overview.eth),
      totalMarketCapUsd: overview.global.totalMarketCapUsd,
      totalVolume24hUsd: overview.global.totalVolume24hUsd,
      btcDominance: overview.global.btcDominance,
    };
  }

  private assessRiskLevel(
    scoreResult: OpportunityScoreResult,
    indicators: Record<string, number | null>,
  ): RiskLevel {
    const volatility = indicators.volatility7d ?? 0;
    const volumeRatio = indicators.volumeRatio ?? 1;
    let risk = 0;

    if (volatility > 0.1) risk += 2;
    if (volatility > 0.2) risk += 2;
    if (volumeRatio > 5) risk += 1;
    if (scoreResult.score < 45) risk += 1;

    if (risk >= 5) return 'EXTREME';
    if (risk >= 3) return 'HIGH';
    if (risk >= 1) return 'MEDIUM';
    return 'LOW';
  }

  private selectPrimaryDetector(detectors: DetectorResult[]): DetectorName {
    const triggered = detectors.filter((d) => d.triggered);
    if (triggered.length === 0) {
      return 'market_anomaly';
    }
    triggered.sort((a, b) => b.confidence - a.confidence);
    return triggered[0].detector;
  }

  private buildSummary(
    asset: MarketAsset,
    scoreResult: OpportunityScoreResult,
    detectors: DetectorResult[],
  ): string {
    const triggered = detectors.filter((d) => d.triggered);
    const parts = [`${asset.name} (${asset.symbol}) scored ${scoreResult.score}/100`];

    if (triggered.length > 0) {
      parts.push(`triggered by: ${triggered.map((d) => d.detector).join(', ')}`);
    }

    parts.push(`classification: ${scoreResult.classification}`);
    if (scoreResult.missingComponents.length > 0) {
      parts.push(`missing: ${scoreResult.missingComponents.join(', ')}`);
    }

    return parts.join('. ');
  }

  async getTopOpportunities(limit?: number): Promise<QuantitativeOpportunity[]> {
    const all = await this.analyzeAssets(limit);
    return all.slice(0, limit ?? 20);
  }

  async getOpportunityBySymbol(symbol: string): Promise<QuantitativeOpportunity> {
    const assetsResult = await this.marketData.getTopAssets();
    const asset = assetsResult.value.find((a) => a.symbol === symbol.toUpperCase());

    if (!asset) {
      throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: `Asset ${symbol} not found` });
    }

    const overviewResult = await this.marketData.getOverview();
    const opportunity = await this.analyzeAsset(asset, this.buildMarketContext(overviewResult.value));
    if (!opportunity) {
      throw new ServiceUnavailableException({
        code: 'INSUFFICIENT_DATA',
        message: `Insufficient data for ${symbol}`,
      });
    }

    return opportunity;
  }
}
