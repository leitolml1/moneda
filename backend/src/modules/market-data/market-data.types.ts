export type CmcMode = 'keyless' | 'pro';

export interface MarketAsset {
  cmcId: number;
  name: string;
  symbol: string;
  slug: string;
  rank: number | null;
  price: number;
  volume24h: number;
  volumeChange24h: number | null;
  marketCap: number;
  fullyDilutedMarketCap: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  marketPairs: number | null;
  dominance: number | null;
  turnover: number | null;
  percentChange1h: number | null;
  percentChange24h: number | null;
  percentChange7d: number | null;
  percentChange30d: number | null;
  percentChange60d: number | null;
  percentChange90d: number | null;
  percentChange1y: number | null;
  lastUpdated: string | null;
}

export interface GlobalMarket {
  totalMarketCapUsd: number;
  totalVolume24hUsd: number;
  totalMarketCapYesterdayUsd: number | null;
  marketCapChange24hPct: number | null;
  volumeChange24hPct: number | null;
  btcDominance: number | null;
  ethDominance: number | null;
  btcDominanceChange24hPct: number | null;
  ethDominanceChange24hPct: number | null;
  activeCryptocurrencies: number | null;
  activeMarketPairs: number | null;
  lastUpdated: string | null;
}

export interface Candle {
  timestamp: number;
  price: number;
  volume: number;
  marketCap: number;
}

export interface AssetChart {
  cmcId: number;
  range: string;
  points: Candle[];
  fetchedAt: string;
}

export interface MarketBreadth {
  scanned: number;
  advancing: number;
  declining: number;
  unchanged: number;
  advancePct: number;
  medianChange24h: number | null;
  medianChange7d: number | null;
}

export interface AssetChange {
  symbol: string;
  name: string;
  price: number;
  percentChange24h: number | null;
  percentChange7d: number | null;
  volume24h: number;
  marketCap: number;
}

export interface MarketOverview {
  generatedAt: string;
  global: GlobalMarket;
  breadth: MarketBreadth;
  topGainers24h: AssetChange[];
  topLosers24h: AssetChange[];
  topVolume: AssetChange[];
  btc: MarketAsset | null;
  eth: MarketAsset | null;
}

export interface CacheResult<T> {
  value: T;
  fetchedAt: string;
  stale: boolean;
  warnings: string[];
}

export interface CmcCallLog {
  endpoint: string;
  status: number | null;
  durationMs: number;
  credits: number;
  attempt: number;
  at: string;
  error?: string;
}

export interface MarketDataDiagnostics {
  mode: CmcMode;
  lastSuccessAt: string | null;
  cacheEntries: number;
  inflightRequests: number;
  recentCalls: CmcCallLog[];
}
