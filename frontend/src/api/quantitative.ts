import { get, post } from './client.js';
import type {
  AnalysisRunResult,
  PipelineRunRow,
  QuantitativeOpportunity,
} from './types.js';

export function getOpportunities(limit = 100, signal?: AbortSignal) {
  return get<{ data: QuantitativeOpportunity[]; count: number }>(
    `/quantitative/opportunities/top?limit=${limit}`,
    signal,
  );
}

export function getOpportunity(symbol: string, signal?: AbortSignal) {
  return get<{ data: QuantitativeOpportunity }>(
    `/quantitative/opportunities/${encodeURIComponent(symbol.toUpperCase())}`,
    signal,
  );
}

export function getPipelineRuns(limit = 10, signal?: AbortSignal) {
  return get<{ data: PipelineRunRow[]; count: number }>(
    `/quantitative/pipeline/runs?limit=${limit}`,
    signal,
  );
}

export function runAnalysis(limit = 15) {
  return post<{ data: AnalysisRunResult }>('/quantitative/analyze', { limit });
}
