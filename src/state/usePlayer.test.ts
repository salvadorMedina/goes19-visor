import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayer } from './usePlayer';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePlayer', () => {
  it('arranca en el último frame y en pausa', () => {
    const { result } = renderHook(() => usePlayer(3, 0));
    expect(result.current.index).toBe(2);
    expect(result.current.isPlaying).toBe(false);
  });

  it('al reproducir desde el último frame vuelve al inicio y avanza a 3 fps con loop', () => {
    const { result } = renderHook(() => usePlayer(3, 0));
    act(() => result.current.toggle());
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.index).toBe(0);

    act(() => vi.advanceTimersByTime(334));
    expect(result.current.index).toBe(1);
    act(() => vi.advanceTimersByTime(334));
    expect(result.current.index).toBe(2);
    act(() => vi.advanceTimersByTime(334));
    expect(result.current.index).toBe(0);

    act(() => result.current.pause());
    expect(result.current.isPlaying).toBe(false);
  });

  it('duplica la velocidad a 2x y avisa el cambio', () => {
    const onSpeedChange = vi.fn();
    const { result } = renderHook(() => usePlayer(5, 0, { onSpeedChange }));
    act(() => result.current.toggle());
    act(() => result.current.setSpeed(2));
    expect(onSpeedChange).toHaveBeenCalledWith(2);
    act(() => vi.advanceTimersByTime(167));
    expect(result.current.index).toBe(1);
    act(() => vi.advanceTimersByTime(167));
    expect(result.current.index).toBe(2);
  });

  it('stepBy pausa y clampea en los extremos', () => {
    const { result } = renderHook(() => usePlayer(3, 0));
    act(() => result.current.stepBy(1));
    expect(result.current.index).toBe(2);
    act(() => result.current.stepBy(-1));
    expect(result.current.index).toBe(1);
    act(() => result.current.stepBy(-5));
    expect(result.current.index).toBe(0);
    expect(result.current.isPlaying).toBe(false);
  });

  it('un nuevo resetToken salta al último frame', () => {
    const { result, rerender } = renderHook(({ token }) => usePlayer(4, token), {
      initialProps: { token: 0 },
    });
    act(() => result.current.setIndex(1));
    expect(result.current.index).toBe(1);
    rerender({ token: 1 });
    expect(result.current.index).toBe(3);
  });

  it('con longitud 0 no reproduce', () => {
    const { result } = renderHook(() => usePlayer(0, 0));
    expect(result.current.index).toBe(0);
    act(() => result.current.toggle());
    expect(result.current.isPlaying).toBe(false);
  });
});
