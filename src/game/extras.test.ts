import { describe, expect, it } from 'vitest';
import { realDictionary } from '../../tests/helpers.ts';
import { RARE_CONSONANTS } from './config.ts';
import { buildDictionary } from './dictionary.ts';
import { applyEvent, createGame, type GameState } from './engine.ts';
import { applyGame, emptyProgress, factsFromState, mergeBestWords, normalizeProgress } from './progression.ts';
import { checkAnswer } from './rules.ts';
import { scoreWord } from './scoring.ts';
import { bestSolution, suggestFor } from './suggestion.ts';
import { raeUrl, wordOfDay } from './word-of-day.ts';

const real = realDictionary();

describe('ejemplos de «Cómo jugar» contra el diccionario real', () => {
  it.each([
    ['barco', 'brc', true], ['barca', 'brc', true], ['abarca', 'brc', true],
    ['barraca', 'brc', false], ['abarco', 'brc', false],
    ['menos', 'mns', true], ['monos', 'mns', false],
  ] as const)('%s (%s) → %s', (word, pattern, ok) => {
    expect(checkAnswer(word, pattern, real).ok).toBe(ok);
  });
});

describe('consonantes raras', () => {
  it('W, K, X = +2; Q, Y, Z = +1; resto 0', () => {
    expect(RARE_CONSONANTS).toEqual({ w: 2, k: 2, x: 2, q: 1, y: 1, z: 1 });
    expect(scoreWord('taxi', { rareConfig: RARE_CONSONANTS }).rare).toBe(2);
    expect(scoreWord('zapato', { rareConfig: RARE_CONSONANTS }).rare).toBe(1);
    expect(scoreWord('barco', { rareConfig: RARE_CONSONANTS }).rare).toBe(0);
  });
});

function play(words: (string | null)[], patterns: string[], dict = buildDictionary(['barco', 'barca', 'abarca', 'mesa', 'misa', 'musa', 'menos', 'mensa'])): GameState {
  let s = createGame('contrarreloj', patterns.map((pattern) => ({ pattern })));
  words.forEach((w, i) => {
    const ev = w ? { t: 'attempt' as const, word: w, at: (i + 1) * 2000 } : { t: 'pass' as const, at: (i + 1) * 2000 };
    s = applyEvent(s, ev, { dict, rareConfig: RARE_CONSONANTS }).state;
  });
  return s;
}

describe('sugerencia al terminar', () => {
  const dict = buildDictionary(['barco', 'barca', 'abarca', 'mesa', 'misa', 'musa', 'menos', 'mensa']);
  it('mejor palabra: más puntos; a igualdad, la más corta y después alfabética', () => {
    expect(bestSolution(dict, 'brc', {})).toEqual({ word: 'abarca', points: 4 }); // 3 vocales + 1 longitud
    expect(bestSolution(dict, 'ms', {})).toEqual({ word: 'misa', points: 3 }); // misa y musa empatan: alfabética
  });
  it('elige una matrícula pasada', () => {
    const s = play(['barco', null, 'mesa'], ['brc', 'mns', 'ms', 'brc']);
    expect(suggestFor(s, dict, {}, 0.3)).toMatchObject({ pattern: 'mns', from: 'passed', solutions: 2 });
  });
  it('sin pasadas, usa la que quedó en pantalla', () => {
    const s = play(['barco'], ['brc', 'ms']);
    expect(suggestFor(s, dict, {}, 0.5)).toMatchObject({ pattern: 'ms', word: 'misa', from: 'unfinished' });
  });
  it('sin pasadas ni pendientes, no hay sugerencia', () => {
    const s = play(['barco', 'mesa'], ['brc', 'ms']);
    expect(suggestFor(s, dict, {})).toBe(null);
  });
});

describe('palabra del día', () => {
  it('es la misma para todos el mismo día y cambia de un día a otro', () => {
    const a = wordOfDay(real, '2026-12-08');
    const b = wordOfDay(realDictionary(), '2026-12-08');
    expect(a).toEqual(b);
    const days = Array.from({ length: 30 }, (_, i) => wordOfDay(real, `2026-12-${String(i + 1).padStart(2, '0')}`)!.word);
    expect(new Set(days).size).toBeGreaterThan(25);
  });
  it('siempre es una palabra válida del diccionario, con su matrícula', () => {
    for (let i = 1; i <= 60; i++) {
      const w = wordOfDay(real, `2027-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`)!;
      expect(checkAnswer(w.word, w.pattern, real).ok).toBe(true);
      expect(w.others).toBe(real.solutions(w.pattern).length - 1);
    }
  });
  it('enlace a la RAE', () => {
    expect(raeUrl('ñandú')).toBe('https://dle.rae.es/%C3%B1and%C3%BA');
  });
});

describe('mejores palabras (Garaje)', () => {
  it('una entrada por palabra, ordenadas por puntos, máximo 10', () => {
    const list = mergeBestWords(
      [{ word: 'barco', points: 3, date: '2026-12-01' }],
      [{ word: 'barco', points: 3, date: '2026-12-02' }, { word: 'abarca', points: 4, date: '2026-12-02' }, ...Array.from({ length: 12 }, (_, i) => ({ word: `w${i}`, points: 1, date: '2026-12-03' }))],
    );
    expect(list).toHaveLength(10);
    expect(list.slice(0, 2)).toEqual([{ word: 'abarca', points: 4, date: '2026-12-02' }, { word: 'barco', points: 3, date: '2026-12-01' }]);
  });
  it('se guardan sin combo al terminar la partida', () => {
    const s = play(['barco', 'barca', 'abarca'], ['brc', 'brc', 'brc']);
    expect(s.rounds.map((r) => r.breakdown!.combo)).toEqual([0, 1, 2]);
    const r = applyGame(emptyProgress(), factsFromState(s), { gameId: 'g', endedAt: new Date('2026-12-08T10:00:00Z') });
    expect(r.progress.bestWords.map((w) => [w.word, w.points])).toEqual([['abarca', 4], ['barca', 3], ['barco', 3]]);
  });
  it('datos antiguos sin bestWords se cargan vacíos', () => {
    expect(normalizeProgress({ leaguePoints: 10 }).bestWords).toEqual([]);
  });
});
