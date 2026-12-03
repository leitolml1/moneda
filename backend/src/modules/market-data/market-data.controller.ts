import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { CacheResult } from './market-data.types.js';
import { MarketDataService } from './market-data.service.js';

const queryBoolean = z.preprocess((value) => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true';
  }
  return false;
}, z.boolean());

const assetsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

const assetQuerySchema = z.object({
  includeChart: queryBoolean.default(false),
});

const symbolSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .transform((value) => value.toUpperCase());

type AssetsQuery = z.infer<typeof assetsQuerySchema>;
type AssetQuery = z.infer<typeof assetQuerySchema>;

@ApiTags('market')
@Controller('market')
export class MarketDataController {
  constructor(private readonly marketData: MarketDataService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Global market overview, breadth and top movers' })
  async overview() {
    const result = await this.marketData.getOverview();
    return { data: result.value, meta: this.meta(result) };
  }

  @Get('assets')
  @ApiOperation({ summary: 'Top assets by market capitalization' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 100 })
  async assets(@Query({ schema: assetsQuerySchema }) query: AssetsQuery) {
    const result = await this.marketData.getTopAssets(query.limit);
    return { data: result.value, meta: this.meta(result) };
  }

  @Get('assets/:symbol')
  @ApiOperation({ summary: 'Asset detail, optionally with a historical chart' })
  @ApiParam({ name: 'symbol', example: 'BTC' })
  @ApiQuery({ name: 'includeChart', required: false, type: Boolean })
  async asset(
    @Param('symbol', { schema: symbolSchema }) symbol: string,
    @Query({ schema: assetQuerySchema }) query: AssetQuery,
  ) {
    const result = await this.marketData.getAssetDetail(symbol, query);
    return { data: result.value, meta: this.meta(result) };
  }

  @Get('diagnostics')
  @ApiOperation({ summary: 'Recent CoinMarketCap calls and cache state' })
  diagnostics() {
    return { data: this.marketData.getDiagnostics() };
  }

  private meta(result: CacheResult<unknown>) {
    return {
      fetchedAt: result.fetchedAt,
      stale: result.stale,
      source: 'coinmarketcap',
      mode: this.marketData.mode,
      warnings: result.warnings,
    };
  }
}
