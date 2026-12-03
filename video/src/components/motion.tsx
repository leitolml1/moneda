import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';

export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  style?: React.CSSProperties;
}> = ({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 36,
  style,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const eased = 1 - Math.pow(1 - progress, 3);
  const current = value * eased;

  return (
    <span style={style}>
      {prefix}
      {current.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
};

export const useFloat = (amplitude = 6, speed = 45, phase = 0) => {
  const frame = useCurrentFrame();
  return Math.sin(frame / speed + phase) * amplitude;
};

export const PulseDot: React.FC<{color: string; size?: number}> = ({
  color,
  size = 10,
}) => {
  const frame = useCurrentFrame();
  const pulse = Math.sin(frame / 8);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        opacity: 0.7 + pulse * 0.3,
        transform: `scale(${1 + pulse * 0.14})`,
        boxShadow: `0 0 ${14 + pulse * 6}px ${color}`,
      }}
    />
  );
};

export const ScanLine: React.FC<{accent: string}> = ({accent}) => {
  const frame = useCurrentFrame();
  const top = (frame * 1.25) % 100;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: `${top}%`,
        height: 2,
        background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
        boxShadow: `0 0 18px ${accent}`,
        opacity: 0.35,
        pointerEvents: 'none',
      }}
    />
  );
};

export const TypingDots: React.FC<{accent: string}> = ({accent}) => {
  const frame = useCurrentFrame();
  return (
    <span style={{display: 'inline-flex', alignItems: 'center', gap: 4}}>
      {[0, 1, 2].map((index) => {
        const wave = Math.max(0, Math.sin(frame / 6 - index * 0.8));
        return (
          <span
            key={index}
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: accent,
              opacity: 0.3 + wave * 0.7,
              transform: `translateY(${-wave * 2}px)`,
            }}
          />
        );
      })}
    </span>
  );
};
