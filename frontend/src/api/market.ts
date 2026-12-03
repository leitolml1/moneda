import { get } from './client.js';
import type {
  AssetWithChart,
  CacheMeta,
  MarketAsset,
  MarketDataDiagnostics,
  MarketOverview,
} from './types.js';

export function getOverview(signal?: AbortSignal) {
  return get<{ data: MarketOverview; meta: CacheMeta }>('/market/overview', signal);
}

export function getAssets(limit = 100, signal?: AbortSignal) {
  return get<{ data: MarketAsset[]; meta: CacheMeta }>(`/market/assets?limit=${limit}`, signal);
}

export function getAsset(symbol: string, includeChart = false, signal?: AbortSignal) {
  const encoded = encodeURIComponent(symbol.toUpperCase());
  const suffix = includeChart ? '?includeChart=true' : '';
  return get<{ data: AssetWithChart; meta: CacheMeta }>(`/market/assets/${encoded}${suffix}`, signal);
}

export function getDiagnostics(signal?: AbortSignal) {
  return get<{ data: MarketDataDiagnostics }>('/market/diagnostics', signal);
}
