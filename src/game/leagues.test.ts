import { describe, expect, it } from 'vitest';
import { realDictionary } from '../../tests/helpers.ts';
import { LEAGUES, leagueFor, leagueProgress, leaguesReached, unlockedFirstConsonants } from './leagues.ts';
import { generatePlates, selectablePatterns } from './plates.ts';

const dict = realDictionary();

describe('tabla de ligas', () => {
  it('umbrales acordados', () => {
    expect(LEAGUES.map((l) => [l.name, l.min, l.unlocks.join('')])).toEqual([
      ['Novato', 0, 'bcd'], ['Bronce', 100, 'fgh'], ['Plata', 200, 'jkl'], ['Oro', 500, 'mnp'],
      ['Platino', 1000, 'qrs'], ['Diamante', 3500, 'tvx'], ['Leyenda', 5000, 'yz'],
    ]);
  });
  it('la liga se calcula a partir de los puntos', () => {
    expect(leagueFor(0).id).toBe('novato');
    expect(leagueFor(99).id).toBe('novato');
    expect(leagueFor(100).id).toBe('bronce');
    expect(leagueFor(199).id).toBe('bronce');
    expect(leagueFor(200).id).toBe('plata');
    expect(leagueFor(4999).id).toBe('diamante');
    expect(leagueFor(99999).id).toBe('leyenda');
    expect(leagueFor(-50).id).toBe('novato');
    expect(leagueFor(Number.NaN).id).toBe('novato');
  });
  it('ejemplo: 50 + 65 = 115 → Bronce; 150 + 65 = 215 → Plata', () => {
    expect(leaguesReached(50, 115).map((l) => l.id)).toEqual(['bronce']);
    expect(leaguesReached(150, 215).map((l) => l.id)).toEqual(['plata']);
  });
  it('puede saltar varias ligas en una partida', () => {
    expect(leaguesReached(90, 1000).map((l) => l.id)).toEqual(['bronce', 'plata', 'oro', 'platino']);
    expect(leaguesReached(300, 300)).toEqual([]);
  });
  it('consonantes acumulativas', () => {
    expect([...unlockedFirstConsonants(0)].sort().join('')).toBe('bcd');
    expect([...unlockedFirstConsonants(200)].sort().join('')).toBe('bcdfghjkl');
    expect(unlockedFirstConsonants(5000).has('w')).toBe(false);
    expect(unlockedFirstConsonants(5000).has('ñ')).toBe(false);
  });
  it('progreso hacia la siguiente liga', () => {
    expect(leagueProgress(350)).toMatchObject({ into: 150, remaining: 150, ratio: 0.5 }); // Plata 200 → Oro 500
    expect(leagueProgress(6000)).toMatchObject({ next: null, remaining: 0, ratio: 1 });
  });
});

describe('matrículas por liga (diccionario real)', () => {
  it('cada liga tiene matrículas y solo con primeras consonantes desbloqueadas', () => {
    let prev = 0;
    for (const l of LEAGUES) {
      const allowed = unlockedFirstConsonants(l.min);
      const pool = selectablePatterns(dict, { allowedFirst: allowed });
      expect(pool.length).toBeGreaterThan(prev);
      prev = pool.length;
      expect(pool.every((p) => allowed.has(p[0]) && !p.includes('ñ'))).toBe(true);
    }
  });
  it('Novato: 80 matrículas distintas, todas con B, C o D y con solución', () => {
    const plates = generatePlates(dict, 'contrarreloj', 7, { allowedFirst: unlockedFirstConsonants(0) });
    expect(plates).toHaveLength(80);
    expect(new Set(plates.map((p) => p.pattern)).size).toBe(80);
    for (const p of plates) {
      expect('bcd').toContain(p.pattern[0]);
      expect(dict.solutions(p.pattern).length).toBeGreaterThan(0);
    }
  });
  it('nunca aparece la Ñ ni empiezan por W', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const p of generatePlates(dict, 'contrarreloj', seed, { allowedFirst: unlockedFirstConsonants(99999) })) {
        expect(p.pattern).not.toContain('ñ');
        expect(p.pattern[0]).not.toBe('w');
      }
    }
  });
});
