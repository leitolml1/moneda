import type { AppConfigService } from '../../config/app-config.service.js';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import type { MarketDataService } from '../market-data/market-data.service.js';
import { HealthController } from './health.controller.js';

function setup(options: { databaseUrl?: string | null; keyless?: boolean; apiKey?: string | null; groqKey?: string | null; ping?: () => Promise<number> } = {}) {
  const values: Record<string, unknown> = {
    DATABASE_URL:
      options.databaseUrl === null
        ? undefined
        : options.databaseUrl ?? 'postgresql://localhost:5432/moneda',
    CMC_API_KEY: options.apiKey === null ? undefined : options.apiKey ?? 'cmc-key',
    GROQ_MODEL: 'test-model',
    GROQ_API_KEY: options.groqKey === null ? undefined : options.groqKey ?? 'groq-key',
  };
  const config = {
    get: vi.fn((key: string) => values[key]),
    get cmcMode() {
      return options.keyless === false ? 'pro' : 'keyless';
    },
    get groqConfigured() {
      return Boolean(values.GROQ_API_KEY);
    },
  } as unknown as AppConfigService;
  const marketData = {
    getHealth: vi.fn().mockReturnValue({
      mode: 'keyless',
      lastSuccessAt: '2026-11-25T00:00:00.000Z',
      cacheEntries: 2,
      listings: { stale: false, count: 10 },
      global: null,
    }),
  };
  const prisma = {
    ping: vi.fn(options.ping ?? (() => Promise.resolve(7))),
  };
  const controller = new HealthController(
    config,
    marketData as unknown as MarketDataService,
    prisma as unknown as PrismaService,
  );
  return { controller, config, marketData, prisma };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('HealthController', () => {
  it('reports liveness with service name and uptime', () => {
    vi.spyOn(process, 'uptime').mockReturnValue(42.6);
    const { controller } = setup();

    const result = controller.liveness();

    expect(result).toMatchObject({ status: 'ok', service: 'moneda-api', uptimeSeconds: 43 });
    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });

  it('reports readiness with all checks configured and the database reachable', async () => {
    const { controller, marketData, prisma } = setup();

    const result = await controller.readiness();

    expect(result.status).toBe('ok');
    expect(result.checks.persistence).toMatchObject({ enabled: true, connected: true, latencyMs: 7 });
    expect(result.checks.coinmarketcap).toMatchObject({ configured: true, mode: 'keyless' });
    expect(result.checks.groq).toEqual({ configured: true, model: 'test-model' });
    expect(prisma.ping).toHaveBeenCalledTimes(1);
    expect(marketData.getHealth).toHaveBeenCalledTimes(1);
  });

  it('reports degraded status when the database ping fails', async () => {
    const { controller } = setup({ ping: () => Promise.reject(new Error('db down')) });

    const result = await controller.readiness();

    expect(result.status).toBe('degraded');
    expect(result.checks.persistence).toMatchObject({
      enabled: true,
      connected: false,
      error: 'db down',
    });
  });

  it('exposes configuration flags when providers and persistence are disabled', async () => {
    const { controller, prisma } = setup({
      databaseUrl: null,
      keyless: false,
      apiKey: null,
      groqKey: null,
      ping: () => Promise.reject(new Error('no database')),
    });

    const result = await controller.readiness();

    expect(result.status).toBe('ok');
    expect(result.checks.persistence).toMatchObject({ enabled: false, connected: false });
    expect(result.checks.coinmarketcap.configured).toBe(false);
    expect(result.checks.groq).toEqual({ configured: false, model: 'test-model' });
    expect(prisma.ping).not.toHaveBeenCalled();
  });
});
