import { letterCount, vowelsOf } from './normalize.ts';

/** Condiciones del modo Combo de vocales (SPEC §5). Modo desactivado como evento: ver events.ts. */
export type ChallengeId =
  | 'usa_i'
  | 'usa_u'
  | 'sin_a'
  | 'sin_e'
  | 'tres_vocales'
  | 'tres_vocales_distintas'
  | 'siete_letras';

export interface Challenge {
  id: ChallengeId;
  label: string;
  test: (word: string) => boolean;
  /**
   * Condiciones de tipo «No uses X»: para que el reto tenga sentido, la matrícula debe
   * tener al menos una solución que cumpla la condición y otra que no la cumpla.
   */
  restrictive?: boolean;
}

export const CHALLENGES: Challenge[] = [
  { id: 'usa_i', label: 'Usa una I', test: (w) => vowelsOf(w).includes('i') },
  { id: 'usa_u', label: 'Usa una U', test: (w) => vowelsOf(w).includes('u') },
  { id: 'sin_a', label: 'No uses A', test: (w) => !vowelsOf(w).includes('a'), restrictive: true },
  { id: 'sin_e', label: 'No uses E', test: (w) => !vowelsOf(w).includes('e'), restrictive: true },
  { id: 'tres_vocales', label: 'Usa exactamente tres vocales', test: (w) => vowelsOf(w).length === 3 },
  {
    id: 'tres_vocales_distintas',
    label: 'Usa al menos tres vocales diferentes',
    test: (w) => new Set(vowelsOf(w)).size >= 3,
  },
  { id: 'siete_letras', label: 'Forma una palabra de siete letras o más', test: (w) => letterCount(w) >= 7 },
];

const BY_ID = new Map(CHALLENGES.map((c) => [c.id, c]));

export function getChallenge(id: string | null | undefined): Challenge | null {
  if (!id) return null;
  return BY_ID.get(id as ChallengeId) ?? null;
}

/**
 * ¿Es un reto válido para estas soluciones? Nunca hay retos imposibles:
 * - al menos una solución del diccionario cumple la condición;
 * - en las condiciones «No uses X», además, al menos una solución la incumple.
 */
export function challengeFits(challenge: Challenge, solutions: readonly string[]): boolean {
  const hits = solutions.filter(challenge.test).length;
  if (hits === 0) return false;
  return challenge.restrictive ? hits < solutions.length : true;
}
