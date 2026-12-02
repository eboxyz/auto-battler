/**
 * Turns art/source/** into game-ready files in public/art/** and writes
 * src/generated/art-manifest.json so the game knows which art exists.
 *
 *   npm run art
 *
 * Source files are named by game id (art/source/<category>/<id>.png). Anything missing
 * stays a placeholder in game. Adapted from Taipei 2004's pipeline (see art/PROVENANCE.md).
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'art/source');
const OUT = path.join(ROOT, 'public/art');
const MANIFEST = path.join(ROOT, 'src/generated/art-manifest.json');

/** How each category is cropped and sized. */
const RULES = {
  // 2:3 portrait → 3:4 card, top-aligned so heads are never cut.
  characters: { width: 600, height: 800, position: 'top' },
  // 3:2 scene → 2.4:1 banner strip from the middle.
  areas: { width: 1200, height: 500, position: 'centre' },
  // Full-height portrait backgrounds for shop and encounter screens.
  scenes: { width: 900, height: 1600, position: 'top' },
  crests: { width: 512, height: 512, fit: 'contain' },
  // Equipment and team-modifier icons: trim the empty margin so each fills its box.
  items: { width: 256, height: 256, fit: 'inside', trim: true },
  mods: { width: 256, height: 256, fit: 'inside', trim: true },
  // Map symbols and battle sprites retain their native pixel grids.
  nodes: { pixelSize: 16 },
  // 64×64 battle sprites facing south-east: copied as-is so pixels stay crisp.
  sprites: { pixelSize: 64 },
};

// The route is aligned to the map artwork, so keep its original framing.
const MAP_SCENE = { width: 1122, height: 1402, fit: 'inside' };

async function listPngs(dir) {
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.png'));
}

const manifest = {};
const warnings = [];
let count = 0;

for (const [category, categoryRule] of Object.entries(RULES)) {
  const files = await listPngs(path.join(SRC, category));
  manifest[category] = [];
  if (files.length === 0) continue;
  await mkdir(path.join(OUT, category), { recursive: true });
  for (const file of files) {
    const id = path.basename(file, '.png');
    const input = path.join(SRC, category, file);
    const rule = category === 'scenes' && id.startsWith('map_') ? MAP_SCENE : categoryRule;
    if (rule.pixelSize) {
      const { width, height } = await sharp(input).metadata();
      if (width !== rule.pixelSize || height !== rule.pixelSize) warnings.push(`${category}/${file} is ${width}×${height}, expected ${rule.pixelSize}×${rule.pixelSize}`);
      await sharp(input).png().toFile(path.join(OUT, category, `${id}.png`));
    } else {
      await (rule.trim ? sharp(input).trim() : sharp(input))
        .resize(rule.width, rule.height, {
          fit: rule.fit ?? 'cover',
          position: rule.position ?? 'centre',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .webp({ quality: 82, alphaQuality: 90 })
        .toFile(path.join(OUT, category, `${id}.webp`));
    }
    manifest[category].push(id);
    count += 1;
  }
  manifest[category].sort();
}

// Battle backdrops: each district's 3:2 scene cropped to 5:4 around the middle, shrunk to 130×104
// and cut to 32 colours, so it reads as pixel art when the stage draws it back up with hard pixels.
const banners = await listPngs(path.join(SRC, 'areas'));
manifest.areas_px = [];
if (banners.length > 0) {
  await mkdir(path.join(OUT, 'areas_px'), { recursive: true });
  for (const file of banners) {
    const id = path.basename(file, '.png');
    await sharp(path.join(SRC, 'areas', file))
      .resize(130, 104, { fit: 'cover', position: 'centre' })
      .png({ palette: true, colors: 32, dither: 0 })
      .toFile(path.join(OUT, 'areas_px', `${id}.png`));
    manifest.areas_px.push(id);
    count += 1;
  }
  manifest.areas_px.sort();
}

await mkdir(path.dirname(MANIFEST), { recursive: true });
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Processed ${count} images.`);
for (const [k, v] of Object.entries(manifest)) console.log(`  ${k.padEnd(10)} ${v.length ? v.join(', ') : '—'}`);
for (const w of warnings) console.warn(`  warning: ${w}`);
