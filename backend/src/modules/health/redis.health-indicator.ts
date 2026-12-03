import { Injectable } from '@nestjs/common';
import type { HealthIndicatorResult } from '@nestjs/terminus';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

@Injectable()
export class RedisHealthIndicator {
  constructor(private readonly redis: RedisService) {}

  async isHealthy(key = 'redis'): Promise<HealthIndicatorResult> {
    try {
      const latencyMs = await this.redis.ping();
      return { [key]: { status: 'up', latencyMs } };
    } catch (error) {
      return {
        [key]: {
          status: 'down',
          message: error instanceof Error ? error.message : 'Redis ping failed',
        },
      };
    }
  }
}
