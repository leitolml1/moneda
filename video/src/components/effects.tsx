import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

const grainSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.92" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.55"/></svg>`;

const grainUrl = `url("data:image/svg+xml,${encodeURIComponent(grainSvg)}")`;

export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames);
  const x = interpolate(progress, [0, 1], [0, 37]);
  const y = interpolate(progress, [0, 1], [0, 23]);

  return (
    <AbsoluteFill
      style={{
        backgroundImage: grainUrl,
        backgroundSize: '240px 240px',
        backgroundPosition: `${x}px ${y}px`,
        opacity: 0.045,
        mixBlendMode: 'overlay',
        pointerEvents: 'none',
      }}
    />
  );
};

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.52) 100%)',
      pointerEvents: 'none',
    }}
  />
);

export const AccentSweep: React.FC<{accent: string}> = ({accent}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const x = interpolate(
    frame,
    [0, Math.max(1, durationInFrames)],
    [-300, 2220],
  );

  return (
    <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          top: -120,
          left: x,
          width: 260,
          height: 1320,
          transform: 'rotate(14deg)',
          background: `linear-gradient(90deg, transparent, ${accent}12, transparent)`,
        }}
      />
    </AbsoluteFill>
  );
};
