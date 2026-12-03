import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { PipelineService } from '../quantitative/pipeline/pipeline.service.js';
import { AppConfigService } from '../../config/app-config.service.js';

@Injectable()
export class CollectionSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(CollectionSchedulerService.name);

  constructor(
    private readonly pipeline: PipelineService,
    private readonly config: AppConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  onModuleInit(): void {
    const intervalMinutes = this.config.get('CMC_COLLECTION_INTERVAL_MINUTES');
    const intervalMs = intervalMinutes * 60 * 1000;

    try {
      this.schedulerRegistry.deleteInterval('market-collection');
    } catch {}

    this.schedulerRegistry.addInterval(
      'market-collection',
      setInterval(() => {
        void this.collect();
      }, intervalMs),
    );

    this.logger.log(
      `Market collection scheduled every ${intervalMinutes} minutes (${intervalMs}ms)`,
    );
  }

  async collect(): Promise<void> {
    if (!this.config.get('DATABASE_URL')) {
      this.logger.warn('Skipping scheduled collection: DATABASE_URL is not configured');
      return;
    }

    try {
      const result = await this.pipeline.runCollectionPipeline();
      this.logger.log(
        `Scheduled collection completed: ${result.opportunitiesFound} opportunities from ${result.assetsProcessed} assets (run ${result.runId})`,
      );
    } catch (error) {
      this.logger.error(
        `Scheduled collection failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
