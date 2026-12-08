import type { CacheResult, MarketOverview } from '../market-data/market-data.types.js';
import type { QuantitativeOpportunity } from '../quantitative/quantitative.types.js';

export type AgentLanguage = 'es' | 'en';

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

export type AgentCitationSource =
  | 'coinmarketcap'
  | 'quantitative-engine'
  | 'pipeline-history';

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

export interface AgentHistoryRow {
  id: string;
  symbol: string;
  name: string;
  score: number;
  classification: string;
  riskLevel: string;
  primaryDetector: string;
  detectedAt: string;
  summary: string;
}

export interface PersistedOpportunitySignal {
  type: string;
  confidence: number;
  metrics: unknown;
  conditions: unknown;
  riskWarnings: unknown;
  dataQuality: unknown;
  createdAt: string;
}

export interface PersistedOpportunityScore {
  score: number;
  classification: string;
  components: unknown;
  effectiveWeights: unknown;
  penalties: unknown;
  missingComponents: unknown;
  correlationAdjustment: number;
  createdAt: string;
}

export interface PersistedOpportunity {
  id: string;
  symbol: string;
  name: string;
  status: string;
  classification: string;
  score: number;
  riskLevel: string;
  primaryDetector: string;
  summary: string;
  detectedAt: string;
  lastSeenAt: string;
  signals: PersistedOpportunitySignal[];
  scoreBreakdown: PersistedOpportunityScore | null;
}

export interface AgentToolContext {
  contextSymbol?: string;
  language: AgentLanguage;
  persistenceEnabled: boolean;
  getOverview: () => Promise<CacheResult<MarketOverview>>;
  getAnalysis: () => Promise<QuantitativeOpportunity[]>;
  getAssetAnalysis: (symbol: string) => Promise<QuantitativeOpportunity>;
  getHistory: (limit: number) => Promise<AgentHistoryRow[]>;
  getOpportunityById: (id: string) => Promise<PersistedOpportunity>;
}

export interface AgentToolRunResult {
  payload: Record<string, unknown>;
  summary: string;
  citations: AgentCitation[];
  warnings: string[];
}

export interface AgentToolExecution extends AgentToolTrace {
  payload: Record<string, unknown>;
  citations: AgentCitation[];
  warnings: string[];
}
