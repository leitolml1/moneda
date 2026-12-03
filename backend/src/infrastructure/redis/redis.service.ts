import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../../config/app-config.service.js';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;
  private readonly prefix: string;

  constructor(config: AppConfigService) {
    this.prefix = config.get('REDIS_KEY_PREFIX');
    this.client = new Redis(config.get('REDIS_URL'), {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
    });
    this.client.on('error', (error: Error) => {
      this.logger.error(`Redis error: ${error.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.ping();
    this.logger.log('Redis connection established');
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
    this.logger.log('Redis connection closed');
  }

  get raw(): Redis {
    return this.client;
  }

  private key(key: string): string {
    return `${this.prefix}${key}`;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const value = await this.client.get(this.key(key));
    return value ? (JSON.parse(value) as T) : null;
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.client.set(this.key(key), JSON.stringify(value), 'EX', Math.max(1, Math.floor(ttlSeconds)));
  }

  async delete(key: string): Promise<void> {
    await this.client.del(this.key(key));
  }

  async deleteByPrefix(prefix: string): Promise<number> {
    const pattern = this.key(`${prefix}*`);
    let cursor = '0';
    let deleted = 0;

    do {
      const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await this.client.del(...keys);
      }
    } while (cursor !== '0');

    return deleted;
  }

  async ping(): Promise<number> {
    const startedAt = Date.now();
    await this.client.ping();
    return Date.now() - startedAt;
  }
}
