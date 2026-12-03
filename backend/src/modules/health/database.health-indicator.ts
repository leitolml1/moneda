import { Injectable } from '@nestjs/common';
import type { HealthIndicatorResult } from '@nestjs/terminus';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(private readonly prisma: PrismaService) {}

  async isHealthy(key = 'database'): Promise<HealthIndicatorResult> {
    try {
      const latencyMs = await this.prisma.ping();
      return { [key]: { status: 'up', latencyMs } };
    } catch (error) {
      return {
        [key]: {
          status: 'down',
          message: error instanceof Error ? error.message : 'Database ping failed',
        },
      };
    }
  }
}
