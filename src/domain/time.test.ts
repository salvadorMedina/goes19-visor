import { describe, expect, it } from 'vitest';
import {
  MAX_PAST_DAYS,
  formatPeruDate,
  formatPeruDateTime,
  formatPeruDayMonth,
  formatPeruGifStamp,
  formatPeruTime,
  floorTo10Utc,
  peruDateInput,
  peruDateTimeToUtc,
  peruTimeInput,
  validatePastEnd,
} from './time';

describe('time', () => {
  it('redondea hacia abajo a múltiplos de 10 minutos UTC', () => {
    expect(floorTo10Utc(Date.UTC(2026, 11, 25, 14, 27, 33))).toBe(Date.UTC(2026, 11, 25, 14, 20, 0));
    expect(floorTo10Utc(Date.UTC(2026, 11, 25, 14, 20, 0))).toBe(Date.UTC(2026, 11, 25, 14, 20, 0));
    expect(floorTo10Utc(Date.UTC(2026, 11, 25, 14, 9, 59, 999))).toBe(Date.UTC(2026, 11, 25, 14, 0, 0));
  });

  it('formatea hora Perú (UTC-5) a partir de un timestamp UTC', () => {
    const slot = Date.UTC(2026, 11, 25, 13, 20);
    expect(formatPeruTime(slot)).toBe('08:20');
    expect(formatPeruDate(slot)).toBe('25/12/2026');
    expect(formatPeruDateTime(slot)).toBe('25/12/2026 08:20');
    expect(formatPeruGifStamp(slot)).toBe('25/12/2026 · 08:20 PERÚ');
    expect(formatPeruDayMonth(slot)).toBe('25 dic');
  });

  it('cruza medianoche Perú correctamente', () => {
    const cincoUtc = Date.UTC(2026, 11, 25, 5, 0);
    expect(formatPeruDate(cincoUtc)).toBe('25/12/2026');
    expect(formatPeruTime(cincoUtc)).toBe('00:00');
    const cuatroCincuenta = Date.UTC(2026, 11, 25, 4, 50);
    expect(formatPeruDate(cuatroCincuenta)).toBe('24/12/2026');
    expect(formatPeruTime(cuatroCincuenta)).toBe('23:50');
  });

  it('da valores para inputs de fecha y hora en hora Perú', () => {
    const slot = Date.UTC(2026, 0, 5, 4, 0); // 04/01/2027 23:00? no: 04/01/2027? es 2026-01-04 23:00 Perú
    expect(peruDateInput(slot)).toBe('2026-01-04');
    expect(peruTimeInput(slot)).toBe('23:00');
    const slot2 = Date.UTC(2026, 11, 25, 14, 40);
    expect(peruDateInput(slot2)).toBe('2026-12-25');
    expect(peruTimeInput(slot2)).toBe('09:40');
  });

  it('convierte fecha/hora Perú a UTC', () => {
    expect(peruDateTimeToUtc('2026-12-25', '13:20')).toBe(Date.UTC(2026, 11, 25, 18, 20));
    expect(peruDateTimeToUtc('2026-12-25', '00:00')).toBe(Date.UTC(2026, 11, 25, 5, 0));
    expect(peruDateTimeToUtc('2026-03-01', '00:10')).toBe(Date.UTC(2026, 2, 1, 5, 10));
    expect(peruDateTimeToUtc('2028-02-29', '23:50')).toBe(Date.UTC(2028, 2, 1, 4, 50));
    expect(peruDateTimeToUtc('2026-12-31', '23:50')).toBe(Date.UTC(2027, 0, 1, 4, 50));
  });

  it('rechaza fechas inválidas', () => {
    expect(() => peruDateTimeToUtc('2026-13-01', '10:00')).toThrow(RangeError);
    expect(() => peruDateTimeToUtc('2026-12-25', '25:00')).toThrow(RangeError);
    expect(() => peruDateTimeToUtc('25/12/2026', '10:00')).toThrow(RangeError);
  });

  it('valida fin de fecha pasada: futuro y más de 30 días', () => {
    const now = Date.UTC(2026, 11, 25, 14, 27);
    expect(validatePastEnd(Date.UTC(2026, 11, 25, 14, 20), now)).toEqual({ ok: true });
    expect(validatePastEnd(Date.UTC(2026, 11, 25, 14, 30), now)).toEqual({ ok: false, reason: 'future' });
    expect(validatePastEnd(now - MAX_PAST_DAYS * 86_400_000, now)).toEqual({ ok: true });
    expect(validatePastEnd(now - (MAX_PAST_DAYS + 1) * 86_400_000, now)).toEqual({ ok: false, reason: 'tooOld' });
  });
});
