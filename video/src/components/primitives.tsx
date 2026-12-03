import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {FONT} from '../fonts';
import {THEME} from '../theme';
import {AccentSweep, Grain, Vignette} from './effects';

export const Wordmark: React.FC<{ accent?: string; size?: number }> = ({
  accent = THEME.primary,
  size = 34,
}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        background: `linear-gradient(135deg, ${accent}, ${THEME.ai})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: size * 0.55,
        color: '#fff',
        boxShadow: `0 0 30px ${accent}55`,
      }}
    >
      C
    </div>
    <span
      style={{
        fontFamily: FONT.display,
        fontWeight: 700,
        fontSize: size * 0.62,
        letterSpacing: 6,
        color: THEME.text,
      }}
    >
      MONEDA
    </span>
  </div>
);

export const Background: React.FC<{ accent: string }> = ({accent}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = frame / durationInFrames;

  const glowX = interpolate(progress, [0, 1], [1300, 900]);
  const glowOpacity = interpolate(
    Math.sin(progress * Math.PI * 2),
    [-1, 1],
    [0.12, 0.26],
  );

  return (
    <AbsoluteFill style={{backgroundColor: THEME.canvas}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${THEME.border}22 1px, transparent 1px), linear-gradient(90deg, ${THEME.border}22 1px, transparent 1px)`,
          backgroundSize: '80px 80px',
          maskImage:
            'radial-gradient(ellipse at center, black 20%, transparent 85%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          borderRadius: '50%',
          right: -200,
          top: -300,
          left: glowX,
          background: `radial-gradient(circle, ${accent} 0%, transparent 65%)`,
          opacity: glowOpacity,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 800,
          height: 800,
          borderRadius: '50%',
          left: -250,
          bottom: -350,
          background: `radial-gradient(circle, ${THEME.ai} 0%, transparent 65%)`,
          opacity: 0.12,
        }}
      />
      <AccentSweep accent={accent} />
      <Vignette />
      <Grain />
    </AbsoluteFill>
  );
};

export const TopBar: React.FC<{ accent: string; label: string }> = ({
  accent,
  label,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}});

  return (
    <div
      style={{
        position: 'absolute',
        top: 56,
        left: 96,
        right: 96,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [-20, 0])}px)`,
      }}
    >
      <Wordmark accent={accent} size={36} />
      <div
        style={{
          fontFamily: FONT.mono,
          fontSize: 20,
          letterSpacing: 3,
          color: THEME.textMuted,
          textTransform: 'uppercase',
        }}
      >
        Hackathon Demo · {label}
      </div>
    </div>
  );
};

export const SceneNumber: React.FC<{ number: string; accent: string }> = ({
  number,
  accent,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const scale = spring({frame, fps, config: {damping: 18, stiffness: 120}});

  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        top: 190,
        width: 92,
        height: 92,
        borderRadius: 18,
        border: `2px solid ${accent}`,
        background: `${accent}18`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT.mono,
        fontWeight: 700,
        fontSize: 38,
        color: accent,
        transform: `scale(${interpolate(scale, [0, 1], [0.6, 1])})`,
        boxShadow: `0 0 40px ${accent}33`,
      }}
    >
      {number}
    </div>
  );
};

export const Headline: React.FC<{ title: string; accent: string }> = ({
  title,
  accent,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rise = spring({frame: frame - 4, fps, config: {damping: 200}});

  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        right: 820,
        top: 320,
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: 72,
        lineHeight: 1.1,
        letterSpacing: -1.5,
        color: THEME.text,
        opacity: rise,
        transform: `translateY(${interpolate(rise, [0, 1], [40, 0])}px)`,
      }}
    >
      {title.split(' ').reduce<React.ReactNode[]>((acc, word, i) => {
        acc.push(
          <span key={i} style={{color: i === 0 ? accent : THEME.text}}>
            {word}
          </span>,
        );
        acc.push(' ');
        return acc;
      }, [])}
    </div>
  );
};

export const BulletList: React.FC<{
  bullets: string[];
  accent: string;
  startFrame?: number;
}> = ({bullets, accent, startFrame = 16}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <div
      style={{
        position: 'absolute',
        left: 100,
        top: 520,
        display: 'flex',
        flexDirection: 'column',
        gap: 22,
      }}
    >
      {bullets.map((bullet, i) => {
        const s = spring({
          frame: frame - startFrame - i * 7,
          fps,
          config: {damping: 200},
        });
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              opacity: s,
              transform: `translateX(${interpolate(s, [0, 1], [-30, 0])}px)`,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                background: `${accent}16`,
                border: `1px solid ${accent}48`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 18px ${accent}20`,
              }}
            >
              <span
                style={{
                  fontFamily: FONT.mono,
                  fontSize: 12,
                  fontWeight: 600,
                  color: accent,
                }}
              >
                {String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <span
              style={{
                fontFamily: FONT.body,
                fontSize: 34,
                color: THEME.textSecondary,
                letterSpacing: 0.3,
                maxWidth: 900,
              }}
            >
              {bullet}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const StatCard: React.FC<{
  value: string;
  label: string;
  accent: string;
}> = ({value, label, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 10, fps, config: {damping: 16}});

  return (
    <div
      style={{
        position: 'absolute',
        right: 110,
        top: 135,
        width: 260,
        height: 200,
        borderRadius: 18,
        border: `1px solid ${THEME.border}`,
        background: `linear-gradient(145deg, ${THEME.surfaceElevated}, ${THEME.surface})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        transform: `scale(${interpolate(s, [0, 1], [0.7, 1])}) rotate(${interpolate(s, [0, 1], [-4, 0])}deg)`,
        opacity: s,
        boxShadow: `0 30px 80px #0008, inset 0 0 60px ${accent}12`,
      }}
    >
      <div
        style={{
          fontFamily: FONT.display,
          fontWeight: 800,
            fontSize: 92,
            lineHeight: 1,
            color: accent,
          textShadow: `0 0 50px ${accent}66`,
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontFamily: FONT.mono,
          fontSize: 22,
          letterSpacing: 4,
          color: THEME.textMuted,
          textTransform: 'uppercase',
        }}
      >
        {label}
      </div>
    </div>
  );
};

export const Footer: React.FC<{ accent: string }> = ({accent}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = interpolate(frame, [0, durationInFrames], [0, 1]);

  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        right: 96,
        bottom: 56,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div
        style={{
          height: 3,
          background: THEME.border,
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progress * 100}%`,
            background: `linear-gradient(90deg, ${THEME.primary}, ${accent})`,
          }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: FONT.mono,
          fontSize: 17,
          color: THEME.textMuted,
        }}
      >
        <span>Scores are rankings, not probabilities of profit.</span>
        <span>CoinMarketCap · Groq</span>
      </div>
    </div>
  );
};

export const SceneShell: React.FC<{
  accent: string;
  label: string;
  children: React.ReactNode;
}> = ({accent, label, children}) => (
  <AbsoluteFill>
    <Background accent={accent} />
    <TopBar accent={accent} label={label} />
    {children}
    <Footer accent={accent} />
  </AbsoluteFill>
);
