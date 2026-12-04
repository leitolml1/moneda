import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly databaseUrl: string | undefined;
  private connected = false;

  constructor(private readonly config: AppConfigService) {
    const databaseUrl = config.get('DATABASE_URL');
    const adapter = new PrismaPg({
      connectionString:
        databaseUrl ?? 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
    });
    super({ adapter });
    this.databaseUrl = databaseUrl;
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseUrl) {
      this.logger.warn('DATABASE_URL is not configured; persistence features are disabled');
      return;
    }

    try {
      await this.$connect();
      this.connected = true;
      await this.ping();
      this.logger.log('Database connection established');
    } catch (error) {
      if (this.config.isProduction) {
        throw error;
      }
      this.logger.warn(
        `Database unavailable; persistence features are disabled: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.connected) {
      return;
    }

    await this.$disconnect();
    this.connected = false;
    this.logger.log('Database connection closed');
  }

  async ping(): Promise<number> {
    if (!this.databaseUrl) {
      throw new Error('DATABASE_URL is not configured; persistence is disabled');
    }

    const startedAt = Date.now();
    await this.$queryRaw`SELECT 1`;
    return Date.now() - startedAt;
  }
}
