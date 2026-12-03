export interface IndicatorInputs {
  closes: number[];
  volumes: number[];
  highs: number[];
  lows: number[];
}

export interface IndicatorOutputs {
  ema20: number | null;
  ema50: number | null;
  rsi14: number | null;
  return1d: number | null;
  return7d: number | null;
  return30d: number | null;
  volatility7d: number | null;
  volatility30d: number | null;
  drawdown30d: number | null;
  volumeRatio7d: number | null;
  volumeRatio30d: number | null;
  trendConsistency: number | null;
  breakoutDistancePct: number | null;
}

function ema(values: number[], period: number): (number | null)[] {
  if (values.length < period) {
    return values.map(() => null);
  }

  const k = 2 / (period + 1);
  const result: (number | null)[] = Array.from({ length: values.length }, () => null);

  let sma = 0;
  for (let i = 0; i < period; i += 1) {
    sma += values[i];
  }
  result[period - 1] = sma / period;

  let prev = result[period - 1] as number;
  for (let i = period; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    result[i] = prev;
  }

  return result;
}

function rsi(values: number[], period: number): (number | null)[] {
  if (values.length < period + 1) {
    return values.map(() => null);
  }

  const result: (number | null)[] = Array.from({ length: values.length }, () => null);

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i += 1) {
    const change = values[i] - values[i - 1];
    if (change > 0) {
      avgGain += change;
    } else {
      avgLoss += -change;
    }
  }
  avgGain /= period;
  avgLoss /= period;

  const computeRSI = (avgG: number, avgL: number): number => {
    if (avgL === 0) return 100;
    const rs = avgG / avgL;
    return 100 - 100 / (1 + rs);
  };

  result[period] = computeRSI(avgGain, avgLoss);

  for (let i = period + 1; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    result[i] = computeRSI(avgGain, avgLoss);
  }

  return result;
}

function standardDeviation(values: number[]): number {
  const n = values.length;
  if (n === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  return Math.sqrt(variance);
}

export class IndicatorEngine {
  calculate(inputs: IndicatorInputs): IndicatorOutputs {
    const { closes, volumes } = inputs;
    const n = closes.length;

    if (n === 0) {
      return {
        ema20: null,
        ema50: null,
        rsi14: null,
        return1d: null,
        return7d: null,
        return30d: null,
        volatility7d: null,
        volatility30d: null,
        drawdown30d: null,
        volumeRatio7d: null,
        volumeRatio30d: null,
        trendConsistency: null,
        breakoutDistancePct: null,
      };
    }

    const ema20Array = ema(closes, 20);
    const ema50Array = ema(closes, 50);
    const rsiArray = rsi(closes, 14);

    const lastClose = closes[n - 1];

    const return1d = n >= 2 ? (closes[n - 1] - closes[n - 2]) / closes[n - 2] : null;
    const return7d = n >= 8 ? (closes[n - 1] - closes[n - 8]) / closes[n - 8] : null;
    const return30d = n >= 31 ? (closes[n - 1] - closes[n - 31]) / closes[n - 31] : null;

    const returns7d: number[] = [];
    for (let i = 7; i < n; i += 1) {
      returns7d.push((closes[i] - closes[i - 7]) / closes[i - 7]);
    }
    const volatility7d = returns7d.length > 0 ? standardDeviation(returns7d) : null;

    const returns30d: number[] = [];
    for (let i = 30; i < n; i += 1) {
      returns30d.push((closes[i] - closes[i - 30]) / closes[i - 30]);
    }
    const volatility30d = returns30d.length > 0 ? standardDeviation(returns30d) : null;

    const peak = Math.max(...closes);
    const drawdown30d = n >= 30 ? (peak - lastClose) / peak : null;

    const avgVolume7d = volumes.slice(Math.max(0, n - 7)).reduce((a, b) => a + b, 0) / Math.min(7, n);
    const volumeRatio7d = avgVolume7d > 0 ? volumes[n - 1] / avgVolume7d : null;

    const avgVolume30d = volumes.slice(Math.max(0, n - 30)).reduce((a, b) => a + b, 0) / Math.min(30, n);
    const volumeRatio30d = avgVolume30d > 0 ? volumes[n - 1] / avgVolume30d : null;

    const ema20Last = ema20Array[n - 1];
    const ema50Last = ema50Array[n - 1];
    const trendConsistency =
      ema20Last !== null && ema50Last !== null && lastClose > 0
        ? Math.min(1, Math.max(0, (lastClose - ema50Last) / (ema20Last - ema50Last + 1e-10)))
        : null;

    const previousCloses = closes.slice(Math.max(0, n - 21), n - 1);
    const recentHigh = previousCloses.length > 0 ? Math.max(...previousCloses) : lastClose;
    const breakoutDistancePct = recentHigh > 0 ? (lastClose - recentHigh) / recentHigh : null;

    return {
      ema20: ema20Array[n - 1] ?? null,
      ema50: ema50Array[n - 1] ?? null,
      rsi14: rsiArray[n - 1] ?? null,
      return1d,
      return7d,
      return30d,
      volatility7d,
      volatility30d,
      drawdown30d,
      volumeRatio7d,
      volumeRatio30d,
      trendConsistency,
      breakoutDistancePct,
    };
  }

  requiresMinPoints(period: number): number {
    return Math.max(period * 3, 50);
  }
}
