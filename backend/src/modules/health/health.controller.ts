import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { MarketDataService } from '../market-data/market-data.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly config: AppConfigService,
    private readonly marketData: MarketDataService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  liveness() {
    return {
      status: 'ok',
      service: 'moneda-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe: configuration and external providers' })
  async readiness() {
    const enabled = Boolean(this.config.get('DATABASE_URL'));
    let database: { enabled: boolean; connected: boolean; latencyMs?: number; error?: string };

    if (!enabled) {
      database = {
        enabled: false,
        connected: false,
        error: 'DATABASE_URL is not configured; persistence is disabled',
      };
    } else {
      try {
        const latencyMs = await this.prisma.ping();
        database = { enabled: true, connected: true, latencyMs };
      } catch (error) {
        database = {
          enabled: true,
          connected: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }

    return {
      status: enabled && !database.connected ? 'degraded' : 'ok',
      service: 'moneda-api',
      timestamp: new Date().toISOString(),
      checks: {
        persistence: database,
        coinmarketcap: {
          configured: this.config.cmcMode === 'keyless' || Boolean(this.config.get('CMC_API_KEY')),
          ...this.marketData.getHealth(),
        },
        groq: {
          configured: this.config.groqConfigured,
          model: this.config.get('GROQ_MODEL'),
        },
      },
    };
  }
}
