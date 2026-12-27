// Genera la imagen anotada de ayuda a partir de un frame real de SENAMHI (GOES-19 Perú, Canal 13).
// Uso: node scripts/generate-help-image.mjs
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceUrl =
  'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/Per/PerC13CP202612251320.jpg';

const response = await fetch(sourceUrl);
if (!response.ok) throw new Error(`No se pudo descargar el frame: HTTP ${response.status}`);
const source = Buffer.from(await response.arrayBuffer());

const width = 1000;
const height = 820;
const frame = await sharp(source).resize(width, height, { fit: 'cover' }).toBuffer();

const box = (x, y, w, h, title, subtitle) => `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="rgba(8,14,28,0.88)" stroke="rgba(103,232,255,0.6)" stroke-width="2.5" />
    <text x="${x + 22}" y="${y + 46}" font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="700" fill="#ffffff">${title}</text>
    <text x="${x + 22}" y="${y + 86}" font-family="Arial, Helvetica, sans-serif" font-size="29" font-weight="500" fill="#cfe9ff">${subtitle}</text>
  </g>`;

const arrow = (x1, y1, x2, y2) => {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 18;
  const a1 = angle + Math.PI - 0.42;
  const a2 = angle + Math.PI + 0.42;
  const p1x = x2 + head * Math.cos(a1);
  const p1y = y2 + head * Math.sin(a1);
  const p2x = x2 + head * Math.cos(a2);
  const p2y = y2 + head * Math.sin(a2);
  return `
  <g stroke="#67e8ff" stroke-width="7" stroke-linecap="round" fill="none">
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />
    <polygon points="${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}" fill="#67e8ff" stroke="none" />
  </g>`;
};

const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${box(20, 222, 474, 106, 'Cimas muy frías', 'nubes altas: posible lluvia')}
  ${arrow(352, 222, 330, 176)}
  ${box(20, 636, 492, 106, 'Escala en °C', 'más frío hacia la izquierda')}
  ${arrow(266, 742, 266, 774)}
  ${box(556, 636, 424, 106, 'Grises', 'superficie o nubes bajas')}
  ${arrow(768, 636, 760, 568)}
</svg>`;

const out = path.join(root, 'public/help/canal13-ejemplo.webp');
await mkdir(path.dirname(out), { recursive: true });
const info = await sharp(frame)
  .composite([{ input: Buffer.from(overlaySvg) }])
  .webp({ quality: 82, effort: 6 })
  .toFile(out);
console.log(`generated public/help/canal13-ejemplo.webp ${width}x${height} (${info.size} bytes)`);
