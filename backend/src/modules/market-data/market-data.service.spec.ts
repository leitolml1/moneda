import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { makeAsset } from '../../../test/fixtures.js';
import type { AppConfigService } from '../../config/app-config.service.js';
import { CmcError } from './cmc.client.js';
import type { CmcClient } from './cmc.client.js';
import type { AssetChart, GlobalMarket, MarketAsset } from './market-data.types.js';
import { MarketDataService } from './market-data.service.js';

function makeGlobal(): GlobalMarket {
  return {
    totalMarketCapUsd: 2_000_000_000_000,
    totalVolume24hUsd: 100_000_000_000,
    totalMarketCapYesterdayUsd: 1_900_000_000_000,
    marketCapChange24hPct: 5,
    volumeChange24hPct: -1,
    btcDominance: 50,
    ethDominance: 15,
    btcDominanceChange24hPct: 0.1,
    ethDominanceChange24hPct: 0.2,
    activeCryptocurrencies: 9000,
    activeMarketPairs: 100_000,
    lastUpdated: '2026-11-25T00:00:00.000Z',
  };
}

function makeChart(): AssetChart {
  return {
    cmcId: 1,
    range: '1Y',
    points: [{ timestamp: 1_700_000_000_000, price: 100, volume: 10, marketCap: 1000 }],
    fetchedAt: '2026-11-25T00:00:00.000Z',
  };
}

function setup() {
  const values: Record<string, unknown> = {
    ANALYSIS_ASSET_LIMIT: 100,
    MARKET_CACHE_TTL_SECONDS: 60,
    CHART_CACHE_TTL_SECONDS: 900,
    ANALYSIS_CHART_RANGE: '1Y',
  };
  const config = { get: vi.fn((key: string) => values[key]) } as unknown as AppConfigService;
  const cmc = {
    mode: 'keyless',
    lastSuccess: '2026-11-25T00:00:00.000Z',
    calls: [{ endpoint: '/listing', status: 200, durationMs: 1, credits: 1, attempt: 0, at: 'now' }],
    fetchTopAssets: vi.fn().mockResolvedValue([makeAsset()]),
    fetchGlobalMetrics: vi.fn().mockResolvedValue(makeGlobal()),
    fetchChart: vi.fn().mockResolvedValue(makeChart()),
  };
  const service = new MarketDataService(cmc as unknown as CmcClient, config);
  return { service, cmc, config, values };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('MarketDataService', () => {
  it('serves repeated reads from cache and reports diagnostics', async () => {
    const { service, cmc } = setup();

    const first = await service.getTopAssets();
    const second = await service.getTopAssets();

    expect(cmc.fetchTopAssets).toHaveBeenCalledTimes(1);
    expect(cmc.fetchTopAssets).toHaveBeenCalledWith(100);
    expect(second).toEqual(first);
    expect(second.stale).toBe(false);
    expect(service.mode).toBe('keyless');
    expect(service.getDiagnostics()).toMatchObject({
      mode: 'keyless',
      lastSuccessAt: '2026-11-25T00:00:00.000Z',
      cacheEntries: 1,
      inflightRequests: 0,
    });
  });

  it('serves stale cached data with a warning when refresh fails', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T12:00:00.000Z'));
    const { service, cmc } = setup();

    await service.getTopAssets();
    await vi.advanceTimersByTimeAsync(61_000);
    cmc.fetchTopAssets.mockRejectedValue(new CmcError('upstream down', { endpoint: '/listing' }));

    const result = await service.getTopAssets();

    expect(result.stale).toBe(true);
    expect(result.warnings[0]).toContain('serving cached data');
    expect(result.warnings[0]).toContain('upstream down');
    expect(result.value).toHaveLength(1);
    expect(cmc.fetchTopAssets).toHaveBeenCalledTimes(2);
  });

  it('maps upstream errors to a service-unavailable response when nothing is cached', async () => {
    const { service, cmc } = setup();
    cmc.fetchTopAssets.mockRejectedValue(new CmcError('bad gateway', { statusCode: 502 }));

    const error = await service.getTopAssets().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'CMC_UNAVAILABLE',
    });
  });

  it('computes overview breadth, medians, leaders and laggards', async () => {
    const { service, cmc } = setup();
    const assets: MarketAsset[] = [
      makeAsset({ symbol: 'BTC', percentChange24h: 5, percentChange7d: 2, volume24h: 1000 }),
      makeAsset({ symbol: 'ETH', percentChange24h: -3, percentChange7d: null, volume24h: 3000 }),
      makeAsset({ symbol: 'SOL', percentChange24h: null, percentChange7d: 6, volume24h: 2000 }),
      makeAsset({ symbol: 'XRP', percentChange24h: 0, percentChange7d: 4, volume24h: 500 }),
    ];
    cmc.fetchTopAssets.mockResolvedValue(assets);
    cmc.fetchGlobalMetrics.mockResolvedValue(makeGlobal());

    const result = await service.getOverview();

    expect(result.value.breadth).toMatchObject({
      scanned: 4,
      advancing: 1,
      declining: 1,
      unchanged: 2,
      advancePct: 25,
      medianChange24h: 0,
      medianChange7d: 4,
    });
    expect(result.value.topGainers24h.map((item) => item.symbol)).toEqual([
      'BTC',
      'XRP',
      'ETH',
    ]);
    expect(result.value.topLosers24h.map((item) => item.symbol)).toEqual([
      'ETH',
      'XRP',
      'BTC',
    ]);
    expect(result.value.topVolume.map((item) => item.symbol)).toEqual([
      'ETH',
      'SOL',
      'BTC',
      'XRP',
    ]);
    expect(result.value.btc?.symbol).toBe('BTC');
    expect(result.value.eth?.symbol).toBe('ETH');
    expect(result.value.global).toMatchObject({ btcDominance: 50 });
    expect(result.stale).toBe(false);
  });

  it('returns an asset detail and optionally attaches its chart', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T00:00:00.000Z'));
    const { service, cmc } = setup();
    cmc.fetchTopAssets.mockResolvedValue([
      makeAsset({ symbol: 'BTC', cmcId: 7 }),
      makeAsset({ symbol: 'ETH', cmcId: 8 }),
    ]);

    const plain = await service.getAssetDetail('btc');
    expect(plain.value.symbol).toBe('BTC');
    expect(plain.value.chart).toBeUndefined();
    expect(cmc.fetchChart).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(86_400_000);
    cmc.fetchChart.mockResolvedValue({ ...makeChart(), cmcId: 7, range: '1Y' });
    const withChart = await service.getAssetDetail('BTC', { includeChart: true });
    expect(cmc.fetchChart).toHaveBeenCalledWith(7, '1Y');
    expect(withChart.value.chart?.cmcId).toBe(7);
    expect(withChart.fetchedAt).toBe('2026-11-26T00:00:00.000Z');
  });

  it('rejects an asset that is not in the scanned set', async () => {
    const { service, cmc } = setup();
    cmc.fetchTopAssets.mockResolvedValue([makeAsset({ symbol: 'BTC' })]);

    const error = await service.getAssetDetail('DOGE').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toMatchObject({ code: 'ASSET_NOT_FOUND' });
  });

  it('exposes cache timestamps and staleness in the health payload', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T12:00:00.000Z'));
    const { service } = setup();

    await service.getTopAssets();
    const health = service.getHealth();

    expect(health).toMatchObject({
      mode: 'keyless',
      lastSuccessAt: '2026-11-25T00:00:00.000Z',
      cacheEntries: 1,
      listings: { stale: false, count: 1 },
      global: null,
    });

    await vi.advanceTimersByTimeAsync(61_000);
    expect(service.getHealth().listings?.stale).toBe(true);
  });
});
