import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Scene} from '../../content/script';
import {FONT} from '../fonts';
import {ACCENT_BY_KIND, THEME} from '../theme';
import {
  Background,
  BulletList,
  Footer,
  Headline,
  SceneNumber,
  TopBar,
} from '../components/primitives';
import {
  WidgetBadge,
  WidgetFrame,
  WidgetMetric,
} from '../components/WidgetFrame';
import {
  AnimatedNumber,
  PulseDot,
  ScanLine,
  TypingDots,
  useFloat,
} from '../components/motion';
import {
  BellIcon,
  BotIcon,
  ChartIcon,
  GaugeIcon,
  GridIcon,
  ScanIcon,
  ShieldIcon,
  SparkIcon,
} from '../components/icons';

const Mono: React.FC<{
  children: React.ReactNode;
  color?: string;
  size?: number;
  style?: React.CSSProperties;
}> = ({children, color = THEME.textMuted, size = 15, style}) => (
  <span
    style={{
      fontFamily: FONT.mono,
      fontSize: size,
      letterSpacing: 1.4,
      color,
      ...style,
    }}
  >
    {children}
  </span>
);

const ChangeChip: React.FC<{value: string; positive?: boolean}> = ({
  value,
  positive = true,
}) => {
  const color = positive ? THEME.positive : THEME.negative;
  return (
    <span
      style={{
        fontFamily: FONT.mono,
        fontSize: 14,
        fontWeight: 600,
        color,
        background: `${color}14`,
        border: `1px solid ${color}38`,
        borderRadius: 8,
        padding: '4px 8px',
        whiteSpace: 'nowrap',
      }}
    >
      {value}
    </span>
  );
};

const CoinBadge: React.FC<{symbol: string; color: string; size?: number}> = ({
  symbol,
  color,
  size = 34,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: `linear-gradient(135deg, ${color}, ${color}66)`,
      border: `1px solid ${color}88`,
      boxShadow: `0 0 18px ${color}33`,
      fontFamily: FONT.display,
      fontSize: size * 0.42,
      fontWeight: 800,
      color: '#FFFFFF',
      flexShrink: 0,
    }}
  >
    {symbol === 'BTC' ? '₿' : symbol.slice(0, 1)}
  </div>
);

const Sparkline: React.FC<{
  points: number[];
  color: string;
  width?: number;
  height?: number;
}> = ({points, color, width = 70, height = 24}) => {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points
    .map((point, index) => {
      const x = (index / Math.max(1, points.length - 1)) * width;
      const y = height - ((point - min) / range) * height;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline
        points={coords}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const MiniBars: React.FC<{accent: string}> = ({accent}) => {
  const heights = [38, 56, 47, 72, 63, 88, 76, 94];
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: 7,
        height: 86,
        marginTop: 18,
      }}
    >
      {heights.map((height, index) => (
        <div
          key={index}
          style={{
            flex: 1,
            height: `${height}%`,
            borderRadius: 4,
            background: `linear-gradient(180deg, ${accent}, ${accent}22)`,
            opacity: 0.55 + index * 0.055,
          }}
        />
      ))}
    </div>
  );
};

const ScoreGauge: React.FC<{value: number; accent: string}> = ({
  value,
  accent,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame: frame - 14, fps, config: {damping: 20}});
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - (value / 100) * enter);

  return (
    <svg width={112} height={112} viewBox="0 0 112 112">
      <circle
        cx={56}
        cy={56}
        r={radius}
        fill="none"
        stroke={THEME.border}
        strokeWidth={8}
      />
      <circle
        cx={56}
        cy={56}
        r={radius}
        fill="none"
        stroke={accent}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 56 56)"
        style={{filter: `drop-shadow(0 0 8px ${accent}88)`}}
      />
      <circle cx={56} cy={56} r={5} fill={accent} />
    </svg>
  );
};

const GlassCard: React.FC<{
  accent: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({accent, children, style}) => (
  <div
    style={{
      position: 'absolute',
      padding: 24,
      borderRadius: 20,
      border: `1px solid ${accent}38`,
      background: `linear-gradient(145deg, ${THEME.surfaceElevated}F2, ${THEME.surface}FA)`,
      boxShadow: `0 30px 80px #000A, inset 0 1px 0 #FFFFFF12`,
      ...style,
    }}
  >
    {children}
  </div>
);

const IntroVisual: React.FC<{accent: string}> = ({accent}) => {
  const floatA = useFloat(8, 48, 0);
  const floatB = useFloat(6, 55, 1.7);
  const floatC = useFloat(7, 42, 3.2);

  return (
    <div
      style={{
        position: 'absolute',
        right: 72,
        top: 188,
        width: 690,
        height: 690,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}1F, transparent 64%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 40,
          left: 80,
          right: 60,
          bottom: 80,
          borderRadius: '50%',
          border: `1px solid ${accent}1A`,
        }}
      />
      <GlassCard
        accent={accent}
        style={{
          top: 12,
          right: 26,
          width: 346,
          transform: `translateY(${floatA}px) rotate(-3deg)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Mono>MARKET PULSE</Mono>
          <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <PulseDot color={THEME.positive} size={8} />
            <Mono color={THEME.positive} size={12}>
              LIVE
            </Mono>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginTop: 14,
          }}
        >
          <span
            style={{
              fontFamily: FONT.display,
              fontSize: 48,
              fontWeight: 800,
              color: THEME.text,
              lineHeight: 1,
            }}
          >
            32
          </span>
          <Mono>ASSETS</Mono>
        </div>
        <MiniBars accent={accent} />
      </GlassCard>

      <GlassCard
        accent={accent}
        style={{
          top: 224,
          left: 0,
          width: 306,
          transform: `translateY(${floatB}px) rotate(2deg)`,
        }}
      >
        <Mono>TOP SIGNAL</Mono>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            marginTop: 14,
          }}
        >
          <span
            style={{
              fontFamily: FONT.display,
              fontSize: 66,
              fontWeight: 800,
              lineHeight: 1,
              color: accent,
              textShadow: `0 0 30px ${accent}55`,
            }}
          >
            88
          </span>
          <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
            <Mono>/ 100 SCORE</Mono>
            <WidgetBadge accent={THEME.positive}>STRONG</WidgetBadge>
          </div>
        </div>
        <div
          style={{
            height: 8,
            borderRadius: 4,
            background: THEME.border,
            marginTop: 18,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '88%',
              height: '100%',
              borderRadius: 4,
              background: `linear-gradient(90deg, ${accent}, ${THEME.positive})`,
            }}
          />
        </div>
      </GlassCard>

      <GlassCard
        accent={accent}
        style={{
          top: 414,
          right: 0,
          width: 392,
          transform: `translateY(${floatC}px) rotate(-1.5deg)`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: `${accent}18`,
              border: `1px solid ${accent}44`,
            }}
          >
            <BotIcon size={19} color={accent} />
          </div>
          <Mono>AI ANALYST</Mono>
          <PulseDot color={accent} size={7} />
        </div>
        <div
          style={{
            marginTop: 16,
            padding: '14px 16px',
            borderRadius: '14px 14px 14px 4px',
            background: `${THEME.ai}12`,
            border: `1px solid ${THEME.ai}30`,
            fontFamily: FONT.body,
            fontSize: 20,
            lineHeight: 1.4,
            color: THEME.textSecondary,
          }}
        >
          Volume is 2.1× its 30-day average. Momentum is positive.
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, marginTop: 14}}>
          <TypingDots accent={accent} />
          <Mono>tracing tools</Mono>
        </div>
      </GlassCard>
    </div>
  );
};

const heatmapTiles = [
  {symbol: 'BTC', change: '+2.4%', width: 220, height: 168, color: THEME.positive},
  {symbol: 'ETH', change: '+1.1%', width: 150, height: 168, color: THEME.positive},
  {symbol: 'SOL', change: '+4.8%', width: 190, height: 168, color: THEME.positive},
  {symbol: 'BNB', change: '-0.6%', width: 126, height: 120, color: THEME.negative},
  {symbol: 'XRP', change: '+0.9%', width: 172, height: 120, color: THEME.positive},
  {symbol: 'ADA', change: '-1.3%', width: 140, height: 120, color: THEME.negative},
  {symbol: 'DOGE', change: '+3.2%', width: 140, height: 120, color: THEME.positive},
  {symbol: 'AVAX', change: '-0.4%', width: 126, height: 92, color: THEME.negative},
  {symbol: 'LINK', change: '+2.0%', width: 160, height: 92, color: THEME.positive},
  {symbol: 'DOT', change: '+0.4%', width: 140, height: 92, color: THEME.positive},
  {symbol: 'UNI', change: '+1.7%', width: 150, height: 92, color: THEME.positive},
];

const HeatmapWidget: React.FC<{accent: string; stat?: Scene['stat']}> = ({
  accent,
  stat,
}) => (
  <WidgetFrame
    label="Market heatmap"
    icon={<GridIcon size={20} color={accent} />}
    accent={accent}
    metric={
      <WidgetMetric
        value={Number(stat?.value ?? 32)}
        label={stat?.label ?? 'ASSETS'}
        accent={accent}
      />
    }
    style={{top: 360}}
  >
    <div style={{display: 'flex', flexWrap: 'wrap', gap: 8}}>
      {heatmapTiles.map((tile, index) => (
        <div
          key={tile.symbol}
          style={{
            width: tile.width,
            height: tile.height,
            borderRadius: 13,
            border: `1px solid ${tile.color}66`,
            background: `linear-gradient(145deg, ${tile.color}24, ${tile.color}0D)`,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: 0.78 + index * 0.02,
            boxShadow: `inset 0 1px 0 #FFFFFF10`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 7}}>
            <CoinBadge symbol={tile.symbol} color={tile.color} size={24} />
            <span
              style={{
                fontFamily: FONT.display,
                fontSize: 16,
                fontWeight: 700,
                color: THEME.text,
              }}
            >
              {tile.symbol}
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 13,
              fontWeight: 600,
              color: tile.color,
            }}
          >
            {tile.change}
          </span>
        </div>
      ))}
    </div>
  </WidgetFrame>
);

const scannerRows = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    price: '$67,432',
    change: '+2.41%',
    color: '#F7931A',
    spark: [12, 18, 15, 24, 22, 31, 28, 36],
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    price: '$3,284',
    change: '+1.18%',
    color: '#627EEA',
    spark: [22, 20, 26, 24, 29, 27, 33, 31],
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    price: '$148.20',
    change: '+4.82%',
    color: '#14F195',
    spark: [10, 15, 13, 22, 19, 28, 32, 38],
  },
  {
    symbol: 'BNB',
    name: 'BNB',
    price: '$592.10',
    change: '-0.64%',
    color: '#F3BA2F',
    spark: [34, 31, 33, 28, 30, 26, 24, 22],
  },
  {
    symbol: 'XRP',
    name: 'XRP',
    price: '$0.542',
    change: '+0.91%',
    color: '#25A0E0',
    spark: [16, 17, 15, 19, 18, 22, 21, 24],
  },
];

const ScannerWidget: React.FC<{accent: string; stat?: Scene['stat']}> = ({
  accent,
  stat,
}) => (
  <WidgetFrame
    label="Market scanner"
    icon={<ScanIcon size={20} color={accent} />}
    accent={accent}
    metric={
      <WidgetMetric
        value={Number(stat?.value ?? 100)}
        label={stat?.label ?? 'ASSETS'}
        accent={accent}
      />
    }
    style={{top: 360}}
  >
    <div style={{position: 'relative', overflow: 'hidden'}}>
      <ScanLine accent={accent} />
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '38px 1fr 112px 90px 66px',
          gap: 12,
          padding: '0 4px 10px',
          borderBottom: `1px solid ${THEME.border}`,
        }}
      >
        <Mono size={12}>#</Mono>
        <Mono size={12}>ASSET</Mono>
        <Mono size={12}>PRICE</Mono>
        <Mono size={12}>24H</Mono>
        <Mono size={12}>TREND</Mono>
      </div>
      {scannerRows.map((row, index) => {
        const positive = !row.change.startsWith('-');
        return (
          <div
            key={row.symbol}
            style={{
              display: 'grid',
              gridTemplateColumns: '38px 1fr 112px 90px 66px',
              alignItems: 'center',
              gap: 12,
              padding: '11px 4px',
              borderBottom:
                index === scannerRows.length - 1
                  ? 'none'
                  : `1px solid ${THEME.border}88`,
            }}
          >
            <Mono size={12}>{String(index + 1).padStart(2, '0')}</Mono>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <CoinBadge symbol={row.symbol} color={row.color} size={30} />
              <div>
                <div
                  style={{
                    fontFamily: FONT.display,
                    fontSize: 18,
                    fontWeight: 700,
                    color: THEME.text,
                    lineHeight: 1.1,
                  }}
                >
                  {row.symbol}
                </div>
                <Mono size={12}>{row.name}</Mono>
              </div>
            </div>
            <span
              style={{
                fontFamily: FONT.mono,
                fontSize: 16,
                color: THEME.text,
              }}
            >
              {row.price}
            </span>
            <ChangeChip value={row.change} positive={positive} />
            <Sparkline
              points={row.spark}
              color={positive ? THEME.positive : THEME.negative}
            />
          </div>
        );
      })}
    </div>
  </WidgetFrame>
);

const detectors = [
  {label: 'Volume spike', score: 92},
  {label: 'Momentum', score: 84},
  {label: 'Breakout', score: 81},
  {label: 'Relative strength', score: 76},
  {label: 'Anomaly', score: 68},
];

const OpportunitiesWidget: React.FC<{accent: string; stat?: Scene['stat']}> = ({
  accent,
  stat,
}) => (
  <WidgetFrame
    label="Opportunity engine"
    icon={<SparkIcon size={20} color={accent} />}
    accent={accent}
    metric={
      <WidgetMetric
        value={Number(stat?.value ?? 5)}
        label={stat?.label ?? 'DETECTORS'}
        accent={accent}
      />
    }
    style={{top: 350}}
  >
    <div style={{display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24}}>
      <div style={{position: 'relative', width: 112, height: 112}}>
        <ScoreGauge value={88} accent={accent} />
      </div>
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: FONT.display,
              fontSize: 58,
              fontWeight: 800,
              lineHeight: 1,
              color: accent,
            }}
          >
            <AnimatedNumber value={88} />
          </span>
          <Mono size={16}>/ 100 SCORE</Mono>
        </div>
        <div style={{marginTop: 10}}>
          <WidgetBadge accent={THEME.positive}>STRONG SIGNAL</WidgetBadge>
        </div>
        <Mono size={12} style={{display: 'block', marginTop: 10}}>
          BTC · 24H · 5 DETECTORS
        </Mono>
      </div>
    </div>
    <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
      {detectors.map((detector) => (
        <div
          key={detector.label}
          style={{display: 'grid', gridTemplateColumns: '160px 1fr 42px', gap: 14, alignItems: 'center'}}
        >
          <Mono color={THEME.textSecondary}>{detector.label}</Mono>
          <div
            style={{
              height: 7,
              borderRadius: 4,
              background: THEME.border,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${detector.score}%`,
                height: '100%',
                borderRadius: 4,
                background: `linear-gradient(90deg, ${accent}, ${accent}88)`,
                boxShadow: `0 0 12px ${accent}55`,
              }}
            />
          </div>
          <Mono color={accent} size={13} style={{textAlign: 'right'}}>
            {detector.score}
          </Mono>
        </div>
      ))}
    </div>
  </WidgetFrame>
);

const candles = [44, 58, 49, 64, 57, 73, 68, 82, 75, 89, 83, 71, 78, 87, 93, 85, 97, 91];

const ChartWidget: React.FC<{accent: string}> = ({accent}) => (
  <WidgetFrame
    label="Price action"
    icon={<ChartIcon size={20} color={accent} />}
    accent={accent}
    badge={<WidgetBadge accent={accent}>CMC + LOCAL</WidgetBadge>}
    style={{top: 360}}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        marginBottom: 18,
      }}
    >
      <div>
        <Mono>BTC / USD</Mono>
        <div
          style={{
            fontFamily: FONT.display,
            fontSize: 46,
            fontWeight: 800,
            color: THEME.text,
            lineHeight: 1.05,
            marginTop: 4,
          }}
        >
          $67,432
        </div>
      </div>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8}}>
        <ChangeChip value="+2.41%" positive />
        <Mono size={12}>24H CHANGE</Mono>
      </div>
    </div>
    <div
      style={{
        position: 'relative',
        height: 244,
        display: 'flex',
        alignItems: 'flex-end',
        gap: 8,
        paddingTop: 10,
        borderLeft: `1px solid ${THEME.border}`,
        borderBottom: `1px solid ${THEME.border}`,
      }}
    >
      {[25, 50, 75].map((top) => (
        <div
          key={top}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${top}%`,
            borderTop: `1px dashed ${THEME.border}99`,
          }}
        />
      ))}
      {candles.map((height, index) => {
        const positive = index % 5 !== 2 && index % 7 !== 4;
        return (
          <div
            key={index}
            style={{
              flex: 1,
              height: `${height}%`,
              borderRadius: '3px 3px 0 0',
              background: positive
                ? `linear-gradient(180deg, ${accent}, ${accent}44)`
                : `linear-gradient(180deg, ${THEME.negative}, ${THEME.negative}33)`,
              opacity: 0.86,
              boxShadow: positive ? `0 0 12px ${accent}22` : 'none',
            }}
          />
        );
      })}
    </div>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginTop: 12,
      }}
    >
      <Mono size={12}>LOCAL INDICATORS</Mono>
      <Mono size={12}>30D WINDOW</Mono>
    </div>
  </WidgetFrame>
);

const analystLines = [
  {type: 'user' as const, text: 'Why was BTC flagged?'},
  {
    type: 'tool' as const,
    text: 'get_market_overview · get_coin_detail',
  },
  {
    type: 'assistant' as const,
    text: 'Volume is 2.1× its 30-day average. Momentum is positive.',
  },
  {
    type: 'assistant' as const,
    text: 'Verdict: long-term bullish, short-term neutral.',
  },
];

const AnalystWidget: React.FC<{accent: string; stat?: Scene['stat']}> = ({
  accent,
  stat,
}) => (
  <WidgetFrame
    label="AI analyst"
    icon={<BotIcon size={20} color={accent} />}
    accent={accent}
    metric={
      <WidgetMetric
        value={Number(stat?.value ?? 10)}
        label={stat?.label ?? 'TOOLS'}
        accent={accent}
      />
    }
    style={{top: 350, width: 680}}
  >
    <div style={{display: 'flex', flexDirection: 'column', gap: 11}}>
      {analystLines.map((line, index) => {
        if (line.type === 'user') {
          return (
            <div
              key={index}
              style={{
                alignSelf: 'flex-end',
                maxWidth: '82%',
                padding: '12px 16px',
                borderRadius: '14px 14px 4px 14px',
                background: `${accent}18`,
                border: `1px solid ${accent}42`,
                fontFamily: FONT.body,
                fontSize: 20,
                color: THEME.text,
              }}
            >
              {line.text}
            </div>
          );
        }

        if (line.type === 'tool') {
          return (
            <div
              key={index}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 10,
                background: `${THEME.canvas}AA`,
                border: `1px solid ${THEME.border}`,
                alignSelf: 'flex-start',
              }}
            >
              <SparkIcon size={14} color={accent} />
              <Mono size={12}>{line.text}</Mono>
            </div>
          );
        }

        return (
          <div
            key={index}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              maxWidth: '90%',
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: `${THEME.ai}18`,
                border: `1px solid ${THEME.ai}44`,
                flexShrink: 0,
                marginTop: 2,
              }}
            >
              <BotIcon size={15} color={accent} />
            </div>
            <div
              style={{
                padding: '11px 14px',
                borderRadius: '4px 14px 14px 14px',
                background: `${THEME.surfaceElevated}`,
                border: `1px solid ${THEME.border}`,
                fontFamily: FONT.body,
                fontSize: 19,
                lineHeight: 1.4,
                color: THEME.textSecondary,
              }}
            >
              {line.text}
            </div>
          </div>
        );
      })}
      <div style={{display: 'flex', alignItems: 'center', gap: 10, marginTop: 4}}>
        <TypingDots accent={accent} />
        <Mono size={12}>grounded in live data</Mono>
        <div style={{flex: 1}} />
        <Mono size={12} color={THEME.positive}>
          SOURCES CITED
        </Mono>
      </div>
    </div>
  </WidgetFrame>
);

const positions = [
  {symbol: 'ETH', side: 'LONG', pnl: '+$486.20', color: THEME.positive},
  {symbol: 'SOL', side: 'LONG', pnl: '+$312.80', color: THEME.positive},
  {symbol: 'BNB', side: 'SHORT', pnl: '-$94.10', color: THEME.negative},
];

const TradingWidget: React.FC<{accent: string}> = ({accent}) => (
  <WidgetFrame
    label="Paper trading"
    icon={<ShieldIcon size={20} color={accent} />}
    accent={accent}
    badge={<WidgetBadge accent={accent}>RISK-FREE</WidgetBadge>}
    style={{top: 360, width: 620}}
  >
    <Mono>TOTAL PNL</Mono>
    <div
      style={{
        fontFamily: FONT.display,
        fontSize: 88,
        fontWeight: 800,
        lineHeight: 1.1,
        color: THEME.positive,
        textShadow: `0 0 40px ${THEME.positive}44`,
        marginTop: 4,
      }}
    >
      <AnimatedNumber value={1284.5} prefix="+$" decimals={2} />
    </div>
    <div style={{display: 'flex', gap: 10, marginTop: 14}}>
      <WidgetBadge accent={THEME.positive}>+12.4% ALL TIME</WidgetBadge>
      <WidgetBadge accent={THEME.primary}>3 OPEN POSITIONS</WidgetBadge>
    </div>
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
        marginTop: 20,
        borderTop: `1px solid ${THEME.border}`,
      }}
    >
      {positions.map((position, index) => (
        <div
          key={position.symbol}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 2px',
            borderBottom:
              index === positions.length - 1
                ? 'none'
                : `1px solid ${THEME.border}88`,
          }}
        >
          <CoinBadge
            symbol={position.symbol}
            color={position.color}
            size={30}
          />
          <span
            style={{
              fontFamily: FONT.display,
              fontSize: 18,
              fontWeight: 700,
              color: THEME.text,
              width: 46,
            }}
          >
            {position.symbol}
          </span>
          <Mono size={12}>{position.side}</Mono>
          <div style={{flex: 1}} />
          <Mono color={position.color} size={15}>
            {position.pnl}
          </Mono>
        </div>
      ))}
    </div>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 16,
        padding: '10px 12px',
        borderRadius: 10,
        background: `${THEME.negative}10`,
        border: `1px solid ${THEME.negative}30`,
      }}
    >
      <Mono color={THEME.negative} size={12}>
        STOP-LOSS ARMED
      </Mono>
      <Mono size={12}>NO REAL MONEY AT RISK</Mono>
    </div>
  </WidgetFrame>
);

const notifications = [
  {symbol: 'BTC', text: 'Volume spike detected', detail: '2.1× average', time: '2m'},
  {symbol: 'SOL', text: 'Breakout confirmed', detail: 'Score 88 / 100', time: '8m'},
  {symbol: 'ETH', text: 'Momentum turning positive', detail: 'RSI recovery', time: '14m'},
];

const NotificationsWidget: React.FC<{accent: string}> = ({accent}) => (
  <WidgetFrame
    label="Signal alerts"
    icon={<BellIcon size={20} color={accent} />}
    accent={accent}
    badge={<WidgetBadge accent={accent}>3 NEW</WidgetBadge>}
    style={{top: 360, width: 650}}
  >
    <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
      {notifications.map((notification, index) => (
        <div
          key={notification.symbol}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 13,
            padding: '13px 14px',
            borderRadius: 13,
            background:
              index === 0
                ? `linear-gradient(120deg, ${accent}12, ${THEME.surface}AA)`
                : `${THEME.surface}88`,
            border: `1px solid ${index === 0 ? `${accent}44` : THEME.border}`,
          }}
        >
          <PulseDot color={index === 0 ? accent : THEME.textMuted} size={9} />
          <CoinBadge symbol={notification.symbol} color={accent} size={32} />
          <div style={{flex: 1}}>
            <div
              style={{
                fontFamily: FONT.display,
                fontSize: 18,
                fontWeight: 700,
                color: THEME.text,
              }}
            >
              {notification.text}
            </div>
            <Mono size={12}>
              {notification.symbol} · {notification.detail}
            </Mono>
          </div>
          <Mono size={12}>{notification.time}</Mono>
        </div>
      ))}
    </div>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 16,
      }}
    >
      <Mono size={12}>UNREAD FIRST · MARK AS READ</Mono>
      <Mono color={accent} size={12}>
        SIGNAL ENGINE
      </Mono>
    </div>
  </WidgetFrame>
);

const perfPoints = [18, 26, 22, 34, 30, 44, 39, 52, 47, 61, 57, 72, 66, 80];
const perfWidth = 560;
const perfHeight = 170;
const perfCoords = perfPoints.map((point, index) => {
  const x = (index / (perfPoints.length - 1)) * perfWidth;
  const y = perfHeight - (point / 100) * perfHeight;
  return [x, y];
});
const perfLine = perfCoords
  .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`)
  .join(' ');
const perfArea = `${perfLine} L ${perfWidth} ${perfHeight} L 0 ${perfHeight} Z`;

const PerformanceWidget: React.FC<{accent: string}> = ({accent}) => (
  <WidgetFrame
    label="Performance"
    icon={<GaugeIcon size={20} color={accent} />}
    accent={accent}
    badge={<WidgetBadge accent={accent}>BACKTEST</WidgetBadge>}
    style={{top: 350}}
  >
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 12,
        marginBottom: 20,
      }}
    >
      {(
        [
          {label: 'WIN RATE', value: 62, suffix: '%', color: THEME.positive},
          {
            label: 'AVG RETURN',
            value: 4.8,
            suffix: '%',
            prefix: '+',
            color: THEME.positive,
            decimals: 1,
          },
          {
            label: 'DRAWDOWN',
            value: -8.2,
            suffix: '%',
            color: THEME.negative,
            decimals: 1,
          },
        ] as Array<{
          label: string;
          value: number;
          suffix: string;
          prefix?: string;
          color: string;
          decimals?: number;
        }>
      ).map((metric) => (
        <div
          key={metric.label}
          style={{
            padding: '14px 14px',
            borderRadius: 13,
            background: `${THEME.surface}99`,
            border: `1px solid ${THEME.border}`,
          }}
        >
          <Mono size={11}>{metric.label}</Mono>
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.2,
              color: metric.color,
              marginTop: 4,
            }}
          >
            <AnimatedNumber
              value={metric.value}
              suffix={metric.suffix}
              prefix={metric.prefix ?? ''}
              decimals={metric.decimals ?? 0}
            />
          </div>
        </div>
      ))}
    </div>
    <div style={{position: 'relative'}}>
      <svg
        width="100%"
        height={perfHeight}
        viewBox={`0 0 ${perfWidth} ${perfHeight}`}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((top) => (
          <line
            key={top}
            x1={0}
            y1={(top / 100) * perfHeight}
            x2={perfWidth}
            y2={(top / 100) * perfHeight}
            stroke={THEME.border}
            strokeDasharray="4 8"
          />
        ))}
        <path d={perfArea} fill="url(#perfFill)" />
        <path
          d={perfLine}
          fill="none"
          stroke={accent}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginTop: 10,
      }}
    >
      <Mono size={12}>30D</Mono>
      <Mono size={12}>90D WINDOW</Mono>
    </div>
  </WidgetFrame>
);

const CloseWidget: React.FC<{accent: string; bullets: string[]}> = ({
  accent,
  bullets,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame: frame - 6, fps, config: {damping: 18}});

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        padding: 80,
        opacity: enter,
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: 760,
          height: 760,
          borderRadius: '50%',
          border: `1px solid ${accent}22`,
          background: `radial-gradient(circle, ${accent}12, transparent 65%)`,
          boxShadow: `0 0 120px ${accent}18`,
          transform: `scale(${interpolate(enter, [0, 1], [0.8, 1])})`,
        }}
      />
      <div
        style={{
          position: 'relative',
          fontFamily: FONT.display,
          fontSize: 116,
          fontWeight: 800,
          letterSpacing: -4,
          lineHeight: 1,
          color: THEME.text,
          textShadow: `0 0 60px ${accent}44`,
        }}
      >
        Moneda
      </div>
      <div
        style={{
          position: 'relative',
          fontFamily: FONT.body,
          fontSize: 36,
          color: THEME.textSecondary,
          letterSpacing: 0.2,
        }}
      >
        Explainable crypto intelligence.
      </div>
      <div
        style={{
          position: 'relative',
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          justifyContent: 'center',
          marginTop: 4,
        }}
      >
        {bullets
          .filter(
            (bullet) =>
              !bullet.toLowerCase().includes('probabilities') &&
              !bullet.toLowerCase().includes('ranking'),
          )
          .map((bullet) => (
          <div
            key={bullet}
            style={{
              padding: '9px 16px',
              borderRadius: 999,
              border: `1px solid ${accent}38`,
              background: `${accent}12`,
              fontFamily: FONT.mono,
              fontSize: 15,
              letterSpacing: 1,
              color: THEME.textSecondary,
            }}
          >
            {bullet}
          </div>
        ))}
      </div>
    </div>
  );
};

export const SceneRenderer: React.FC<{scene: Scene}> = ({scene}) => {
  const accent = ACCENT_BY_KIND[scene.kind] ?? THEME.primary;

  if (scene.kind === 'close') {
    return (
      <>
        <Background accent={accent} />
        <TopBar accent={accent} label="MONEDA" />
        <CloseWidget accent={accent} bullets={scene.bullets} />
        <Footer accent={accent} />
      </>
    );
  }

  return (
    <>
      <Background accent={accent} />
      <TopBar accent={accent} label={scene.kind.toUpperCase()} />
      <SceneNumber number={scene.number} accent={accent} />
      <Headline title={scene.title} accent={accent} />
      <BulletList bullets={scene.bullets} accent={accent} />
      {scene.kind === 'intro' && <IntroVisual accent={accent} />}
      {scene.kind === 'overview' && (
        <HeatmapWidget accent={accent} stat={scene.stat} />
      )}
      {scene.kind === 'scanner' && (
        <ScannerWidget accent={accent} stat={scene.stat} />
      )}
      {scene.kind === 'opportunities' && (
        <OpportunitiesWidget accent={accent} stat={scene.stat} />
      )}
      {scene.kind === 'chart' && <ChartWidget accent={accent} />}
      {scene.kind === 'analyst' && (
        <AnalystWidget accent={accent} stat={scene.stat} />
      )}
      {scene.kind === 'trading' && <TradingWidget accent={accent} />}
      {scene.kind === 'notifications' && (
        <NotificationsWidget accent={accent} />
      )}
      {scene.kind === 'performance' && (
        <PerformanceWidget accent={accent} />
      )}
      <Footer accent={accent} />
    </>
  );
};
