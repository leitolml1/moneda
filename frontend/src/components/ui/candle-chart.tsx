import { useEffect, useRef, useCallback } from 'react';
import { createChart, ColorType } from 'lightweight-charts';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';

interface CandlePoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface CandleChartProps {
  data: CandlePoint[];
  height?: number;
}

export function CandleChart({ data, height = 320 }: CandleChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  const updateChart = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!chartRef.current) {
      try {
        const chart = createChart(container, {
          height,
          layout: {
            background: { type: ColorType.Solid, color: '#080B12' },
            textColor: '#8B98AA',
          },
          grid: {
            vertLines: { color: '#202B3A' },
            horzLines: { color: '#202B3A' },
          },
          width: container.clientWidth,
          rightPriceScale: {
            borderColor: '#202B3A',
          },
          timeScale: {
            borderColor: '#202B3A',
            timeVisible: true,
            secondsVisible: false,
          },
          localization: {
            priceFormatter: (price: number) =>
              `$${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          },
        });

        const candleSeries = (chart as unknown as { addCandlestickSeries: (opts: unknown) => ISeriesApi<'Candlestick'> }).addCandlestickSeries({
          upColor: '#16C784',
          downColor: '#EA3943',
          borderVisible: false,
          wickUpColor: '#16C784',
          wickDownColor: '#EA3943',
        });

        chartRef.current = chart;
        candleSeriesRef.current = candleSeries;
      } catch {
        // Chart not available in this environment (e.g. jsdom tests)
        chartRef.current = null;
        candleSeriesRef.current = null;
        return;
      }
    }

    const chart = chartRef.current;
    const series = candleSeriesRef.current;

    if (chart && series) {
      try {
        chart.applyOptions({
          width: container.clientWidth,
          height,
        });

        series.setData(data);
      } catch {
        // Chart operations not available in this environment
      }
    }
  }, [data, height]);

  useEffect(() => {
    updateChart();

    const handleResize = () => {
      updateChart();
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [updateChart]);

  return <div ref={containerRef} className="w-full h-full" />;
}
