import { describe, expect, it } from 'vitest';
import { realDictionary } from '../../tests/helpers.ts';
import { getChallenge } from './challenges.ts';
import { generatePlates } from './plates.ts';

const dict = realDictionary();

describe('generación de matrículas', () => {
  it('3 consonantes, con solución, sin repetir y reproducible por semilla', () => {
    const a = generatePlates(dict, 'contrarreloj', 42);
    expect(a).toHaveLength(80);
    expect(new Set(a.map((p) => p.pattern)).size).toBe(80);
    for (const p of a) {
      expect(p.pattern).toMatch(/^[bcdfghjklmnñpqrstvwxyz]{3}$/);
      expect(dict.solutions(p.pattern).length).toBeGreaterThan(0);
    }
    expect(generatePlates(dict, 'contrarreloj', 42)).toEqual(a);
    expect(generatePlates(dict, 'contrarreloj', 43)).not.toEqual(a);
  });
  it('combo de vocales: condición siempre alcanzable', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const plates = generatePlates(dict, 'combo_vocales', seed);
      expect(plates).toHaveLength(10);
      for (const p of plates) {
        const c = getChallenge(p.challenge)!;
        const sols = dict.solutions(p.pattern);
        expect(sols.some((w) => c.test(w))).toBe(true);
        if (c.restrictive) expect(sols.some((w) => !c.test(w))).toBe(true);
      }
    }
  });
  it('clásico: 10 matrículas', () => {
    expect(generatePlates(dict, 'clasico', 7)).toHaveLength(10);
  });
});

describe('Combo de vocales: nunca retos imposibles', () => {
  it('200 partidas en todas las ligas', async () => {
    const { unlockedFirstConsonants, LEAGUES } = await import('./leagues.ts');
    for (const l of LEAGUES) {
      const allowedFirst = unlockedFirstConsonants(l.min);
      for (let seed = 1; seed <= 30; seed++) {
        for (const p of generatePlates(dict, 'combo_vocales', seed * 97 + l.min, { allowedFirst })) {
          const c = getChallenge(p.challenge)!;
          const sols = dict.solutions(p.pattern);
          expect(allowedFirst.has(p.pattern[0])).toBe(true);
          expect(sols.some(c.test)).toBe(true);
          if (c.restrictive) expect(sols.some((w) => !c.test(w))).toBe(true);
        }
      }
    }
  });
  it('excluye condiciones sin matrículas compatibles', async () => {
    const { buildDictionary } = await import('./dictionary.ts');
    // Diccionario mínimo: nadie usa U ni E, todas usan A y ninguna llega a 7 letras.
    const tiny = buildDictionary(['barca', 'barco', 'cabra', 'bárico']);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      for (const p of generatePlates(tiny, 'combo_vocales', seed)) {
        seen.add(p.challenge!);
        expect(['usa_u', 'sin_a', 'sin_e', 'siete_letras']).not.toContain(p.challenge);
        const c = getChallenge(p.challenge)!;
        expect(tiny.solutions(p.pattern).some(c.test)).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['tres_vocales', 'tres_vocales_distintas', 'usa_i']);
    expect(() => generatePlates(buildDictionary(['barca']), 'combo_vocales', 1)).toThrow(/Ninguna condición/);
  });
});
