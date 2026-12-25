import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFile(path.join(root, rel));
const svgIcon = await read('public/icons/icon.svg');
const svgBg = await read('assets/icon-background.svg');
const svgFg = await read('assets/icon-foreground.svg');

async function pngFromSvg(svg, size, outRel) {
  const out = path.join(root, outRel);
  await mkdir(path.dirname(out), { recursive: true });
  await sharp(svg, { density: Math.max(96, Math.ceil((72 * size) / 1024) + 96) })
    .resize(size, size)
    .png()
    .toFile(out);
  console.log(`generated ${outRel} (${size})`);
}

await pngFromSvg(svgIcon, 192, 'public/icons/icon-192.png');
await pngFromSvg(svgIcon, 512, 'public/icons/icon-512.png');
await pngFromSvg(svgIcon, 180, 'public/icons/apple-touch-icon.png');
await pngFromSvg(svgIcon, 1024, 'assets/icon-only.png');
await pngFromSvg(svgFg, 1024, 'assets/icon-foreground.png');
await pngFromSvg(svgBg, 1024, 'assets/icon-background.png');

// Splash cuadrado 2732: fondo espacial con el icono centrado.
const canvas = sharp({
  create: { width: 2732, height: 2732, channels: 4, background: { r: 6, g: 22, b: 50, alpha: 1 } },
});
const icon = await sharp(svgIcon, { density: 300 }).resize(900, 900).png().toBuffer();
const splashOut = path.join(root, 'assets/splash.png');
await canvas
  .composite([{ input: icon, top: Math.round((2732 - 900) / 2), left: Math.round((2732 - 900) / 2) }])
  .png()
  .toFile(splashOut);
console.log('generated assets/splash.png (2732)');

// Icono maskable PWA: fondo a sangre + contenido seguro.
const maskableOut = path.join(root, 'public/icons/icon-maskable-512.png');
const maskBg = await sharp(svgBg, { density: 120 }).resize(512, 512).png().toBuffer();
const maskFg = await sharp(svgFg, { density: 120 }).resize(512, 512).png().toBuffer();
await sharp(maskBg).composite([{ input: maskFg }]).png().toFile(maskableOut);
console.log('generated public/icons/icon-maskable-512.png (512)');
