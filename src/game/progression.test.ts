import { describe, expect, it } from 'vitest';
import type { GameFacts } from './achievements.ts';
import { addDays, dayKey, weekKey } from './dates.ts';
import { applyGame, currentStreak, emptyProgress, mergeProgress, normalizeProgress, type Progress } from './progression.ts';

const game = (o: Partial<GameFacts> = {}): GameFacts => ({ mode: 'contrarreloj', score: 10, solved: 3, passed: 1, maxStreak: 2, words: ['barco', 'mesa', 'pelota'], longestWordLength: 6, ...o });
/** 12:00 en Madrid del día indicado. */
const at = (day: string) => new Date(`${day}T11:00:00Z`);
let n = 0;
const play = (p: Progress, g: GameFacts, day = '2026-12-07') => applyGame(p, g, { gameId: `g${++n}`, endedAt: at(day) });

describe('fechas en Europe/Madrid', () => {
  it('el día cambia a medianoche de Madrid, no de UTC', () => {
    expect(dayKey(new Date('2026-12-07T22:59:00Z'))).toBe('2026-12-07'); // 23:59 Madrid (invierno)
    expect(dayKey(new Date('2026-12-07T23:01:00Z'))).toBe('2026-12-08'); // 00:01 Madrid
    expect(dayKey(new Date('2026-07-07T21:59:00Z'))).toBe('2026-07-07'); // 23:59 Madrid (verano)
    expect(dayKey(new Date('2026-07-07T22:01:00Z'))).toBe('2026-07-08');
  });
  it('semanas ISO de lunes a domingo', () => {
    expect(weekKey('2026-12-07')).toBe('2026-W50'); // lunes
    expect(weekKey('2026-12-13')).toBe('2026-W50'); // domingo
    expect(weekKey('2026-12-14')).toBe('2026-W51');
    expect(weekKey('2027-01-01')).toBe('2026-W53');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('Puntos de Liga', () => {
  it('1 punto de partida = 1 Punto de Liga; ejemplo 50 + 65 → Bronce', () => {
    const r = play({ ...emptyProgress(), leaguePoints: 50 }, game({ score: 65 }));
    expect(r.progress.leaguePoints).toBe(115);
    expect(r.pointsEarned).toBe(65);
    expect(r.leagueBefore.id).toBe('novato');
    expect(r.leagueAfter.id).toBe('bronce');
    expect(r.newConsonants).toEqual(['f', 'g', 'h']);
  });
  it('salta varias ligas en una partida', () => {
    const r = play({ ...emptyProgress(), leaguePoints: 90 }, game({ score: 450 }));
    expect(r.promotions.map((l) => l.id)).toEqual(['bronce', 'plata', 'oro']);
    expect(r.newConsonants.join('')).toBe('fghjklmnp');
  });
  it('nunca se pierden puntos (partidas a 0 o puntuaciones negativas corruptas)', () => {
    const r1 = play({ ...emptyProgress(), leaguePoints: 300 }, game({ score: 0, solved: 0, words: [] }));
    expect(r1.progress.leaguePoints).toBe(300);
    const r2 = play({ ...emptyProgress(), leaguePoints: 300 }, game({ score: -50 }));
    expect(r2.progress.leaguePoints).toBe(300);
  });
  it('una misma partida no suma dos veces', () => {
    const first = applyGame(emptyProgress(), game({ score: 40 }), { gameId: 'dup', endedAt: at('2026-12-07') });
    const again = applyGame(first.progress, game({ score: 40 }), { gameId: 'dup', endedAt: at('2026-12-07') });
    expect(again.counted).toBe(false);
    expect(again.progress.leaguePoints).toBe(40);
    expect(again.progress.games).toBe(1);
  });
  it('los modos de evento no suman puntos ni racha', () => {
    const r = play(emptyProgress(), game({ mode: 'clasico', score: 50 }));
    expect(r.progress.leaguePoints).toBe(0);
    expect(r.progress.days).toEqual([]);
  });
  it('registra la liga en la que empezó la partida', () => {
    const r = applyGame({ ...emptyProgress(), leaguePoints: 90 }, game({ score: 30 }), { gameId: 'x', endedAt: at('2026-12-07'), startedLeague: 'novato' });
    expect(r.leagueAfter.id).toBe('bronce');
    expect(r.progress.records[0].league).toBe('novato');
    expect(r.progress.dailyBest['2026-12-07']).toEqual({ novato: 30 });
  });
});

describe('racha de conducción', () => {
  it('días consecutivos suman; varias partidas el mismo día no duplican; un día sin jugar la rompe', () => {
    let p = emptyProgress();
    p = play(p, game(), '2026-12-01').progress;
    p = play(p, game(), '2026-12-01').progress;
    expect(p.streak.current).toBe(1);
    expect(p.days).toEqual(['2026-12-01']);
    p = play(p, game(), '2026-12-02').progress;
    p = play(p, game(), '2026-12-03').progress;
    expect(p.streak).toMatchObject({ current: 3, best: 3 });
    expect(currentStreak(p, '2026-12-04')).toBe(3); // aún puede jugar hoy
    expect(currentStreak(p, '2026-12-05')).toBe(0); // pasó un día completo
    p = play(p, game(), '2026-12-05').progress;
    expect(p.streak).toMatchObject({ current: 1, best: 3 });
  });
  it('los trofeos de racha se conservan aunque se rompa', () => {
    let p = emptyProgress();
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) p = play(p, game(), d).progress;
    expect(p.achievements.racha_3).toBeTruthy();
    p = play(p, game(), '2026-12-10').progress;
    expect(p.achievements.racha_3).toBeTruthy();
    expect(p.streak.current).toBe(1);
  });
});

describe('trofeos', () => {
  it('habilidad por partida', () => {
    const r = play(emptyProgress(), game({ score: 152, solved: 25, passed: 0, maxStreak: 10, longestWordLength: 10 }));
    expect(r.fresh).toEqual(expect.arrayContaining(['primera_marcha', 'sin_calarse', 'a_fondo', 'turbo', 'sin_frenos', 'matricula_de_honor', 'leyenda_del_asfalto', 'ni_una_marcha_atras', 'palabra_larga', 'kilometrica']));
  });
  it('matrícula de honor con 100 exactos; ni una marcha atrás exige algún acierto', () => {
    expect(play(emptyProgress(), game({ score: 100 })).fresh).toContain('matricula_de_honor');
    expect(play(emptyProgress(), game({ score: 99 })).fresh).not.toContain('matricula_de_honor');
    expect(play(emptyProgress(), game({ passed: 0, solved: 0, words: [] })).fresh).not.toContain('ni_una_marcha_atras');
  });
  it('no acumulables: una sola insignia con contador de veces', () => {
    let p = emptyProgress();
    p = play(p, game({ score: 120 })).progress;
    const r = play(p, game({ score: 130 }));
    expect(r.fresh).not.toContain('matricula_de_honor');
    expect(r.progress.achievements.matricula_de_honor?.times).toBe(2);
    expect(r.progress.achievements.primera_marcha?.times).toBe(1);
  });
  it('acumulativos: U, I, vocales, palabras distintas, matrículas, partidas, días', () => {
    const p: Progress = { ...emptyProgress(), uCount: 99, iCount: 98, vowels: 997, solved: 99, games: 149, words: Array.from({ length: 499 }, (_, i) => `w${i}`) };
    const r = play(p, game({ words: ['muslo', 'liquido'], solved: 2 }));
    expect(r.fresh).toEqual(expect.arrayContaining(['amante_de_la_u', 'rey_de_la_i', 'vocalista', 'diccionario_andante', 'kilometro_100', 'viajero_incansable']));
  });
  it('nunca concede insignias competitivas en local', () => {
    const r = play(emptyProgress(), game({ score: 999, solved: 30 }));
    expect(r.earned.some((id) => id.startsWith('campeon') || id === 'top10_liga' || id === 'primero_historico')).toBe(false);
  });
});

describe('datos guardados y fusión de cuentas', () => {
  it('migra los trofeos antiguos y elimina Coleccionista', () => {
    const p = normalizeProgress({ achievements: { hora_punta: { first: 'a', last: 'a', times: 2 }, coleccionista: { first: 'a', last: 'a', times: 1 }, sin_gps: { first: 'b', last: 'b', times: 1 } } });
    expect(Object.keys(p.achievements).sort()).toEqual(['a_fondo', 'sin_gps']);
    expect(p.achievements.a_fondo?.times).toBe(2);
  });
  it('fusión: suma puntos, une días y recalcula la mejor racha', () => {
    let a = emptyProgress();
    let b = emptyProgress();
    a = play(a, game({ score: 100 }), '2026-12-01').progress;
    b = play(b, game({ score: 50 }), '2026-12-02').progress;
    b = play(b, game({ score: 20 }), '2026-12-03').progress;
    const m = mergeProgress(a, b);
    expect(m.leaguePoints).toBe(170);
    expect(m.days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(m.streak.best).toBe(3);
    expect(m.achievements.primera_marcha?.times).toBe(2);
  });
});
