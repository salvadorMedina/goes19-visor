export const BASE_FPS = 3;
export const SPEEDS = [1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

export function frameIntervalMs(speed: number): number {
  return 1000 / (BASE_FPS * speed);
}

export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  const rounded = Number.isFinite(index) ? Math.round(index) : 0;
  return Math.min(length - 1, Math.max(0, rounded));
}

export function nextIndex(index: number, length: number, loop = true): number {
  if (length <= 0) return 0;
  const current = clampIndex(index, length);
  if (current + 1 < length) return current + 1;
  return loop ? 0 : length - 1;
}

export function prevIndex(index: number, length: number, loop = true): number {
  if (length <= 0) return 0;
  const current = clampIndex(index, length);
  if (current - 1 >= 0) return current - 1;
  return loop ? length - 1 : 0;
}
