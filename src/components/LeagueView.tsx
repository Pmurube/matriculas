import { useEffect, useState } from 'react';
import { dayKey } from '../game/dates.ts';
import { LEAGUES, leagueIndexFor, leagueProgress } from '../game/leagues.ts';
import type { Progress } from '../game/progression.ts';
import { fetchRankings, type AlltimeRow, type DailyRow, type MyRanks } from '../lib/api.ts';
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

function Rankings({ progress, online }: { progress: Progress; online: boolean }) {
  const league = leagueProgress(progress.leaguePoints).league;
  const [tab, setTab] = useState<'daily' | 'alltime'>('daily');
  const [data, setData] = useState<{ daily: DailyRow[]; alltime: AlltimeRow[]; me: MyRanks | null } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!online) return;
    let alive = true;
    fetchRankings(league.id)
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [online, league.id, progress.leaguePoints]);

  const todayBest = progress.dailyBest[dayKey(new Date())]?.[league.id];
  return (
    <div className="panel p-4 sm:p-5" data-testid="rankings">
      <h2 className="section-title mb-3">Clasificación</h2>
      <div role="tablist" aria-label="Rankings" className="mb-3 grid grid-cols-2 gap-2">
        {(['daily', 'alltime'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-11 rounded-xl px-3 py-2 text-xs font-extrabold uppercase tracking-[0.06em] ${tab === t ? 'tab-active' : 'border border-line bg-white hover:border-ink/25'}`}>
            {t === 'daily' ? `Hoy · ${league.name}` : 'Histórico'}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {!online ? (
          <div className="space-y-3 text-sm" data-testid="ranking-local">
            <p className="tile p-3 text-slate">Los rankings entre jugadores se activan al conectar la base de datos. Aquí no se muestran jugadores ni puntuaciones ficticias.</p>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate">Tus datos en este dispositivo</p>
            {tab === 'daily' ? (
              <p>Tu mejor partida de hoy en {league.name}: <b className="plate-chars text-xl text-forest">{todayBest ?? '—'}</b></p>
            ) : (
              <p>Puntos de Liga acumulados: <b className="plate-chars text-xl text-forest">{fmt(progress.leaguePoints)}</b></p>
            )}
          </div>
        ) : error ? (
          <p className="text-sm text-warn">No se pudo cargar el ranking.</p>
        ) : !data ? (
          <p className="text-sm text-muted">Cargando…</p>
        ) : (
          <>
            {tab === 'daily' && <p className="mb-2 text-xs text-muted">Mejor partida de hoy de cada jugador de {league.name}. Se reinicia cada día (hora de Madrid).</p>}
            {tab === 'alltime' && <p className="mb-2 text-xs text-muted">Puntos de Liga acumulados. No se reinicia.</p>}
            {(tab === 'daily' ? data.daily : data.alltime).length === 0 ? (
              <p className="text-sm text-muted">Aún no hay puntuaciones.</p>
            ) : (
              <ol className="space-y-1.5">
                {tab === 'daily'
                  ? data.daily.map((r) => (
                      <li key={r.position} className="tile flex items-center gap-3 px-3 py-2">
                        <span className="plate-chars w-8 text-xl text-muted">{r.position}</span>
                        <span className="flex-1 truncate font-bold">{r.alias}</span>
                        <span className="plate-chars text-2xl text-forest">{String(r.score).padStart(4, '0')}</span>
                      </li>
                    ))
                  : data.alltime.map((r) => (
                      <li key={r.position} className="tile flex items-center gap-3 px-3 py-2">
                        <span className="plate-chars w-8 text-xl text-muted">{r.position}</span>
                        <span className="flex-1 truncate font-bold">{r.alias}</span>
                        <LeagueChip id={r.league} className="!px-2 !text-xs" />
                        <span className="plate-chars text-2xl text-forest">{fmt(r.league_points)}</span>
                      </li>
                    ))}
              </ol>
            )}
            {data.me && (
              <p className="mt-3 rounded-xl bg-forest-soft p-3 text-sm font-bold text-forest">
                {tab === 'daily'
                  ? data.me.daily_position ? `Tu posición hoy: #${data.me.daily_position} · ${data.me.daily_score} puntos` : 'Aún no has jugado hoy en tu liga.'
                  : data.me.alltime_position ? `Tu posición histórica: #${data.me.alltime_position}` : 'Juega una partida para entrar en el histórico.'}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
