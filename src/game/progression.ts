import { ACHIEVEMENTS, LEGACY_ACHIEVEMENTS, evaluateAchievements, getAchievement, type AchievementId, type GameFacts, type ProgressTotals } from './achievements.ts';
import { addDays, dayKey } from './dates.ts';
import type { GameState } from './engine.ts';
import { countsForProgress } from './events.ts';
import { leagueFor, leaguesReached, type League, type LeagueId } from './leagues.ts';
import { letterCount, vowelsOf } from './normalize.ts';

/**
 * Progresión del jugador (SPEC.md §13–§15): Puntos de Liga, totales, rachas y trofeos.
 * Lógica PURA y determinista: la usan el navegador (modo local) y el servidor (Supabase),
 * así que las reglas son idénticas en los dos sitios.
 */

export interface AchievementState {
  first: string;
  last: string;
  times: number;
}

export interface GameRecord {
  gameId: string;
  score: number;
  solved: number;
  date: string; // ISO
  day: string; // YYYY-MM-DD Madrid
  league: LeagueId; // liga en la que EMPEZÓ la partida
  bestWord: string;
}

/** Mejor puntuación conseguida con una palabra (sin combo ni reto). */
export interface WordRecord {
  word: string;
  points: number;
  date: string; // ISO
}

export interface Progress {
  version: 2;
  leaguePoints: number;
  games: number;
  solved: number;
  passed: number;
  vowels: number;
  uCount: number;
  iCount: number;
  bestScore: number;
  bestSolved: number;
  bestCombo: number;
  longestWord: string;
  /** Palabras válidas distintas usadas (para «Diccionario andante»). */
  words: string[];
  /** Días (Madrid) con al menos una partida de Contrarreloj completada, ordenados. */
  days: string[];
  streak: { current: number; best: number; lastDay: string | null };
  /** 10 mejores partidas. */
  records: GameRecord[];
  /** 10 palabras con más puntos (una entrada por palabra). */
  bestWords: WordRecord[];
  /** Mejor partida de cada día por liga de inicio (últimos 31 días). */
  dailyBest: Record<string, Partial<Record<LeagueId, number>>>;
  achievements: Partial<Record<AchievementId, AchievementState>>;
  /** Últimas partidas contadas: impide sumar dos veces la misma. */
  counted: string[];
}

export const MAX_RECORDS = 10;
const MAX_COUNTED = 200;
const DAILY_KEEP = 31;

export function emptyProgress(): Progress {
  return {
    version: 2,
    leaguePoints: 0,
    games: 0,
    solved: 0,
    passed: 0,
    vowels: 0,
    uCount: 0,
    iCount: 0,
    bestScore: 0,
    bestSolved: 0,
    bestCombo: 0,
    longestWord: '',
    words: [],
    days: [],
    streak: { current: 0, best: 0, lastDay: null },
    records: [],
    bestWords: [],
    dailyBest: {},
    achievements: {},
    counted: [],
  };
}

/** Normaliza datos guardados (versiones anteriores, campos ausentes o corruptos). */
export function normalizeProgress(raw: unknown): Progress {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Progress>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    ...base,
    leaguePoints: num(r.leaguePoints),
    games: num(r.games),
    solved: num(r.solved),
    passed: num(r.passed),
    vowels: num(r.vowels),
    uCount: num(r.uCount),
    iCount: num(r.iCount),
    bestScore: num(r.bestScore),
    bestSolved: num(r.bestSolved),
    bestCombo: num(r.bestCombo),
    longestWord: typeof r.longestWord === 'string' ? r.longestWord : '',
    words: [...new Set(strs(r.words))],
    days: [...new Set(strs(r.days))].sort(),
    streak: {
      current: num(r.streak?.current),
      best: num(r.streak?.best),
      lastDay: typeof r.streak?.lastDay === 'string' ? r.streak.lastDay : null,
    },
    records: Array.isArray(r.records) ? r.records.slice(0, MAX_RECORDS) : [],
    bestWords: Array.isArray(r.bestWords)
      ? r.bestWords.filter((w): w is WordRecord => !!w && typeof w.word === 'string' && typeof w.points === 'number').slice(0, MAX_RECORDS)
      : [],
    dailyBest: r.dailyBest && typeof r.dailyBest === 'object' ? r.dailyBest : {},
    achievements: normalizeAchievements(r.achievements),
    counted: strs(r.counted).slice(-MAX_COUNTED),
  };
}

function normalizeAchievements(raw: unknown): Progress['achievements'] {
  const out: Progress['achievements'] = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw as Record<string, AchievementState>)) {
    const id = (key in LEGACY_ACHIEVEMENTS ? LEGACY_ACHIEVEMENTS[key] : key) as AchievementId | null;
    if (!id || !getAchievement(id) || !value) continue;
    const prev = out[id];
    out[id] = prev
      ? { first: prev.first < value.first ? prev.first : value.first, last: prev.last > value.last ? prev.last : value.last, times: prev.times + (value.times || 1) }
      : { first: value.first, last: value.last, times: Math.max(1, value.times || 1) };
  }
  return out;
}

/** Une palabras nuevas a la lista de mejores palabras: una entrada por palabra, la de más puntos. */
export function mergeBestWords(current: WordRecord[], incoming: WordRecord[]): WordRecord[] {
  const byWord = new Map<string, WordRecord>();
  for (const w of [...current, ...incoming]) {
    const prev = byWord.get(w.word);
    if (!prev || w.points > prev.points || (w.points === prev.points && w.date < prev.date)) byWord.set(w.word, w);
  }
  return [...byWord.values()]
    .sort((a, b) => b.points - a.points || a.date.localeCompare(b.date) || a.word.localeCompare(b.word))
    .slice(0, MAX_RECORDS);
}

/** Racha vigente: se rompe si ha pasado un día completo sin jugar (sin días de descanso ni comodines). */
export function currentStreak(p: Progress, today: string): number {
  const last = p.streak.lastDay;
  if (!last) return 0;
  return last === today || last === addDays(today, -1) ? p.streak.current : 0;
}

export function totalsOf(p: Progress, today: string): ProgressTotals {
  return {
    solved: p.solved,
    games: p.games,
    vowels: p.vowels,
    uCount: p.uCount,
    iCount: p.iCount,
    distinctWords: p.words.length,
    distinctDays: p.days.length,
    streak: Math.max(currentStreak(p, today), p.streak.best),
  };
}

/** Extrae de una partida terminada los datos que cuentan (mismo cálculo en cliente y servidor). */
export function factsFromState(state: GameState): GameFacts {
  const words = state.rounds.filter((r) => r.outcome === 'solved' && r.word).map((r) => r.word!);
  return {
    mode: state.mode,
    score: state.score,
    solved: words.length,
    passed: state.rounds.filter((r) => r.outcome === 'passed').length,
    maxStreak: state.maxStreak,
    words,
    longestWordLength: words.reduce((m, w) => Math.max(m, letterCount(w)), 0),
    wordScores: state.rounds
      .filter((r) => r.outcome === 'solved' && r.word && r.breakdown)
      .map((r) => ({ word: r.word!, points: r.breakdown!.vowels + r.breakdown!.length + r.breakdown!.rare })),
  };
}

export interface ApplyResult {
  progress: Progress;
  /** false si la partida ya se había contado (no suma nada). */
  counted: boolean;
  pointsEarned: number;
  leagueBefore: League;
  leagueAfter: League;
  /** Ligas alcanzadas en esta partida (puede ser más de una). */
  promotions: League[];
  /** Nuevas consonantes iniciales desbloqueadas. */
  newConsonants: string[];
  /** Trofeos conseguidos POR PRIMERA VEZ en esta partida. */
  fresh: AchievementId[];
  /** Trofeos cumplidos en esta partida (incluye los repetidos). */
  earned: AchievementId[];
  /** Posición entre tus 10 mejores partidas (null si no entra). */
  recordPosition: number | null;
}

/**
 * Aplica una partida TERMINADA. 1 punto de partida = 1 Punto de Liga; nunca se restan.
 * La liga de la partida es la del momento de empezar (`startedLeague`).
 */
export function applyGame(
  before: Progress,
  game: GameFacts,
  meta: { gameId: string; endedAt: Date; startedLeague?: LeagueId },
): ApplyResult {
  const leagueBefore = leagueFor(before.leaguePoints);
  const noop: ApplyResult = { progress: before, counted: false, pointsEarned: 0, leagueBefore, leagueAfter: leagueBefore, promotions: [], newConsonants: [], fresh: [], earned: [], recordPosition: null };
  if (before.counted.includes(meta.gameId)) return noop;

  const day = dayKey(meta.endedAt);
  const iso = meta.endedAt.toISOString();
  const p: Progress = { ...before, words: before.words, days: before.days, counted: [...before.counted, meta.gameId].slice(-MAX_COUNTED) };
  const progressGame = countsForProgress(game.mode);
  const score = Math.max(0, Math.floor(game.score));
  let recordPosition: number | null = null;

  if (progressGame) {
    p.leaguePoints = before.leaguePoints + score;
    p.games = before.games + 1;
    p.solved = before.solved + game.solved;
    p.passed = before.passed + game.passed;
    const vowels = game.words.flatMap((w) => vowelsOf(w));
    p.vowels = before.vowels + vowels.length;
    p.uCount = before.uCount + vowels.filter((v) => v === 'u').length;
    p.iCount = before.iCount + vowels.filter((v) => v === 'i').length;
    p.bestScore = Math.max(before.bestScore, score);
    p.bestSolved = Math.max(before.bestSolved, game.solved);
    p.bestCombo = Math.max(before.bestCombo, game.maxStreak);
    const longest = game.words.reduce((a, w) => (letterCount(w) > letterCount(a) ? w : a), '');
    p.longestWord = letterCount(longest) > letterCount(before.longestWord) ? longest : before.longestWord;
    const wordSet = new Set(before.words);
    for (const w of game.words) wordSet.add(w);
    p.words = [...wordSet];

    // Día jugado y racha (sin duplicar días; sin días de descanso).
    if (!before.days.includes(day)) p.days = [...before.days, day].sort();
    const last = before.streak.lastDay;
    let current = before.streak.current;
    if (last === day) current = Math.max(current, 1);
    else if (last && last === addDays(day, -1)) current += 1;
    else if (!last || last < day) current = 1;
    const lastDay = !last || day > last ? day : last;
    p.streak = { current, best: Math.max(before.streak.best, current), lastDay };

    // Récords y mejor partida diaria por liga de inicio.
    const league = meta.startedLeague ?? leagueBefore.id;
    const bestWord = game.words.reduce((a, w) => (letterCount(w) > letterCount(a) ? w : a), '');
    const rec: GameRecord = { gameId: meta.gameId, score, solved: game.solved, date: iso, day, league, bestWord };
    const records = [...before.records, rec].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, MAX_RECORDS);
    const idx = records.indexOf(rec);
    recordPosition = idx >= 0 ? idx + 1 : null;
    p.records = records;
    p.bestWords = mergeBestWords(before.bestWords, (game.wordScores ?? []).map((w) => ({ ...w, date: iso })));
    const todays = { ...(before.dailyBest[day] ?? {}) };
    todays[league] = Math.max(todays[league] ?? 0, score);
    const dailyBest = { ...before.dailyBest, [day]: todays };
    for (const k of Object.keys(dailyBest).sort().slice(0, -DAILY_KEEP)) delete dailyBest[k];
    p.dailyBest = dailyBest;
  }

  // Trofeos.
  const earned = evaluateAchievements({ game, totals: totalsOf(p, day) });
  const achievements = { ...before.achievements };
  const fresh: AchievementId[] = [];
  for (const id of earned) {
    const prev = achievements[id];
    const def = getAchievement(id)!;
    if (!prev) {
      fresh.push(id);
      achievements[id] = { first: iso, last: iso, times: 1 };
    } else if (def.repeatable) {
      achievements[id] = { ...prev, last: iso, times: prev.times + 1 };
    }
  }
  p.achievements = achievements;

  const leagueAfter = leagueFor(p.leaguePoints);
  const promotions = leaguesReached(before.leaguePoints, p.leaguePoints);
  return {
    progress: p,
    counted: true,
    pointsEarned: progressGame ? score : 0,
    leagueBefore,
    leagueAfter,
    promotions,
    newConsonants: promotions.flatMap((l) => l.unlocks),
    fresh,
    earned,
    recordPosition,
  };
}

/** Fusión al vincular una cuenta (SPEC §7): suma puntos y totales, une días, palabras y trofeos. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const days = [...new Set([...a.days, ...b.days])].sort();
  let run = 0;
  let best = Math.max(a.streak.best, b.streak.best);
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const achievements: Progress['achievements'] = { ...a.achievements };
  for (const [id, s] of Object.entries(b.achievements) as [AchievementId, AchievementState][]) {
    const x = achievements[id];
    achievements[id] = x ? { first: x.first < s.first ? x.first : s.first, last: x.last > s.last ? x.last : s.last, times: x.times + s.times } : s;
  }
  const dailyBest: Progress['dailyBest'] = { ...a.dailyBest };
  for (const [day, byLeague] of Object.entries(b.dailyBest)) {
    const merged = { ...(dailyBest[day] ?? {}) };
    for (const [l, v] of Object.entries(byLeague) as [LeagueId, number][]) merged[l] = Math.max(merged[l] ?? 0, v);
    dailyBest[day] = merged;
  }
  const longer = (x: string, y: string) => (letterCount(y) > letterCount(x) ? y : x);
  return {
    version: 2,
    leaguePoints: a.leaguePoints + b.leaguePoints,
    games: a.games + b.games,
    solved: a.solved + b.solved,
    passed: a.passed + b.passed,
    vowels: a.vowels + b.vowels,
    uCount: a.uCount + b.uCount,
    iCount: a.iCount + b.iCount,
    bestScore: Math.max(a.bestScore, b.bestScore),
    bestSolved: Math.max(a.bestSolved, b.bestSolved),
    bestCombo: Math.max(a.bestCombo, b.bestCombo),
    longestWord: longer(a.longestWord, b.longestWord),
    words: [...new Set([...a.words, ...b.words])],
    days,
    streak: { current: run, best, lastDay: days.at(-1) ?? null },
    records: [...a.records, ...b.records].sort((x, y) => y.score - x.score || x.date.localeCompare(y.date)).slice(0, MAX_RECORDS),
    bestWords: mergeBestWords(a.bestWords, b.bestWords),
    dailyBest,
    achievements,
    counted: [...new Set([...a.counted, ...b.counted])].slice(-MAX_COUNTED),
  };
}

/** Lista de trofeos visibles (los ocultos solo si se tienen). */
export function visibleAchievements(p: Progress) {
  return ACHIEVEMENTS.filter((a) => !a.hidden || p.achievements[a.id]);
}
