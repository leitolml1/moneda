import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT} from '../fonts';
import {THEME} from '../theme';
import {AnimatedNumber} from './motion';

interface WidgetFrameProps {
  label: string;
  icon: React.ReactNode;
  accent: string;
  children: React.ReactNode;
  metric?: React.ReactNode;
  badge?: React.ReactNode;
  style?: React.CSSProperties;
}

export const WidgetFrame: React.FC<WidgetFrameProps> = ({
  label,
  icon,
  accent,
  children,
  metric,
  badge,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({
    frame: frame - 10,
    fps,
    config: {damping: 20, stiffness: 110},
  });

  return (
    <div
      style={{
        position: 'absolute',
        right: 110,
        top: 360,
        width: 660,
        padding: 28,
        borderRadius: 22,
        border: `1px solid ${accent}38`,
        background: `linear-gradient(145deg, ${THEME.surfaceElevated}F5, ${THEME.surface}FA)`,
        boxShadow: `0 34px 90px #000A, inset 0 1px 0 #FFFFFF12, 0 0 60px ${accent}0A`,
        overflow: 'hidden',
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px) scale(${interpolate(enter, [0, 1], [0.97, 1])})`,
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 28,
          right: 28,
          height: 1,
          background: `linear-gradient(90deg, transparent, ${accent}88, transparent)`,
        }}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          marginBottom: 22,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: `${accent}16`,
              border: `1px solid ${accent}38`,
            }}
          >
            {icon}
          </div>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: 2.4,
              color: THEME.textMuted,
              textTransform: 'uppercase',
            }}
          >
            {label}
          </span>
        </div>
        {metric ?? badge}
      </div>
      {children}
    </div>
  );
};

export const WidgetMetric: React.FC<{
  value: number;
  label: string;
  accent: string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}> = ({value, label, accent, decimals = 0, prefix = '', suffix = ''}) => (
  <div style={{display: 'flex', alignItems: 'baseline', gap: 8}}>
    <span
      style={{
        fontFamily: FONT.display,
        fontSize: 34,
        fontWeight: 800,
        lineHeight: 1,
        color: accent,
        textShadow: `0 0 28px ${accent}55`,
      }}
    >
      <AnimatedNumber
        value={value}
        decimals={decimals}
        prefix={prefix}
        suffix={suffix}
      />
    </span>
    <span
      style={{
        fontFamily: FONT.mono,
        fontSize: 14,
        letterSpacing: 1.6,
        color: THEME.textMuted,
        textTransform: 'uppercase',
      }}
    >
      {label}
    </span>
  </div>
);

export const WidgetBadge: React.FC<{
  children: React.ReactNode;
  accent: string;
}> = ({children, accent}) => (
  <div
    style={{
      padding: '7px 13px',
      borderRadius: 999,
      background: `${accent}16`,
      border: `1px solid ${accent}48`,
      fontFamily: FONT.mono,
      fontSize: 14,
      fontWeight: 600,
      letterSpacing: 1.4,
      color: accent,
      textTransform: 'uppercase',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </div>
);
