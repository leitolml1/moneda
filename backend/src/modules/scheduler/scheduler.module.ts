import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { MarketDataModule } from '../market-data/market-data.module.js';
import { QuantitativeModule } from '../quantitative/quantitative.module.js';
import { CollectionSchedulerService } from '../market-data/market-data.scheduler.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    MarketDataModule,
    QuantitativeModule,
  ],
  providers: [CollectionSchedulerService],
  exports: [CollectionSchedulerService],
})
export class SchedulerModule {}
