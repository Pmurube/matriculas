import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleMerge, handleStart, handleSubmit, resetDictionaryCache } from './handlers.ts';
import type { ServerDeps } from './supabase-admin.ts';

const GAME_ID = '11111111-2222-4333-8444-555555555555';
const STARTED = '2026-12-07T10:00:00.000Z';
const at = (ms: number) => new Date(Date.parse(STARTED) + ms).toISOString();
const WORDS = ['barco', 'barca', 'abarca', 'mesa', 'misa'];

interface Opts {
  game: Record<string, unknown> | null;
  user: { id: string; is_anonymous: boolean } | null;
  progress: Record<string, unknown>;
  conflicts: number;
}

function deps(over: Partial<Opts> = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  let conflicts = over.conflicts ?? 0;
  const game = over.game === undefined
    ? { id: GAME_ID, user_id: 'u1', mode: 'contrarreloj', status: 'active', league: 'novato', plates: Array(80).fill({ pattern: 'brc' }), started_at: STARTED, server_now: at(121_000), rare_config: {}, recent_submits: 0 }
    : over.game;
  const progress = over.progress ?? { data: {}, league_points: 30, version: 4, current_league: 'novato' };
  const d: ServerDeps = {
    getUser: vi.fn(async (t: string) => (t === 'anon-token' ? { id: 'anon', is_anonymous: true } : t ? (over.user === undefined ? { id: 'u1', is_anonymous: false } : over.user) : null)),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === 'dictionary_snapshot') return WORDS;
      if (fn === 'get_game_for_submit') return game;
      if (fn === 'get_progress') return args.p_user === 'anon' ? { data: { games: 2 }, league_points: 40, version: 1, current_league: 'novato' } : progress;
      if (fn === 'start_game') return GAME_ID;
      if (fn === 'finalize_game') {
        if (args.p_result && (args.p_result as { status: string }).status === 'finished' && conflicts > 0) {
          conflicts -= 1;
          throw new Error('progress_conflict');
        }
        return { status: 'finished', ranks: { daily: 1, alltime: 3 } };
      }
      if (fn === 'merge_users') return { moved_games: 2 };
      if (fn === 'get_game_positions') return { daily: 2 };
      throw new Error('unexpected ' + fn);
    }) as ServerDeps['rpc'],
    select: vi.fn(async () => []) as ServerDeps['select'],
  };
  return { d, calls };
}

const post = (path: string, body: unknown, token = 'tok', headers: Record<string, string> = {}) =>
  new Request(`https://app.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...headers },
    body: JSON.stringify(body),
  });

/** 10 aciertos con BARCO cada 3 s: 10 × 3 = 30 de base + combo (0+1+2×8 = 17) = 47 puntos. */
const tenSolves = Array.from({ length: 10 }, (_, i) => ({ t: 'attempt', word: 'barco', at: (i + 1) * 3000 }));

beforeEach(() => resetDictionaryCache());

describe('POST /api/game/start', () => {
  it('genera las matrículas según la liga guardada en el servidor', async () => {
    const { d, calls } = deps({ progress: { data: {}, league_points: 0, version: 0, current_league: 'novato' } });
    const res = await handleStart(post('/api/game/start', { mode: 'contrarreloj' }), d);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.league).toBe('novato');
    expect(body.plates).toHaveLength(80);
    expect(body.plates.every((p: { pattern: string }) => p.pattern[0] === 'b')).toBe(true); // solo «brc» empieza por B/C/D
    const start = calls.find((c) => c.fn === 'start_game')!.args;
    expect(start).toMatchObject({ p_user: 'u1', p_league: 'novato' });
  });
  it('los eventos desactivados no se pueden jugar', async () => {
    expect((await handleStart(post('/api/game/start', { mode: 'clasico' }), deps().d)).status).toBe(400);
    expect((await handleStart(post('/api/game/start', { mode: 'combo_vocales' }), deps().d)).status).toBe(400);
  });
  it('401 sin usuario, 400 con modo inválido, 405 con GET, 403 con origen ajeno', async () => {
    expect((await handleStart(post('/api/game/start', { mode: 'contrarreloj' }, ''), deps().d)).status).toBe(401);
    expect((await handleStart(post('/api/game/start', { mode: 'turbo' }), deps().d)).status).toBe(400);
    expect((await handleStart(new Request('https://app.test/api/game/start'), deps().d)).status).toBe(405);
    expect((await handleStart(post('/api/game/start', { mode: 'contrarreloj' }, 'tok', { origin: 'https://evil.test' }), deps().d)).status).toBe(403);
  });
});

describe('POST /api/game/submit', () => {
  it('ignora el total del cliente, recalcula, suma Puntos de Liga y asciende', async () => {
    const { d, calls } = deps();
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: tenSolves, clientElapsedMs: 121_000, score: 9999 }), d);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.score).toBe(47);
    expect(body.league).toMatchObject({ pointsEarned: 47, leaguePoints: 77, before: 'novato', after: 'novato', startedIn: 'novato' });
    const fin = calls.find((c) => c.fn === 'finalize_game')!.args;
    expect(fin.p_expected_version).toBe(4);
    expect((fin.p_progress as { leaguePoints: number }).leaguePoints).toBe(77);
    expect((fin.p_result as { league_after: string }).league_after).toBe('novato');
    expect(body.newAchievements).toEqual(expect.arrayContaining(['primera_marcha', 'sin_calarse', 'ni_una_marcha_atras']));
    expect(body.ranks).toEqual({ daily: 2, alltime: 3 }); // daily: «Mejores partidas · Hoy · Todas»
    expect(calls.find((c) => c.fn === 'get_game_positions')!.args).toEqual({ p_game_id: GAME_ID });
  });
  it('ascenso: 30 + 72 → Bronce con F, G, H', async () => {
    const events = [...tenSolves, ...[33, 36, 39, 42, 45].map((s) => ({ t: 'attempt', word: 'barco', at: s * 1000 }))];
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events }), deps().d);
    const body = await res.json();
    expect(body.score).toBe(72);
    expect(body.league).toMatchObject({ leaguePoints: 102, after: 'bronce', promotions: ['bronce'], newConsonants: ['f', 'g', 'h'] });
  });
  it('reintenta si otra partida guardó el progreso a la vez', async () => {
    const { d, calls } = deps({ conflicts: 2 });
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: tenSolves }), d);
    expect(res.status).toBe(200);
    expect(calls.filter((c) => c.fn === 'finalize_game')).toHaveLength(3);
    expect(calls.filter((c) => c.fn === 'get_progress')).toHaveLength(3);
  });
  it('rechaza matrículas fuera de la liga de inicio', async () => {
    const game = { id: GAME_ID, user_id: 'u1', mode: 'contrarreloj', status: 'active', league: 'novato', plates: Array(80).fill({ pattern: 'mss' }), started_at: STARTED, server_now: at(121_000), rare_config: {}, recent_submits: 0 };
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: [] }), deps({ game }).d);
    expect(res.status).toBe(422);
    expect((await res.json()).reason).toBe('matricula_fuera_de_liga');
  });
  it('409 si ya se envió (no suma dos veces), 403 si es de otro usuario, 404 si no existe', async () => {
    const done = { id: GAME_ID, user_id: 'u1', mode: 'contrarreloj', status: 'finished', league: 'novato', plates: [], started_at: STARTED, server_now: at(121_000), rare_config: {}, recent_submits: 0 };
    expect((await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: [] }), deps({ game: done }).d)).status).toBe(409);
    expect((await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: [] }), deps({ user: { id: 'otro', is_anonymous: true } }).d)).status).toBe(403);
    expect((await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: [] }), deps({ game: null }).d)).status).toBe(404);
    expect((await handleSubmit(post('/api/game/submit', { gameId: 'x', events: [] }), deps().d)).status).toBe(400);
  });
  it('marca como rechazada una partida manipulada y no toca el progreso', async () => {
    const { d, calls } = deps();
    const fast = Array.from({ length: 10 }, (_, i) => ({ t: 'attempt', word: 'barco', at: (i + 1) * 100 }));
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: fast }), d);
    expect(res.status).toBe(422);
    expect((await res.json()).reason).toBe('ritmo_imposible');
    const fin = calls.find((c) => c.fn === 'finalize_game')!.args;
    expect((fin.p_result as { status: string }).status).toBe('rejected');
    expect(fin.p_progress).toBeUndefined();
  });
});

describe('POST /api/account/merge', () => {
  it('fusiona anónimo → cuenta sumando Puntos de Liga', async () => {
    const { d, calls } = deps();
    const res = await handleMerge(post('/api/account/merge', { anonAccessToken: 'anon-token' }), d);
    expect(res.status).toBe(200);
    const args = calls.find((c) => c.fn === 'merge_users')!.args;
    expect(args).toMatchObject({ p_from: 'anon', p_to: 'u1' });
    expect(args.p_progress).toMatchObject({ leaguePoints: 70, games: 2, currentLeague: 'novato' });
  });
  it('rechaza si el destino es anónimo o el origen no lo es', async () => {
    expect((await handleMerge(post('/api/account/merge', { anonAccessToken: 'anon-token' }), deps({ user: { id: 'u1', is_anonymous: true } }).d)).status).toBe(401);
    expect((await handleMerge(post('/api/account/merge', { anonAccessToken: 'tok' }), deps().d)).status).toBe(400);
  });
});

describe('posición en «Mejores partidas»', () => {
  it('si falla la consulta de posición, la partida se guarda igual y la etiqueta se omite', async () => {
    const { d } = deps();
    const rpc = d.rpc;
    d.rpc = (async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'get_game_positions') throw new Error('boom');
      return rpc(fn, args);
    }) as ServerDeps['rpc'];
    const res = await handleSubmit(post('/api/game/submit', { gameId: GAME_ID, events: tenSolves }), d);
    expect(res.status).toBe(200);
    expect((await res.json()).ranks).toEqual({ daily: null, alltime: 3 });
  });
});

describe('diccionario incluido en la función', () => {
  it('si hay palabras locales, no consulta dictionary_snapshot', async () => {
    const { d, calls } = deps({ progress: { data: {}, league_points: 0, version: 0, current_league: 'novato' } });
    d.localWords = () => ['barco', 'barca', 'cabra'];
    const res = await handleStart(post('/api/game/start', { mode: 'contrarreloj' }), d);
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.fn === 'dictionary_snapshot')).toBe(false);
    expect((await res.json()).plates.every((p: { pattern: string }) => ['brc', 'cbr'].includes(p.pattern))).toBe(true);
  });
  it('el diccionario incluido coincide con el archivo de palabras', async () => {
    const { realDictionary } = await import('../../tests/helpers.ts');
    const file = (await import('../../public/data/dictionary.json')).default as { patterns: Record<string, string[]> };
    expect(Object.values(file.patterns).flat().length).toBe(realDictionary().size);
  });
});
