import type { AchievementId } from '../game/achievements.ts';
import type { GameMode, RareConsonantConfig } from '../game/config.ts';
import type { LeagueId } from '../game/leagues.ts';
import type { GameEvent } from '../game/engine.ts';
import type { PlateSpec } from '../game/plates.ts';
import { accessToken, getSupabase } from './supabase.ts';

/** Posiciones reales tras la partida (solo con Supabase). */
export interface Ranks {
  daily: number | null;
  alltime: number | null;
}

/** Resultado de liga de una partida (mismo formato en local y online). */
export interface LeagueOutcome {
  pointsEarned: number;
  leaguePoints: number;
  before: LeagueId;
  after: LeagueId;
  startedIn: LeagueId;
  promotions: LeagueId[];
  newConsonants: string[];
  recordPosition: number | null;
}

export interface SubmitOk {
  status: 'finished';
  score: number;
  ranks: Ranks;
  league: LeagueOutcome;
  newAchievements: AchievementId[];
}
export interface SubmitRejected {
  status: 'rejected';
  reason: string;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function post<T>(path: string, body: unknown, token?: string | null): Promise<T> {
  const t = token ?? (await accessToken());
  if (!t) throw new ApiError(401, 'Sin sesión');
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 422) return data as T;
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `HTTP ${res.status}`);
  return data as T;
}

export function startOnlineGame(mode: GameMode) {
  return post<{ gameId: string; plates: PlateSpec[]; rareConfig: RareConsonantConfig; league?: LeagueId }>('/api/game/start', { mode });
}

export function submitOnlineGame(gameId: string, events: GameEvent[], clientElapsedMs: number) {
  return post<SubmitOk | SubmitRejected>('/api/game/submit', { gameId, events, clientElapsedMs });
}

export function mergeAnonymous(targetToken: string, anonAccessToken: string) {
  return post<{ status: string }>('/api/account/merge', { anonAccessToken }, targetToken);
}

export type RankingPeriod = 'daily' | 'weekly' | 'monthly' | 'alltime';

/** Una partida de «Mejores partidas». Un jugador puede aparecer varias veces. */
export interface TopGameRow {
  position: number;
  alias: string;
  league: LeagueId;
  played_at: string;
  score: number;
  is_me: boolean;
}

/** Fila de «Total» (Puntos de Liga acumulados). */
export interface AlltimeRow {
  position: number;
  alias: string;
  league_points: number;
  league: LeagueId;
}

export interface MyRanks {
  league: LeagueId;
  league_points: number;
  alltime_position: number | null;
}

/** «Mejores partidas» REALES (Supabase). Sin conexión devuelve null: nunca se simulan jugadores. */
export async function fetchTopGames(period: RankingPeriod, league: LeagueId | null): Promise<TopGameRow[] | null> {
  const p = getSupabase();
  if (!p) return null;
  const sb = await p;
  const { data, error } = await sb.rpc('get_top_games', { p_period: period, p_league: league, p_limit: 10 });
  if (error) throw new Error(error.message);
  return (data ?? []) as TopGameRow[];
}

/** «Total» REAL (Supabase) y tu posición. */
export async function fetchTotalRanking(): Promise<{ rows: AlltimeRow[]; me: MyRanks | null } | null> {
  const p = getSupabase();
  if (!p) return null;
  const sb = await p;
  const [alltime, me] = await Promise.all([sb.rpc('get_alltime_ranking', { p_limit: 20 }), sb.rpc('get_my_ranks')]);
  if (alltime.error) throw new Error(alltime.error.message);
  return { rows: (alltime.data ?? []) as AlltimeRow[], me: (me.data ?? null) as MyRanks | null };
}
