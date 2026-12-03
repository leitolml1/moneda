import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import type {
  DetectorType,
  OpportunityClassification,
  RiskLevel,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import { QuantitativeService } from '../quantitative.service.js';
import { DataPersistenceService } from './data-persistence.service.js';
import type { DetectorResult } from '../quantitative.types.js';

const DETECTOR_NAME_TO_TYPE: Record<string, DetectorType> = {
  volume_spike: 'VOLUME_SPIKE',
  momentum: 'MOMENTUM',
  breakout: 'BREAKOUT',
  relative_strength: 'RELATIVE_STRENGTH',
  market_anomaly: 'MARKET_ANOMALY',
};

function toJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, toJsonValue(item)]),
    );
  }
  return JSON.stringify(value) ?? null;
}

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNullValueInput {
  const converted = toJsonValue(value);
  return converted === null ? Prisma.JsonNull : converted;
}

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly quantitative: QuantitativeService,
    private readonly config: AppConfigService,
    private readonly dataPersistence: DataPersistenceService,
  ) {}

  async runCollectionPipeline(limit?: number): Promise<{
    runId: string;
    assetsProcessed: number;
    opportunitiesFound: number;
    status: string;
  }> {
    if (!this.config.get('DATABASE_URL')) {
      throw new ServiceUnavailableException({
        code: 'PERSISTENCE_DISABLED',
        message: 'DATABASE_URL is not configured; persistence is disabled',
      });
    }

    const effectiveLimit = this.quantitative.resolveAnalysisLimit(limit);
    const run = await this.prisma.pipelineRun.create({
      data: {
        type: 'ANALYSIS',
        status: 'RUNNING',
        assetsProcessed: 0,
        opportunitiesFound: 0,
        creditsUsed: 0,
      },
    });

    try {
      const opportunities = await this.quantitative.analyzeAssets(effectiveLimit);
      const cryptoIds = await this.persistOpportunities(opportunities, run.id);

      // Persistir velas e indicadores para cada activo analizado
      const chartRange = this.config.get('ANALYSIS_CHART_RANGE');
      for (const opp of opportunities) {
        const cryptoId = cryptoIds.get(opp.symbol);
        if (!cryptoId) continue;
        try {
          await this.dataPersistence.persistCandlesAndIndicatorsForAsset(
            cryptoId,
            opp.cmcId,
            chartRange,
          );
        } catch (error) {
          this.logger.warn(
            `Failed to persist candles/indicators for ${opp.symbol}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      // Persistir snapshot global de mercado
      try {
        await this.dataPersistence.persistGlobalSnapshot();
      } catch (error) {
        this.logger.warn(
          `Failed to persist global market snapshot: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      await this.prisma.pipelineRun.update({
        where: { id: run.id },
        data: {
          status: 'SUCCEEDED',
          finishedAt: new Date(),
          assetsProcessed: effectiveLimit,
          opportunitiesFound: opportunities.length,
        },
      });

      return {
        runId: run.id,
        assetsProcessed: effectiveLimit,
        opportunitiesFound: opportunities.length,
        status: 'SUCCEEDED',
      };
    } catch (error) {
      await this.prisma.pipelineRun.update({
        where: { id: run.id },
        data: {
          status: 'FAILED',
          finishedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }
  }

  private async persistOpportunities(
    opportunities: Awaited<ReturnType<QuantitativeService['analyzeAssets']>>,
    runId: string,
  ): Promise<Map<string, string>> {
    const cryptoIds = new Map<string, string>();

    for (const opp of opportunities) {
      const crypto = await this.prisma.cryptocurrency.upsert({
        where: { cmcId: opp.cmcId },
        create: {
          cmcId: opp.cmcId,
          name: opp.name,
          symbol: opp.symbol,
          slug: opp.slug,
          rank: opp.rank,
          isActive: true,
          lastSeenAt: new Date(),
        },
        update: {
          name: opp.name,
          symbol: opp.symbol,
          slug: opp.slug,
          rank: opp.rank,
          lastSeenAt: new Date(),
        },
      });

      cryptoIds.set(opp.symbol, crypto.id);

      await this.prisma.marketSnapshot.create({
        data: {
          cryptocurrencyId: crypto.id,
          capturedAt: opp.lastUpdated ? new Date(opp.lastUpdated) : new Date(),
          priceUsd: opp.price.toString(),
          volume24hUsd: opp.volume24h.toString(),
          marketCapUsd: opp.marketCap.toString(),
        },
      });

      await this.prisma.opportunity.create({
        data: {
          cryptocurrencyId: crypto.id,
          pipelineRunId: runId,
          status: 'ACTIVE',
          classification: opp.classification as OpportunityClassification,
          score: opp.score.toString(),
          riskLevel: opp.riskLevel as RiskLevel,
          primaryDetector: DETECTOR_NAME_TO_TYPE[opp.primaryDetector] ?? 'MARKET_ANOMALY',
          summary: opp.summary,
          detectedAt: new Date(opp.detectedAt),
          signals: {
            create: opp.detectors.map((det: DetectorResult) => ({
              type: DETECTOR_NAME_TO_TYPE[det.detector] ?? 'MARKET_ANOMALY',
              confidence: det.confidence.toString(),
              metrics: toJson(det.indicators),
              conditions: toJson(det.conditions),
              riskWarnings: toJson(det.riskWarnings),
              dataQuality: toJson(det.dataQuality),
            })),
          },
          scoreBreakdown: {
            create: {
              score: opp.scoreBreakdown.score.toString(),
              classification: opp.scoreBreakdown.classification as OpportunityClassification,
              components: toJson(opp.scoreBreakdown.components),
              effectiveWeights: toJson({
                volume: this.config.get('SCORE_WEIGHT_VOLUME'),
                momentum: this.config.get('SCORE_WEIGHT_MOMENTUM'),
                relativeStrength: this.config.get('SCORE_WEIGHT_RELATIVE_STRENGTH'),
                trend: this.config.get('SCORE_WEIGHT_TREND'),
                liquidity: this.config.get('SCORE_WEIGHT_LIQUIDITY'),
              }),
              penalties: toJson(opp.scoreBreakdown.penalties),
              missingComponents: toJson(opp.scoreBreakdown.missingComponents),
              correlationAdjustment: opp.scoreBreakdown.correlationAdjustment.toString(),
            },
          },
        },
      });
    }

    return cryptoIds;
  }

  async getRecentOpportunities(limit?: number): Promise<
    Array<{
      id: string;
      symbol: string;
      name: string;
      score: number;
      classification: string;
      riskLevel: string;
      primaryDetector: string;
      detectedAt: Date;
      summary: string;
    }>
  > {
    if (!this.config.get('DATABASE_URL')) {
      throw new ServiceUnavailableException({
        code: 'PERSISTENCE_DISABLED',
        message: 'DATABASE_URL is not configured; persistence is disabled',
      });
    }

    const rows = await this.prisma.opportunity.findMany({
      take: limit ?? 50,
      orderBy: [{ score: 'desc' }],
      include: { cryptocurrency: true },
    });

    return rows.map((r) => ({
      id: r.id,
      symbol: r.cryptocurrency.symbol,
      name: r.cryptocurrency.name,
      score: Number(r.score),
      classification: r.classification,
      riskLevel: r.riskLevel,
      primaryDetector: r.primaryDetector,
      detectedAt: r.detectedAt,
      summary: r.summary,
    }));
  }

  async getOpportunityById(id: string): Promise<{
    id: string;
    symbol: string;
    name: string;
    status: string;
    classification: string;
    score: number;
    riskLevel: string;
    primaryDetector: string;
    summary: string;
    detectedAt: string;
    lastSeenAt: string;
    signals: Array<{
      type: string;
      confidence: number;
      metrics: unknown;
      conditions: unknown;
      riskWarnings: unknown;
      dataQuality: unknown;
      createdAt: string;
    }>;
    scoreBreakdown: {
      score: number;
      classification: string;
      components: unknown;
      effectiveWeights: unknown;
      penalties: unknown;
      missingComponents: unknown;
      correlationAdjustment: number;
      createdAt: string;
    } | null;
  }> {
    if (!this.config.get('DATABASE_URL')) {
      throw new ServiceUnavailableException({
        code: 'PERSISTENCE_DISABLED',
        message: 'DATABASE_URL is not configured; persistence is disabled',
      });
    }

    const row = await this.prisma.opportunity.findUnique({
      where: { id },
      include: {
        cryptocurrency: true,
        signals: { orderBy: { createdAt: 'asc' } },
        scoreBreakdown: true,
      },
    });

    if (!row) {
      throw new NotFoundException({
        code: 'OPPORTUNITY_NOT_FOUND',
        message: `Opportunity ${id} was not found`,
      });
    }

    return {
      id: row.id,
      symbol: row.cryptocurrency.symbol,
      name: row.cryptocurrency.name,
      status: row.status,
      classification: row.classification,
      score: Number(row.score),
      riskLevel: row.riskLevel,
      primaryDetector: row.primaryDetector,
      summary: row.summary,
      detectedAt: row.detectedAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      signals: row.signals.map((signal) => ({
        type: signal.type,
        confidence: Number(signal.confidence),
        metrics: signal.metrics,
        conditions: signal.conditions,
        riskWarnings: signal.riskWarnings,
        dataQuality: signal.dataQuality,
        createdAt: signal.createdAt.toISOString(),
      })),
      scoreBreakdown: row.scoreBreakdown
        ? {
            score: Number(row.scoreBreakdown.score),
            classification: row.scoreBreakdown.classification,
            components: row.scoreBreakdown.components,
            effectiveWeights: row.scoreBreakdown.effectiveWeights,
            penalties: row.scoreBreakdown.penalties,
            missingComponents: row.scoreBreakdown.missingComponents,
            correlationAdjustment: Number(row.scoreBreakdown.correlationAdjustment),
            createdAt: row.scoreBreakdown.createdAt.toISOString(),
          }
        : null,
    };
  }
}
