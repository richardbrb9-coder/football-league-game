// Turns a folder of original logos (named by club or league id, SVG or PNG) into the small WebP files the game uses.
// Usage: node scripts/badges.mjs <folder>   League logos are named L-<id>, such as L-esp-1 or L-cl.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const from = process.argv[2];
mkdirSync('src/assets/leagues', { recursive: true });
for (const name of readdirSync(from)) {
  if (name === 'tmp') continue;
  const file = readFileSync(`${from}/${name}`);
  const league = name.startsWith('L-');
  const side = league ? 224 : 176;
  try {
    let image = sharp(file);
    const meta = await image.metadata();
    // Draw vector logos large enough before shrinking them.
    if (meta.format === 'svg') image = sharp(file, { density: Math.min(2400, Math.max(20, (72 * side * 2) / Math.max(meta.width, meta.height))), limitInputPixels: false });
    const art = await image.png().toBuffer();
    const out = await sharp(await sharp(art).trim().toBuffer())
      .resize(side, side, { fit: 'contain', background: '#0000' }).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
    writeFileSync(`src/assets/${league ? `leagues/${name.slice(2)}` : `badges/${name}`}.webp`, out);
  } catch (e) { console.log('could not convert', name, e.message); }
}
