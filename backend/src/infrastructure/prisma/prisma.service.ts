import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(private readonly config: AppConfigService) {
    const adapter = new PrismaPg({
      connectionString: config.get('DATABASE_URL') ?? '',
    });
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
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
    await this.$disconnect();
    this.logger.log('Database connection closed');
  }

  async ping(): Promise<number> {
    const startedAt = Date.now();
    await this.$queryRaw`SELECT 1`;
    return Date.now() - startedAt;
  }
}
