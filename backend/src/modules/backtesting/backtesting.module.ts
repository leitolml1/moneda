import { Module } from '@nestjs/common';
import { BacktestingController } from './backtesting.controller.js';
import { BacktestingService } from './backtesting.service.js';

@Module({
  controllers: [BacktestingController],
  providers: [BacktestingService],
  exports: [BacktestingService],
})
export class BacktestingModule {}
