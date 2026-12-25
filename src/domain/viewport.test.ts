import { describe, expect, it } from 'vitest';
import {
  IDENTITY_VIEWPORT,
  clampViewport,
  doubleTapTarget,
  panBy,
  visibleSourceRect,
  zoomAt,
} from './viewport';

const W = 400;
const H = 328;

describe('viewport', () => {
  it('limita escala a 1..5 y mantiene la imagen cubriendo el visor', () => {
    expect(clampViewport({ scale: 0.4, tx: 30, ty: -20 }, W, H)).toEqual({ scale: 1, tx: 0, ty: 0 });
    expect(clampViewport({ scale: 9, tx: 100, ty: -100 }, W, H)).toEqual({ scale: 5, tx: 0, ty: -100 });
    expect(clampViewport({ scale: 2, tx: -500, ty: 50 }, W, H)).toEqual({ scale: 2, tx: -400, ty: 0 });
    expect(clampViewport({ scale: 2, tx: 20, ty: -1000 }, W, H)).toEqual({ scale: 2, tx: 0, ty: -328 });
  });

  it('hace zoom manteniendo fijo el punto focal', () => {
    const next = zoomAt(IDENTITY_VIEWPORT, 200, 164, 2, W, H);
    expect(next).toEqual({ scale: 2, tx: -200, ty: -164 });
    expect((200 - next.tx) / next.scale).toBeCloseTo(200);
    expect((164 - next.ty) / next.scale).toBeCloseTo(164);

    const esquina = zoomAt(IDENTITY_VIEWPORT, 0, 0, 2, W, H);
    expect(esquina).toEqual({ scale: 2, tx: 0, ty: 0 });
  });

  it('al volver a 1x la imagen queda centrada', () => {
    const zoomed = zoomAt(IDENTITY_VIEWPORT, 100, 100, 3, W, H);
    const out = zoomAt(zoomed, 10, 10, 1, W, H);
    expect(out).toEqual({ scale: 1, tx: 0, ty: 0 });
  });

  it('panea solo cuando hay zoom y respeta bordes', () => {
    expect(panBy(IDENTITY_VIEWPORT, 50, 50, W, H)).toEqual(IDENTITY_VIEWPORT);
    const z = { scale: 2, tx: -200, ty: -164 };
    expect(panBy(z, 1000, 1000, W, H)).toEqual({ scale: 2, tx: 0, ty: 0 });
    expect(panBy(z, -1000, -1000, W, H)).toEqual({ scale: 2, tx: -400, ty: -328 });
    expect(panBy(z, -50, 20, W, H)).toEqual({ scale: 2, tx: -250, ty: -144 });
  });

  it('doble toque alterna entre 1x y 2.5x', () => {
    expect(doubleTapTarget(IDENTITY_VIEWPORT)).toBe(2.5);
    expect(doubleTapTarget({ scale: 1.01, tx: 0, ty: 0 })).toBe(2.5);
    expect(doubleTapTarget({ scale: 1.2, tx: 0, ty: 0 })).toBe(1);
  });

  it('calcula el rectángulo de origen visible para exportar', () => {
    const full = visibleSourceRect(IDENTITY_VIEWPORT, W, H);
    expect(full).toEqual({ x: 0, y: 0, w: 1581, h: 1296 });

    const half = visibleSourceRect({ scale: 2, tx: 0, ty: 0 }, W, H);
    expect(half.x).toBeCloseTo(0);
    expect(half.y).toBeCloseTo(0);
    expect(half.w).toBeCloseTo(790.5);
    expect(half.h).toBeCloseTo(648);

    const derecha = visibleSourceRect({ scale: 2, tx: -W, ty: -H }, W, H);
    expect(derecha.x).toBeCloseTo(790.5);
    expect(derecha.y).toBeCloseTo(648);
    expect(derecha.x + derecha.w).toBeCloseTo(1581);

    const centro5 = zoomAt(IDENTITY_VIEWPORT, W / 2, H / 2, 5, W, H);
    const crop5 = visibleSourceRect(centro5, W, H);
    expect(crop5.x).toBeCloseTo((1581 * 0.4));
    expect(crop5.y).toBeCloseTo((1296 * 0.4));
    expect(crop5.w).toBeCloseTo(1581 / 5);
    expect(crop5.h).toBeCloseTo(1296 / 5);
  });

  it('devuelve la imagen completa si el visor no tiene tamaño', () => {
    expect(visibleSourceRect({ scale: 2, tx: -10, ty: -10 }, 0, 0)).toEqual({ x: 0, y: 0, w: 1581, h: 1296 });
  });
});
