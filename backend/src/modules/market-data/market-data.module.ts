import { Module } from '@nestjs/common';
import { CmcClient } from './cmc.client.js';
import { MarketDataController } from './market-data.controller.js';
import { MarketDataService } from './market-data.service.js';

@Module({
  controllers: [MarketDataController],
  providers: [CmcClient, MarketDataService],
  exports: [CmcClient, MarketDataService],
})
export class MarketDataModule {}
