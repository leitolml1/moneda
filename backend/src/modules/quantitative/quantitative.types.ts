export type DetectorName = 'volume_spike' | 'momentum' | 'breakout' | 'relative_strength' | 'market_anomaly';

export interface DetectorResult {
  symbol: string;
  name: string;
  detector: DetectorName;
  confidence: number;
  triggered: boolean;
  indicators: Record<string, number | null>;
  conditions: string[];
  riskWarnings: string[];
  dataQuality: Record<string, unknown>;
}

export interface ScoringComponents {
  volume: number;
  momentum: number;
  relativeStrength: number;
  trend: number;
  liquidity: number;
  correlationAdjustment: number;
}

export interface OpportunityScoreResult {
  score: number;
  classification: 'STRONG' | 'INTERESTING' | 'WATCHLIST' | 'DISCARDED';
  components: ScoringComponents;
  penalties: Record<string, number>;
  missingComponents: string[];
  correlationAdjustment: number;
}

export interface MarketContext {
  btc: { symbol: string; price: number; percentChange24h: number | null; percentChange7d: number | null; volume24h: number } | null;
  eth: { symbol: string; price: number; percentChange24h: number | null; percentChange7d: number | null; volume24h: number } | null;
  totalMarketCapUsd: number;
  totalVolume24hUsd: number;
  btcDominance: number | null;
}

export interface QuantitativeOpportunity {
  symbol: string;
  name: string;
  cmcId: number;
  slug: string;
  rank: number | null;
  price: number;
  volume24h: number;
  marketCap: number;
  lastUpdated: string | null;
  score: number;
  classification: 'STRONG' | 'INTERESTING' | 'WATCHLIST' | 'DISCARDED';
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  primaryDetector: DetectorName;
  summary: string;
  detectors: DetectorResult[];
  scoreBreakdown: OpportunityScoreResult;
  detectedAt: string;
  dataFreshness: string;
}
