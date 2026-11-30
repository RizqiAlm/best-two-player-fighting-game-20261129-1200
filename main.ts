// Ember Clash — the entry program (Node 22, standard library only). It hands
// the game in: it copies game/ and screenshots/ from beside this file to the
// output directory and writes dossier.json there with the kit's vendored
// library, so the judge reads exactly what the gate rebuilds. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// Start from an empty output directory so a stale file can never leak in.
// The grader mounts /output itself (owned by root): never remove, rename or
// chmod the directory itself — only the entries inside it.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: the dossier text budget, the screenshot
// limits, and the game tree limits. Anything over them is refused here
// first, with the library's own error, before it ever reaches the gate.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

// A short report on stdout: what went in, so a human can see it at a glance.
console.log(`Ember Clash handed in: game/ + screenshots/ + dossier.json (${dossier.length} bytes) in ${outDir}`);
