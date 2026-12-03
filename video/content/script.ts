import scenesData from './scenes.json';

export type SceneKind =
  | 'intro'
  | 'overview'
  | 'scanner'
  | 'opportunities'
  | 'chart'
  | 'analyst'
  | 'trading'
  | 'notifications'
  | 'performance'
  | 'close';

export interface Scene {
  id: string;
  number: string;
  kind: SceneKind;
  title: string;
  narration: string;
  bullets: string[];
  stat?: { value: string; label: string };
}

export const SCENES: Scene[] = scenesData as Scene[];

export const MUSIC_PROMPT =
  'Minimal, modern tech explainer background track. Soft sustained synth pads, a gentle pulsing arpeggio, subtle electronic percussion, warm and confident mood, no vocals, no lyrics, instrumental only, loopable, roughly 100 BPM, clean and unobtrusive under narration.';

export const MUSIC_LENGTH_MS = 120000;
