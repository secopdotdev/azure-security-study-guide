// One-off PWA icon generator. Renders the committed brand SVG (public/favicon.svg)
// into the PNG set the manifest references, then writes them to public/. Run only
// when the source mark changes — the PNGs are committed artifacts, NOT regenerated
// on every build (deterministic + reviewable). Usage: `node scripts/gen-icons.mjs`.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const pub = join(process.cwd(), 'public');
const src = readFileSync(join(pub, 'favicon.svg'));

const targets = [
  { name: 'pwa-192x192.png', size: 192, flatten: false },
  { name: 'pwa-512x512.png', size: 512, flatten: false },
  { name: 'apple-touch-icon.png', size: 180, flatten: true }, // iOS wants opaque corners
  { name: 'maskable-512.png', size: 512, flatten: true }, // maskable safe zone → solid bg
];

for (const t of targets) {
  let img = sharp(src).resize(t.size, t.size);
  if (t.flatten) img = img.flatten({ background: '#1f4e8c' });
  await img.png().toFile(join(pub, t.name));
  console.log(`  ✓ ${t.name} (${t.size}px${t.flatten ? ', opaque' : ''})`);
}
