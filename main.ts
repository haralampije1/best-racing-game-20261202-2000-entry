// Velocity Racing Game entry point - copies game/ and screenshots/ to output and builds dossier
import { mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './game/vendor/makefun-game.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

async function main() {
  // Copy game directory
  const gameSrc = join(I, 'game');
  const gameDst = join(O, 'game');
  copyDir(gameSrc, gameDst);
  
  // Copy screenshots
  const shotsSrc = join(I, 'screenshots');
  const shotsDst = join(O, 'screenshots');
  copyDir(shotsSrc, shotsDst);
  
  // Build dossier
  const dossier = buildDossier(gameDst, shotsDst);
  writeFileSync(join(O, 'dossier.json'), dossier);
}

function copyDir(src: string, dst: string) {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name);
    const dstPath = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      copyFileSync(srcPath, dstPath);
    }
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
