import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  MAX_PAST_DAYS,
  PERU_TIME_OPTIONS,
  floorTo10Utc,
  peruDateInput,
  peruDateTimeToUtc,
  peruTimeInput,
  validatePastEnd,
} from '../domain/time';
import { Sheet } from './Sheet';

interface SearchSheetProps {
  open: boolean;
  initialEndUtcMs: number | null;
  onApply: (endUtcMs: number) => void;
  onClose: () => void;
}

const DAY_MS = 86_400_000;

function initialValues(initialEndUtcMs: number | null): { date: string; time: string } {
  const reference = initialEndUtcMs ?? floorTo10Utc(Date.now());
  return { date: peruDateInput(reference), time: peruTimeInput(reference) };
}

export function SearchSheet({ open, initialEndUtcMs, onApply, onClose }: SearchSheetProps) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('00:00');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const values = initialValues(initialEndUtcMs);
    setDate(values.date);
    setTime(values.time);
    setError(null);
  }, [open, initialEndUtcMs]);

  const now = Date.now();
  const minDate = peruDateInput(now - MAX_PAST_DAYS * DAY_MS);
  const maxDate = peruDateInput(now);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let endUtcMs: number;
    try {
      endUtcMs = peruDateTimeToUtc(date, time);
    } catch {
      setError('Ingresá una fecha y hora válidas.');
      return;
    }
    const validation = validatePastEnd(endUtcMs, Date.now());
    if (!validation.ok) {
      setError(
        validation.reason === 'future'
          ? 'La fecha y hora no puede ser futura.'
          : 'Solo se pueden consultar los últimos 30 días.',
      );
      return;
    }
    onApply(endUtcMs);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} label="Buscar fecha y hora">
      <h2 className="sheet__title">Buscar fecha y hora</h2>
      <p className="sheet__text">
        Muestra las 24 h o las 3 h anteriores al fin elegido. La hora es de Perú (UTC-5).
      </p>

      <form className="sheet__content search-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="search-date">
            Fecha de fin
          </label>
          <input
            id="search-date"
            className="field__input"
            type="date"
            value={date}
            min={minDate}
            max={maxDate}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="search-time">
            Hora de fin (Perú)
          </label>
          <div className="field__select-wrap">
            <select
              id="search-time"
              className="field__select"
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                setError(null);
              }}
            >
              {PERU_TIME_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              className="field__select-icon"
              aria-hidden="true"
            />
          </div>
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="sheet__buttons">
          <button type="submit" className="btn btn--primary">
            Ver
          </button>
          <button type="button" className="sheet__cancel" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Sheet>
  );
}
