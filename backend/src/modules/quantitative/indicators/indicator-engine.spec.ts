import { IndicatorEngine } from './indicator-engine.js';
import { makeCandles } from '../../../../test/fixtures.js';

describe('IndicatorEngine', () => {
  const engine = new IndicatorEngine();

  it('does not calculate indicators without enough observations', () => {
    const result = engine.calculate({
      closes: [100, 110, 120],
      volumes: [10, 10, 10],
      highs: [100, 110, 120],
      lows: [100, 110, 120],
    });

    expect(result.ema20).toBeNull();
    expect(result.ema50).toBeNull();
    expect(result.rsi14).toBeNull();
    expect(result.return7d).toBeNull();
    expect(result.return30d).toBeNull();
    expect(result.drawdown30d).toBeNull();
    expect(result.return1d).toBeCloseTo(10 / 110, 5);
  });

  it('returns nulls for an empty series instead of NaN', () => {
    const result = engine.calculate({ closes: [], volumes: [], highs: [], lows: [] });
    expect(Object.values(result).every((value) => value === null)).toBe(true);
  });

  it('detects a bullish trend on a rising series', () => {
    const candles = makeCandles(60);
    const result = engine.calculate({
      closes: candles.map((c) => c.price),
      volumes: candles.map((c) => c.volume),
      highs: candles.map((c) => c.price),
      lows: candles.map((c) => c.price),
    });

    expect(result.ema20).not.toBeNull();
    expect(result.ema50).not.toBeNull();
    expect(result.ema20!).toBeGreaterThan(result.ema50!);
    expect(result.rsi14).toBe(100);
    expect(result.return7d!).toBeGreaterThan(0);
    expect(result.trendConsistency).toBeGreaterThan(0);
    expect(Number.isNaN(result.volatility7d)).toBe(false);
  });

  it('computes a positive breakout distance against prior resistance', () => {
    const candles = makeCandles(31, { dailyChange: 0 });
    candles[candles.length - 1].price = 130;

    const result = engine.calculate({
      closes: candles.map((c) => c.price),
      volumes: candles.map((c) => c.volume),
      highs: candles.map((c) => c.price),
      lows: candles.map((c) => c.price),
    });

    expect(result.breakoutDistancePct).toBeCloseTo(0.3, 5);
  });
});
