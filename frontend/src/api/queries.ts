import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAgentStatus } from './agent.js';
import { getAsset, getAssets, getDiagnostics, getOverview } from './market.js';
import { getOpportunities, getOpportunity, getPipelineRuns, runAnalysis } from './quantitative.js';

export const queryKeys = {
  overview: ['market', 'overview'] as const,
  assets: (limit: number) => ['market', 'assets', limit] as const,
  asset: (symbol: string) => ['market', 'asset', symbol] as const,
  diagnostics: ['market', 'diagnostics'] as const,
  opportunities: (limit: number) => ['quantitative', 'opportunities', limit] as const,
  opportunity: (symbol: string) => ['quantitative', 'opportunity', symbol] as const,
  pipelineRuns: (limit: number) => ['quantitative', 'runs', limit] as const,
  agentStatus: ['agent', 'status'] as const,
};

const POLL_MS = 60_000;

export function useOverview() {
  return useQuery({
    queryKey: queryKeys.overview,
    queryFn: ({ signal }) => getOverview(signal),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
    retry: 1,
  });
}

export function useAssets(limit = 100) {
  return useQuery({
    queryKey: queryKeys.assets(limit),
    queryFn: ({ signal }) => getAssets(limit, signal),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
    retry: 1,
  });
}

export function useAssetDetail(symbol: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.asset(symbol ?? 'NONE'),
    queryFn: ({ signal }) => getAsset(symbol ?? '', true, signal),
    enabled: Boolean(symbol) && enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useDiagnostics(enabled = false) {
  return useQuery({
    queryKey: queryKeys.diagnostics,
    queryFn: ({ signal }) => getDiagnostics(signal),
    enabled,
    retry: 1,
  });
}

export function useOpportunities(limit = 100) {
  return useQuery({
    queryKey: queryKeys.opportunities(limit),
    queryFn: ({ signal }) => getOpportunities(limit, signal),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
    retry: 1,
  });
}

export function useOpportunity(symbol: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.opportunity(symbol ?? 'NONE'),
    queryFn: ({ signal }) => getOpportunity(symbol ?? '', signal),
    enabled: Boolean(symbol) && enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function usePipelineRuns(limit = 10, enabled = true) {
  return useQuery({
    queryKey: queryKeys.pipelineRuns(limit),
    queryFn: ({ signal }) => getPipelineRuns(limit, signal),
    enabled,
    retry: 1,
  });
}

export function useRunAnalysis() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (limit: number) => runAnalysis(limit),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quantitative'] });
    },
  });
}

export function useAgentStatus() {
  return useQuery({
    queryKey: queryKeys.agentStatus,
    queryFn: ({ signal }) => getAgentStatus(signal),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
