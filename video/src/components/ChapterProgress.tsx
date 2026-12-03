import React from 'react';
import {useCurrentFrame} from 'remotion';
import {SCENES} from '../../content/script';
import {ACCENT_BY_KIND, THEME} from '../theme';

export const ChapterProgress: React.FC<{durations: number[]}> = ({
  durations,
}) => {
  const frame = useCurrentFrame();
  let active = 0;
  let offset = 0;

  for (let index = 0; index < durations.length; index++) {
    if (frame >= offset) {
      active = index;
    }
    offset += durations[index];
  }

  const accent =
    ACCENT_BY_KIND[SCENES[active]?.kind ?? 'intro'] ?? THEME.primary;

  return (
    <div
      style={{
        position: 'absolute',
        top: 64,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        zIndex: 50,
        pointerEvents: 'none',
      }}
    >
      {durations.map((_, index) => (
        <div
          key={index}
          style={{
            width: index === active ? 24 : 6,
            height: 6,
            borderRadius: 3,
            background: index === active ? accent : THEME.border,
            opacity: index === active ? 1 : 0.72,
            boxShadow:
              index === active ? `0 0 14px ${accent}AA` : 'none',
          }}
        />
      ))}
    </div>
  );
};
