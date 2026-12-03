import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { BacktestingService } from './backtesting.service.js';

const USER_ID = 'user-1';
const BACKTEST_ID = 'backtest-1';

function candle(price: number, day = 0) {
  return {
    id: `candle-${day}`,
    openTime: new Date(Date.UTC(2024, 0, 1 + day)),
    closeUsd: new Prisma.Decimal(price),
  };
}

function setup(prices: number[] = [100, 120, 150]) {
  const candles = prices.map((price, index) => candle(price, index));
  const backtest = {
    id: BACKTEST_ID,
    userId: USER_ID,
    name: 'Backtest BTC',
    symbol: 'BTC',
    startDate: new Date('2024-01-01T00:00:00.000Z'),
    endDate: new Date('2024-01-03T00:00:00.000Z'),
    initialCapital: new Prisma.Decimal(1000),
    status: 'RUNNING',
  };
  const prisma = {
    historicalCandle: { findMany: vi.fn().mockResolvedValue(candles) },
    backtest: {
      create: vi.fn().mockResolvedValue(backtest),
      update: vi.fn().mockResolvedValue({ ...backtest, status: 'COMPLETED' }),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(backtest),
    },
    backtestResult: {
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({ id: 'result-1', backtestId: BACKTEST_ID, ...data }),
      ),
    },
  };
  const service = new BacktestingService(prisma as unknown as PrismaService);
  const input = {
    name: 'Backtest BTC',
    symbol: 'btc',
    startDate: '2024-01-01T00:00:00.000Z',
    endDate: '2024-01-03T00:00:00.000Z',
    initialCapital: 1000,
  };
  return { service, prisma, input, backtest, candles };
}

describe('BacktestingService', () => {
  it('rejects an invalid date range before querying candles', async () => {
    const { service, prisma, input } = setup();

    const error = await service
      .runBacktest({ ...input, endDate: input.startDate })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({ code: 'INVALID_RANGE' });
    expect(prisma.historicalCandle.findMany).not.toHaveBeenCalled();
  });

  it('reports missing historical data', async () => {
    const { service, prisma, input } = setup();
    prisma.historicalCandle.findMany.mockResolvedValue([]);

    const error = await service.runBacktest(input).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toMatchObject({ code: 'NO_DATA' });
    expect(prisma.backtest.create).not.toHaveBeenCalled();
  });

  it('computes buy_and_hold returns, fees, slippage and drawdown', async () => {
    const { service, prisma, input } = setup();

    const result = await service.runBacktest({ ...input, strategy: 'buy_and_hold' }, USER_ID);

    expect(prisma.historicalCandle.findMany).toHaveBeenCalledWith({
      where: {
        cryptocurrency: { symbol: 'BTC' },
        interval: 'D1',
        openTime: {
          gte: new Date(input.startDate),
          lte: new Date(input.endDate),
        },
      },
      orderBy: { openTime: 'asc' },
    });
    expect(prisma.backtest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: USER_ID,
        name: 'Backtest BTC',
        symbol: 'BTC',
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        initialCapital: new Prisma.Decimal(1000),
        status: 'RUNNING',
      }),
    });
    expect(prisma.backtestResult.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        backtestId: BACKTEST_ID,
        totalTrades: 1,
        winningTrades: 1,
        losingTrades: 0,
      }),
    });
    const resultData = prisma.backtestResult.create.mock.calls[0][0].data;
    expect(Number(resultData.totalReturnUsd)).toBeCloseTo(497, 6);
    expect(Number(resultData.totalReturnPct)).toBeCloseTo(49.7, 6);
    expect(Number(resultData.totalFees)).toBeCloseTo(2.5, 6);
    expect(Number(resultData.totalSlippage)).toBeCloseTo(0.5, 6);
    expect(Number(resultData.winRate)).toBe(100);
    expect(Number(resultData.profitFactor)).toBe(100);
    expect(Number(resultData.averageReturnPct)).toBeCloseTo(49.7, 6);
    expect(Number(resultData.maxDrawdownUsd)).toBe(0);
    expect(Number(resultData.maxDrawdownPct)).toBe(0);
    expect(result.result).toMatchObject({ id: 'result-1', backtestId: BACKTEST_ID });
    expect(prisma.backtest.update).toHaveBeenCalledWith({
      where: { id: BACKTEST_ID },
      data: expect.objectContaining({ status: 'COMPLETED', completedAt: expect.any(Date) }),
    });
  });

  it('computes ema_cross with entry fee only and no slippage', async () => {
    const { service, prisma, input } = setup([100, 80]);

    await service.runBacktest({ ...input, strategy: 'ema_cross' });

    const resultData = prisma.backtestResult.create.mock.calls[0][0].data;
    expect(Number(resultData.totalReturnUsd)).toBeCloseTo(-201, 6);
    expect(Number(resultData.totalReturnPct)).toBeCloseTo(-20.1, 6);
    expect(Number(resultData.totalFees)).toBeCloseTo(1, 6);
    expect(Number(resultData.totalSlippage)).toBe(0);
    expect(Number(resultData.winRate)).toBe(0);
    expect(Number(resultData.profitFactor)).toBe(0);
    expect(resultData.winningTrades).toBe(0);
    expect(resultData.losingTrades).toBe(1);
  });

  it('marks the backtest as failed and rethrows when result persistence fails', async () => {
    const { service, prisma, input } = setup();
    prisma.backtestResult.create.mockRejectedValue(new Error('write failed'));

    await expect(service.runBacktest(input)).rejects.toThrow('write failed');

    expect(prisma.backtest.update).toHaveBeenCalledWith({
      where: { id: BACKTEST_ID },
      data: expect.objectContaining({ status: 'FAILED', completedAt: expect.any(Date) }),
    });
  });

  it('lists and fetches only the current user backtests', async () => {
    const { service, prisma } = setup();
    prisma.backtest.findMany.mockResolvedValue([{ id: BACKTEST_ID, status: 'COMPLETED' }]);

    expect(await service.getBacktests(USER_ID)).toEqual([
      { id: BACKTEST_ID, status: 'COMPLETED' },
    ]);
    expect(prisma.backtest.findMany).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      include: { results: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    expect(await service.getBacktest(BACKTEST_ID, USER_ID)).toMatchObject({ id: BACKTEST_ID });
    expect(prisma.backtest.findFirst).toHaveBeenCalledWith({
      where: { id: BACKTEST_ID, userId: USER_ID },
      include: { results: true },
    });

    prisma.backtest.findFirst.mockResolvedValue(null);
    const error = await service.getBacktest('missing').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toMatchObject({
      code: 'BACKTEST_NOT_FOUND',
    });
  });
});
