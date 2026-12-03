export type CmcMode = 'keyless' | 'pro';
export type DetectorName =
  | 'volume_spike'
  | 'momentum'
  | 'breakout'
  | 'relative_strength'
  | 'market_anomaly';
export type Classification = 'STRONG' | 'INTERESTING' | 'WATCHLIST' | 'DISCARDED';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';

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

export interface CacheMeta {
  fetchedAt: string;
  stale: boolean;
  source: 'coinmarketcap';
  mode: CmcMode;
  warnings: string[];
}

export interface AssetWithChart extends MarketAsset {
  chart?: AssetChart;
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
  classification: Classification;
  components: ScoringComponents;
  penalties: Partial<Record<'volume' | 'momentum' | 'relativeStrength' | 'trend' | 'liquidity', number>>;
  missingComponents: string[];
  correlationAdjustment: number;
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
  classification: Classification;
  riskLevel: RiskLevel;
  primaryDetector: DetectorName;
  summary: string;
  detectors: DetectorResult[];
  scoreBreakdown: OpportunityScoreResult;
  detectedAt: string;
  dataFreshness: string;
}

export interface PipelineRunRow {
  id: string;
  symbol: string;
  name: string;
  score: number;
  classification: Classification;
  riskLevel: RiskLevel;
  primaryDetector: string;
  detectedAt: string;
  summary: string;
}

export interface AnalysisRunResult {
  runId: string;
  assetsProcessed: number;
  opportunitiesFound: number;
  status: string;
}

export type AgentLanguage = 'es' | 'en';
export type AgentCitationSource = 'coinmarketcap' | 'quantitative-engine' | 'pipeline-history';

export interface AgentChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatRequest {
  message: string;
  history?: AgentChatMessage[];
  conversationId?: string;
  contextSymbol?: string;
}

export interface AgentCitation {
  label: string;
  source: AgentCitationSource;
  asOf: string;
  symbols?: string[];
}

export interface AgentToolTrace {
  name: string;
  arguments: Record<string, unknown>;
  ok: boolean;
  durationMs: number;
  summary: string;
}

export interface AgentAnswer {
  conversationId: string;
  message: AgentChatMessage & { role: 'assistant' };
  citations: AgentCitation[];
  tools: AgentToolTrace[];
  model: string;
  language: AgentLanguage;
  generatedAt: string;
  warnings: string[];
  disclaimer: string;
}

export interface AgentStatus {
  configured: boolean;
  model: string;
  language: AgentLanguage;
  tools: string[];
  maxToolRounds: number;
  disclaimer: string;
}
