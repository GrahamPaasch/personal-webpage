// Bundles public/patternpals/excerpts into ~2 MB packs so "Save for offline" needs
// a few dozen requests instead of ~1000 (which can trip the host's bot protection).
// Runs before every build; output is git-ignored. Usage: node pack_diagrams.mjs [outDir]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/patternpals');
const outDir = path.resolve(process.argv[2] ?? path.join(publicDir, 'packs'));
const PACK_BYTES = 2_000_000;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const packs = [];
let chunks = [];
let images = [];
let size = 0;
const flush = () => {
  if (!chunks.length) return;
  const data = Buffer.concat(chunks);
  const file = `${createHash('sha256').update(data).digest('hex').slice(0, 16)}.bin`;
  writeFileSync(path.join(outDir, file), data);
  packs.push({ file: `/patternpals/packs/${file}`, images });
  chunks = [];
  images = [];
  size = 0;
};
for (const name of readdirSync(path.join(publicDir, 'excerpts')).filter((n) => n.endsWith('.webp')).sort()) {
  const data = readFileSync(path.join(publicDir, 'excerpts', name));
  if (size + data.length > PACK_BYTES) flush();
  chunks.push(data);
  images.push([`/patternpals/excerpts/${name}`, data.length]);
  size += data.length;
}
flush();
writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(packs));
console.log(`patternpals: ${packs.reduce((n, p) => n + p.images.length, 0)} diagrams in ${packs.length} packs`);
