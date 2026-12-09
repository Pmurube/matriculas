import { leagueProgress, getLeague, type LeagueId } from '../game/leagues.ts';
import { leagueIcon } from './brand.ts';

const fmt = (n: number) => n.toLocaleString('es-ES');

/** Medalla de liga (PNG original, proporción intacta). */
export function LeagueMedal({ id, className = 'h-6 w-6' }: { id: LeagueId; className?: string }) {
  return <img src={leagueIcon(id)} alt="" aria-hidden draggable={false} className={`${className} shrink-0 object-contain`} data-testid={`league-medal-${id}`} />;
}

/** Insignia de liga: medalla + nombre. */
export function LeagueChip({ id, className = '' }: { id: LeagueId; className?: string }) {
  const l = getLeague(id);
  return (
    <span className={`chip border border-line bg-white py-1 pl-1.5 pr-3 shadow-[0_1px_2px_rgb(16_24_40/0.06)] ${className}`} data-testid="league-chip">
      <LeagueMedal id={l.id} className="h-6 w-6" />
      {l.name}
    </span>
  );
}

/** Barra de progreso hacia la siguiente liga. */
export function LeagueBar({ points, compact = false }: { points: number; compact?: boolean }) {
  const p = leagueProgress(points);
  const pct = Math.round(p.ratio * 100);
  return (
    <div className="w-full">
      <div
        className={`progress-track ${compact ? 'h-2' : 'h-2.5'}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={p.next ? `Progreso hacia ${p.next.name}: ${pct} %` : 'Liga máxima alcanzada'}
        data-testid="league-bar"
      >
        <div className="progress-fill transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className={`mt-1.5 text-muted ${compact ? 'text-xs' : 'text-sm'}`} data-testid="league-next">
        {p.next ? <>Faltan <b className="text-forest">{fmt(p.remaining)}</b> para {p.next.name}</> : 'Has llegado a la liga máxima'}
      </p>
    </div>
  );
}

/** Franja de la pantalla principal: liga, puntos y progreso. Lleva a LIGA. */
export function LeagueStrip({ points, onOpen }: { points: number; onOpen: () => void }) {
  const p = leagueProgress(points);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:border-ink/20 sm:gap-4 sm:px-4"
      data-testid="league-strip"
      aria-label={`Liga ${p.league.name}, ${fmt(p.points)} Puntos de Liga. Ver liga`}
    >
      <LeagueChip id={p.league.id} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate">Puntos de Liga</span>
          <span className="plate-chars text-xl sm:text-2xl" data-testid="league-points">{fmt(p.points)}</span>
        </span>
        <LeagueBar points={points} compact />
      </span>
    </button>
  );
}
