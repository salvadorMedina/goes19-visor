import type { Product } from './products';
import { SLOT_MS, floorTo10Utc } from './time';

/** Imágenes GOES-19 Canal 13 del Perú generadas por el sistema propio (Cloudflare Worker). */
export const BASE_URL = 'https://goes19-peru.salvadormedina.workers.dev';

export type Mode = '3h' | '24h';

/** Paso entre frames: 10 min en 3 h; 20 min en 24 h (72 frames). */
export const SLOT_STEPS_MS: Record<Mode, number> = {
  '3h': SLOT_MS,
  '24h': 2 * SLOT_MS,
};

export const SLOT_COUNTS: Record<Mode, number> = {
  '3h': 18,
  '24h': 72,
};

/**
 * Slots UTC ascendentes de la ventana semiabierta (fin - ventana, fin],
 * donde `fin` es `endUtcMs` redondeado hacia abajo a 10 minutos.
 * En 3 h el paso es de 10 min; en 24 h es de 20 min, anclado al fin.
 */
export function slotsForWindow(endUtcMs: number, mode: Mode): number[] {
  const end = floorTo10Utc(endUtcMs);
  const step = SLOT_STEPS_MS[mode];
  const count = SLOT_COUNTS[mode];
  const slots: number[] = [];
  for (let i = count - 1; i >= 0; i--) {
    slots.push(end - i * step);
  }
  return slots;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** El nombre del archivo usa la fecha/hora UTC del slot: /PerC13CP{YYYYMMDDHHmm}.jpg */
export function buildFrameUrl(product: Product, slotUtcMs: number): string {
  const d = new Date(slotUtcMs);
  const stamp =
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}`;
  return `${BASE_URL}/${product.prefix}${stamp}.jpg`;
}
