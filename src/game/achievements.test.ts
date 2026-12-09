import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, LEGACY_ACHIEVEMENTS, getAchievement } from './achievements.ts';

describe('catálogo de trofeos', () => {
  it('ids únicos y Coleccionista eliminado', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('coleccionista');
    expect(LEGACY_ACHIEVEMENTS.coleccionista).toBe(null);
    expect(ids).not.toContain('infinita');
    expect(LEGACY_ACHIEVEMENTS.infinita).toBe(null);
  });
  it('todos los de progreso se pueden evaluar; los competitivos no', () => {
    for (const a of ACHIEVEMENTS) {
      if (a.kind === 'progress') expect(a.check, a.id).toBeTypeOf('function');
      else expect(a.check, a.id).toBeUndefined();
    }
  });
  it('incluye todos los pedidos', () => {
    for (const id of ['primera_marcha', 'sin_calarse', 'a_fondo', 'turbo', 'sin_frenos', 'matricula_de_honor', 'leyenda_del_asfalto', 'ni_una_marcha_atras', 'palabra_larga', 'kilometrica', 'amante_de_la_u', 'rey_de_la_i', 'vocalista', 'diccionario_andante', 'conductor_habitual', 'kilometro_100', 'kilometro_1000', 'viajero_incansable', 'siempre_en_ruta', 'vuelta_al_mundo', 'racha_3', 'racha_7', 'racha_14', 'racha_30', 'campeon_diario', 'campeon_semanal', 'campeon_mensual', 'top10_liga', 'primero_historico']) {
      expect(getAchievement(id), id).toBeTruthy();
    }
  });
});

describe('Viajero incansable', () => {
  it('se consigue con 150 partidas, no con 149', async () => {
    const { evaluateAchievements } = await import('./achievements.ts');
    const game = { mode: 'contrarreloj' as const, score: 0, solved: 0, passed: 1, maxStreak: 0, words: [], longestWordLength: 0 };
    const totals = { solved: 0, games: 149, vowels: 0, uCount: 0, iCount: 0, distinctWords: 0, distinctDays: 0, streak: 0 };
    expect(evaluateAchievements({ game, totals })).not.toContain('viajero_incansable');
    expect(evaluateAchievements({ game, totals: { ...totals, games: 150 } })).toContain('viajero_incansable');
  });
});
