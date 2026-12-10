import type { ReactNode } from 'react';
import { LEAGUES } from '../game/leagues.ts';
import { formatScore } from '../game/normalize.ts';
import { ICON_BEST, ICON_SCORE, leagueIcon } from './brand.ts';

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function Dot({ src, tone, testId }: { src: string; tone: string; testId?: string }) {
  return (
    <span className={`icon-dot h-11 w-11 sm:h-14 sm:w-14 ${tone}`}>
      <img src={src} alt="" aria-hidden draggable={false} className="h-7 w-7 object-contain sm:h-9 sm:w-9" data-testid={testId} />
    </span>
  );
}

function Body({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate sm:text-[11px]">{label}</span>
      {children}
    </span>
  );
}

/**
 * Tarjetas de Jugar: Puntuación, Tu mejor y Liga.
 * La tarjeta Liga muestra la medalla de la liga actual (misma imagen que en LIGA).
 * `onLeague` sin definir (durante la partida): la tarjeta solo informa de la liga, no navega.
 * Móvil: Puntuación y Tu mejor en dos columnas; Liga ocupa toda la fila.
 */
export function StatCards({ score, best, leagueName, onLeague }: { score: number; best: number | null; leagueName: string; onLeague?: () => void }) {
  // La liga llega por su nombre (así App.tsx no cambia); los nombres de LEAGUES son únicos.
  const leagueId = LEAGUES.find((l) => l.name === leagueName)?.id ?? LEAGUES[0].id;
  const leagueInner = (
    <>
      <Dot src={leagueIcon(leagueId)} tone="border border-line bg-[#faf6f0]" testId={`stat-league-icon-${leagueId}`} />
      <Body label="Liga">
        <span className="mt-0.5 block truncate text-base font-extrabold sm:text-lg">{leagueName}</span>
        {onLeague && <span className="block text-xs text-muted">Ver ranking</span>}
      </Body>
      {onLeague && <Chevron />}
    </>
  );
  const box = 'card flex items-center gap-3 p-3 sm:gap-4 sm:p-4';
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
      <div className={box}>
        <Dot src={ICON_SCORE} tone="bg-forest-soft" />
        <Body label="Puntuación">
          <span className="plate-chars mt-1 block text-3xl text-forest sm:text-[34px]" data-testid="score">{formatScore(score)}</span>
        </Body>
      </div>
      <div className={box}>
        <Dot src={ICON_BEST} tone="bg-amber-soft" />
        <Body label="Tu mejor">
          <span className="plate-chars mt-1 block text-3xl text-[#3a3f47] sm:text-[34px]" data-testid="best">{best ? formatScore(best) : '—'}</span>
        </Body>
      </div>
      {onLeague ? (
        <button type="button" onClick={onLeague} className={`${box} col-span-2 text-left transition-colors hover:border-ink/20 sm:col-span-1`} data-testid="stat-league">
          {leagueInner}
        </button>
      ) : (
        <div className={`${box} col-span-2 sm:col-span-1`} data-testid="stat-league">{leagueInner}</div>
      )}
    </div>
  );
}
