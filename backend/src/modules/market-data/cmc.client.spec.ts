import type { AppConfigService } from '../../config/app-config.service.js';
import { CmcClient, CmcError } from './cmc.client.js';

function makeConfig(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    CMC_KEYLESS: true,
    CMC_REQUESTS_PER_MINUTE: 60,
    CMC_KEYLESS_BASE_URL: 'https://keyless.test/data-api/v3',
    CMC_BASE_URL: 'https://pro.test',
    CMC_API_KEY: 'pro-key',
    CMC_MAX_RETRIES: 0,
    CMC_TIMEOUT_MS: 1000,
    ...overrides,
  };

  return {
    get: vi.fn((key: string) => values[key]),
    get cmcMode() {
      return values.CMC_KEYLESS ? 'keyless' : 'pro';
    },
  } as unknown as AppConfigService;
}

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

const keylessQuote = {
  price: 100,
  volume24h: 1_000_000,
  volumePercentChange: 2,
  marketCap: 10_000_000,
  percentChange1h: 0.5,
  percentChange24h: 5,
  percentChange7d: -2,
  percentChange30d: 8,
  percentChange60d: null,
  percentChange90d: null,
  percentChange1y: null,
  dominance: 50,
  turnover: 0.1,
  fullyDilluttedMarketCap: 12_000_000,
  lastUpdated: '2026-11-25T00:00:00.000Z',
};

function keylessItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: 'Bitcoin',
    symbol: 'btc',
    slug: 'bitcoin',
    cmcRank: 1,
    marketPairCount: 100,
    circulatingSupply: 19_000_000,
    totalSupply: 21_000_000,
    maxSupply: null,
    quotes: [keylessQuote],
    ...overrides,
  };
}

const keylessListing = {
  data: { cryptoCurrencyList: [keylessItem()] },
};

const proUsdQuote = {
  price: 200,
  volume_24h: 50,
  volume_change_24h: 1,
  percent_change_1h: 0.1,
  percent_change_24h: 2,
  percent_change_7d: 3,
  percent_change_30d: 4,
  percent_change_60d: 5,
  percent_change_90d: 6,
  market_cap: 1000,
  market_cap_dominance: 10,
  fully_diluted_market_cap: 1100,
  last_updated: '2026-11-25T00:00:00.000Z',
};

const proListing = {
  status: { credit_count: 1 },
  data: [
    {
      id: 2,
      name: 'Ethereum',
      symbol: 'eth',
      slug: 'ethereum',
      cmc_rank: 2,
      num_market_pairs: 200,
      circulating_supply: 100,
      total_supply: 100,
      max_supply: null,
      last_updated: '2026-11-25T00:00:00.000Z',
      quote: { USD: proUsdQuote },
    },
  ],
};

const keylessChart = {
  data: {
    points: {
      '1700003600': { v: [110, 1200, 11000] },
      '1700000000': { v: ['100', '1000', '10000'] },
      '1700007200': { v: [null, null, null] },
    },
  },
};

const proHistorical = {
  status: { credit_count: 2 },
  data: {
    quotes: [
      {
        timestamp: '2026-11-24T00:00:00.000Z',
        quote: { USD: { price: 100, volume_24h: 10, market_cap: 1000 } },
      },
    ],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('CmcClient', () => {
  it('selects the keyless or pro endpoint and headers from configuration', async () => {
    const keylessFetch = vi.fn().mockResolvedValue(jsonResponse(keylessListing));
    vi.stubGlobal('fetch', keylessFetch);
    const keyless = new CmcClient(makeConfig());
    expect(keyless.mode).toBe('keyless');

    await keyless.fetchTopAssets(10);

    const [keylessUrl, keylessInit] = keylessFetch.mock.calls[0] as [URL, RequestInit];
    expect(keylessUrl.toString()).toContain('https://keyless.test/data-api/v3/cryptocurrency/listing');
    expect(keylessUrl.searchParams.get('limit')).toBe('10');
    expect(new Headers(keylessInit.headers).get('X-CMC_PRO_API_KEY')).toBeNull();

    const proFetch = vi.fn().mockResolvedValue(jsonResponse(proListing));
    vi.stubGlobal('fetch', proFetch);
    const pro = new CmcClient(makeConfig({ CMC_KEYLESS: false }));
    expect(pro.mode).toBe('pro');

    await pro.fetchTopAssets(5);

    const [proUrl, proInit] = proFetch.mock.calls[0] as [URL, RequestInit];
    expect(proUrl.toString()).toContain('https://pro.test/v1/cryptocurrency/listings/latest');
    expect(proUrl.searchParams.get('limit')).toBe('5');
    expect(new Headers(proInit.headers).get('X-CMC_PRO_API_KEY')).toBe('pro-key');
  });

  it('requires an API key in pro mode before making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new CmcClient(makeConfig({ CMC_KEYLESS: false, CMC_API_KEY: undefined }));

    const error = await client.fetchGlobalMetrics().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CmcError);
    expect((error as CmcError).options.retryable).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('normalizes and sorts keyless listings, dropping assets without price or market cap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          data: {
            cryptoCurrencyList: [
              keylessItem({ id: 9, cmcRank: 9, symbol: 'doge', quotes: [{ ...keylessQuote, price: 0 }] }),
              keylessItem({ id: 3, cmcRank: 3, symbol: 'sol' }),
            ],
          },
        }),
      ),
    );
    const client = new CmcClient(makeConfig());

    const assets = await client.fetchTopAssets(2);

    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({
      cmcId: 3,
      symbol: 'SOL',
      price: 100,
      marketCap: 10_000_000,
      rank: 3,
    });
  });

  it('computes pro turnover from volume and market cap', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(proListing)));
    const client = new CmcClient(makeConfig({ CMC_KEYLESS: false }));

    const assets = await client.fetchTopAssets(1);

    expect(assets[0]).toMatchObject({ symbol: 'ETH', price: 200, marketCap: 1000, turnover: 5 });
  });

  it('sorts and filters chart points by timestamp and positive price', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(keylessChart)));
    const client = new CmcClient(makeConfig());

    const chart = await client.fetchChart(1, '1M');

    expect(chart.cmcId).toBe(1);
    expect(chart.range).toBe('1M');
    expect(chart.points).toEqual([
      { timestamp: 1_700_000_000_000, price: 100, volume: 1000, marketCap: 10000 },
      { timestamp: 1_700_003_600_000, price: 110, volume: 1200, marketCap: 11000 },
    ]);
  });

  it('retries retryable failures and records credits and attempts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ status: { credit_count: 1 } }, 500, { 'retry-after': '0.001' }),
      )
      .mockResolvedValueOnce(jsonResponse(keylessListing));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const client = new CmcClient(makeConfig({ CMC_MAX_RETRIES: 1 }));

    const assets = await client.fetchTopAssets(1);

    expect(assets).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(client.calls[1]).toMatchObject({ status: 500, attempt: 0, credits: 1 });
    expect(client.calls[0]).toMatchObject({ status: 200, attempt: 1, credits: 0 });
    expect(client.lastSuccess).not.toBeNull();
  });

  it('uses exponential backoff when the response has no retry-after header', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse(keylessListing));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const client = new CmcClient(makeConfig({ CMC_MAX_RETRIES: 1 }));

    const pending = client.fetchTopAssets(1);
    await vi.advanceTimersByTimeAsync(500);
    const assets = await pending;

    expect(assets).toHaveLength(1);
    expect(timeoutSpy).toHaveBeenCalledWith(expect.any(Function), 500);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry non-retryable schema failures', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('not-json', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new CmcClient(makeConfig({ CMC_MAX_RETRIES: 3 }));

    const error = await client.fetchTopAssets(1).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CmcError);
    expect((error as CmcError).message).toContain('Unexpected CoinMarketCap response');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(client.calls[0]).toMatchObject({ status: 200, attempt: 0, credits: 0 });
  });

  it.each([400, 403, 404])('falls back from pro to keyless chart on %i', async (status) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ status: { credit_count: 1 } }, status))
      .mockResolvedValueOnce(jsonResponse(keylessChart));
    vi.stubGlobal('fetch', fetchMock);
    const client = new CmcClient(makeConfig({ CMC_KEYLESS: false }));

    const chart = await client.fetchChart(2, '1Y');

    expect(chart.points).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String((fetchMock.mock.calls[0] as [URL])[0])).toContain(
      '/v1/cryptocurrency/quotes/historical',
    );
    expect(String((fetchMock.mock.calls[1] as [URL])[0])).toContain('/cryptocurrency/detail/chart');
  });

  it('does not fall back to keyless on pro server errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ status: { credit_count: 0 } }, 500));
    vi.stubGlobal('fetch', fetchMock);
    const client = new CmcClient(makeConfig({ CMC_KEYLESS: false, CMC_MAX_RETRIES: 0 }));

    const error = await client.fetchChart(2, '1Y').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CmcError);
    expect((error as CmcError).options.statusCode).toBe(500);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('maps pro historical ranges to day counts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(proHistorical));
    vi.stubGlobal('fetch', fetchMock);
    const client = new CmcClient(makeConfig({ CMC_KEYLESS: false }));

    await client.fetchChart(3, '3M');

    const [url] = fetchMock.mock.calls[0] as [URL];
    expect(url.searchParams.get('count')).toBe('90');
    expect(url.searchParams.get('interval')).toBe('daily');
  });

  it('normalizes global metrics from both modes', async () => {
    const keylessFetch = vi.fn().mockResolvedValue(
      jsonResponse({
        data: {
          btcDominance: 50,
          ethDominance: 15,
          btcDominance24hPercentageChange: 0.1,
          ethDominance24hPercentageChange: 0.2,
          activeCryptoCurrencies: 9000,
          activeMarketPairs: 100_000,
          quotes: [
            {
              last_updated: '2026-11-25T00:00:00.000Z',
              totalMarketCap: 2_000_000_000_000,
              totalVolume24H: 100_000_000_000,
              totalMarketCapYesterday: 1_900_000_000_000,
              totalMarketCapYesterdayPercentageChange: 5,
              totalVolume24HYesterday: 90_000_000_000,
              totalVolume24HYesterdayPercentageChange: -1,
            },
          ],
        },
      }),
    );
    vi.stubGlobal('fetch', keylessFetch);
    const keyless = new CmcClient(makeConfig());

    expect(await keyless.fetchGlobalMetrics()).toMatchObject({
      totalMarketCapUsd: 2_000_000_000_000,
      btcDominance: 50,
      lastUpdated: '2026-11-25T00:00:00.000Z',
    });

    const proFetch = vi.fn().mockResolvedValue(
      jsonResponse({
        status: { credit_count: 1 },
        data: {
          btc_dominance: 55,
          eth_dominance: 12,
          btc_dominance_24h_percentage_change: 0.3,
          eth_dominance_24h_percentage_change: 0.4,
          active_cryptocurrencies: 8000,
          active_market_pairs: 90_000,
          quote: {
            USD: {
              total_market_cap: 3_000_000_000_000,
              total_volume_24h: 120_000_000_000,
              total_market_cap_yesterday: 2_900_000_000_000,
              total_market_cap_yesterday_percentage_change: 3,
              total_volume_24h_yesterday: 110_000_000_000,
              total_volume_24h_yesterday_percentage_change: 2,
              last_updated: '2026-11-25T01:00:00.000Z',
            },
          },
        },
      }),
    );
    vi.stubGlobal('fetch', proFetch);
    const pro = new CmcClient(makeConfig({ CMC_KEYLESS: false }));

    expect(await pro.fetchGlobalMetrics()).toMatchObject({
      totalMarketCapUsd: 3_000_000_000_000,
      btcDominance: 55,
      lastUpdated: '2026-11-25T01:00:00.000Z',
    });
  });
});
