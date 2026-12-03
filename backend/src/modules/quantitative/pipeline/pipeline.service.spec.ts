import { ServiceUnavailableException } from '@nestjs/common';
import { makeOpportunity } from '../../../../test/fixtures.js';
import { AppConfigService } from '../../../config/app-config.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import { QuantitativeService } from '../quantitative.service.js';
import { DataPersistenceService } from './data-persistence.service.js';
import { PipelineService } from './pipeline.service.js';

const defaultConfig: Record<string, unknown> = {
  DATABASE_URL: 'postgresql://localhost:5432/moneda',
  ANALYSIS_ASSET_LIMIT: 100,
  ANALYSIS_ENRICH_LIMIT: 15,
  ANALYSIS_CHART_RANGE: '1Y',
  SCORE_WEIGHT_VOLUME: 0.4,
  SCORE_WEIGHT_MOMENTUM: 0.3,
  SCORE_WEIGHT_RELATIVE_STRENGTH: 0.1,
  SCORE_WEIGHT_TREND: 0.1,
  SCORE_WEIGHT_LIQUIDITY: 0.1,
};

function setup(configOverrides: Record<string, unknown> = {}) {
  const values = { ...defaultConfig, ...configOverrides };
  const prisma = {
    pipelineRun: { create: vi.fn().mockResolvedValue({ id: 'run-1' }), update: vi.fn() },
    cryptocurrency: { upsert: vi.fn().mockResolvedValue({ id: 'crypto-1' }) },
    marketSnapshot: { create: vi.fn().mockResolvedValue({}) },
    opportunity: { create: vi.fn().mockResolvedValue({}), findMany: vi.fn().mockResolvedValue([]) },
  };
  const opportunity = makeOpportunity();
  const quantitative = {
    analyzeAssets: vi.fn().mockResolvedValue([opportunity]),
    resolveAnalysisLimit: vi.fn((limit?: number) => Math.min(limit ?? 100, 15)),
  };
  const dataPersistence = {
    persistCandlesAndIndicatorsForAsset: vi.fn().mockResolvedValue({ candles: 100, indicators: true }),
    persistGlobalSnapshot: vi.fn().mockResolvedValue(undefined),
  };

  const service = new PipelineService(
    prisma as unknown as PrismaService,
    quantitative as unknown as QuantitativeService,
    { get: vi.fn((key: string) => values[key]) } as unknown as AppConfigService,
    dataPersistence as unknown as DataPersistenceService,
  );

  return { service, prisma, quantitative, dataPersistence, opportunity, values };
}

describe('PipelineService', () => {
  it('persists real market data and configured score weights', async () => {
    const { service, prisma, quantitative, opportunity } = setup();
    const result = await service.runCollectionPipeline(5);

    expect(result).toMatchObject({ status: 'SUCCEEDED', assetsProcessed: 5, opportunitiesFound: 1 });
    expect(quantitative.resolveAnalysisLimit).toHaveBeenCalledWith(5);
    expect(quantitative.analyzeAssets).toHaveBeenCalledWith(5);

    const cryptoInput = prisma.cryptocurrency.upsert.mock.calls[0][0];
    expect(cryptoInput.create).toMatchObject({ slug: 'test-coin', rank: 10 });
    expect(cryptoInput.where).toEqual({ cmcId: opportunity.cmcId });

    const snapshotInput = prisma.marketSnapshot.create.mock.calls[0][0];
    expect(snapshotInput.data).toMatchObject({
      priceUsd: '100',
      volume24hUsd: '500000000',
      marketCapUsd: '10000000000',
      capturedAt: new Date('2026-11-22T12:00:00.000Z'),
    });
    expect(snapshotInput.data.priceUsd).not.toBe('72.5');

    const opportunityInput = prisma.opportunity.create.mock.calls[0][0];
    expect(opportunityInput.data.signals.create[0]).toMatchObject({
      type: 'MOMENTUM',
      confidence: '80',
      metrics: { rsi14: 62 },
    });
    expect(opportunityInput.data.scoreBreakdown.create.effectiveWeights).toEqual({
      volume: 0.4,
      momentum: 0.3,
      relativeStrength: 0.1,
      trend: 0.1,
      liquidity: 0.1,
    });
    expect(prisma.pipelineRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'SUCCEEDED' }) }),
    );
  });

  it('marks the run as failed when analysis throws', async () => {
    const { service, prisma, quantitative } = setup();
    quantitative.analyzeAssets.mockRejectedValue(new Error('CMC unavailable'));

    await expect(service.runCollectionPipeline()).rejects.toThrow('CMC unavailable');
    expect(prisma.pipelineRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED', errorMessage: 'CMC unavailable' }),
      }),
    );
  });

  it('refuses to persist without a database', async () => {
    const { service, prisma } = setup({ DATABASE_URL: undefined });

    await expect(service.runCollectionPipeline()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.pipelineRun.create).not.toHaveBeenCalled();
  });

  it('refuses to read recent opportunities without a database', async () => {
    const { service, prisma } = setup({ DATABASE_URL: undefined });

    await expect(service.getRecentOpportunities()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.opportunity.findMany).not.toHaveBeenCalled();
  });

  it('maps recent opportunity rows into the API shape', async () => {
    const { service, prisma } = setup();
    const detectedAt = new Date('2026-11-25T10:00:00.000Z');
    prisma.opportunity.findMany.mockResolvedValue([
      {
        id: 'opp-1',
        score: new Prisma.Decimal('72.50'),
        classification: 'INTERESTING',
        riskLevel: 'MEDIUM',
        primaryDetector: 'MOMENTUM',
        detectedAt,
        summary: 'momentum detected',
        cryptocurrency: { symbol: 'TEST', name: 'Test Coin' },
      },
    ]);

    const rows = await service.getRecentOpportunities(3);

    expect(prisma.opportunity.findMany).toHaveBeenCalledWith({
      take: 3,
      orderBy: [{ score: 'desc' }],
      include: { cryptocurrency: true },
    });
    expect(rows).toEqual([
      {
        id: 'opp-1',
        symbol: 'TEST',
        name: 'Test Coin',
        score: 72.5,
        classification: 'INTERESTING',
        riskLevel: 'MEDIUM',
        primaryDetector: 'MOMENTUM',
        detectedAt,
        summary: 'momentum detected',
      },
    ]);
  });
});
