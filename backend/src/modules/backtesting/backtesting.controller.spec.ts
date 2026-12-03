import { Prisma } from '../../generated/prisma/client.js';
import type { BacktestingService } from './backtesting.service.js';
import { BacktestingController } from './backtesting.controller.js';

function backtest(id: string, status: string, metrics?: Record<string, number>) {
  return {
    id,
    status,
    results: metrics
      ? [Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key, new Prisma.Decimal(value)]))]
      : [],
  };
}

function setup(backtests: ReturnType<typeof backtest>[] = []) {
  const service = {
    runBacktest: vi.fn().mockResolvedValue({ id: 'backtest-1' }),
    getBacktests: vi.fn().mockResolvedValue(backtests),
    getBacktest: vi.fn().mockResolvedValue({ id: 'backtest-1', status: 'COMPLETED' }),
  };
  const controller = new BacktestingController(service as unknown as BacktestingService);
  return { controller, service };
}

describe('BacktestingController', () => {
  it('runs a backtest and wraps list/detail responses', async () => {
    const { controller, service } = setup([backtest('backtest-1', 'COMPLETED')]);
    const body = {
      symbol: 'BTC',
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-01-03T00:00:00.000Z',
      initialCapital: 1000,
      strategy: 'buy_and_hold' as const,
    };

    expect(await controller.run(body)).toEqual({ data: { id: 'backtest-1' } });
    expect(service.runBacktest).toHaveBeenCalledWith(body);
    expect(await controller.list()).toEqual({
      data: [{ id: 'backtest-1', status: 'COMPLETED', results: [] }],
    });
    expect(await controller.get('backtest-1')).toEqual({
      data: { id: 'backtest-1', status: 'COMPLETED' },
    });
    expect(service.getBacktest).toHaveBeenCalledWith('backtest-1');
  });

  it('aggregates metrics from completed backtests only', async () => {
    const { controller } = setup([
      backtest('a', 'COMPLETED', {
        totalReturnPct: 10,
        winRate: 80,
        profitFactor: 3,
        maxDrawdownPct: 5,
      }),
      backtest('b', 'COMPLETED', {
        totalReturnPct: 20,
        winRate: 60,
        profitFactor: 5,
        maxDrawdownPct: 15,
      }),
      backtest('c', 'FAILED', {
        totalReturnPct: 90,
        winRate: 90,
        profitFactor: 9,
        maxDrawdownPct: 1,
      }),
    ]);

    expect(await controller.performance()).toEqual({
      data: {
        totalBacktests: 3,
        completedBacktests: 2,
        averageReturnPct: 15,
        averageWinRate: 70,
        averageProfitFactor: 4,
        averageMaxDrawdownPct: 10,
      },
    });
  });

  it('returns empty metrics when no backtest completed', async () => {
    const { controller } = setup([backtest('a', 'FAILED')]);

    expect(await controller.performance()).toEqual({
      data: {
        totalBacktests: 0,
        completedBacktests: 0,
        averageReturnPct: null,
        averageWinRate: null,
        averageProfitFactor: null,
        averageMaxDrawdownPct: null,
      },
    });
  });

  it('registers the static performance route before the :id route', () => {
    const methods = Object.getOwnPropertyNames(BacktestingController.prototype);
    const performanceHandler = Object.getOwnPropertyDescriptor(
      BacktestingController.prototype,
      'performance',
    )?.value as object;
    const detailHandler = Object.getOwnPropertyDescriptor(
      BacktestingController.prototype,
      'get',
    )?.value as object;
    const performanceIndex = methods.indexOf('performance');
    const detailIndex = methods.indexOf('get');

    expect(Reflect.getMetadata('path', performanceHandler)).toBe('performance');
    expect(Reflect.getMetadata('path', detailHandler)).toBe(':id');
    expect(performanceIndex).toBeGreaterThanOrEqual(0);
    expect(performanceIndex).toBeLessThan(detailIndex);
    expect(Reflect.getMetadata('__guards__', performanceHandler)).toBeUndefined();
  });
});
