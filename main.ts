// Bloom & Bramble — make.fun hand-in program (Node 22, standard library only).
// The game is the static site under game/ beside this file: a complete card
// duel that opens in a desktop browser with no network request. This program
// copies game/ and screenshots/ into the output directory (/output in the
// grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with the
// vendored make.fun library, under the scorer's caps.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of
// 256 KiB each, at most 993 entries / 48 MiB under game/, paths ≤ 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps this run's output from you, so make the refusal fully
  // diagnosable here: the library's reason, plus what was actually handed
  // in — screenshot names/sizes against their caps and the game file count —
  // so the fix (shrink a shot, drop a file) is obvious from one local run.
  console.error(`main.ts: no dossier.json written — the entry was refused: ${err.message}`);
  const shotsDir = join(out, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  console.error(
    `  screenshots/ (${shots.length} of max ${caps.screenshots.max}, each ≤ ${caps.screenshots.max_bytes} bytes): ` +
      (shots.map((n) => `${n} ${statSync(join(shotsDir, n)).size}B`).join(', ') || 'none'),
  );
  const countEntries = (dir: string): number =>
    readdirSync(dir, { withFileTypes: true }).reduce(
      (sum, e) => sum + 1 + (e.isDirectory() ? countEntries(join(dir, e.name)) : 0),
      0,
    );
  console.error(
    `  game/ holds ${countEntries(join(out, 'game'))} files and directories (max ${caps.game_max_files})`,
  );
  process.exitCode = 1;
}
