import type { AppConfigService } from '../../config/app-config.service.js';
import { PrismaService } from './prisma.service.js';

function setup(databaseUrl?: string) {
  const config = {
    get: vi.fn(() => databaseUrl),
  } as unknown as AppConfigService;

  return new PrismaService(config);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PrismaService', () => {
  it('skips connecting when DATABASE_URL is not configured', async () => {
    const service = setup();
    const connect = vi.spyOn(service, '$connect');
    const disconnect = vi.spyOn(service, '$disconnect');

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).not.toHaveBeenCalled();
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('fails ping clearly when DATABASE_URL is not configured', async () => {
    const service = setup();

    await expect(service.ping()).rejects.toThrow('DATABASE_URL');
  });
});
