/**
 * Ligas y Puntos de Liga. CONFIGURACIÓN CENTRALIZADA: para cambiar umbrales o
 * desbloqueos, edita solo la tabla LEAGUES (ver SPEC.md §13).
 *
 * - Todos empiezan en Novato. La liga se calcula SIEMPRE a partir de los Puntos de Liga.
 * - 1 punto de partida = 1 Punto de Liga. Son acumulativos y nunca se pierden.
 * - Las consonantes desbloqueadas son acumulativas y solo restringen la PRIMERA
 *   consonante de la matrícula. La 2.ª y 3.ª pueden ser cualquiera del diccionario.
 * - La Ñ está excluida del juego. La W no figura en ninguna liga: ninguna matrícula empieza por W.
 */

export type LeagueId = 'novato' | 'bronce' | 'plata' | 'oro' | 'platino' | 'diamante' | 'leyenda';

export interface League {
  id: LeagueId;
  name: string;
  /** Puntos de Liga mínimos para estar en esta liga. */
  min: number;
  /** Consonantes que desbloquea esta liga (se suman a las anteriores). */
  unlocks: string[];
  color: string;
}

export const LEAGUES: readonly League[] = [
  { id: 'novato', name: 'Novato', min: 0, unlocks: ['b', 'c', 'd'], color: '#55565c' },
  { id: 'bronce', name: 'Bronce', min: 100, unlocks: ['f', 'g', 'h'], color: '#a0612b' },
  { id: 'plata', name: 'Plata', min: 200, unlocks: ['j', 'k', 'l'], color: '#7d8590' },
  { id: 'oro', name: 'Oro', min: 500, unlocks: ['m', 'n', 'p'], color: '#c9971c' },
  { id: 'platino', name: 'Platino', min: 1_000, unlocks: ['q', 'r', 's'], color: '#3f8f9a' },
  { id: 'diamante', name: 'Diamante', min: 3_500, unlocks: ['t', 'v', 'x'], color: '#2f6fd6' },
  { id: 'leyenda', name: 'Leyenda', min: 5_000, unlocks: ['y', 'z'], color: '#5a2bd3' },
];

/** Letras que nunca se usan en el juego (ni en matrículas ni en palabras). */
export const EXCLUDED_LETTERS: ReadonlySet<string> = new Set(['ñ']);

const BY_ID = new Map(LEAGUES.map((l) => [l.id, l]));

export function getLeague(id: string | null | undefined): League {
  return BY_ID.get(id as LeagueId) ?? LEAGUES[0];
}

function safePoints(points: number): number {
  return Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
}

export function leagueIndexFor(points: number): number {
  const p = safePoints(points);
  let idx = 0;
  LEAGUES.forEach((l, i) => {
    if (p >= l.min) idx = i;
  });
  return idx;
}

export function leagueFor(points: number): League {
  return LEAGUES[leagueIndexFor(points)];
}

export function nextLeague(points: number): League | null {
  return LEAGUES[leagueIndexFor(points) + 1] ?? null;
}

/** Consonantes con las que puede EMPEZAR una matrícula para esa liga (acumulativas). */
export function unlockedFirstConsonants(points: number): Set<string> {
  const idx = leagueIndexFor(points);
  return new Set(LEAGUES.slice(0, idx + 1).flatMap((l) => l.unlocks));
}

export interface LeagueProgress {
  league: League;
  next: League | null;
  points: number;
  /** Puntos conseguidos dentro de la liga actual. */
  into: number;
  /** Puntos que faltan para la siguiente liga (0 en Leyenda). */
  remaining: number;
  /** 0–1. 1 en la última liga. */
  ratio: number;
}

export function leagueProgress(points: number): LeagueProgress {
  const p = safePoints(points);
  const league = leagueFor(p);
  const next = nextLeague(p);
  if (!next) return { league, next, points: p, into: p - league.min, remaining: 0, ratio: 1 };
  const span = next.min - league.min;
  return { league, next, points: p, into: p - league.min, remaining: next.min - p, ratio: Math.min(1, (p - league.min) / span) };
}

/** Ligas alcanzadas al pasar de `before` a `after` Puntos de Liga (puede saltar varias). */
export function leaguesReached(before: number, after: number): League[] {
  const a = leagueIndexFor(before);
  const b = leagueIndexFor(after);
  return b > a ? LEAGUES.slice(a + 1, b + 1) : [];
}
