export const SLOT_MS = 10 * 60 * 1000;
export const PERU_OFFSET_MS = -5 * 60 * 60 * 1000;
export const MAX_PAST_DAYS = 30;
const DAY_MS = 86_400_000;

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Redondea hacia abajo un timestamp UTC a múltiplos de 10 minutos. */
export function floorTo10Utc(ms: number): number {
  return Math.floor(ms / SLOT_MS) * SLOT_MS;
}

function peruParts(ms: number) {
  const d = new Date(ms + PERU_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
  };
}

/** Hora Perú en formato 24h `HH:mm`. Perú no tiene horario de verano: UTC-5 fijo. */
export function formatPeruTime(ms: number): string {
  const p = peruParts(ms);
  return `${pad2(p.hours)}:${pad2(p.minutes)}`;
}

export function formatPeruDate(ms: number): string {
  const p = peruParts(ms);
  return `${pad2(p.day)}/${pad2(p.month + 1)}/${p.year}`;
}

export function formatPeruDateTime(ms: number): string {
  return `${formatPeruDate(ms)} ${formatPeruTime(ms)}`;
}

export function formatPeruDayMonth(ms: number): string {
  const p = peruParts(ms);
  return `${p.day} ${MONTHS_SHORT[p.month]}`;
}

export function formatPeruGifStamp(ms: number): string {
  return `${formatPeruDate(ms)} · ${formatPeruTime(ms)} PET`;
}

/** Convierte una fecha `YYYY-MM-DD` y hora `HH:mm` en hora Perú a timestamp UTC. */
export function peruDateTimeToUtc(date: string, time: string): number {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dateMatch || !timeMatch) throw new RangeError('Fecha u hora inválida');
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  if (month < 1 || month > 12) throw new RangeError('Mes inválido');
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) throw new RangeError('Día inválido');
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) throw new RangeError('Hora inválida');
  return Date.UTC(year, month - 1, day, hours, minutes) - PERU_OFFSET_MS;
}

export type PastEndError = 'future' | 'tooOld';
export type PastEndValidation = { ok: true } | { ok: false; reason: PastEndError };

export function validatePastEnd(endUtcMs: number, nowUtcMs: number): PastEndValidation {
  if (endUtcMs > nowUtcMs) return { ok: false, reason: 'future' };
  if (nowUtcMs - endUtcMs > MAX_PAST_DAYS * DAY_MS) return { ok: false, reason: 'tooOld' };
  return { ok: true };
}
