import {readFileSync, writeFileSync, existsSync, renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname, resolve} from 'node:path';
import {parseBuffer} from 'music-metadata';
import {config as loadEnv} from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

loadEnv({path: resolve(root, '.env')});

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? 'pNInz6obpgDQGcFmaJgB';

if (!API_KEY || API_KEY.startsWith('your_')) {
  console.error('ERROR: Set ELEVENLABS_API_KEY in video/.env');
  process.exit(1);
}

const TTS_URL = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`;
const SCENES = JSON.parse(
  readFileSync(resolve(root, 'content/scenes.json'), 'utf8'),
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TARGET_MS = 120000;
const FFMPEG = resolve(
  root,
  'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe',
);

async function getDuration(file) {
  const buf = readFileSync(file);
  const meta = await parseBuffer(buf);
  return Math.round((meta.format.duration ?? 0) * 1000);
}

async function generateVoiceover() {
  const results = [];
  const dir = resolve(root, 'public/voiceover');

  for (let i = 0; i < SCENES.length; i++) {
    const scene = SCENES[i];
    const outFile = resolve(dir, `${scene.id}.mp3`);

    if (existsSync(outFile)) {
      const durationMs = await getDuration(outFile);
      console.log(`[${i + 1}/${SCENES.length}] ${scene.id}: cached (${(durationMs / 1000).toFixed(1)}s)`);
      results.push({id: scene.id, durationMs});
      continue;
    }

    console.log(`[${i + 1}/${SCENES.length}] ${scene.id}: generating...`);
    const response = await fetch(TTS_URL, {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: scene.narration,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.15,
          speaker_boost: true,
        },
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`TTS failed for ${scene.id}: ${response.status} ${body}`);
    }

    const audio = Buffer.from(await response.arrayBuffer());
    writeFileSync(outFile, audio);
    const durationMs = await getDuration(outFile);
    console.log(`  -> ${(durationMs / 1000).toFixed(1)}s`);
    results.push({id: scene.id, durationMs});

    if (i < SCENES.length - 1) await sleep(1500);
  }

  return results;
}

async function main() {
  console.log('=== Moneda video audio generation ===');
  console.log(`Voice: ${VOICE_ID}\n`);

  let scenes = await generateVoiceover();
  let total = scenes.reduce((sum, s) => sum + s.durationMs, 0);

  if (total > TARGET_MS + 2000) {
    const factor = total / TARGET_MS;
    console.log(`\nFitting audio to ${TARGET_MS / 1000}s (atempo=${factor.toFixed(4)})...`);
    const dir = resolve(root, 'public/voiceover');
    for (const scene of scenes) {
      const file = resolve(dir, `${scene.id}.mp3`);
      const tmp = `${file}.tmp.mp3`;
      execFileSync(
        FFMPEG,
        [
          '-y',
          '-i',
          file,
          '-filter:a',
          `atempo=${factor.toFixed(6)}`,
          '-c:a',
          'libmp3lame',
          '-b:a',
          '128k',
          tmp,
        ],
        {stdio: 'ignore'},
      );
      renameSync(tmp, file);
    }
    scenes = [];
    for (const scene of SCENES) {
      const file = resolve(dir, `${scene.id}.mp3`);
      scenes.push({id: scene.id, durationMs: await getDuration(file)});
    }
    total = scenes.reduce((sum, s) => sum + s.durationMs, 0);
  }

  const manifest = {
    scenes,
    musicDurationMs: 0,
  };
  writeFileSync(
    resolve(root, 'public/audio-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );

  console.log(`\nTotal narration: ${(total / 1000).toFixed(1)}s`);
  console.log('Manifest written to public/audio-manifest.json');
  console.log('Run: npm run dev  (Remotion Studio)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
