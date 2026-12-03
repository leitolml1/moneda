import React from 'react';
import {AbsoluteFill, Sequence, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import type {Scene} from '../content/script';
import {SCENES} from '../content/script';
import {ChapterProgress} from './components/ChapterProgress';
import {SceneFade} from './components/SceneFade';
import {SceneRenderer} from './scenes/SceneRenderer';
import {FPS} from './theme';

export interface VideoProps {
  [key: string]: unknown;
  sceneDurations: number[];
}

export const MonedaVideo: React.FC<VideoProps> = ({sceneDurations}) => {
  let offset = 0;
  const sequences: React.ReactNode[] = [];

  SCENES.forEach((scene: Scene, index) => {
    const duration = sceneDurations[index] ?? 150 * FPS;
    sequences.push(
      <Sequence key={scene.id} from={offset} durationInFrames={duration}>
        <AbsoluteFill>
          <SceneRenderer scene={scene} />
          <SceneFade duration={duration} />
          <Audio src={staticFile(`voiceover/${scene.id}.mp3`)} />
        </AbsoluteFill>
      </Sequence>,
    );
    offset += duration;
  });

  return (
    <AbsoluteFill style={{backgroundColor: '#080B12'}}>
      {sequences}
      <ChapterProgress durations={sceneDurations} />
    </AbsoluteFill>
  );
};
