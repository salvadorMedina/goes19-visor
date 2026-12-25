export interface Viewport {
  scale: number;
  tx: number;
  ty: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 5;
export const DOUBLE_TAP_SCALE = 2.5;
export const IDENTITY_VIEWPORT: Viewport = { scale: 1, tx: 0, ty: 0 };

export const SOURCE_WIDTH = 1581;
export const SOURCE_HEIGHT = 1296;

export interface SourceRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Modelo: la imagen (relación 1581:1296) llena exactamente el visor (w × h) a escala 1.
 * `tx`/`ty` son la traslación en px CSS de la esquina superior izquierda de la imagen.
 * Con escala > 1, `tx ∈ [w - w*scale, 0]` y `ty ∈ [h - h*scale, 0]` para no dejar bordes vacíos.
 */
export function clampViewport(v: Viewport, width: number, height: number): Viewport {
  const finiteScale = Number.isFinite(v.scale) ? v.scale : MIN_SCALE;
  const scale = clamp(finiteScale, MIN_SCALE, MAX_SCALE);
  if (scale <= MIN_SCALE) return { scale: MIN_SCALE, tx: 0, ty: 0 };
  if (!(width > 0) || !(height > 0)) return { scale, tx: 0, ty: 0 };
  const tx = Number.isFinite(v.tx) ? v.tx : 0;
  const ty = Number.isFinite(v.ty) ? v.ty : 0;
  return {
    scale,
    tx: clamp(tx, width - width * scale, 0),
    ty: clamp(ty, height - height * scale, 0),
  };
}

/** Cambia la escala manteniendo fijo el punto (focalX, focalY) del visor. */
export function zoomAt(
  v: Viewport,
  focalX: number,
  focalY: number,
  nextScale: number,
  width: number,
  height: number,
): Viewport {
  const scale = clamp(Number.isFinite(nextScale) ? nextScale : v.scale, MIN_SCALE, MAX_SCALE);
  if (scale <= MIN_SCALE) return { scale: MIN_SCALE, tx: 0, ty: 0 };
  const current = clampViewport(v, width, height);
  const imageX = (focalX - current.tx) / current.scale;
  const imageY = (focalY - current.ty) / current.scale;
  return clampViewport({ scale, tx: focalX - imageX * scale, ty: focalY - imageY * scale }, width, height);
}

export function panBy(v: Viewport, dx: number, dy: number, width: number, height: number): Viewport {
  const current = clampViewport(v, width, height);
  if (current.scale <= MIN_SCALE) return current;
  return clampViewport({ scale: current.scale, tx: current.tx + dx, ty: current.ty + dy }, width, height);
}

/** Escala objetivo al hacer doble toque: 1x si ya hay zoom, 2.5x si está en 1x. */
export function doubleTapTarget(v: Viewport): number {
  return v.scale > 1.01 ? 1 : DOUBLE_TAP_SCALE;
}

/** Región de la imagen original (1581×1296) visible con el viewport actual, en px de origen. */
export function visibleSourceRect(
  v: Viewport,
  width: number,
  height: number,
  srcW = SOURCE_WIDTH,
  srcH = SOURCE_HEIGHT,
): SourceRect {
  if (!(width > 0) || !(height > 0) || !(v.scale > 0)) {
    return { x: 0, y: 0, w: srcW, h: srcH };
  }
  const scale = clamp(v.scale, MIN_SCALE, MAX_SCALE);
  const w = srcW / scale;
  const h = srcH / scale;
  const x = clamp((-v.tx / (width * scale)) * srcW, 0, srcW - w);
  const y = clamp((-v.ty / (height * scale)) * srcH, 0, srcH - h);
  return { x, y, w, h };
}
