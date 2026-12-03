import { Module } from '@nestjs/common';
import { MarketDataModule } from '../market-data/market-data.module.js';
import { QuantitativeModule } from '../quantitative/quantitative.module.js';
import { AgentController } from './agent.controller.js';
import { AgentService } from './agent.service.js';
import { AgentTools } from './agent.tools.js';
import { GroqClient } from './groq.client.js';

@Module({
  imports: [MarketDataModule, QuantitativeModule],
  controllers: [AgentController],
  providers: [AgentService, AgentTools, GroqClient],
  exports: [AgentService],
})
export class AgentModule {}
