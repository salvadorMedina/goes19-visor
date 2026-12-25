import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { SPEEDS, type Speed } from '../domain/player';

interface ControlsProps {
  isPlaying: boolean;
  speed: Speed;
  disabled: boolean;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSpeed: (speed: Speed) => void;
}

export function Controls({ isPlaying, speed, disabled, onToggle, onStep, onSpeed }: ControlsProps) {
  return (
    <div className="controls">
      <div className="controls__transport">
        <button
          type="button"
          className="transport-btn"
          aria-label="Frame anterior"
          onClick={() => onStep(-1)}
          disabled={disabled}
        >
          <ChevronLeft size={22} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          className="play-btn"
          aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
          onClick={onToggle}
          disabled={disabled}
        >
          {isPlaying ? (
            <Pause size={24} fill="currentColor" strokeWidth={1.5} />
          ) : (
            <Play size={26} fill="currentColor" strokeWidth={1.5} />
          )}
        </button>
        <button
          type="button"
          className="transport-btn"
          aria-label="Frame siguiente"
          onClick={() => onStep(1)}
          disabled={disabled}
        >
          <ChevronRight size={22} strokeWidth={2.4} />
        </button>
      </div>

      <div className="segmented segmented--compact" role="group" aria-label="Velocidad de reproducción">
        {SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            className="segmented__btn"
            aria-pressed={speed === option}
            onClick={() => onSpeed(option)}
            disabled={disabled}
          >
            {option}x
          </button>
        ))}
      </div>
    </div>
  );
}
