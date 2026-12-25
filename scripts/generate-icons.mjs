import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(path.join(root, 'public/icons/icon.svg'));

const targets = [
  ['public/icons/icon-192.png', 192],
  ['public/icons/icon-512.png', 512],
  ['public/icons/apple-touch-icon.png', 180],
  ['assets/icon-only.png', 1024],
  ['assets/icon-foreground.png', 1024],
  ['assets/splash.png', 2732],
];

for (const [file, size] of targets) {
  const out = path.join(root, file);
  await mkdir(path.dirname(out), { recursive: true });
  await sharp(svg, { density: Math.max(96, Math.ceil((72 * size) / 1024) + 96) })
    .resize(size, size)
    .png()
    .toFile(out);
  console.log(`generated ${file} (${size})`);
}

const bg = path.join(root, 'assets/icon-background.png');
await mkdir(path.dirname(bg), { recursive: true });
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 6, g: 22, b: 50, alpha: 1 } },
})
  .png()
  .toFile(bg);
console.log('generated assets/icon-background.png');
