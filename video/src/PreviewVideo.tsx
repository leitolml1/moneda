import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {SCENES, type Scene} from '../content/script';
import {ChapterProgress} from './components/ChapterProgress';
import {SceneFade} from './components/SceneFade';
import {SceneRenderer} from './scenes/SceneRenderer';

export interface PreviewProps {
  [key: string]: unknown;
  sceneDurations: number[];
}

export const PreviewVideo: React.FC<PreviewProps> = ({sceneDurations}) => {
  let offset = 0;
  return (
    <AbsoluteFill style={{backgroundColor: '#080B12'}}>
      {SCENES.map((scene: Scene, index) => {
        const duration = sceneDurations[index] ?? 120;
        const from = offset;
        offset += duration;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={duration}>
            <SceneRenderer scene={scene} />
            <SceneFade duration={duration} />
          </Sequence>
        );
      })}
      <ChapterProgress durations={sceneDurations} />
    </AbsoluteFill>
  );
};
