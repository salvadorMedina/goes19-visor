import type { CSSProperties } from 'react';
import type { FrameRef } from '../data/frameRepository';
import { formatPeruTime } from '../domain/time';

interface TimelineProps {
  frames: FrameRef[];
  index: number;
  onSeek: (index: number) => void;
}

export function Timeline({ frames, index, onSeek }: TimelineProps) {
  const count = frames.length;
  const max = Math.max(0, count - 1);
  const safeIndex = Math.min(Math.max(index, 0), max);
  const progress = max > 0 ? (safeIndex / max) * 100 : 0;
  const first = frames[0];
  const current = frames[safeIndex];
  const last = frames[count - 1];
  const style = { '--progress': `${progress}%` } as CSSProperties;

  return (
    <div className="timeline">
      <input
        type="range"
        className="timeline__slider"
        aria-label="Línea de tiempo"
        min={0}
        max={max}
        step={1}
        value={safeIndex}
        disabled={count <= 1}
        onChange={(event) => onSeek(Number(event.target.value))}
        style={style}
      />
      <div className="timeline__labels" aria-hidden="true">
        <span>{first ? formatPeruTime(first.slotUtcMs) : '--:--'}</span>
        <span className="timeline__label--current">
          {current ? formatPeruTime(current.slotUtcMs) : '--:--'}
        </span>
        <span>{last ? formatPeruTime(last.slotUtcMs) : '--:--'}</span>
      </div>
    </div>
  );
}
