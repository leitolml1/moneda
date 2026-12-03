import type {
  GlobalMarket,
  MarketAsset,
  MarketBreadth,
  QuantitativeOpportunity,
} from '../api/types.js';
import { formatPct } from './format.js';

export type Tone = 'positive' | 'negative' | 'warning';

export interface Regime {
  label: 'RISK-ON' | 'RISK-OFF' | 'NEUTRAL';
  tone: Tone;
  detail: string;
}

export interface Sentiment {
  value: number;
  label: string;
  tone: Tone;
}

export interface DominanceRow {
  symbol: 'BTC' | 'ETH' | 'ALT';
  value: number;
  width: string;
  color: string;
}

export interface RiskRow {
  symbol: string;
  longPct: number;
  volumeUsd: number;
}

export interface AgentSignalSummary {
  signals: number;
  volumeUsd: number;
  strong: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function deriveRegime(breadth: MarketBreadth): Regime {
  const advancing = breadth.advancePct;
  const label = advancing >= 60 ? 'RISK-ON' : advancing <= 40 ? 'RISK-OFF' : 'NEUTRAL';
  const tone: Tone = label === 'RISK-ON' ? 'positive' : label === 'RISK-OFF' ? 'negative' : 'warning';
  const detail = `${breadth.advancing}/${breadth.scanned} • ${advancing.toFixed(0)}% up • avg ${formatPct(breadth.medianChange24h, false)}`;
  return { label, tone, detail };
}

export function deriveSentiment(breadth: MarketBreadth): Sentiment {
  const median = breadth.medianChange24h ?? 0;
  const value = Math.round(clamp(breadth.advancePct * 0.7 + 50 + median * 4, 1, 99));
  const label =
    value < 25
      ? 'Extreme Fear'
      : value < 45
        ? 'Fear'
        : value < 55
          ? 'Neutral'
          : value < 75
            ? 'Greed'
            : 'Extreme Greed';
  const tone: Tone = value < 45 ? 'negative' : value > 55 ? 'positive' : 'warning';
  return { value, label, tone };
}

export function deriveDominance(global: GlobalMarket): DominanceRow[] {
  const btc = global.btcDominance ?? 0;
  const eth = global.ethDominance ?? 0;
  const alt = clamp(100 - btc - eth, 0, 100);
  return [
    { symbol: 'BTC', value: btc, width: `${btc}%`, color: 'bg-primary' },
    { symbol: 'ETH', value: eth, width: `${eth}%`, color: 'bg-ai-accent' },
    { symbol: 'ALT', value: alt, width: `${alt}%`, color: 'bg-positive' },
  ];
}

export function deriveRiskMap(assets: MarketAsset[], symbols = ['BTC', 'ETH', 'SOL']): RiskRow[] {
  return symbols
    .map((symbol) => assets.find((asset) => asset.symbol.toUpperCase() === symbol))
    .filter((asset): asset is MarketAsset => Boolean(asset))
    .map((asset) => ({
      symbol: asset.symbol,
      longPct: Math.round(clamp(50 + (asset.percentChange24h ?? 0) * 5, 10, 90)),
      volumeUsd: asset.volume24h,
    }));
}

export function deriveAgentSignals(opportunities: QuantitativeOpportunity[]): AgentSignalSummary {
  const active = opportunities.filter((item) => item.classification !== 'DISCARDED');
  return {
    signals: active.length,
    volumeUsd: active.reduce((total, item) => total + item.volume24h, 0),
    strong: active.filter((item) => item.score >= 85).length,
  };
}

export function pickHeatmapAssets(assets: MarketAsset[], count = 32): MarketAsset[] {
  return [...assets]
    .filter((asset) => isFiniteNumber(asset.marketCap) && asset.marketCap > 0)
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, count);
}

function isFiniteNumber(value: number | null): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
