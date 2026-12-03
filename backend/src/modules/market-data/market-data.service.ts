import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MemoryCache } from '../../common/cache/memory-cache.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { CmcClient, CmcError } from './cmc.client.js';
import type {
  AssetChart,
  AssetChange,
  CacheResult,
  GlobalMarket,
  MarketAsset,
  MarketDataDiagnostics,
  MarketOverview,
} from './market-data.types.js';

@Injectable()
export class MarketDataService {
  private readonly logger = new Logger(MarketDataService.name);
  private readonly cache = new MemoryCache();
  private readonly inflight = new Map<string, Promise<CacheResult<unknown>>>();

  constructor(
    private readonly cmc: CmcClient,
    private readonly config: AppConfigService,
  ) {}

  get mode(): 'keyless' | 'pro' {
    return this.cmc.mode;
  }

  async getTopAssets(limit?: number): Promise<CacheResult<MarketAsset[]>> {
    const effectiveLimit = limit ?? this.config.get('ANALYSIS_ASSET_LIMIT');

    return this.cached(
      `listings:${effectiveLimit}`,
      this.config.get('MARKET_CACHE_TTL_SECONDS') * 1000,
      () => this.cmc.fetchTopAssets(effectiveLimit),
    );
  }

  async getGlobalMetrics(): Promise<CacheResult<GlobalMarket>> {
    return this.cached(
      'global',
      this.config.get('MARKET_CACHE_TTL_SECONDS') * 1000,
      () => this.cmc.fetchGlobalMetrics(),
    );
  }

  async getChart(cmcId: number, range?: string): Promise<CacheResult<AssetChart>> {
    const effectiveRange = range ?? this.config.get('ANALYSIS_CHART_RANGE');

    return this.cached(
      `chart:${cmcId}:${effectiveRange}`,
      this.config.get('CHART_CACHE_TTL_SECONDS') * 1000,
      () => this.cmc.fetchChart(cmcId, effectiveRange),
    );
  }

  async getOverview(): Promise<CacheResult<MarketOverview>> {
    const [assetsResult, globalResult] = await Promise.all([
      this.getTopAssets(),
      this.getGlobalMetrics(),
    ]);

    const assets = assetsResult.value;
    const changes24h = assets
      .map((asset) => asset.percentChange24h)
      .filter((value): value is number => value !== null);
    const changes7d = assets
      .map((asset) => asset.percentChange7d)
      .filter((value): value is number => value !== null);

    const advancing = changes24h.filter((value) => value > 0).length;
    const declining = changes24h.filter((value) => value < 0).length;
    const unchanged = assets.length - advancing - declining;

    const withChange = assets.filter(
      (asset): asset is MarketAsset & { percentChange24h: number } =>
        asset.percentChange24h !== null,
    );

    const value: MarketOverview = {
      generatedAt: new Date().toISOString(),
      global: globalResult.value,
      breadth: {
        scanned: assets.length,
        advancing,
        declining,
        unchanged,
        advancePct: assets.length > 0 ? (advancing / assets.length) * 100 : 0,
        medianChange24h: median(changes24h),
        medianChange7d: median(changes7d),
      },
      topGainers24h: [...withChange]
        .sort((a, b) => b.percentChange24h - a.percentChange24h)
        .slice(0, 5)
        .map(toAssetChange),
      topLosers24h: [...withChange]
        .sort((a, b) => a.percentChange24h - b.percentChange24h)
        .slice(0, 5)
        .map(toAssetChange),
      topVolume: [...assets]
        .sort((a, b) => b.volume24h - a.volume24h)
        .slice(0, 5)
        .map(toAssetChange),
      btc: assets.find((asset) => asset.symbol === 'BTC') ?? null,
      eth: assets.find((asset) => asset.symbol === 'ETH') ?? null,
    };

    return {
      value,
      fetchedAt: newest(assetsResult.fetchedAt, globalResult.fetchedAt),
      stale: assetsResult.stale || globalResult.stale,
      warnings: [...assetsResult.warnings, ...globalResult.warnings],
    };
  }

  async getAssetDetail(
    symbol: string,
    options: { includeChart?: boolean } = {},
  ): Promise<CacheResult<MarketAsset & { chart?: AssetChart }>> {
    const assetsResult = await this.getTopAssets();
    const normalizedSymbol = symbol.toUpperCase();
    const asset = assetsResult.value.find((item) => item.symbol === normalizedSymbol);

    if (!asset) {
      throw new NotFoundException({
        code: 'ASSET_NOT_FOUND',
        message: `Asset ${normalizedSymbol} was not found in the scanned top ${assetsResult.value.length}`,
      });
    }

    if (!options.includeChart) {
      return { ...assetsResult, value: asset };
    }

    const chartResult = await this.getChart(asset.cmcId);

    return {
      value: { ...asset, chart: chartResult.value },
      fetchedAt: newest(assetsResult.fetchedAt, chartResult.fetchedAt),
      stale: assetsResult.stale || chartResult.stale,
      warnings: [...assetsResult.warnings, ...chartResult.warnings],
    };
  }

  getDiagnostics(): MarketDataDiagnostics {
    return {
      mode: this.cmc.mode,
      lastSuccessAt: this.cmc.lastSuccess,
      cacheEntries: this.cache.size,
      inflightRequests: this.inflight.size,
      recentCalls: this.cmc.calls,
    };
  }

  getHealth() {
    const defaultLimit = this.config.get('ANALYSIS_ASSET_LIMIT');
    const listings = this.cache.get<MarketAsset[]>(`listings:${defaultLimit}`);
    const global = this.cache.get<GlobalMarket>('global');

    return {
      mode: this.cmc.mode,
      lastSuccessAt: this.cmc.lastSuccess,
      cacheEntries: this.cache.size,
      listings: listings
        ? {
            storedAt: new Date(listings.storedAt).toISOString(),
            stale: Date.now() >= listings.expiresAt,
            count: listings.value.length,
          }
        : null,
      global: global
        ? {
            storedAt: new Date(global.storedAt).toISOString(),
            stale: Date.now() >= global.expiresAt,
          }
        : null,
    };
  }

  private async cached<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>,
  ): Promise<CacheResult<T>> {
    const entry = this.cache.get<T>(key);
    if (entry && Date.now() < entry.expiresAt) {
      return {
        value: entry.value,
        fetchedAt: new Date(entry.storedAt).toISOString(),
        stale: false,
        warnings: [],
      };
    }

    const existing = this.inflight.get(key) as Promise<CacheResult<T>> | undefined;
    if (existing) {
      return existing;
    }

    const promise = (async (): Promise<CacheResult<T>> => {
      try {
        const value = await fetcher();
        const storedAt = Date.now();
        this.cache.set(key, value, ttlMs);
        return {
          value,
          fetchedAt: new Date(storedAt).toISOString(),
          stale: false,
          warnings: [],
        };
      } catch (error) {
        const staleEntry = this.cache.get<T>(key);
        if (staleEntry) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          this.logger.warn(`Serving stale cache for ${key}: ${message}`);
          return {
            value: staleEntry.value,
            fetchedAt: new Date(staleEntry.storedAt).toISOString(),
            stale: true,
            warnings: [
              `CoinMarketCap request failed; serving cached data from ${new Date(staleEntry.storedAt).toISOString()}. ${message}`,
            ],
          };
        }

        throw this.toHttpError(error);
      }
    })();

    this.inflight.set(key, promise as Promise<CacheResult<unknown>>);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  private toHttpError(error: unknown): unknown {
    if (error instanceof CmcError) {
      return new ServiceUnavailableException({
        code: 'CMC_UNAVAILABLE',
        message: 'CoinMarketCap data is currently unavailable',
        details: {
          endpoint: error.options.endpoint,
          statusCode: error.options.statusCode,
          reason: error.message,
        },
      });
    }

    return error;
  }
}

function toAssetChange(asset: MarketAsset): AssetChange {
  return {
    symbol: asset.symbol,
    name: asset.name,
    price: asset.price,
    percentChange24h: asset.percentChange24h,
    percentChange7d: asset.percentChange7d,
    volume24h: asset.volume24h,
    marketCap: asset.marketCap,
  };
}

function median(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function newest(a: string, b: string): string {
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}
