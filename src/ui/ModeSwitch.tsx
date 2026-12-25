import type { Mode } from '../domain/windows';

const MODES: ReadonlyArray<{ id: Mode; label: string }> = [
  { id: '3h', label: '3 horas' },
  { id: '24h', label: '24 horas' },
];

interface ModeSwitchProps {
  value: Mode;
  onChange: (mode: Mode) => void;
}

export function ModeSwitch({ value, onChange }: ModeSwitchProps) {
  return (
    <div className="segmented" role="group" aria-label="Ventana de tiempo">
      {MODES.map((mode) => (
        <button
          key={mode.id}
          type="button"
          className="segmented__btn"
          aria-pressed={value === mode.id}
          onClick={() => {
            if (value !== mode.id) onChange(mode.id);
          }}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
