import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiOperation, ApiTags, ApiBody, ApiParam } from '@nestjs/swagger';
import { z } from 'zod';
import { BacktestingService } from './backtesting.service.js';

const runBacktestSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  symbol: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  initialCapital: z.coerce.number().positive(),
  strategy: z.enum(['buy_and_hold', 'ema_cross']).default('buy_and_hold'),
});

type RunBacktestInput = z.infer<typeof runBacktestSchema>;

@ApiTags('backtests')
@Controller('backtests')
export class BacktestingController {
  constructor(private readonly backtesting: BacktestingService) {}

  @Post()
  @ApiOperation({ summary: 'Run a historical backtest on a symbol' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['symbol', 'startDate', 'endDate', 'initialCapital'],
      properties: {
        name: { type: 'string', example: 'BTC Buy and Hold 2024' },
        symbol: { type: 'string', example: 'BTC' },
        startDate: { type: 'string', example: '2024-01-01T00:00:00Z' },
        endDate: { type: 'string', example: '2024-12-31T23:59:59Z' },
        initialCapital: { type: 'number', example: 10000 },
        strategy: { type: 'string', enum: ['buy_and_hold', 'ema_cross'], example: 'buy_and_hold' },
      },
    },
  })
  async run(@Body({ schema: runBacktestSchema }) body: RunBacktestInput) {
    return { data: await this.backtesting.runBacktest(body) };
  }

  @Get()
  @ApiOperation({ summary: 'List user backtests' })
  async list() {
    const data = await this.backtesting.getBacktests();
    return { data };
  }

  @Get('performance')
  @ApiOperation({ summary: 'Get aggregated performance metrics' })
  async performance() {
    const backtests = await this.backtesting.getBacktests();
    const completed = backtests.filter((b) => b.status === 'COMPLETED');

    if (completed.length === 0) {
      return {
        data: {
          totalBacktests: 0,
          completedBacktests: 0,
          averageReturnPct: null,
          averageWinRate: null,
          averageProfitFactor: null,
          averageMaxDrawdownPct: null,
        },
      };
    }

    const avgReturn =
      completed.reduce((sum, b) => sum + Number(b.results?.[0]?.totalReturnPct ?? 0), 0) /
      completed.length;
    const avgWinRate =
      completed.reduce((sum, b) => sum + Number(b.results?.[0]?.winRate ?? 0), 0) / completed.length;
    const avgProfitFactor =
      completed.reduce((sum, b) => sum + Number(b.results?.[0]?.profitFactor ?? 0), 0) /
      completed.length;
    const avgMaxDrawdown =
      completed.reduce((sum, b) => sum + Number(b.results?.[0]?.maxDrawdownPct ?? 0), 0) /
      completed.length;

    return {
      data: {
        totalBacktests: backtests.length,
        completedBacktests: completed.length,
        averageReturnPct: avgReturn,
        averageWinRate: avgWinRate,
        averageProfitFactor: avgProfitFactor,
        averageMaxDrawdownPct: avgMaxDrawdown,
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a backtest with its results' })
  @ApiParam({ name: 'id', example: 'uuid' })
  async get(@Param('id') id: string) {
    return { data: await this.backtesting.getBacktest(id) };
  }
}
