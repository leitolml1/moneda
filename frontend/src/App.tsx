import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAssets } from './api/queries.js';
import { CommandPalette } from './components/overview/CommandPalette.js';
import { TopBar } from './components/layout/TopBar.js';
import { Sidebar } from './components/layout/Sidebar.js';
import { ViewTabs } from './components/layout/ViewTabs.js';
import { AIAnalystView } from './components/views/AIAnalystView.js';
import { OpportunitiesView } from './components/views/OpportunitiesView.js';
import { OverviewView } from './components/views/OverviewView.js';
import { PaperTradingView } from './components/views/PaperTradingView.js';
import { PerformanceView } from './components/views/PerformanceView.js';
import { PlaceholderView } from './components/views/PlaceholderView.js';
import { ScannerView } from './components/views/ScannerView.js';
import { useClocks } from './hooks/useClocks.js';
import { useCommandPalette } from './hooks/useCommandPalette.js';
import { useHashRoute } from './hooks/useHashRoute.js';

export default function App() {
  const route = useHashRoute();
  const clocks = useClocks();
  const command = useCommandPalette();
  const queryClient = useQueryClient();
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const assetsQuery = useAssets(100);

  const sync = () => {
    void queryClient.invalidateQueries({ queryKey: ['market'] });
    void queryClient.invalidateQueries({ queryKey: ['quantitative'] });
  };

  const selectSymbol = (symbol: string) => setSelectedSymbol(symbol.toUpperCase());

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <TopBar
        clocks={clocks}
        onOpenCommand={command.openPalette}
        onTogglePanel={() => setPanelOpen((open) => !open)}
        onSync={sync}
        syncing={assetsQuery.isFetching}
        panelOpen={panelOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
        <Sidebar route={route} />
        <div className="flex min-w-0 flex-1 flex-col">
          <ViewTabs route={route} />
          {route === 'overview' ? (
            <OverviewView
              selectedSymbol={selectedSymbol}
              onSelectSymbol={selectSymbol}
              panelOpen={panelOpen}
            />
          ) : route === 'scanner' ? (
            <ScannerView onSelectSymbol={selectSymbol} />
          ) : route === 'opportunities' ? (
            <OpportunitiesView />
          ) : route === 'ai-analyst' ? (
            <AIAnalystView contextSymbol={selectedSymbol} />
          ) : route === 'paper-trading' ? (
            <PaperTradingView />
          ) : route === 'performance' ? (
            <PerformanceView />
          ) : (
            <PlaceholderView route={route} />
          )}
        </div>
      </div>

      <CommandPalette
        open={command.open}
        query={command.query}
        onQuery={command.setQuery}
        onClose={command.closePalette}
        assets={assetsQuery.data?.data ?? []}
        onSelect={(symbol) => {
          selectSymbol(symbol);
          command.closePalette();
          if (route !== 'overview') window.location.hash = 'overview';
        }}
        inputRef={command.inputRef}
      />
    </div>
  );
}
