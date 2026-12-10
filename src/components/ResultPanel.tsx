import { ACHIEVEMENTS } from '../game/achievements.ts';
import { MODE_LABEL } from '../game/config.ts';
import type { GameState } from '../game/engine.ts';
import { getLeague } from '../game/leagues.ts';
import { plateLetters } from '../game/normalize.ts';
import { raeUrl } from '../game/word-of-day.ts';
import type { GameResult } from '../hooks/useGame.ts';
import { BadgeArt } from './BadgeArt.tsx';
import { LeagueBar, LeagueChip, LeagueMedal } from './LeagueProgress.tsx';

const fmt = (n: number) => n.toLocaleString('es-ES');

export function ResultPanel({ result, state, onReplay, onHome }: { result: GameResult; state: GameState; onReplay: () => void; onHome: () => void }) {
  const s = result.summary;
  const solved = state.rounds.filter((r) => r.outcome === 'solved');
  const passed = state.rounds.filter((r) => r.outcome === 'passed');
  const ach = ACHIEVEMENTS.filter((a) => result.newAchievements.includes(a.id));
  const lg = result.league;
  // Mejor palabra con el mismo criterio que el Garaje: vocales + longitud + rareza (sin combo).
  const bestWord = solved.reduce<{ word: string; points: number } | null>((best, r) => {
    if (!r.word || !r.breakdown) return best;
    const points = r.breakdown.vowels + r.breakdown.length + r.breakdown.rare;
    return !best || points > best.points ? { word: r.word, points } : best;
  }, null);
  const promoted = lg && lg.promotions.length > 0;
  return (
    <section aria-labelledby="result-title" className="animate-rise space-y-4" data-testid="result">
      <h2 id="result-title" className="text-center text-sm font-extrabold uppercase tracking-[0.14em] text-slate">
        Fin del trayecto · {MODE_LABEL[result.mode]}
      </h2>
      {result.note && <p className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">{result.note}</p>}

      {promoted && (
        <div className="panel animate-pop border-2 p-4 text-center" style={{ borderColor: getLeague(lg.after).color }} role="status" data-testid="promotion">
          <p className="section-title">¡Ascenso de liga!</p>
          <p className="mt-2 flex flex-col items-center justify-center gap-2 text-2xl font-black">
            <LeagueMedal id={lg.after} className="h-16 w-16" />
            <LeagueChip id={lg.after} className="!text-base" />
          </p>
          {lg.newConsonants.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-muted">Nuevas consonantes de salida</p>
              <p className="mt-1 flex justify-center gap-1.5" data-testid="new-consonants">
                {lg.newConsonants.map((c) => (
                  <span key={c} className="plate-chars grid h-9 w-9 place-items-center rounded-md border-2 border-[#111b28] bg-white text-xl">{c.toUpperCase()}</span>
                ))}
              </p>
            </div>
          )}
        </div>
      )}

      {lg && (
        <div className="panel space-y-2 p-4" data-testid="result-league">
          <div className="flex items-center justify-between gap-2">
            <p className="section-title text-[11px]">Puntos de Liga</p>
            <LeagueChip id={lg.after} />
          </div>
          <p className="flex items-baseline gap-2">
            <span className="plate-chars text-4xl text-forest" data-testid="result-league-points">{fmt(lg.leaguePoints)}</span>
            <span className="text-sm font-bold text-forest" data-testid="result-league-earned">+{fmt(lg.pointsEarned)}</span>
          </p>
          <LeagueBar points={lg.leaguePoints} />
        </div>
      )}

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Puntos', String(result.score)],
          ['Resueltas', String(s.solved)],
          ['Pasadas', String(s.passed)],
          ['Mejor combo', String(s.bestCombo)],
        ].map(([k, v]) => (
          <div key={k} className="tile p-3">
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate">{k}</dt>
            <dd className="plate-chars mt-1 text-3xl text-forest" data-testid={`result-${k}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="panel p-4">
        <p className="section-title text-[11px]">Mejor palabra</p>
        <p className="mt-1 text-xl font-black uppercase">{bestWord ? `${bestWord.word} · +${bestWord.points}` : '—'}</p>
      </div>
      {result.suggestion && (
        <div className="panel p-4" data-testid="suggestion">
          <p className="section-title text-[11px]">Sugerencia</p>
          <p className="mt-1 text-xs text-muted">
            {result.suggestion.from === 'passed' ? 'Para una matrícula que pasaste' : 'Para la matrícula que se quedó en pantalla'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="plate-chars rounded-md border-2 border-[#111b28] bg-white px-2 py-0.5 text-2xl" data-testid="suggestion-pattern">{plateLetters(result.suggestion.pattern)}</span>
            <span className="text-sm text-muted" aria-hidden>→</span>
            <a href={raeUrl(result.suggestion.word)} target="_blank" rel="noopener noreferrer" className="text-xl font-black uppercase underline decoration-ink/20 underline-offset-4 hover:decoration-ink" data-testid="suggestion-word">
              {result.suggestion.word}
            </a>
            <span className="chip bg-forest-soft text-forest">+{result.suggestion.points}</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            {result.suggestion.solutions === 1 ? 'Es la única solución de esta matrícula.' : `Es la que más puntos da de sus ${result.suggestion.solutions} soluciones.`} Toca la palabra para ver su significado en la RAE.
          </p>
        </div>
      )}
      {(result.ranks?.daily || result.ranks?.alltime || lg?.recordPosition) && (
        <div className="panel flex flex-wrap gap-2 p-4" data-testid="result-ranks">
          {result.ranks?.daily ? <span className="chip bg-forest-soft text-forest" data-testid="rank-daily">#{result.ranks.daily} en mejores partidas de hoy</span> : null}
          {result.ranks?.alltime ? <span className="chip bg-forest-soft text-forest" data-testid="rank-total">#{result.ranks.alltime} en Total</span> : null}
          {lg?.recordPosition ? <span className="chip bg-slate-soft">Tu récord nº {lg.recordPosition}</span> : null}
        </div>
      )}
      {ach.length > 0 && (
        <div className="panel p-4" data-testid="result-badges">
          <p className="mb-3 section-title text-[11px]">Trofeos conseguidos</p>
          <ul className="flex flex-wrap gap-4">
            {ach.map((a) => (
              <li key={a.id} className="animate-pop flex w-20 flex-col items-center gap-1 text-center">
                <BadgeArt id={a.id} className="h-16 w-16" />
                <span className="text-xs font-bold leading-tight">{a.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="panel p-4 text-sm">
        <summary className="font-bold">Matrículas ({solved.length} resueltas · {passed.length} pasadas)</summary>
        <ul className="mt-3 grid gap-1 sm:grid-cols-2">
          {state.rounds.map((r) => (
            <li key={r.index} className="flex justify-between gap-2 border-b border-ink/5 py-1">
              <span className="plate-chars text-lg">{plateLetters(r.pattern)}</span>
              <span className={r.outcome === 'solved' ? 'font-bold uppercase' : 'text-muted'}>{r.outcome === 'solved' ? `${r.word} +${r.breakdown?.total}` : 'pasada'}</span>
            </li>
          ))}
        </ul>
      </details>
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <button type="button" className="btn-primary" onClick={onReplay} data-testid="replay">Volver a jugar</button>
        <button type="button" className="btn-secondary" onClick={onHome}>Inicio</button>
      </div>
    </section>
  );
}
