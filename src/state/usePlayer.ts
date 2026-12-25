import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clampIndex, frameIntervalMs, nextIndex, type Speed } from '../domain/player';

export interface UsePlayerOptions {
  initialSpeed?: Speed;
  onSpeedChange?: (speed: Speed) => void;
}

export interface UsePlayerResult {
  index: number;
  setIndex: (index: number) => void;
  isPlaying: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  stepBy: (delta: number) => void;
  jumpToLatest: () => void;
  speed: Speed;
  setSpeed: (speed: Speed) => void;
}

/**
 * Reproductor de secuencia: base 3 fps × velocidad, loop al final.
 * Al cambiar `length` o `resetToken` (nueva secuencia cargada) salta al último frame.
 */
export function usePlayer(length: number, resetToken: number, options: UsePlayerOptions = {}): UsePlayerResult {
  const { initialSpeed = 1, onSpeedChange } = options;
  const [index, setIndexState] = useState(() => (length > 0 ? length - 1 : 0));
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeedState] = useState<Speed>(initialSpeed);

  const lengthRef = useRef(length);
  lengthRef.current = length;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const onSpeedChangeRef = useRef(onSpeedChange);
  onSpeedChangeRef.current = onSpeedChange;

  // Layout effect: al llegar una secuencia nueva el índice salta al último frame antes de pintar.
  useLayoutEffect(() => {
    setIndexState(length > 0 ? length - 1 : 0);
    if (length <= 1) setIsPlaying(false);
  }, [length, resetToken]);

  useEffect(() => {
    if (!isPlaying || length <= 1) return;
    const id = window.setInterval(() => {
      setIndexState((current) => nextIndex(current, lengthRef.current, true));
    }, frameIntervalMs(speed));
    return () => window.clearInterval(id);
  }, [isPlaying, speed, length]);

  const setIndex = useCallback((next: number) => {
    setIndexState(clampIndex(next, lengthRef.current));
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const play = useCallback(() => {
    const len = lengthRef.current;
    if (len <= 1) return;
    setIndexState((current) => (current >= len - 1 ? 0 : current));
    setIsPlaying(true);
  }, []);

  const toggle = useCallback(() => {
    if (isPlayingRef.current) {
      setIsPlaying(false);
      return;
    }
    const len = lengthRef.current;
    if (len <= 1) return;
    setIndexState((current) => (current >= len - 1 ? 0 : current));
    setIsPlaying(true);
  }, []);

  const stepBy = useCallback((delta: number) => {
    setIsPlaying(false);
    setIndexState((current) => clampIndex(current + delta, lengthRef.current));
  }, []);

  const jumpToLatest = useCallback(() => {
    const len = lengthRef.current;
    setIndexState(len > 0 ? len - 1 : 0);
  }, []);

  const setSpeed = useCallback((next: Speed) => {
    setSpeedState(next);
    onSpeedChangeRef.current?.(next);
  }, []);

  return { index, setIndex, isPlaying, play, pause, toggle, stepBy, jumpToLatest, speed, setSpeed };
}
