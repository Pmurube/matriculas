/** Fechas de juego en zona horaria única: Europe/Madrid (rachas y ranking diario). */
export const GAME_TIME_ZONE = 'Europe/Madrid';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: GAME_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Día de juego `YYYY-MM-DD` en Madrid. */
export function dayKey(date: Date): string {
  return fmt.format(date);
}

function toUtc(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return fromUtc(toUtc(day) + n * 86_400_000);
}

/** Días de b menos a (b posterior = positivo). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** Semana ISO (lunes a domingo): `YYYY-Www`. */
export function weekKey(day: string): string {
  const d = new Date(toUtc(day));
  const dow = d.getUTCDay() || 7; // lunes = 1 … domingo = 7
  d.setUTCDate(d.getUTCDate() + 4 - dow); // jueves de la misma semana ISO
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function monthKey(day: string): string {
  return day.slice(0, 7);
}
