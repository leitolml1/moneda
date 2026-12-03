import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service.js';
import { redisConnectionFromUrl } from './redis-connection.js';

@Injectable()
export class QueueService implements OnModuleInit {
  private readonly logger = new Logger(QueueService.name);
  private marketCollectionQueue: Queue | null = null;

  constructor(private readonly config: AppConfigService) {}

  onModuleInit(): void {
    const connection = redisConnectionFromUrl(this.config.get('REDIS_URL') ?? 'redis://localhost:6379');
    this.marketCollectionQueue = new Queue('market-collection', { connection });
    this.logger.log('BullMQ queue "market-collection" initialized');
  }

  async enqueueMarketCollection(limit?: number): Promise<{ jobId: string }> {
    if (!this.marketCollectionQueue) {
      throw new Error('Queue not initialized');
    }

    const job = await this.marketCollectionQueue.add(
      'collect',
      { limit },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );

    this.logger.log(`Enqueued market-collection job ${job.id}`);
    return { jobId: job.id! };
  }
}
