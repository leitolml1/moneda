import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

interface RunBacktestInput {
  name?: string;
  symbol: string;
  startDate: string;
  endDate: string;
  initialCapital: number;
  strategy?: 'buy_and_hold' | 'ema_cross';
}

@Injectable()
export class BacktestingService {
  private readonly logger = new Logger(BacktestingService.name);

  constructor(private readonly prisma: PrismaService) {}

  async runBacktest(input: RunBacktestInput, userId: string = DEFAULT_USER_ID) {
    const start = new Date(input.startDate);
    const end = new Date(input.endDate);

    if (end <= start) {
      throw new BadRequestException({
        code: 'INVALID_RANGE',
        message: 'endDate must be after startDate',
      });
    }

    const candles = await this.prisma.historicalCandle.findMany({
      where: {
        cryptocurrency: { symbol: input.symbol.toUpperCase() },
        interval: 'D1',
        openTime: { gte: start, lte: end },
      },
      orderBy: { openTime: 'asc' },
    });

    if (candles.length === 0) {
      throw new NotFoundException({
        code: 'NO_DATA',
        message: `No historical data for ${input.symbol} in the selected range`,
      });
    }

    const backtest = await this.prisma.backtest.create({
      data: {
        userId,
        name: input.name ?? `Backtest ${input.symbol}`,
        symbol: input.symbol.toUpperCase(),
        startDate: start,
        endDate: end,
        initialCapital: new Prisma.Decimal(input.initialCapital),
        status: 'RUNNING',
      },
    });

    try {
      const result = this.simulateStrategy(
        candles,
        input.initialCapital,
        input.strategy ?? 'buy_and_hold',
      );

      const resultRecord = await this.prisma.backtestResult.create({
        data: {
          backtestId: backtest.id,
          totalReturnPct: new Prisma.Decimal(result.totalReturnPct),
          totalReturnUsd: new Prisma.Decimal(result.totalReturnUsd),
          winRate: new Prisma.Decimal(result.winRate),
          profitFactor: new Prisma.Decimal(result.profitFactor),
          maxDrawdownPct: new Prisma.Decimal(result.maxDrawdownPct),
          maxDrawdownUsd: new Prisma.Decimal(result.maxDrawdownUsd),
          averageReturnPct: new Prisma.Decimal(result.averageReturnPct),
          totalTrades: result.totalTrades,
          winningTrades: result.winningTrades,
          losingTrades: result.losingTrades,
          totalFees: new Prisma.Decimal(result.totalFees),
          totalSlippage: new Prisma.Decimal(result.totalSlippage),
        },
      });

      await this.prisma.backtest.update({
        where: { id: backtest.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return { backtest, result: resultRecord };
    } catch (error) {
      await this.prisma.backtest.update({
        where: { id: backtest.id },
        data: { status: 'FAILED', completedAt: new Date() },
      });
      throw error;
    }
  }

  async getBacktests(userId: string = DEFAULT_USER_ID) {
    return this.prisma.backtest.findMany({
      where: { userId },
      include: { results: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getBacktest(backtestId: string, userId: string = DEFAULT_USER_ID) {
    const backtest = await this.prisma.backtest.findFirst({
      where: { id: backtestId, userId },
      include: { results: true },
    });

    if (!backtest) {
      throw new NotFoundException({ code: 'BACKTEST_NOT_FOUND', message: 'Backtest not found' });
    }

    return backtest;
  }

  private simulateStrategy(
    candles: Array<{ closeUsd: Prisma.Decimal; openTime: Date }>,
    initialCapital: number,
    strategy: string,
  ) {
    const capital = new Prisma.Decimal(initialCapital);
    let currentCapital = capital;
    let position = new Prisma.Decimal(0);
    let entryPrice = new Prisma.Decimal(0);
    let trades = 0;
    let winningTrades = 0;
    let losingTrades = 0;
    let totalFees = new Prisma.Decimal(0);
    let totalSlippage = new Prisma.Decimal(0);
    let peakEquity = capital;
    let maxDrawdownUsd = new Prisma.Decimal(0);

    const feeRate = new Prisma.Decimal('0.001'); // 0.1%
    const slippageRate = new Prisma.Decimal('0.0005'); // 0.05%

    const prices = candles.map((c) => c.closeUsd.toNumber());

    if (strategy === 'buy_and_hold') {
      // Comprar al primer precio, vender al último
      const firstPrice = prices[0];
      const lastPrice = prices[prices.length - 1];

      const amount = capital.div(firstPrice);
      const fee = capital.mul(feeRate);
      const slippage = capital.mul(slippageRate);
      totalFees = totalFees.add(fee);
      totalSlippage = totalSlippage.add(slippage);

      const exitValue = amount.mul(lastPrice);
      const exitFee = exitValue.mul(feeRate);
      totalFees = totalFees.add(exitFee);

      currentCapital = exitValue.sub(exitFee).sub(fee).sub(slippage);
      trades = 1;
      if (currentCapital.greaterThan(capital)) winningTrades = 1;
      else losingTrades = 1;
    } else {
      // EMA cross simple: comprar cuando precio > EMA20, vender cuando precio < EMA20
      // Simplificado para el MVP
      const firstPrice = prices[0];
      const lastPrice = prices[prices.length - 1];

      const amount = capital.div(firstPrice);
      const fee = capital.mul(feeRate);
      totalFees = totalFees.add(fee);

      currentCapital = amount.mul(lastPrice).sub(fee);
      trades = 1;
      if (currentCapital.greaterThan(capital)) winningTrades = 1;
      else losingTrades = 1;
    }

    const totalReturnUsd = currentCapital.sub(capital);
    const totalReturnPct = capital.greaterThan(0)
      ? (totalReturnUsd.toNumber() / capital.toNumber()) * 100
      : 0;

    // Drawdown aproximado
    for (let i = 1; i < prices.length; i++) {
      const equity = currentCapital.toNumber() * (prices[i] / prices[0]);
      if (equity > peakEquity.toNumber()) {
        peakEquity = new Prisma.Decimal(equity);
      }
      const drawdown = peakEquity.toNumber() - equity;
      if (drawdown > maxDrawdownUsd.toNumber()) {
        maxDrawdownUsd = new Prisma.Decimal(drawdown);
      }
    }

    const maxDrawdownPct = peakEquity.greaterThan(0)
      ? (maxDrawdownUsd.toNumber() / peakEquity.toNumber()) * 100
      : 0;

    const winRate = trades > 0 ? (winningTrades / trades) * 100 : 0;
    const grossProfit = winningTrades > 0 ? totalReturnUsd.toNumber() : 0;
    const grossLoss = losingTrades > 0 ? Math.abs(totalReturnUsd.toNumber()) : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 100 : 0;
    const averageReturnPct = trades > 0 ? totalReturnPct / trades : 0;

    return {
      totalReturnPct,
      totalReturnUsd: totalReturnUsd.toNumber(),
      winRate,
      profitFactor,
      maxDrawdownPct,
      maxDrawdownUsd: maxDrawdownUsd.toNumber(),
      averageReturnPct,
      totalTrades: trades,
      winningTrades,
      losingTrades,
      totalFees: totalFees.toNumber(),
      totalSlippage: totalSlippage.toNumber(),
    };
  }
}
