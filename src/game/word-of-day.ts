import type { Dictionary } from './dictionary.ts';

/** Palabra del día: una palabra al azar de la lista, la MISMA para todos los jugadores ese día (Europe/Madrid). */
export interface WordOfDay {
  word: string;
  pattern: string;
  day: string;
  /** Otras soluciones de la misma matrícula. */
  others: number;
}

/** Hash FNV-1a de 32 bits: misma entrada, mismo resultado en cualquier navegador o servidor. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const cache = new WeakMap<Dictionary, { word: string; pattern: string }[]>();

function allWords(dict: Dictionary) {
  let list = cache.get(dict);
  if (!list) {
    list = dict
      .patterns()
      .flatMap((pattern) => dict.solutions(pattern).map((word) => ({ word, pattern })))
      .sort((a, b) => (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
    cache.set(dict, list);
  }
  return list;
}

/** `day` en formato YYYY-MM-DD (usa dayKey de dates.ts para obtener el de Madrid). */
export function wordOfDay(dict: Dictionary, day: string): WordOfDay | null {
  const list = allWords(dict);
  if (list.length === 0) return null;
  const pick = list[hash(`matriculas:${day}`) % list.length];
  return { word: pick.word, pattern: pick.pattern, day, others: dict.solutions(pick.pattern).length - 1 };
}

export function raeUrl(word: string): string {
  return `https://dle.rae.es/${encodeURIComponent(word)}`;
}
