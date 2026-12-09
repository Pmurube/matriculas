import { CHALLENGES, challengeFits, type Challenge, type ChallengeId } from './challenges.ts';
import { platesForMode, type GameMode } from './config.ts';
import type { Dictionary } from './dictionary.ts';
import { EXCLUDED_LETTERS } from './leagues.ts';
import { mulberry32, type Rng } from './rng.ts';

export interface PlateSpec {
  /** Patrón en minúsculas, p. ej. "brc". */
  pattern: string;
  /** Solo en Combo de vocales. */
  challenge?: ChallengeId;
}

export interface PlateOptions {
  /**
   * Consonantes con las que puede EMPEZAR la matrícula (liga del jugador).
   * Sin definir = cualquiera (compatibilidad con tests y herramientas).
   */
  allowedFirst?: ReadonlySet<string>;
}

/**
 * Matrículas seleccionables: exactamente 3 consonantes, al menos una solución en el
 * diccionario procesado, sin letras excluidas (Ñ) y con la primera consonante desbloqueada.
 */
export function selectablePatterns(dict: Dictionary, opts: PlateOptions = {}): string[] {
  return dict
    .patterns()
    .filter((p) => {
      const chars = Array.from(p);
      if (chars.length !== 3) return false;
      if (chars.some((c) => EXCLUDED_LETTERS.has(c))) return false;
      if (opts.allowedFirst && !opts.allowedFirst.has(chars[0])) return false;
      return dict.solutions(p).length > 0;
    })
    .sort();
}

/** Caché por diccionario: condiciones que encajan con cada matrícula (se calcula una vez). */
const fitsCache = new WeakMap<Dictionary, Map<string, ChallengeId[]>>();
function fittingChallenges(dict: Dictionary, pattern: string): ChallengeId[] {
  let byPattern = fitsCache.get(dict);
  if (!byPattern) {
    byPattern = new Map();
    fitsCache.set(dict, byPattern);
  }
  let ids = byPattern.get(pattern);
  if (!ids) {
    const sols = dict.solutions(pattern);
    ids = CHALLENGES.filter((c) => challengeFits(c, sols)).map((c) => c.id);
    byPattern.set(pattern, ids);
  }
  return ids;
}

/** Bolsa sin repetición: no repite elemento hasta agotar todos. */
function bag<T>(rng: Rng, items: readonly T[]) {
  let available: T[] = [];
  return (): T => {
    if (available.length === 0) available = [...items];
    const idx = Math.floor(rng() * available.length);
    return available.splice(idx, 1)[0];
  };
}

/**
 * Genera la secuencia de matrículas de una partida (SPEC §6).
 * - No repite matrícula mientras queden alternativas.
 * - Combo de vocales: 1) elige condición, 2) consulta soluciones, 3) busca matrículas
 *   compatibles, 4) elige una al azar. Condiciones sin matrículas compatibles se excluyen.
 *   Nunca genera retos imposibles y no puede entrar en bucles infinitos.
 */
export function generatePlates(dict: Dictionary, mode: GameMode, seed: number, opts: PlateOptions = {}): PlateSpec[] {
  const rng = mulberry32(seed);
  const pool = selectablePatterns(dict, opts);
  if (pool.length === 0) throw new Error('Diccionario vacío: no hay matrículas seleccionables');
  const n = platesForMode(mode);

  if (mode !== 'combo_vocales') {
    const next = bag(rng, pool);
    return Array.from({ length: n }, () => ({ pattern: next() }));
  }

  // Combo de vocales: matrículas compatibles por condición, calculadas una vez.
  const compatible = new Map<Challenge, string[]>();
  for (const c of CHALLENGES) {
    const list = pool.filter((p) => fittingChallenges(dict, p).includes(c.id));
    if (list.length > 0) compatible.set(c, list);
  }
  const conditions = [...compatible.keys()];
  if (conditions.length === 0) throw new Error('Ninguna condición de Combo de vocales tiene matrículas compatibles');

  const nextCondition = bag(rng, conditions);
  const used = new Set<string>();
  const out: PlateSpec[] = [];
  while (out.length < n) {
    const challenge = nextCondition();
    const options = compatible.get(challenge)!;
    const fresh = options.filter((p) => !used.has(p));
    const source = fresh.length > 0 ? fresh : options; // si se agotan, se permite repetir
    const pattern = source[Math.floor(rng() * source.length)];
    used.add(pattern);
    out.push({ pattern, challenge: challenge.id });
  }
  return out;
}
