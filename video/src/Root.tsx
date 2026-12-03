import React from 'react';
import {Composition, CalculateMetadataFunction} from 'remotion';
import {MonedaVideo, type VideoProps} from './Video';
import {ExampleVideo} from './ExampleVideo';
import {PreviewVideo} from './PreviewVideo';
import manifest from '../public/audio-manifest.json';
import {FPS, HEIGHT, WIDTH} from './theme';

const TARGET_SECONDS = 120;
const TARGET_FRAMES = TARGET_SECONDS * FPS;

const audioFrames: number[] = manifest.scenes.map((scene) =>
  Math.ceil((scene.durationMs / 1000) * FPS),
);

const audioTotal = audioFrames.reduce((sum, frames) => sum + frames, 0);
const overflow = Math.max(0, audioTotal - TARGET_FRAMES);
const trimmedFrames: number[] = [];
let trimmedTotal = 0;
for (const frames of audioFrames) {
  const keep = Math.max(1, frames - Math.floor(overflow / audioFrames.length));
  trimmedFrames.push(keep);
  trimmedTotal += keep;
}
const finalOverflow = Math.max(0, trimmedTotal - TARGET_FRAMES);
const paddingTotal = Math.max(0, TARGET_FRAMES - trimmedTotal);
const basePadding = Math.floor(paddingTotal / trimmedFrames.length);
const remainder = paddingTotal - basePadding * trimmedFrames.length;

export const sceneDurations: number[] = trimmedFrames.map(
  (frames, index) =>
    frames +
    basePadding +
    (index === trimmedFrames.length - 1 ? remainder - finalOverflow : 0),
);

const totalFrames = sceneDurations.reduce((sum, frames) => sum + frames, 0);

export const calculateMetadata: CalculateMetadataFunction<VideoProps> = async () => ({
  durationInFrames: totalFrames,
  props: {sceneDurations},
});

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="MonedaVideo"
      component={MonedaVideo}
      calculateMetadata={calculateMetadata}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{sceneDurations}}
    />
    <Composition
      id="ExampleVideo"
      component={ExampleVideo}
      durationInFrames={15 * FPS}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
    <Composition
      id="MonedaPreview"
      component={PreviewVideo}
      durationInFrames={totalFrames}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{sceneDurations}}
    />
  </>
);
