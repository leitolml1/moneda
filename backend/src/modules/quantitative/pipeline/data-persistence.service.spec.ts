import { CandleInterval, CandleSource } from '../../../generated/prisma/client.js';
import type { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import type { CacheResult, AssetChart } from '../../market-data/market-data.types.js';
import type { MarketDataService } from '../../market-data/market-data.service.js';
import { DataPersistenceService } from './data-persistence.service.js';

const CRYPTO_ID = 'crypto-1';
const CMC_ID = 1;
const TIMESTAMP = 1_700_000_000_000;

function chart(points: Array<{ timestamp: number; price: number; volume: number; marketCap: number }>): CacheResult<AssetChart> {
  return {
    value: { cmcId: CMC_ID, range: '1Y', points, fetchedAt: '2026-11-25T00:00:00.000Z' },
    fetchedAt: '2026-11-25T00:00:00.000Z',
    stale: false,
    warnings: [],
  };
}

function setup(points: Array<{ timestamp: number; price: number; volume: number; marketCap: number }> = []) {
  const prisma = {
    historicalCandle: { upsert: vi.fn().mockResolvedValue({}) },
    marketIndicator: { upsert: vi.fn().mockResolvedValue({}) },
    globalMarketSnapshot: { upsert: vi.fn().mockResolvedValue({}) },
  };
  const marketData = {
    getChart: vi.fn().mockResolvedValue(chart(points)),
    getOverview: vi.fn(),
  };
  const service = new DataPersistenceService(
    prisma as unknown as PrismaService,
    marketData as unknown as MarketDataService,
  );
  return { service, prisma, marketData };
}

describe('DataPersistenceService', () => {
  it('does nothing when the chart has no points', async () => {
    const { service, prisma } = setup();

    expect(await service.persistCandlesAndIndicatorsForAsset(CRYPTO_ID, CMC_ID, '1Y')).toEqual({
      candles: 0,
      indicators: false,
    });
    expect(prisma.historicalCandle.upsert).not.toHaveBeenCalled();
    expect(prisma.marketIndicator.upsert).not.toHaveBeenCalled();
  });

  it('upserts one candle per point and indicators for the last point', async () => {
    const points = [
      { timestamp: TIMESTAMP, price: 100, volume: 10, marketCap: 1000 },
      { timestamp: TIMESTAMP + 86_400_000, price: 105, volume: 20, marketCap: 1050 },
      { timestamp: TIMESTAMP + 2 * 86_400_000, price: 110, volume: 30, marketCap: 1100 },
    ];
    const { service, prisma, marketData } = setup(points);

    const result = await service.persistCandlesAndIndicatorsForAsset(CRYPTO_ID, CMC_ID, '3M');

    expect(marketData.getChart).toHaveBeenCalledWith(CMC_ID, '3M');
    expect(result).toEqual({ candles: 3, indicators: true });
    expect(prisma.historicalCandle.upsert).toHaveBeenCalledTimes(3);
    expect(prisma.historicalCandle.upsert).toHaveBeenNthCalledWith(1, {
      where: {
        cryptocurrencyId_interval_openTime: {
          cryptocurrencyId: CRYPTO_ID,
          interval: CandleInterval.D1,
          openTime: new Date(TIMESTAMP),
        },
      },
      create: {
        cryptocurrencyId: CRYPTO_ID,
        interval: CandleInterval.D1,
        openTime: new Date(TIMESTAMP),
        closeTime: new Date(TIMESTAMP),
        closeUsd: 100,
        volumeUsd: 10,
        marketCapUsd: 1000,
        source: CandleSource.CMC_QUOTES_HISTORICAL,
        isComplete: true,
      },
      update: { closeUsd: 100, volumeUsd: 10, marketCapUsd: 1000 },
    });
    expect(prisma.marketIndicator.upsert).toHaveBeenCalledTimes(1);
    const indicatorInput = prisma.marketIndicator.upsert.mock.calls[0][0];
    expect(indicatorInput.where).toEqual({
      cryptocurrencyId_timeframe_calculatedAt: {
        cryptocurrencyId: CRYPTO_ID,
        timeframe: CandleInterval.D1,
        calculatedAt: new Date(TIMESTAMP + 2 * 86_400_000),
      },
    });
    expect(indicatorInput.create).toMatchObject({
      dataPoints: 3,
      closeOnly: true,
      return1d: 5 / 105,
      volumeRatio7d: 1.5,
      ema20: null,
      rsi14: null,
    });
    expect(indicatorInput.update.return1d).toBeCloseTo(5 / 105, 10);
  });

  it('upserts the global snapshot using overview values', async () => {
    const { service, prisma, marketData } = setup();
    const global = {
      totalMarketCapUsd: 2_000_000_000_000,
      totalVolume24hUsd: 100_000_000_000,
      btcDominance: 50,
      ethDominance: 15,
      activeCryptocurrencies: 9000,
      lastUpdated: '2026-11-25T00:00:00.000Z',
    };
    marketData.getOverview.mockResolvedValue({
      value: { global },
      fetchedAt: '2026-11-25T00:00:00.000Z',
      stale: false,
      warnings: [],
    });

    await service.persistGlobalSnapshot();

    expect(prisma.globalMarketSnapshot.upsert).toHaveBeenCalledTimes(1);
    const input = prisma.globalMarketSnapshot.upsert.mock.calls[0][0];
    expect(input.create).toMatchObject({
      totalMarketCapUsd: '2000000000000',
      totalVolume24hUsd: '100000000000',
      btcDominance: 50,
      ethDominance: 15,
      activeCryptocurrencies: 9000,
      sourceTimestamp: '2026-11-25T00:00:00.000Z',
    });
    expect(input.update).toEqual({
      totalMarketCapUsd: '2000000000000',
      totalVolume24hUsd: '100000000000',
      btcDominance: 50,
      ethDominance: 15,
      activeCryptocurrencies: 9000,
      sourceTimestamp: '2026-11-25T00:00:00.000Z',
    });
  });
});
