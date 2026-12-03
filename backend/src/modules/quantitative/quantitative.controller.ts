import { Controller, Get, Post, Param, Query, Body } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags, ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import { QuantitativeService } from './quantitative.service.js';
import { PipelineService } from './pipeline/pipeline.service.js';

const analyzeQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(250).default(100),
});

const symbolSchema = z.string().trim().min(1).max(20).transform((v) => v.toUpperCase());

type AnalyzeQuery = z.infer<typeof analyzeQuerySchema>;

@ApiTags('opportunities')
@Controller('quantitative')
export class QuantitativeController {
  constructor(
    private readonly quantitative: QuantitativeService,
    private readonly pipeline: PipelineService,
  ) {}

  @Get('opportunities')
  @ApiOperation({ summary: 'Analyze top assets and return ranked opportunities' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 100 })
  async opportunities(@Query({ schema: analyzeQuerySchema }) query: AnalyzeQuery) {
    const result = await this.quantitative.analyzeAssets(query.limit);
    return { data: result, count: result.length };
  }

  @Get('opportunities/top')
  @ApiOperation({ summary: 'Get top-ranked opportunities' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  async top(@Query({ schema: analyzeQuerySchema }) query: AnalyzeQuery) {
    const result = await this.quantitative.getTopOpportunities(query.limit);
    return { data: result, count: result.length };
  }

  @Get('opportunities/:symbol')
  @ApiOperation({ summary: 'Get opportunity analysis for a specific asset' })
  @ApiParam({ name: 'symbol', example: 'BTC' })
  async bySymbol(@Param('symbol', { schema: symbolSchema }) symbol: string) {
    const result = await this.quantitative.getOpportunityBySymbol(symbol);
    return { data: result };
  }

  @Post('analyze')
  @ApiOperation({ summary: 'Run the full analysis pipeline and persist results' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', example: 100 },
      },
    },
  })
  async analyze(@Body({ schema: z.object({ limit: z.coerce.number().int().min(1).max(250).optional() }) }) body: { limit?: number }) {
    const result = await this.pipeline.runCollectionPipeline(body?.limit);
    return { data: result };
  }

  @Get('pipeline/runs')
  @ApiOperation({ summary: 'Get recent pipeline execution runs' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  async pipelineRuns(@Query({ schema: z.object({ limit: z.coerce.number().int().min(1).max(100).default(10) }) }) query: { limit: number }) {
    const result = await this.pipeline.getRecentOpportunities(query.limit);
    return { data: result, count: result.length };
  }
}
