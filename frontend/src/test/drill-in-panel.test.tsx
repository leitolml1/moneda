import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DrillInPanel } from '../components/overview/DrillInPanel.js';
import { makeAssetWithChart, makeOpportunity } from './test-utils.js';
import { I18nProvider } from '../i18n/I18nProvider.js';

vi.mock('../components/ui/candle-chart.js', () => ({ CandleChart: () => <div data-testid="chart" /> }));

function renderDrill(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

describe('DrillInPanel', () => {
  beforeEach(() => { localStorage.setItem('moneda-lang', 'en'); });
  it('renders placeholder, loading, and error/fallback states', () => {
    const { rerender } = renderDrill(<DrillInPanel symbol={null} loading={false} />);
    expect(screen.getByText(/click any heatmap tile/i)).toBeInTheDocument();

    rerender(<I18nProvider><DrillInPanel symbol="BTC" loading={true} /></I18nProvider>);
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);

    rerender(<I18nProvider><DrillInPanel symbol="BTC" loading={false} error={new Error('bad')} /></I18nProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('bad');

    rerender(<I18nProvider><DrillInPanel symbol="BTC" loading={false} asset={makeAssetWithChart({ chart: undefined }) as any} /></I18nProvider>);
    expect(screen.getByText(/no chart data available/i)).toBeInTheDocument();
  });

  it('renders chart and opportunity details', () => {
    renderDrill(<DrillInPanel symbol="BTC" loading={false} asset={makeAssetWithChart() as any} opportunity={makeOpportunity()} />);
    expect(screen.getByText(/BTC.*drill-in/)).toBeInTheDocument();
    expect(screen.getByTestId('chart')).toBeInTheDocument();
    expect(screen.getByText(/Score 82.0\/100/)).toBeInTheDocument();
  });
});
