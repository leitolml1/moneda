import { Module } from '@nestjs/common';
import { MarketDataModule } from '../market-data/market-data.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [MarketDataModule],
  controllers: [HealthController],
})
export class HealthModule {}
