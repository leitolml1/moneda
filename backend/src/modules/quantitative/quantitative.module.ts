import { Module } from '@nestjs/common';
import { QuantitativeController } from './quantitative.controller.js';
import { QuantitativeService } from './quantitative.service.js';
import { PipelineService } from './pipeline/pipeline.service.js';
import { DataPersistenceService } from './pipeline/data-persistence.service.js';
import { MarketDataModule } from '../market-data/market-data.module.js';

@Module({
  imports: [MarketDataModule],
  controllers: [QuantitativeController],
  providers: [QuantitativeService, PipelineService, DataPersistenceService],
  exports: [QuantitativeService, PipelineService, DataPersistenceService],
})
export class QuantitativeModule {}
