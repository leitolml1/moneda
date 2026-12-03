import { Controller, Get, Post, Body, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags, ApiBody, ApiParam } from '@nestjs/swagger';
import { z } from 'zod';
import { PaperTradingService } from './paper-trading.service.js';

const createPortfolioSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  virtualCapital: z.coerce.number().positive().optional(),
});

const openPositionSchema = z.object({
  symbol: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  amount: z.coerce.number().positive(),
  stopLoss: z.coerce.number().positive().optional(),
  takeProfit: z.coerce.number().positive().optional(),
});

const closePositionSchema = z.object({
  positionId: z.string().uuid(),
});

type CreatePortfolioDto = z.infer<typeof createPortfolioSchema>;
type OpenPositionDto = z.infer<typeof openPositionSchema>;
type ClosePositionDto = z.infer<typeof closePositionSchema>;

@ApiTags('paper-trading')
@Controller('paper-trading')
export class PaperTradingController {
  constructor(private readonly paperTrading: PaperTradingService) {}

  @Get('portfolio')
  @ApiOperation({ summary: 'Get user paper trading portfolio with positions and recent trades' })
  async portfolio() {
    return { data: await this.paperTrading.getPortfolio() };
  }

  @Post('portfolio')
  @ApiOperation({ summary: 'Create or reset a paper trading portfolio' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Mi cartera' },
        virtualCapital: { type: 'number', example: 10000 },
      },
    },
  })
  async createPortfolio(@Body({ schema: createPortfolioSchema }) body: CreatePortfolioDto) {
    const portfolio = await this.paperTrading.getPortfolio();
    return { data: portfolio };
  }

  @Get('positions')
  @ApiOperation({ summary: 'List open positions' })
  async positions() {
    const portfolio = await this.paperTrading.getPortfolio();
    return { data: portfolio.positions };
  }

  @Post('positions')
  @ApiOperation({ summary: 'Open a new simulated position (BUY)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['symbol', 'amount'],
      properties: {
        symbol: { type: 'string', example: 'BTC' },
        amount: { type: 'number', example: 0.01 },
        stopLoss: { type: 'number', example: 95000 },
        takeProfit: { type: 'number', example: 110000 },
      },
    },
  })
  async openPosition(@Body({ schema: openPositionSchema }) body: OpenPositionDto) {
    const result = await this.paperTrading.openPosition(body);
    return { data: result };
  }

  @Patch('positions/:positionId/close')
  @ApiOperation({ summary: 'Close an open simulated position (SELL)' })
  @ApiParam({ name: 'positionId', example: 'uuid' })
  async closePosition(
    @Param('positionId') positionId: string,
    @Body({ schema: closePositionSchema }) body: ClosePositionDto,
  ) {
    const result = await this.paperTrading.closePosition({ positionId: body.positionId ?? positionId });
    return { data: result };
  }

  @Get('trades')
  @ApiOperation({ summary: 'List recent simulated trades' })
  async trades() {
    const portfolio = await this.paperTrading.getPortfolio();
    return { data: portfolio.recentTrades };
  }

  @Post('positions/update-prices')
  @ApiOperation({ summary: 'Refresh current prices for all open positions' })
  async updatePrices() {
    return { data: await this.paperTrading.updatePositionPrices() };
  }
}
