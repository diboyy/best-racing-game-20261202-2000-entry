// Ember Ridge Rally — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the kit's buildDossier.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier text; the rest
// refuse an entry the scorer would refuse anyway, so a local run fails
// here first, with a readable message, instead of at grading time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// A quick preflight, so a missing folder is a plain sentence, not a stack.
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) {
  fail('game/index.html is missing — the page a browser opens.');
}
if (!existsSync(shotsDir)) fail('screenshots/ is missing — it holds the game screenshots.');
const shots = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.'))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  fail(`screenshots/ holds ${shots.length} images (needs 3 or 4).`);
}
for (const name of shots) {
  const path = join(shotsDir, name);
  const bytes = statSync(path).size;
  if (bytes > 262144) fail(`screenshots/${name} is ${bytes} bytes (max 262144).`);
  // The scorer reads magic bytes, not extensions: a JPEG starts FF D8 FF,
  // a PNG starts with the 8-byte PNG signature.
  const head = readFileSync(path).subarray(0, 8);
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng =
    head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 &&
    head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a;
  if (!isJpeg && !isPng) fail(`screenshots/${name} is neither a JPEG nor a PNG.`);
}
const indexBytes = statSync(join(gameDir, 'index.html')).size;
if (indexBytes > 1048576) fail(`game/index.html is ${indexBytes} bytes (max 1048576).`);

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written: ${err.message}`);
  }
  throw err;
}

const dossierBytes = statSync(join(out, 'dossier.json')).size;
console.log(
  `main.ts: wrote ${shots.length} screenshots and dossier.json (${dossierBytes} bytes) to ${out}`,
);
