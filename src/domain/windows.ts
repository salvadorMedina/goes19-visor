import type { Product } from './products';
import { SLOT_MS, floorTo10Utc } from './time';

export const BASE_URL = 'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D';

export type Mode = '3h' | '24h';

export const SLOT_COUNTS: Record<Mode, number> = {
  '3h': 18,
  '24h': 144,
};

/**
 * Slots UTC ascendentes de la ventana semiabierta (fin - ventana, fin],
 * donde `fin` es `endUtcMs` redondeado hacia abajo a 10 minutos.
 */
export function slotsForWindow(endUtcMs: number, mode: Mode): number[] {
  const end = floorTo10Utc(endUtcMs);
  const count = SLOT_COUNTS[mode];
  const slots: number[] = [];
  for (let i = count - 1; i >= 0; i--) {
    slots.push(end - i * SLOT_MS);
  }
  return slots;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** El nombre del archivo usa la fecha/hora UTC del slot. */
export function buildFrameUrl(product: Product, slotUtcMs: number): string {
  const d = new Date(slotUtcMs);
  const stamp =
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}`;
  return `${BASE_URL}/${product.folder}/${product.prefix}${stamp}.jpg`;
}
