import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {THEME} from '../theme';

export const SceneFade: React.FC<{duration: number}> = ({duration}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 5], [1, 0], {
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [duration - 5, duration - 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.canvas,
        opacity: Math.max(fadeIn, fadeOut),
        pointerEvents: 'none',
      }}
    />
  );
};
