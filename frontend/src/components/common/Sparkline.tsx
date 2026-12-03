import { useId } from 'react';
import type { Candle } from '../../api/types.js';

interface SparklineProps {
  points: Candle[];
  positive?: boolean;
  className?: string;
}

const WIDTH = 220;
const HEIGHT = 56;

export function Sparkline({ points, positive = false, className = '' }: SparklineProps) {
  const gradientId = useId().replace(/:/g, '');
  const prices = points.slice(-30).map((point) => point.price).filter(Number.isFinite);

  if (prices.length < 2) {
    return (
      <div
        className={`flex h-14 items-center justify-center rounded-xs border border-border bg-canvas font-mono text-mono-xs text-text-secondary ${className}`}
      >
        NO CHART DATA
      </div>
    );
  }

  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const step = WIDTH / (prices.length - 1);
  const coordinates = prices.map((price, index) => {
    const x = index * step;
    const y = HEIGHT - 6 - ((price - min) / span) * (HEIGHT - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = coordinates.join(' ');
  const area = `M${coordinates[0]} L${coordinates.slice(1).join(' L')} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;
  const stroke = positive ? '#16C784' : '#EA3943';

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={`h-14 w-full overflow-visible ${className}`}
      role="img"
      aria-label={`Price sparkline, ${positive ? 'up' : 'down'} over the selected range`}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <polyline fill="none" stroke={stroke} strokeWidth="1.5" points={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
