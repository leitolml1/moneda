import { Module } from '@nestjs/common';
import { PaperTradingController } from './paper-trading.controller.js';
import { PaperTradingService } from './paper-trading.service.js';
import { MarketDataModule } from '../market-data/market-data.module.js';

@Module({
  imports: [MarketDataModule],
  controllers: [PaperTradingController],
  providers: [PaperTradingService],
  exports: [PaperTradingService],
})
export class PaperTradingModule {}
