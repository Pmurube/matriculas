import { useEffect, useState } from 'react';
import { dayKey, monthKey, weekKey } from '../game/dates.ts';
import { getLeague, LEAGUES, leagueIndexFor, leagueProgress, type LeagueId } from '../game/leagues.ts';
import type { Progress } from '../game/progression.ts';
import { fetchTopGames, fetchTotalRanking, type AlltimeRow, type MyRanks, type RankingPeriod, type TopGameRow } from '../lib/api.ts';
import { LeagueBar, LeagueChip, LeagueMedal } from './LeagueProgress.tsx';

const fmt = (n: number) => n.toLocaleString('es-ES');

/** Apartado LIGA: liga actual, puntos, progreso, consonantes y rankings. */
export function LeagueView({ progress, online }: { progress: Progress; online: boolean }) {
  const p = leagueProgress(progress.leaguePoints);
  const current = leagueIndexFor(progress.leaguePoints);
  return (
    <section aria-labelledby="league-title" className="space-y-4 sm:space-y-5" data-testid="league-view">
      <Rankings progress={progress} online={online} />

      <div className="panel space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="league-title" className="section-title">Tu liga</h2>
          <LeagueChip id={p.league.id} />
        </div>
        <div className="flex items-center gap-4">
          <LeagueMedal id={p.league.id} className="h-16 w-16 sm:h-20 sm:w-20" />
          <p className="flex items-baseline gap-2">
            <span className="plate-chars text-5xl text-forest" data-testid="league-view-points">{fmt(p.points)}</span>
            <span className="text-sm font-bold text-slate">Puntos de Liga</span>
          </p>
        </div>
        <LeagueBar points={progress.leaguePoints} />
        <p className="text-xs text-slate">1 punto en una partida de Contrarreloj = 1 Punto de Liga. Se acumulan y nunca se pierden.</p>
      </div>

      <div className="panel p-4 sm:p-5">
        <h3 className="section-title mb-1">Consonantes de salida</h3>
        <p className="mb-3 text-sm text-slate">La primera letra de cada matrícula sale de las consonantes desbloqueadas. La segunda y la tercera pueden ser cualquiera.</p>
        <ol className="space-y-1.5" data-testid="league-ladder">
          {LEAGUES.map((l, i) => {
            const unlocked = i <= current;
            return (
              <li key={l.id} className={`tile flex items-center gap-2 px-2.5 py-2 sm:gap-3 sm:px-3 ${i === current ? 'ring-2 ring-forest/40' : ''} ${unlocked ? '' : 'bg-surface'}`} data-unlocked={unlocked}>
                <LeagueMedal id={l.id} className={`h-8 w-8 sm:h-9 sm:w-9 ${unlocked ? '' : 'opacity-40 grayscale'}`} />
                <span className="w-[72px] shrink-0 sm:w-20">
                  <span className={`block text-xs font-black uppercase ${unlocked ? '' : 'text-slate'}`}>{l.name}</span>
                  <span className="block text-[11px] text-slate">{l.min === 0 ? 'Inicio' : `${fmt(l.min)} PL`}</span>
                </span>
                <span className="flex shrink-0 gap-1">
                  {l.unlocks.map((c) => (
                    <span
                      key={c}
                      className={`plate-chars grid h-7 w-7 place-items-center rounded-md border-2 text-base sm:h-8 sm:w-8 sm:text-lg ${unlocked ? 'border-[#111b28] bg-white text-ink shadow-[0_1px_2px_rgb(16_24_40/0.08)]' : 'border-dashed border-ink/20 text-ink/30'}`}
                      aria-label={`${c.toUpperCase()} ${unlocked ? 'desbloqueada' : 'bloqueada'}`}
                    >
                      {c.toUpperCase()}
                    </span>
                  ))}
                </span>
                {i === current && <span className="ml-auto shrink-0 rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-extrabold uppercase text-forest">Actual</span>}
                {i === current + 1 && <span className="ml-auto text-[10px] font-extrabold uppercase tracking-wide text-forest">Próximo</span>}
              </li>
            );
          })}
        </ol>
      </div>

    </section>
  );
}

const PERIODS: { id: RankingPeriod; label: string; hint: string }[] = [
  { id: 'daily', label: 'Hoy', hint: 'Se reinicia cada día (hora de Madrid).' },
  { id: 'weekly', label: 'Semana', hint: 'De lunes a domingo.' },
  { id: 'monthly', label: 'Mes', hint: 'Mes natural.' },
  { id: 'alltime', label: 'Siempre', hint: 'Desde el principio.' },
];

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/** ¿Pertenece el día (YYYY-MM-DD, Madrid) al periodo actual? Mismo criterio que el servidor. */
function inPeriod(day: string, period: RankingPeriod, today: string): boolean {
  if (period === 'alltime') return true;
  if (period === 'daily') return day === today;
  if (period === 'weekly') return weekKey(day) === weekKey(today);
  return monthKey(day) === monthKey(today);
}

function Rankings({ progress, online }: { progress: Progress; online: boolean }) {
  const [tab, setTab] = useState<'games' | 'total'>('games');
  const [period, setPeriod] = useState<RankingPeriod>('alltime');
  const [league, setLeague] = useState<LeagueId | null>(null);
  const [games, setGames] = useState<TopGameRow[] | null>(null);
  const [total, setTotal] = useState<{ rows: AlltimeRow[]; me: MyRanks | null } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!online || tab !== 'games') return;
    let alive = true;
    setGames(null);
    setError(false);
    fetchTopGames(period, league)
      .then((d) => alive && setGames(d ?? []))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [online, tab, period, league, progress.leaguePoints]);

  useEffect(() => {
    if (!online || tab !== 'total') return;
    let alive = true;
    setError(false);
    fetchTotalRanking()
      .then((d) => alive && setTotal(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [online, tab, progress.leaguePoints]);

  const today = dayKey(new Date());
  const localGames = progress.records.filter((r) => inPeriod(r.day, period, today) && (!league || r.league === league));
  const periodInfo = PERIODS.find((p) => p.id === period)!;

  return (
    <div className="panel p-4 sm:p-5" data-testid="rankings">
      <h2 className="section-title mb-3">Clasificación</h2>
      <div role="tablist" aria-label="Clasificaciones" className="mb-3 grid grid-cols-2 gap-2">
        {(['games', 'total'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            data-testid={`ranking-tab-${t}`}
            className={`min-h-11 rounded-xl px-3 py-2 text-xs font-extrabold uppercase tracking-[0.06em] ${tab === t ? 'tab-active' : 'border border-line bg-white hover:border-ink/25'}`}
          >
            {t === 'games' ? 'Mejores partidas' : 'Total'}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === 'games' && (
          <div className="mb-3 space-y-2" data-testid="ranking-filters">
            <div role="radiogroup" aria-label="Periodo" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-white p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={period === p.id}
                  onClick={() => setPeriod(p.id)}
                  data-testid={`period-${p.id}`}
                  className={`min-h-10 rounded-lg text-[11px] font-extrabold uppercase tracking-wide sm:text-xs ${period === p.id ? 'bg-forest text-white' : 'text-slate hover:bg-ink/[0.04]'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate">
              <span className="shrink-0 uppercase tracking-wide">Liga</span>
              <span className="relative flex-1">
                <select
                  value={league ?? ''}
                  onChange={(e) => setLeague((e.target.value || null) as LeagueId | null)}
                  className="min-h-11 w-full appearance-none rounded-xl border border-line bg-white py-2 pl-3 pr-9 text-sm font-bold text-ink"
                  data-testid="league-filter"
                >
                  <option value="">Todas las ligas</option>
                  {LEAGUES.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </label>
            <p className="text-xs text-slate">
              Las 10 partidas con más puntos · {periodInfo.hint} Cada partida cuenta en la liga en la que se jugó.
            </p>
          </div>
        )}

        {!online ? (
          <div className="space-y-3 text-sm" data-testid="ranking-local">
            <p className="tile p-3 text-slate">Las clasificaciones entre jugadores se activan al conectar la base de datos. Aquí no se muestran jugadores ni puntuaciones ficticias.</p>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate">Tus datos en este dispositivo</p>
            {tab === 'games' ? (
              localGames.length === 0 ? (
                <p className="text-slate">No tienes partidas en este periodo y liga.</p>
              ) : (
                <ol className="space-y-1.5" data-testid="ranking-local-games">
                  {localGames.map((r, i) => (
                    <li key={r.gameId} className="tile flex items-center gap-3 px-3 py-2">
                      <span className="plate-chars w-7 text-xl text-slate">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{shortDate(r.date)}</span>
                        <span className="flex items-center gap-1 text-xs text-slate"><LeagueMedal id={r.league} className="h-4 w-4" />{getLeague(r.league).name}</span>
                      </span>
                      <span className="plate-chars text-2xl text-forest">{String(r.score).padStart(4, '0')}</span>
                    </li>
                  ))}
                </ol>
              )
            ) : (
              <p>Puntos de Liga acumulados: <b className="plate-chars text-xl text-forest">{fmt(progress.leaguePoints)}</b></p>
            )}
          </div>
        ) : error ? (
          <p className="text-sm text-warn">No se pudo cargar la clasificación.</p>
        ) : tab === 'games' ? (
          !games ? (
            <p className="text-sm text-muted">Cargando…</p>
          ) : games.length === 0 ? (
            <p className="text-sm text-muted" data-testid="ranking-empty">Aún no hay partidas en este periodo{league ? ` en ${getLeague(league).name}` : ''}.</p>
          ) : (
            <ol className="space-y-1.5" data-testid="ranking-games">
              {games.map((r) => (
                <li key={`${r.position}-${r.played_at}`} className={`tile flex items-center gap-3 px-3 py-2 ${r.is_me ? 'ring-2 ring-forest/40' : ''}`} data-me={r.is_me}>
                  <span className="plate-chars w-7 shrink-0 text-xl text-slate">{r.position}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{r.alias}{r.is_me && <span className="ml-1.5 rounded-full bg-forest-soft px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-forest">Tú</span>}</span>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate">
                      <span className="inline-flex items-center gap-1"><LeagueMedal id={r.league} className="h-4 w-4" />{getLeague(r.league).name}</span>
                      <span aria-hidden>·</span>
                      <span>{shortDate(r.played_at)}</span>
                    </span>
                  </span>
                  <span className="plate-chars shrink-0 text-2xl text-forest">{String(r.score).padStart(4, '0')}</span>
                </li>
              ))}
            </ol>
          )
        ) : !total ? (
          <p className="text-sm text-muted">Cargando…</p>
        ) : (
          <>
            <p className="mb-2 text-xs text-muted">Puntos de Liga acumulados con todas tus partidas. No se reinicia.</p>
            {total.rows.length === 0 ? (
              <p className="text-sm text-muted">Aún no hay puntuaciones.</p>
            ) : (
              <ol className="space-y-1.5" data-testid="ranking-total">
                {total.rows.map((r) => (
                  <li key={r.position} className="tile flex items-center gap-3 px-3 py-2">
                    <span className="plate-chars w-7 shrink-0 text-xl text-slate">{r.position}</span>
                    <span className="min-w-0 flex-1 truncate font-bold">{r.alias}</span>
                    <LeagueChip id={r.league} className="!px-2 !text-xs" />
                    <span className="plate-chars shrink-0 text-2xl text-forest">{fmt(r.league_points)}</span>
                  </li>
                ))}
              </ol>
            )}
            {total.me && (
              <p className="mt-3 rounded-xl bg-forest-soft p-3 text-sm font-bold text-forest">
                {total.me.alltime_position ? `Tu posición: #${total.me.alltime_position}` : 'Juega una partida para entrar en la clasificación Total.'}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
