import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const setData = vi.fn();
  const applyOptions = vi.fn();
  const remove = vi.fn();
  const addCandlestickSeries = vi.fn(() => ({ setData }));
  const createChart = vi.fn(() => ({ addCandlestickSeries, applyOptions, remove }));
  return { setData, applyOptions, remove, addCandlestickSeries, createChart };
});

vi.mock('lightweight-charts', () => ({ createChart: mocks.createChart, ColorType: { Solid: 'solid' } }));

import { CandleChart } from '../components/ui/candle-chart.js';

describe('CandleChart', () => {
  beforeEach(() => {
    mocks.setData.mockClear();
    mocks.applyOptions.mockClear();
    mocks.remove.mockClear();
    mocks.addCandlestickSeries.mockClear();
    mocks.createChart.mockClear();
  });

  it('creates chart and sets data', () => {
    const { unmount } = render(<CandleChart data={[{ time: '2026-01-01', open: 1, high: 2, low: 0.5, close: 1.5 }]} />);
    expect(mocks.createChart).toHaveBeenCalled();
    expect(mocks.addCandlestickSeries).toHaveBeenCalled();
    expect(mocks.setData).toHaveBeenCalled();
    unmount();
    expect(mocks.remove).toHaveBeenCalled();
  });

  it('handles chart creation failure gracefully', () => {
    mocks.createChart.mockImplementationOnce(() => { throw new Error('no chart'); });
    expect(() => render(<CandleChart data={[]} />)).not.toThrow();
  });
});
