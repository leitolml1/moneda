import { Injectable, Logger } from '@nestjs/common';
import type { ZodType } from 'zod';
import { RateLimiter, sleep } from '../../common/http/rate-limiter.js';
import { AppConfigService } from '../../config/app-config.service.js';
import {
  keylessChartSchema,
  keylessGlobalSchema,
  keylessListingSchema,
  proGlobalSchema,
  proHistoricalSchema,
  proListingSchema,
} from './cmc.schemas.js';
import type {
  AssetChart,
  Candle,
  CmcCallLog,
  CmcMode,
  GlobalMarket,
  MarketAsset,
} from './market-data.types.js';

interface CmcErrorOptions {
  statusCode?: number;
  endpoint?: string;
  retryable?: boolean;
  retryAfterMs?: number;
  originalError?: unknown;
}

export class CmcError extends Error {
  readonly options: CmcErrorOptions;

  constructor(message: string, options: CmcErrorOptions = {}) {
    super(message);
    this.name = 'CmcError';
    this.options = options;
  }
}

const RANGE_TO_DAYS: Record<string, number> = {
  '1M': 30,
  '3M': 90,
  '1Y': 365,
};

const RECENT_CALL_LIMIT = 100;

@Injectable()
export class CmcClient {
  private readonly logger = new Logger(CmcClient.name);
  private readonly limiter: RateLimiter;
  private readonly recentCalls: CmcCallLog[] = [];
  private lastSuccessAt: string | null = null;

  constructor(private readonly config: AppConfigService) {
    this.limiter = new RateLimiter(config.get('CMC_REQUESTS_PER_MINUTE'));
  }

  get mode(): CmcMode {
    return this.config.cmcMode;
  }

  get lastSuccess(): string | null {
    return this.lastSuccessAt;
  }

  get calls(): CmcCallLog[] {
    return [...this.recentCalls];
  }

  async fetchTopAssets(limit: number): Promise<MarketAsset[]> {
    return this.mode === 'keyless'
      ? this.fetchKeylessTopAssets(limit)
      : this.fetchProTopAssets(limit);
  }

  async fetchGlobalMetrics(): Promise<GlobalMarket> {
    return this.mode === 'keyless' ? this.fetchKeylessGlobal() : this.fetchProGlobal();
  }

  async fetchChart(cmcId: number, range: string): Promise<AssetChart> {
    if (this.mode === 'keyless') {
      return this.fetchKeylessChart(cmcId, range);
    }

    try {
      return await this.fetchProChart(cmcId, range);
    } catch (error) {
      const statusCode = error instanceof CmcError ? error.options.statusCode : undefined;
      if (statusCode !== undefined && [400, 403, 404].includes(statusCode)) {
        this.logger.warn(
          `Pro historical endpoint unavailable for asset ${cmcId} (${statusCode}); using keyless chart fallback`,
        );
        return this.fetchKeylessChart(cmcId, range);
      }
      throw error;
    }
  }

  private async fetchKeylessTopAssets(limit: number): Promise<MarketAsset[]> {
    const { data } = await this.request(
      '/cryptocurrency/listing',
      {
        start: 1,
        limit,
        sortBy: 'market_cap',
        sortType: 'desc',
        convert: 'USD',
        cryptoType: 'all',
        tagType: 'all',
        audited: 'false',
      },
      keylessListingSchema,
      'keyless',
    );

    return data.data.cryptoCurrencyList
      .map((item): MarketAsset => {
        const quote = item.quotes[0];
        return {
          cmcId: item.id,
          name: item.name,
          symbol: item.symbol.toUpperCase(),
          slug: item.slug,
          rank: item.cmcRank,
          price: quote.price ?? 0,
          volume24h: quote.volume24h ?? 0,
          volumeChange24h: quote.volumePercentChange,
          marketCap: quote.marketCap ?? 0,
          fullyDilutedMarketCap: quote.fullyDilluttedMarketCap,
          circulatingSupply: item.circulatingSupply,
          totalSupply: item.totalSupply,
          maxSupply: item.maxSupply ?? null,
          marketPairs: item.marketPairCount,
          dominance: quote.dominance,
          turnover: quote.turnover,
          percentChange1h: quote.percentChange1h,
          percentChange24h: quote.percentChange24h,
          percentChange7d: quote.percentChange7d,
          percentChange30d: quote.percentChange30d,
          percentChange60d: quote.percentChange60d,
          percentChange90d: quote.percentChange90d,
          percentChange1y: quote.percentChange1y,
          lastUpdated: quote.lastUpdated ?? null,
        };
      })
      .filter((asset) => asset.price > 0 && asset.marketCap > 0)
      .sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
  }

  private async fetchProTopAssets(limit: number): Promise<MarketAsset[]> {
    const { data } = await this.request(
      '/v1/cryptocurrency/listings/latest',
      {
        start: 1,
        limit,
        convert: 'USD',
        sort: 'market_cap',
        sort_dir: 'desc',
      },
      proListingSchema,
      'pro',
    );

    return data.data
      .map((item): MarketAsset => {
        const quote = item.quote.USD;
        return {
          cmcId: item.id,
          name: item.name,
          symbol: item.symbol.toUpperCase(),
          slug: item.slug,
          rank: item.cmc_rank,
          price: quote.price ?? 0,
          volume24h: quote.volume_24h ?? 0,
          volumeChange24h: quote.volume_change_24h,
          marketCap: quote.market_cap ?? 0,
          fullyDilutedMarketCap: quote.fully_diluted_market_cap,
          circulatingSupply: item.circulating_supply,
          totalSupply: item.total_supply,
          maxSupply: item.max_supply,
          marketPairs: item.num_market_pairs,
          dominance: quote.market_cap_dominance,
          turnover:
            quote.market_cap && quote.market_cap > 0 && quote.volume_24h !== null
              ? (quote.volume_24h / quote.market_cap) * 100
              : null,
          percentChange1h: quote.percent_change_1h,
          percentChange24h: quote.percent_change_24h,
          percentChange7d: quote.percent_change_7d,
          percentChange30d: quote.percent_change_30d,
          percentChange60d: quote.percent_change_60d,
          percentChange90d: quote.percent_change_90d,
          percentChange1y: null,
          lastUpdated: quote.last_updated ?? item.last_updated ?? null,
        };
      })
      .filter((asset) => asset.price > 0 && asset.marketCap > 0)
      .sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
  }

  private async fetchKeylessGlobal(): Promise<GlobalMarket> {
    const { data } = await this.request(
      '/global-metrics/quotes/latest',
      {},
      keylessGlobalSchema,
      'keyless',
    );
    const quote = data.data.quotes[0];
    if (!quote) {
      throw new CmcError('Keyless global metrics response contained no quotes', {
        endpoint: '/global-metrics/quotes/latest',
      });
    }

    return {
      totalMarketCapUsd: quote.totalMarketCap ?? 0,
      totalVolume24hUsd: quote.totalVolume24H ?? 0,
      totalMarketCapYesterdayUsd: quote.totalMarketCapYesterday,
      marketCapChange24hPct: quote.totalMarketCapYesterdayPercentageChange,
      volumeChange24hPct: quote.totalVolume24HYesterdayPercentageChange,
      btcDominance: data.data.btcDominance,
      ethDominance: data.data.ethDominance,
      btcDominanceChange24hPct: data.data.btcDominance24hPercentageChange,
      ethDominanceChange24hPct: data.data.ethDominance24hPercentageChange,
      activeCryptocurrencies: data.data.activeCryptoCurrencies,
      activeMarketPairs: data.data.activeMarketPairs,
      lastUpdated: quote.last_updated ?? null,
    };
  }

  private async fetchProGlobal(): Promise<GlobalMarket> {
    const { data } = await this.request(
      '/v1/global-metrics/quotes/latest',
      { convert: 'USD' },
      proGlobalSchema,
      'pro',
    );
    const quote = data.data.quote.USD;

    return {
      totalMarketCapUsd: quote.total_market_cap ?? 0,
      totalVolume24hUsd: quote.total_volume_24h ?? 0,
      totalMarketCapYesterdayUsd: quote.total_market_cap_yesterday,
      marketCapChange24hPct: quote.total_market_cap_yesterday_percentage_change,
      volumeChange24hPct: quote.total_volume_24h_yesterday_percentage_change,
      btcDominance: data.data.btc_dominance,
      ethDominance: data.data.eth_dominance,
      btcDominanceChange24hPct: data.data.btc_dominance_24h_percentage_change,
      ethDominanceChange24hPct: data.data.eth_dominance_24h_percentage_change,
      activeCryptocurrencies: data.data.active_cryptocurrencies,
      activeMarketPairs: data.data.active_market_pairs,
      lastUpdated: quote.last_updated ?? null,
    };
  }

  private async fetchKeylessChart(cmcId: number, range: string): Promise<AssetChart> {
    const { data } = await this.request(
      '/cryptocurrency/detail/chart',
      { id: cmcId, range },
      keylessChartSchema,
      'keyless',
    );

    const points: Candle[] = [];
    for (const [timestamp, point] of Object.entries(data.data.points)) {
      const price = toNumber(point.v[0]);
      const volume = toNumber(point.v[1]);
      const marketCap = toNumber(point.v[2]);
      const parsedTimestamp = Number(timestamp) * 1000;

      if (price === null || price <= 0 || !Number.isFinite(parsedTimestamp)) {
        continue;
      }

      points.push({
        timestamp: parsedTimestamp,
        price,
        volume: volume ?? 0,
        marketCap: marketCap ?? 0,
      });
    }

    points.sort((a, b) => a.timestamp - b.timestamp);

    return {
      cmcId,
      range,
      points,
      fetchedAt: new Date().toISOString(),
    };
  }

  private async fetchProChart(cmcId: number, range: string): Promise<AssetChart> {
    const count = RANGE_TO_DAYS[range] ?? 365;
    const { data } = await this.request(
      '/v1/cryptocurrency/quotes/historical',
      { id: cmcId, convert: 'USD', interval: 'daily', count },
      proHistoricalSchema,
      'pro',
    );

    const points: Candle[] = data.data.quotes
      .map((item): Candle => {
        const timestamp = new Date(item.timestamp).getTime();
        return {
          timestamp,
          price: item.quote.USD.price ?? 0,
          volume: item.quote.USD.volume_24h ?? 0,
          marketCap: item.quote.USD.market_cap ?? 0,
        };
      })
      .filter((point) => point.price > 0 && Number.isFinite(point.timestamp))
      .sort((a, b) => a.timestamp - b.timestamp);

    return {
      cmcId,
      range,
      points,
      fetchedAt: new Date().toISOString(),
    };
  }

  private async request<T>(
    endpoint: string,
    query: Record<string, string | number | boolean>,
    schema: ZodType<T>,
    mode: CmcMode,
  ): Promise<{ data: T; credits: number }> {
    const baseUrl =
      mode === 'keyless'
        ? this.config.get('CMC_KEYLESS_BASE_URL')
        : this.config.get('CMC_BASE_URL');
    const url = new URL(`${baseUrl.replace(/\/$/, '')}${endpoint}`);

    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (mode === 'pro') {
      const apiKey = this.config.get('CMC_API_KEY');
      if (!apiKey) {
        throw new CmcError('CMC_API_KEY is required when CMC_KEYLESS is false', {
          endpoint,
          retryable: false,
        });
      }
      headers['X-CMC_PRO_API_KEY'] = apiKey;
    }

    const maxRetries = this.config.get('CMC_MAX_RETRIES');
    const timeoutMs = this.config.get('CMC_TIMEOUT_MS');
    let lastError: CmcError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      await this.limiter.acquire();
      const startedAt = Date.now();
      let recorded = false;

      try {
        const response = await fetch(url, {
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        });
        const durationMs = Date.now() - startedAt;
        const text = await response.text();
        const payload = parseJson(text);
        const credits = extractCredits(payload);

        this.recordCall({
          endpoint,
          status: response.status,
          durationMs,
          credits,
          attempt,
          at: new Date().toISOString(),
        });
        recorded = true;

        if (!response.ok) {
          const retryAfterMs = parseRetryAfter(response.headers.get('retry-after'));
          const detail = describeApiError(payload);
          const message = `CoinMarketCap request failed (${response.status})${detail ? `: ${detail}` : ''}`;
          throw new CmcError(message, {
            statusCode: response.status,
            endpoint,
            retryable: response.status === 429 || response.status >= 500,
            retryAfterMs,
          });
        }

        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
          const issues = parsed.error.issues
            .slice(0, 5)
            .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
            .join('; ');
          this.logger.warn(`Unexpected CoinMarketCap response for ${endpoint}: ${issues}`);
          throw new CmcError(`Unexpected CoinMarketCap response for ${endpoint}`, {
            endpoint,
            retryable: false,
          });
        }

        this.lastSuccessAt = new Date().toISOString();
        return { data: parsed.data, credits };
      } catch (error) {
        const normalized = normalizeError(error, endpoint);
        lastError = normalized;

        if (!recorded) {
          this.recordCall({
            endpoint,
            status: null,
            durationMs: Date.now() - startedAt,
            credits: 0,
            attempt,
            at: new Date().toISOString(),
            error: normalized.message,
          });
        }

        if (attempt >= maxRetries || !normalized.options.retryable) {
          break;
        }

        const baseDelay = normalized.options.retryAfterMs ?? Math.min(8000, 500 * 2 ** attempt);
        const jitter = Math.floor(Math.random() * 250);
        this.logger.warn(
          `Retrying CoinMarketCap ${endpoint} in ${baseDelay + jitter}ms (attempt ${attempt + 1}/${maxRetries})`,
        );
        await sleep(baseDelay + jitter);
      }
    }

    const error = lastError ?? new CmcError('CoinMarketCap request failed', { endpoint });
    this.logger.error(`${error.message} [${endpoint}]`);
    throw error;
  }

  private recordCall(log: CmcCallLog): void {
    this.recentCalls.unshift(log);
    if (this.recentCalls.length > RECENT_CALL_LIMIT) {
      this.recentCalls.length = RECENT_CALL_LIMIT;
    }
  }
}

function toNumber(value: number | string | null): number | null {
  if (value === null) {
    return null;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseJson(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function extractCredits(payload: unknown): number {
  if (!payload || typeof payload !== 'object') {
    return 0;
  }
  const status = (payload as { status?: unknown }).status;
  if (!status || typeof status !== 'object') {
    return 0;
  }
  const creditCount = (status as { credit_count?: unknown }).credit_count;
  return typeof creditCount === 'number' && Number.isFinite(creditCount) ? creditCount : 0;
}

function describeApiError(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const status = (payload as { status?: unknown }).status;
  if (!status || typeof status !== 'object') {
    return null;
  }
  const message = (status as { error_message?: unknown }).error_message;
  return typeof message === 'string' && message.trim().length > 0
    ? message.slice(0, 200)
    : null;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.min(60_000, Math.max(0, seconds * 1000));
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.min(60_000, Math.max(0, date - Date.now()));
  }
  return undefined;
}

function normalizeError(error: unknown, endpoint: string): CmcError {
  if (error instanceof CmcError) {
    return error;
  }
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return new CmcError('CoinMarketCap request timed out', {
      endpoint,
      retryable: true,
      originalError: error,
    });
  }
  if (error instanceof Error) {
    return new CmcError(`CoinMarketCap request failed: ${error.message}`, {
      endpoint,
      retryable: true,
      originalError: error,
    });
  }
  return new CmcError('CoinMarketCap request failed', {
    endpoint,
    retryable: true,
    originalError: error,
  });
}
