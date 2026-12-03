import { Logger } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { AppConfigService } from '../../config/app-config.service.js';
import type { PipelineService } from '../quantitative/pipeline/pipeline.service.js';
import { CollectionSchedulerService } from './market-data.scheduler.js';

function setup(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    CMC_COLLECTION_INTERVAL_MINUTES: 15,
    DATABASE_URL: 'postgresql://localhost:5432/moneda',
    ...overrides,
  };
  const get = vi.fn((key: string) => values[key]);
  const config = { get } as unknown as AppConfigService;
  const pipeline = {
    runCollectionPipeline: vi.fn().mockResolvedValue({
      runId: 'run-1',
      assetsProcessed: 10,
      opportunitiesFound: 2,
    }),
  };
  const schedulerRegistry = {
    deleteInterval: vi.fn(),
    addInterval: vi.fn(),
  };
  const service = new CollectionSchedulerService(
    pipeline as unknown as PipelineService,
    config,
    schedulerRegistry as unknown as SchedulerRegistry,
  );
  return { service, config, get, pipeline, schedulerRegistry };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('CollectionSchedulerService', () => {
  it('uses the 15 minute interval key and registers the market-collection interval', () => {
    const { service, schedulerRegistry, get } = setup();
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

    service.onModuleInit();

    expect(get.mock.calls).toContainEqual(['CMC_COLLECTION_INTERVAL_MINUTES']);
    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 900_000);
    expect(schedulerRegistry.deleteInterval).toHaveBeenCalledWith('market-collection');
    expect(schedulerRegistry.addInterval).toHaveBeenCalledWith(
      'market-collection',
      setIntervalSpy.mock.results[0]?.value,
    );
  });

  it('re-registers the interval even when no previous interval existed', () => {
    const { service, schedulerRegistry } = setup();
    schedulerRegistry.deleteInterval.mockImplementation(() => {
      throw new Error('interval not found');
    });

    expect(() => service.onModuleInit()).not.toThrow();
    expect(schedulerRegistry.addInterval).toHaveBeenCalledTimes(1);
  });

  it('skips collection without DATABASE_URL', async () => {
    const { service, pipeline } = setup({ DATABASE_URL: undefined });
    const warn = vi.spyOn((service as unknown as { logger: Logger }).logger, 'warn');

    await expect(service.collect()).resolves.toBeUndefined();

    expect(pipeline.runCollectionPipeline).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('DATABASE_URL'));
  });

  it('logs successful collections', async () => {
    const { service, pipeline } = setup();
    const log = vi.spyOn((service as unknown as { logger: Logger }).logger, 'log');

    await service.collect();

    expect(pipeline.runCollectionPipeline).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('2 opportunities from 10 assets'));
  });

  it('swallows and logs pipeline failures', async () => {
    const { service, pipeline } = setup();
    pipeline.runCollectionPipeline.mockRejectedValue(new Error('pipeline exploded'));
    const error = vi.spyOn((service as unknown as { logger: Logger }).logger, 'error');

    await expect(service.collect()).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('pipeline exploded'));
  });
});
