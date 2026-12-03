import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { queryKeys, useAssetDetail, useAssets, useOpportunities, useOpportunity, useOverview } from '../../api/queries.js';
import type { FilterId } from '../../lib/categories.js';
import { matchesFilter } from '../../lib/categories.js';
import { pickHeatmapAssets } from '../../lib/derived.js';
import { useI18n } from '../../i18n/I18nProvider.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { DrillInPanel } from '../overview/DrillInPanel.js';
import { FilterPills } from '../overview/FilterPills.js';
import { Heatmap } from '../overview/Heatmap.js';
import { RegimeCards } from '../overview/RegimeCards.js';
import { RiskMap } from '../overview/RiskMap.js';
import { TopMovers } from '../overview/TopMovers.js';

interface OverviewViewProps {
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  panelOpen: boolean;
}

export function OverviewView({ selectedSymbol, onSelectSymbol, panelOpen }: OverviewViewProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterId>('ALL');

  const overviewQuery = useOverview();
  const assetsQuery = useAssets(100);
  const opportunitiesQuery = useOpportunities(100);
  const detailQuery = useAssetDetail(selectedSymbol);
  const opportunityQuery = useOpportunity(selectedSymbol);

  const overview = overviewQuery.data?.data;
  const assets = assetsQuery.data?.data ?? [];
  const opportunities = opportunitiesQuery.data?.data ?? [];
  const heatmapAssets = pickHeatmapAssets(assets);
  const counts: Record<FilterId, number> = {
    ALL: heatmapAssets.length,
    OPP: heatmapAssets.filter((asset) => matchesFilter(asset, 'OPP', opportunities)).length,
    L1: heatmapAssets.filter((asset) => matchesFilter(asset, 'L1', opportunities)).length,
    DEFI: heatmapAssets.filter((asset) => matchesFilter(asset, 'DEFI', opportunities)).length,
    MEMES: heatmapAssets.filter((asset) => matchesFilter(asset, 'MEMES', opportunities)).length,
  };

  const sync = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.overview });
    void queryClient.invalidateQueries({ queryKey: ['market', 'assets'] });
    void queryClient.invalidateQueries({ queryKey: ['quantitative'] });
  };

  const errors = [overviewQuery.error, assetsQuery.error, opportunitiesQuery.error].filter(Boolean);
  const loading = overviewQuery.isLoading || assetsQuery.isLoading;

  return (
    <div className="flex-1 flex-col gap-gutter-md overflow-hidden">
        {errors.length ? (
          <div className="px-gutter-md pt-gutter-sm">
            <ErrorState error={errors[0]} onRetry={sync} compact />
          </div>
        ) : null}

        {loading ? (
          <div className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-sm">
            <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-24" />
              ))}
            </div>
            <Skeleton className="h-8" />
            <Skeleton className="h-96" />
          </div>
        ) : overview ? (
          <>
            <RegimeCards overview={overview} opportunities={opportunities} />
            <FilterPills active={filter} counts={counts} onChange={setFilter} />

            <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
              <main className="flex min-w-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-gutter-sm">
                    <h1 className="font-title text-title-sm text-on-surface">{t('overview.heatmapTitle')}</h1>
                    <span className="font-mono text-mono-xs text-text-secondary">{t('overview.heatmapSubtitle')}</span>
                  </div>
                  <span className="hidden font-mono text-mono-xs text-text-secondary sm:inline">
                    {t('overview.heatmapHint')}
                  </span>
                </div>
                <Heatmap
                  assets={assets}
                  opportunities={opportunities}
                  filter={filter}
                  selectedSymbol={selectedSymbol}
                  onSelect={onSelectSymbol}
                />
              </main>

              {panelOpen ? (
                <aside className="w-full shrink-0 border-t border-border bg-sidebar p-gutter-md xl:w-72 xl:border-l xl:border-t-0">
                  <div className="flex flex-col gap-gutter-md">
                    <DrillInPanel
                      symbol={selectedSymbol}
                      asset={detailQuery.data?.data}
                      opportunity={opportunityQuery.data?.data}
                      loading={detailQuery.isLoading}
                      error={detailQuery.error}
                    />
                    <TopMovers
                      gainers={overview.topGainers24h}
                      losers={overview.topLosers24h}
                      onSelect={onSelectSymbol}
                    />
                    <RiskMap assets={assets} />
                  </div>
                </aside>
              ) : null}
            </div>
          </>
      ) : null}
    </div>
  );
}
