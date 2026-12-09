import type { RareConsonantConfig } from './config.ts';
import type { Dictionary } from './dictionary.ts';
import type { GameState } from './engine.ts';
import { scoreWord } from './scoring.ts';

/** Sugerencia al terminar: la mejor palabra para una matrícula que no resolviste. */
export interface Suggestion {
  pattern: string;
  word: string;
  /** Puntos de la palabra sin combo (vocales + longitud + rareza). */
  points: number;
  /** Total de soluciones válidas de esa matrícula. */
  solutions: number;
  /** De dónde sale: una matrícula pasada o la que estaba en pantalla al acabar el tiempo. */
  from: 'passed' | 'unfinished';
}

/** Mejor palabra de una matrícula: más puntos; a igualdad, la más corta y después alfabética. */
export function bestSolution(dict: Dictionary, pattern: string, rare: RareConsonantConfig): { word: string; points: number } | null {
  let best: { word: string; points: number } | null = null;
  for (const word of dict.solutions(pattern)) {
    const points = scoreWord(word, { rareConfig: rare }).total;
    if (!best || points > best.points || (points === best.points && (word.length < best.word.length || (word.length === best.word.length && word < best.word)))) {
      best = { word, points };
    }
  }
  return best;
}

/**
 * Elige una matrícula PASADA al azar (`rnd` entre 0 y 1). Si no se pasó ninguna, usa la
 * matrícula que quedó en pantalla sin resolver (fin del tiempo). Si no hay ninguna, null.
 */
export function suggestFor(state: GameState, dict: Dictionary, rare: RareConsonantConfig, rnd: number = Math.random()): Suggestion | null {
  const passed = state.rounds.filter((r) => r.outcome === 'passed');
  let pattern: string | undefined;
  let from: Suggestion['from'] = 'passed';
  if (passed.length > 0) {
    pattern = passed[Math.min(passed.length - 1, Math.floor(rnd * passed.length))].pattern;
  } else {
    const resolvedIdx = new Set(state.rounds.map((r) => r.index));
    const pending = state.plates[state.index];
    if (pending && !resolvedIdx.has(state.index)) {
      pattern = pending.pattern;
      from = 'unfinished';
    }
  }
  if (!pattern) return null;
  const best = bestSolution(dict, pattern, rare);
  if (!best) return null;
  return { pattern, word: best.word, points: best.points, solutions: dict.solutions(pattern).length, from };
}
