import { describe, expect, it } from 'vitest';
import { clampIndex, frameIntervalMs, nextIndex, prevIndex } from './player';

describe('player (lógica pura)', () => {
  it('avanza y retrocede con loop', () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(2, 3)).toBe(0);
    expect(prevIndex(0, 3)).toBe(2);
    expect(prevIndex(1, 3)).toBe(0);
  });

  it('sin loop se detiene en los extremos', () => {
    expect(nextIndex(2, 3, false)).toBe(2);
    expect(prevIndex(0, 3, false)).toBe(0);
  });

  it('clampea índices y maneja longitud 0', () => {
    expect(clampIndex(-5, 3)).toBe(0);
    expect(clampIndex(8, 3)).toBe(2);
    expect(clampIndex(1.6, 3)).toBe(2);
    expect(clampIndex(2, 0)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
    expect(prevIndex(0, 0)).toBe(0);
  });

  it('calcula el intervalo según velocidad (base 3 fps)', () => {
    expect(frameIntervalMs(1)).toBeCloseTo(1000 / 3);
    expect(frameIntervalMs(2)).toBeCloseTo(1000 / 6);
    expect(frameIntervalMs(4)).toBeCloseTo(1000 / 12);
  });
});
