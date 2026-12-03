import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { redisConnectionFromUrl } from './redis-connection.js';
import { QueueService } from './queue.service.js';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisConnectionFromUrl(config.getOrThrow<string>('REDIS_URL')),
        defaultJobOptions: {
          removeOnComplete: 200,
          removeOnFail: 500,
        },
      }),
    }),
  ],
  providers: [QueueService],
  exports: [QueueService],
})
export class QueueModule {}
