import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  IDENTITY_VIEWPORT,
  clampViewport,
  doubleTapTarget,
  panBy,
  zoomAt,
  type Viewport,
} from '../domain/viewport';

export interface UseViewportGesturesOptions {
  width: number;
  height: number;
  resetKey: string | number;
  targetRef: RefObject<HTMLElement | null>;
}

export interface ViewportGestures {
  viewport: Viewport;
  isZoomed: boolean;
  reset: () => void;
  zoomBy: (factor: number) => void;
}

interface GestureState {
  mode: 'pan' | 'pinch';
  start: Viewport;
  startX: number;
  startY: number;
  startDist: number;
  startMidX: number;
  startMidY: number;
}

/**
 * Gestos de zoom/paneo sobre el visor: pinza de 2 dedos, arrastre de 1 dedo,
 * doble toque (1x ↔ 2.5x) y rueda del mouse. La lógica matemática vive en `domain/viewport`.
 */
export function useViewportGestures(options: UseViewportGesturesOptions): ViewportGestures {
  const { width, height, resetKey, targetRef } = options;
  const [viewport, setViewport] = useState<Viewport>(IDENTITY_VIEWPORT);
  const viewportRef = useRef<Viewport>(IDENTITY_VIEWPORT);
  const sizeRef = useRef({ width, height });
  sizeRef.current = { width, height };

  const setNext = useCallback((updater: (current: Viewport) => Viewport) => {
    const next = updater(viewportRef.current);
    viewportRef.current = next;
    setViewport(next);
  }, []);

  // Al cambiar de producto se vuelve a 1x centrado.
  useEffect(() => {
    viewportRef.current = IDENTITY_VIEWPORT;
    setViewport(IDENTITY_VIEWPORT);
  }, [resetKey]);

  // Si cambia el tamaño del visor, se recalcula el clamp.
  useEffect(() => {
    if (width > 0 && height > 0) {
      setNext((current) => clampViewport(current, width, height));
    }
  }, [width, height, setNext]);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let gesture: GestureState | null = null;
    let moved = false;
    let hadMulti = false;
    let lastTap: { time: number; x: number; y: number } | null = null;

    const dims = () => sizeRef.current;

    const localPoint = (event: PointerEvent | WheelEvent) => {
      const rect = el.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const firstTwo = () => {
      const list = [...pointers.values()];
      return { a: list[0], b: list[1] };
    };

    const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y);

    const startPan = (x: number, y: number) => {
      gesture = {
        mode: 'pan',
        start: viewportRef.current,
        startX: x,
        startY: y,
        startDist: 0,
        startMidX: x,
        startMidY: y,
      };
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const p = localPoint(event);
      pointers.set(event.pointerId, p);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // pointer capture no disponible
      }

      if (pointers.size === 1) {
        moved = false;
        hadMulti = false;
        startPan(p.x, p.y);
      } else if (pointers.size === 2) {
        hadMulti = true;
        moved = true;
        lastTap = null;
        const { a, b } = firstTwo();
        gesture = {
          mode: 'pinch',
          start: viewportRef.current,
          startX: p.x,
          startY: p.y,
          startDist: Math.max(1, distance(a, b)),
          startMidX: (a.x + b.x) / 2,
          startMidY: (a.y + b.y) / 2,
        };
      }
      event.preventDefault();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const p = localPoint(event);
      pointers.set(event.pointerId, p);
      const active = gesture;
      if (!active) return;
      const { width: w, height: h } = dims();

      if (active.mode === 'pinch' && pointers.size >= 2) {
        const { a, b } = firstTwo();
        const currentDist = Math.max(1, distance(a, b));
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const ratio = currentDist / active.startDist;
        const base: Viewport = {
          scale: active.start.scale,
          tx: active.start.tx + (midX - active.startMidX),
          ty: active.start.ty + (midY - active.startMidY),
        };
        const nextScale = active.start.scale * ratio;
        setNext(() => zoomAt(base, midX, midY, nextScale, w, h));
      } else if (active.mode === 'pan' && pointers.size === 1) {
        const dx = p.x - active.startX;
        const dy = p.y - active.startY;
        if (Math.hypot(dx, dy) > 8) moved = true;
        setNext(() => panBy(active.start, dx, dy, w, h));
      }
      event.preventDefault();
    };

    const endPointer = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const p = pointers.get(event.pointerId)!;
      pointers.delete(event.pointerId);
      try {
        el.releasePointerCapture(event.pointerId);
      } catch {
        // ignorar
      }

      if (pointers.size === 1) {
        const remaining = [...pointers.values()][0];
        startPan(remaining.x, remaining.y);
        return;
      }

      if (pointers.size === 0) {
        gesture = null;
        if (!moved && !hadMulti && event.type === 'pointerup') {
          const now = performance.now();
          const isDouble =
            lastTap !== null &&
            now - lastTap.time < 320 &&
            Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 28;
          if (isDouble) {
            lastTap = null;
            const { width: w, height: h } = dims();
            const target = doubleTapTarget(viewportRef.current);
            setNext((current) =>
              target === 1 ? IDENTITY_VIEWPORT : zoomAt(current, p.x, p.y, target, w, h),
            );
          } else {
            lastTap = { time: now, x: p.x, y: p.y };
          }
        }
        moved = false;
        hadMulti = false;
      }
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.deltaY === 0) return;
      const p = localPoint(event);
      const { width: w, height: h } = dims();
      const clampedDelta = Math.max(-60, Math.min(60, event.deltaY));
      const factor = Math.exp(-clampedDelta * 0.0018);
      setNext((current) => zoomAt(current, p.x, p.y, current.scale * factor, w, h));
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endPointer);
      el.removeEventListener('pointercancel', endPointer);
      el.removeEventListener('wheel', onWheel);
    };
  }, [targetRef, setNext]);

  const zoomBy = useCallback(
    (factor: number) => {
      const { width: w, height: h } = sizeRef.current;
      setNext((current) => zoomAt(current, w / 2, h / 2, current.scale * factor, w, h));
    },
    [setNext],
  );

  const reset = useCallback(() => {
    setNext(() => IDENTITY_VIEWPORT);
  }, [setNext]);

  return { viewport, isZoomed: viewport.scale > 1.01, reset, zoomBy };
}
