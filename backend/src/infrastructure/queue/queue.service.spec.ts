import { Queue } from 'bullmq';
import type { AppConfigService } from '../../config/app-config.service.js';
import { QueueService } from './queue.service.js';

const { queue } = vi.hoisted(() => ({ queue: { add: vi.fn() } }));

vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation(function () {
    return queue;
  }),
}));

function setup(redisUrl?: string) {
  const values: Record<string, unknown> = { REDIS_URL: redisUrl };
  const config = { get: vi.fn((key: string) => values[key]) } as unknown as AppConfigService;
  return { service: new QueueService(config), config };
}

beforeEach(() => {
  vi.mocked(Queue).mockClear();
  queue.add.mockReset().mockResolvedValue({ id: 'job-1' });
});

describe('QueueService', () => {
  it('initializes the market-collection queue with the configured Redis connection', () => {
    const { service } = setup('redis://user:pass@redis:6380/2');

    service.onModuleInit();

    expect(Queue).toHaveBeenCalledWith('market-collection', {
      connection: {
        host: 'redis',
        port: 6380,
        username: 'user',
        password: 'pass',
        db: 2,
      },
    });
  });

  it('uses localhost defaults when REDIS_URL is missing', () => {
    const { service } = setup();

    service.onModuleInit();

    expect(Queue).toHaveBeenCalledWith('market-collection', {
      connection: { host: 'localhost', port: 6379, username: undefined, password: undefined, db: 0 },
    });
  });

  it('enqueues a collect job with retry and cleanup options', async () => {
    const { service } = setup();
    service.onModuleInit();

    expect(await service.enqueueMarketCollection(5)).toEqual({ jobId: 'job-1' });
    expect(queue.add).toHaveBeenCalledWith(
      'collect',
      { limit: 5 },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );
  });

  it('rejects enqueue when the queue was not initialized', async () => {
    const { service } = setup();

    await expect(service.enqueueMarketCollection()).rejects.toThrow('Queue not initialized');
    expect(queue.add).not.toHaveBeenCalled();
  });
});
