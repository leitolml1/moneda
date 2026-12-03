import {loadFont as loadDisplay} from '@remotion/google-fonts/RedHatDisplay';
import {loadFont as loadBody} from '@remotion/google-fonts/Commissioner';
import {loadFont as loadMono} from '@remotion/google-fonts/SourceCodePro';

const display = loadDisplay('normal', {
  weights: ['500', '600', '700', '800', '900'],
  subsets: ['latin'],
});

const body = loadBody('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
});

const mono = loadMono('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
});

export const FONT = {
  display: display.fontFamily,
  body: body.fontFamily,
  mono: mono.fontFamily,
} as const;
