import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {SCENES, type Scene} from '../content/script';
import {SceneRenderer} from './scenes/SceneRenderer';
import {FPS} from './theme';

const SCENE_IDS = ['scene-01-intro', 'scene-02-overview', 'scene-06-analyst'];
const SCENE_FRAMES = 5 * FPS;

export const ExampleVideo: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: '#080B12'}}>
    {SCENE_IDS.map((id, index) => {
      const scene = SCENES.find((s: Scene) => s.id === id);
      if (!scene) return null;
      return (
        <Sequence key={id} from={index * SCENE_FRAMES} durationInFrames={SCENE_FRAMES}>
          <SceneRenderer scene={scene} />
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
