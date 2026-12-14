import { useCallback, useEffect, useRef, useState } from 'react';
import type { AchievementId } from '../game/achievements.ts';
import { CONTRARRELOJ_MS, RARE_CONSONANTS, type GameMode, type RareConsonantConfig } from '../game/config.ts';
import type { Dictionary } from '../game/dictionary.ts';
import { applyEvent, createGame, finishGame, summarize, type Feedback, type GameEvent, type GameState, type GameSummary } from '../game/engine.ts';
import { countsForProgress, isModePlayable } from '../game/events.ts';
import { leagueFor, unlockedFirstConsonants, type LeagueId } from '../game/leagues.ts';
import { generatePlates } from '../game/plates.ts';
import { applyGame, factsFromState } from '../game/progression.ts';
import { suggestFor, type Suggestion } from '../game/suggestion.ts';
import { randomSeed } from '../game/rng.ts';
import { startOnlineGame, submitOnlineGame, type LeagueOutcome, type Ranks } from '../lib/api.ts';
import { loadLocalProgress, saveLocalProgress } from '../lib/local-store.ts';

export type Phase = 'idle' | 'starting' | 'playing' | 'submitting' | 'result';

export interface GameResult {
  mode: GameMode;
  summary: GameSummary;
  score: number;
  newAchievements: AchievementId[];
  /** Posiciones reales (solo con Supabase). */
  ranks: Ranks | null;
  /** Puntos de Liga, ascensos y consonantes nuevas. null si la partida no cuenta. */
  league: LeagueOutcome | null;
  saved: 'local' | 'online' | 'rejected' | 'error';
  note?: string;
  /** Mejor palabra para una matrícula que no resolviste. */
  suggestion: Suggestion | null;
}

/** Si el servidor tarda más que esto en preparar la partida, se juega sin ranking. */
const START_TIMEOUT_MS = 12_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(Object.assign(new Error('timeout'), { status: 408 })), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

function newGameId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Partida en curso. `leaguePoints` = Puntos de Liga actuales (deciden las consonantes iniciales).
 * `onProgressChange` se llama al terminar para que la app recargue la progresión.
 */
export function useGame(dict: Dictionary | null, online: boolean, leaguePoints: number, onProgressChange: () => void) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [state, setState] = useState<GameState | null>(null);
  const [feedback, setFeedback] = useState<{ id: number; fb: Feedback } | null>(null);
  const [remainingMs, setRemainingMs] = useState(CONTRARRELOJ_MS);
  const [result, setResult] = useState<GameResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const startRef = useRef(0);
  const eventsRef = useRef<GameEvent[]>([]);
  const stateRef = useRef<GameState | null>(null);
  const gameIdRef = useRef<string | null>(null);
  const rareRef = useRef<RareConsonantConfig>(RARE_CONSONANTS);
  const finishingRef = useRef(false);
  const fbId = useRef(0);
  const localIdRef = useRef<string>('');
  const startLeagueRef = useRef<LeagueId>('novato');
  const dictRef = useRef<Dictionary | null>(dict);
  dictRef.current = dict;
  /** Si la partida empezó con sesión online, nunca se mezcla con la progresión local. */
  const onlineAtStartRef = useRef(false);

  const elapsed = () => Math.round(performance.now() - startRef.current);

  const finish = useCallback(async () => {
    const st = stateRef.current;
    if (!st || finishingRef.current) return;
    finishingRef.current = true;
    const final = finishGame(st);
    stateRef.current = final;
    setState(final);
    setPhase('submitting');
    const summary = summarize(final);
    const suggestion = dictRef.current ? suggestFor(final, dictRef.current, rareRef.current) : null;
    const base: GameResult = { mode: final.mode, summary, score: summary.score, newAchievements: [], ranks: null, league: null, saved: 'local', suggestion };

    if (gameIdRef.current) {
      // Online: el servidor valida la partida y es quien suma Puntos de Liga y trofeos.
      try {
        const res = await submitOnlineGame(gameIdRef.current, eventsRef.current, elapsed());
        if (res.status === 'finished') {
          setResult({ ...base, score: res.score, ranks: res.ranks, league: res.league, newAchievements: res.newAchievements, saved: 'online' });
        } else {
          setResult({ ...base, saved: 'rejected', note: `El servidor no ha validado la partida (${res.reason}). No suma Puntos de Liga ni cuenta para el ranking.` });
        }
      } catch {
        setResult({ ...base, saved: 'error', note: 'No se pudo guardar en el servidor. Esta partida no suma Puntos de Liga.' });
      }
    } else if (onlineAtStartRef.current) {
      setResult({ ...base, saved: 'error', note: base.note ?? 'Partida sin conexión con el servidor: no suma Puntos de Liga.' });
    } else {
      // Local (provisional): se aplica una sola vez por id de partida.
      const applied = applyGame(loadLocalProgress(), factsFromState(final), {
        gameId: localIdRef.current,
        endedAt: new Date(),
        startedLeague: startLeagueRef.current,
      });
      if (applied.counted) saveLocalProgress(applied.progress);
      setResult({
        ...base,
        newAchievements: applied.fresh,
        league: applied.counted && countsForProgress(final.mode)
          ? {
              pointsEarned: applied.pointsEarned,
              leaguePoints: applied.progress.leaguePoints,
              before: applied.leagueBefore.id,
              after: applied.leagueAfter.id,
              startedIn: startLeagueRef.current,
              promotions: applied.promotions.map((l) => l.id),
              newConsonants: applied.newConsonants,
              recordPosition: applied.recordPosition,
            }
          : null,
      });
    }
    onProgressChange();
    setPhase('result');
  }, [onProgressChange]);

  const start = useCallback(async (mode: GameMode) => {
    if (!dict || !isModePlayable(mode)) return;
    setPhase('starting');
    setNotice(null);
    setResult(null);
    setFeedback(null);
    finishingRef.current = false;
    eventsRef.current = [];
    gameIdRef.current = null;
    rareRef.current = RARE_CONSONANTS;
    localIdRef.current = newGameId();
    onlineAtStartRef.current = online;
    const league = leagueFor(leaguePoints);
    startLeagueRef.current = league.id;
    let plates = null;
    if (online) {
      try {
        const g = await withTimeout(startOnlineGame(mode), START_TIMEOUT_MS);
        plates = g.plates;
        gameIdRef.current = g.gameId;
        if (g.league) startLeagueRef.current = g.league;
        rareRef.current = g.rareConfig ?? RARE_CONSONANTS;
      } catch (e) {
        const status = (e as { status?: number }).status;
        setNotice(
          status === 429
            ? 'Demasiadas partidas seguidas: esta no sumará Puntos de Liga.'
            : status === 408
              ? 'El servidor ha tardado demasiado: esta partida no sumará Puntos de Liga.'
              : 'Sin conexión con el servidor: esta partida no sumará Puntos de Liga.',
        );
      }
    }
    plates ??= generatePlates(dict, mode, randomSeed(), { allowedFirst: unlockedFirstConsonants(league.min) });
    const st = createGame(mode, plates);
    stateRef.current = st;
    setState(st);
    setRemainingMs(CONTRARRELOJ_MS);
    startRef.current = performance.now();
    setPhase('playing');
  }, [dict, online, leaguePoints]);

  const dispatch = useCallback((ev: GameEvent) => {
    const st = stateRef.current;
    if (!st || !dict || st.finished || finishingRef.current) return;
    if (st.mode === 'contrarreloj' && ev.at >= CONTRARRELOJ_MS) {
      void finish();
      return;
    }
    const { state: next, feedback: fb } = applyEvent(st, ev, { dict, rareConfig: rareRef.current });
    if (fb.kind === 'ignored') return;
    eventsRef.current.push(ev);
    stateRef.current = next;
    setState(next);
    fbId.current += 1;
    setFeedback({ id: fbId.current, fb });
    if (next.finished) void finish();
  }, [dict, finish]);

  const submitWord = useCallback((word: string) => {
    const w = word.trim();
    if (!w) return;
    dispatch({ t: 'attempt', word: w.slice(0, 30), at: elapsed() });
  }, [dispatch]);

  const pass = useCallback(() => dispatch({ t: 'pass', at: elapsed() }), [dispatch]);

  const reset = useCallback(() => {
    setPhase('idle');
    setState(null);
    setResult(null);
    setFeedback(null);
  }, []);

  // Cronómetro de Contrarreloj (tiempo real: no se pausa con los modales).
  useEffect(() => {
    if (phase !== 'playing' || state?.mode !== 'contrarreloj') return;
    const id = window.setInterval(() => {
      const left = CONTRARRELOJ_MS - elapsed();
      setRemainingMs(Math.max(0, left));
      if (left <= 0) void finish();
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, state?.mode, finish]);

  return { phase, state, feedback, remainingMs, result, notice, start, submitWord, pass, reset };
}
