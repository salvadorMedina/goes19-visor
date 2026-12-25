import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RefObject } from 'react';
import { useViewportGestures } from './useViewportGestures';

function setup(width = 400, height = 328, resetKey: string | number = 'Per') {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const targetRef = { current: target } as RefObject<HTMLElement | null>;
  const hook = renderHook(
    ({ w, h, rk }: { w: number; h: number; rk: string | number }) =>
      useViewportGestures({ width: w, height: h, resetKey: rk, targetRef }),
    { initialProps: { w: width, h: height, rk: resetKey } },
  );
  return { ...hook, target };
}

describe('useViewportGestures', () => {
  it('hace zoom al centro con zoomBy y lo limita a 5x', () => {
    const { result } = setup();
    expect(result.current.isZoomed).toBe(false);
    act(() => result.current.zoomBy(2));
    expect(result.current.viewport).toEqual({ scale: 2, tx: -200, ty: -164 });
    expect(result.current.isZoomed).toBe(true);
    act(() => result.current.zoomBy(100));
    expect(result.current.viewport.scale).toBe(5);
  });

  it('reset vuelve a 1x centrado', () => {
    const { result } = setup();
    act(() => result.current.zoomBy(2));
    act(() => result.current.reset());
    expect(result.current.viewport).toEqual({ scale: 1, tx: 0, ty: 0 });
    expect(result.current.isZoomed).toBe(false);
  });

  it('cambiar resetKey (producto) resetea el zoom', () => {
    const { result, rerender } = setup();
    act(() => result.current.zoomBy(2));
    expect(result.current.isZoomed).toBe(true);
    rerender({ w: 400, h: 328, rk: 'NPe' });
    expect(result.current.viewport).toEqual({ scale: 1, tx: 0, ty: 0 });
  });

  it('no hace zoom si el visor no tiene dimensiones', () => {
    const { result } = setup(0, 0);
    act(() => result.current.zoomBy(2));
    expect(result.current.viewport).toEqual({ scale: 2, tx: 0, ty: 0 });
  });
});
