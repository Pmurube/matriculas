import type { ReactNode } from 'react';
import { CATEGORY_LABEL, type AchievementCategory } from '../game/achievements.ts';
import { dayKey } from '../game/dates.ts';
import type { Dictionary } from '../game/dictionary.ts';
import { getLeague } from '../game/leagues.ts';
import { plateLetters } from '../game/normalize.ts';
import { currentStreak, totalsOf, visibleAchievements, type Progress } from '../game/progression.ts';
import { raeUrl, wordOfDay } from '../game/word-of-day.ts';
import { BadgeArt } from './BadgeArt.tsx';
import { TROPHY_ACCENT } from './brand.ts';
import { PlateWord } from './Plate.tsx';

const fmt = (n: number) => n.toLocaleString('es-ES');
const ORDER: AchievementCategory[] = ['habilidad', 'palabras', 'constancia', 'rachas', 'competicion', 'eventos'];

/* ── Iconos de estadísticas (SVG, mismo trazo que la referencia) ─────────────── */
type Tone = 'forest' | 'sky' | 'amber' | 'grape';
const TONE: Record<Tone, string> = {
  forest: 'bg-forest-soft text-forest',
  sky: 'bg-sky-soft text-sky',
  amber: 'bg-amber-soft text-amber',
  grape: 'bg-grape-soft text-grape',
};
const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 sm:h-6 sm:w-6" fill="currentColor" aria-hidden>
    {children}
  </svg>
);
const txt = (t: string, size = 15) => (
  <span className="font-black leading-none" style={{ fontSize: size }} aria-hidden>
    {t}
  </span>
);
const ICONS = {
  partidas: svg(<path d="M7.5 7h9A4.5 4.5 0 0 1 21 11.5v3.2a2.8 2.8 0 0 1-5 1.7L14.7 15H9.3L8 16.4a2.8 2.8 0 0 1-5-1.7v-3.2A4.5 4.5 0 0 1 7.5 7Zm.5 2.5v1.3H6.7v1.4H8v1.3h1.4v-1.3h1.3v-1.4H9.4V9.5H8Zm7.8.2a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm-1.9 1.9a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z" />),
  resueltas: svg(<path d="M3.5 7h17A1.5 1.5 0 0 1 22 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 15.5v-7A1.5 1.5 0 0 1 3.5 7Zm.5 2v6h2V9H4Zm4.5 2v2h11v-2h-11Z" />),
  pasadas: svg(<path d="M3 6.5v11l8-5.5-8-5.5Zm9 0v11l8-5.5-8-5.5Z" />),
  mejor: svg(<path d="M7 3h10v2h3v2.5A4.5 4.5 0 0 1 16.3 12 5 5 0 0 1 13 14.4V17h3v3H8v-3h3v-2.6A5 5 0 0 1 7.7 12 4.5 4.5 0 0 1 4 7.5V5h3V3Zm0 4H6v.5a2.5 2.5 0 0 0 1.2 2.1A6 6 0 0 1 7 8V7Zm10 0v1c0 .6 0 1.1-.2 1.6A2.5 2.5 0 0 0 18 7.5V7h-1Z" />),
  estrella: svg(<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 2.8Z" />),
  rayo: svg(<path d="M13.5 2 5 13.5h6L9.8 22 19 10h-6l.5-8Z" />),
  letraA: txt('A', 18),
  vocales: (
    <span className="grid grid-cols-2 gap-x-0.5 text-[10px] font-black leading-[1.05] sm:text-[11px]" aria-hidden>
      <span>A</span><span>E</span><span>O</span><span>U</span>
    </span>
  ),
  letraU: txt('U', 19),
  letraI: txt('I', 19),
  aa: txt('Aa', 15),
};

function Stat({ icon, tone, label, value }: { icon: ReactNode; tone: Tone; label: string; value: string }) {
  return (
    <div className="tile flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
      <span className={`icon-dot h-9 w-9 sm:h-12 sm:w-12 ${TONE[tone]}`}>{icon}</span>
      <span className="min-w-0">
        <dt className="text-[10px] font-extrabold uppercase leading-tight tracking-[0.06em] text-slate">{label}</dt>
        <dd className="mt-0.5 truncate text-base font-black text-forest min-[400px]:text-lg sm:text-xl">{value}</dd>
      </span>
    </div>
  );
}

/** Apartado GARAJE: palabra del día, racha, estadísticas, récords y trofeos. */
export function GarageView({ progress, online, dict }: { progress: Progress; online: boolean; dict: Dictionary | null }) {
  const today = dayKey(new Date());
  const streak = currentStreak(progress, today);
  const totals = totalsOf(progress, today);
  const visible = visibleAchievements(progress);
  const got = visible.filter((a) => progress.achievements[a.id]).length;
  const playedToday = progress.streak.lastDay === today;
  const wod = dict ? wordOfDay(dict, today) : null;
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

  const stats: [keyof typeof ICONS, Tone, string, string][] = [
    ['partidas', 'forest', 'Partidas', fmt(progress.games)],
    ['resueltas', 'sky', 'Matrículas resueltas', fmt(progress.solved)],
    ['pasadas', 'amber', 'Pasadas', fmt(progress.passed)],
    ['mejor', 'forest', 'Mejor partida', fmt(progress.bestScore)],
    ['estrella', 'amber', 'Más resueltas', fmt(progress.bestSolved)],
    ['rayo', 'grape', 'Mejor combo', fmt(progress.bestCombo)],
    ['letraA', 'sky', 'Palabras distintas', fmt(totals.distinctWords)],
    ['vocales', 'forest', 'Vocales usadas', fmt(progress.vowels)],
    ['letraU', 'forest', 'Letras U', fmt(progress.uCount)],
    ['letraI', 'forest', 'Letras I', fmt(progress.iCount)],
    ['aa', 'grape', 'Palabra más larga', progress.longestWord ? progress.longestWord.toUpperCase() : '—'],
  ];

  return (
    <section aria-labelledby="garage-title" className="space-y-4 sm:space-y-5" data-testid="garage-view">
      <h2 id="garage-title" className="sr-only">Garaje</h2>
      <p className="text-sm text-slate">{online ? 'Datos de tu cuenta.' : 'Datos guardados en este dispositivo (provisional, no cuentan para rankings).'}</p>

      {wod && (
        <div className="panel p-4 sm:p-5" data-testid="word-of-day">
          <h3 className="section-title">Palabra del día</h3>
          <p className="mt-1 text-sm text-slate">Aprende una palabra cada día, por si te toca. Es la misma para todos.</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <PlateWord word={wod.word} className="w-full shrink-0" maxWidth={280} label={`Palabra del día: ${wod.word.toUpperCase()}, matrícula ${plateLetters(wod.pattern)}`} />
            <span className="sr-only" data-testid="word-of-day-word">{wod.word}</span>
            <div className="text-sm text-slate sm:border-l sm:border-line sm:pl-6">
              <p>
                Matrícula <b className="plate-chars text-base text-ink">{plateLetters(wod.pattern)}</b>.{' '}
                {wod.others === 0 ? 'Es la única solución de esta matrícula.' : `Esta matrícula tiene ${wod.others} ${wod.others === 1 ? 'solución más' : 'soluciones más'}.`}
              </p>
              <a href={raeUrl(wod.word)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-bold text-sky underline underline-offset-2">
                Ver significado en la RAE
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="panel flex items-center gap-4 p-4 sm:p-5" data-testid="streak">
        <span
          className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${streak > 0 ? '' : 'opacity-60 grayscale'}`}
          style={{ background: 'linear-gradient(160deg, #7a4ee3 0%, #5b31c9 100%)', boxShadow: '0 6px 14px -6px rgb(91 49 201 / 0.6)' }}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
            <path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4S9 12 11 12c0-4 1-9 1-9Z" />
          </svg>
        </span>
        <span className="flex-1">
          <span className="section-title block text-[11px]">Racha de conducción</span>
          <span className="block">
            <b className="text-3xl font-black" data-testid="streak-current">{streak}</b> <span className="text-lg font-extrabold">{streak === 1 ? 'día' : 'días'}</span>
          </span>
          <span className="block text-sm text-slate">
            Mejor racha: {progress.streak.best} · {progress.days.length} {progress.days.length === 1 ? 'día jugado' : 'días jugados'}
            {playedToday ? ' · Hoy ya cuenta' : ''}
          </span>
        </span>
      </div>

      <div className="panel p-3 sm:p-5">
        <h3 className="section-title mb-3 px-1 sm:px-0">Estadísticas</h3>
        <dl className="grid grid-cols-1 gap-2 min-[350px]:grid-cols-2 sm:gap-3 lg:grid-cols-4" data-testid="stats">
          {stats.map(([icon, tone, label, value]) => (
            <Stat key={label} icon={ICONS[icon]} tone={tone} label={label} value={value} />
          ))}
        </dl>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5" data-testid="records-section">
        <div className="panel p-4 sm:p-5">
          <h3 className="section-title mb-3">Mejores palabras</h3>
          {progress.bestWords.length === 0 ? (
            <p className="text-sm text-slate">Tus 10 palabras con más puntos aparecerán aquí.</p>
          ) : (
            <ol className="space-y-1.5" data-testid="best-words">
              {progress.bestWords.map((w, i) => (
                <li key={w.word} className="tile flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="plate-chars w-6 text-center text-xl text-slate">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate uppercase">{w.word}</b>
                    <span className="block text-xs text-slate">{shortDate(w.date)}</span>
                  </span>
                  <span className="chip bg-forest-soft text-forest">+{w.points}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-[11px] text-slate">Vocales + longitud + consonantes raras (sin combo).</p>
        </div>

        <div className="panel p-4 sm:p-5">
          <h3 className="section-title mb-3">Mejores partidas</h3>
          {progress.records.length === 0 ? (
            <p className="text-sm text-slate">Tus 10 mejores partidas aparecerán aquí.</p>
          ) : (
            <ol className="space-y-1.5" data-testid="records">
              {progress.records.map((r, i) => (
                <li key={r.gameId} className="tile flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="plate-chars w-6 text-center text-xl text-slate">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block">{shortDate(r.date)}</b>
                    <span className="block text-xs text-slate">{getLeague(r.league).name} · {r.solved} {r.solved === 1 ? 'resuelta' : 'resueltas'}</span>
                  </span>
                  <span className="plate-chars text-2xl text-forest">{String(r.score).padStart(4, '0')}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="panel p-3 sm:p-5">
        <div className="mb-3 flex items-baseline justify-between px-1 sm:px-0">
          <h3 className="section-title">Trofeos</h3>
          <span className="text-sm font-bold text-slate" data-testid="trophy-count">{got} de {visible.length}</span>
        </div>
        {ORDER.map((cat) => {
          const list = visible.filter((a) => a.category === cat);
          if (list.length === 0) return null;
          return (
            <div key={cat} className="mb-6 last:mb-0">
              <h4 className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate sm:px-0">{CATEGORY_LABEL[cat]}</h4>
              {cat === 'competicion' && <p className="mb-2 px-1 text-xs text-slate sm:px-0">Se conceden al cerrar cada periodo con el ranking real (requiere la base de datos).</p>}
              <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3" data-testid={`trophies-${cat}`}>
                {list.map((a) => {
                  const state = progress.achievements[a.id];
                  const goal = !state && a.goal ? a.goal(totals) : null;
                  const accent = TROPHY_ACCENT[a.id] ?? '#2f6b3c';
                  return (
                    <li
                      key={a.id}
                      className="tile relative flex flex-col items-center gap-1.5 overflow-hidden px-3 pb-3 pt-4 text-center sm:px-4 sm:pb-4 sm:pt-5"
                      data-unlocked={Boolean(state)}
                      data-id={a.id}
                    >
                      {state && <span className="absolute inset-y-0 left-0 w-1" style={{ background: accent }} aria-hidden />}
                      {/* Pendiente: icono en blanco y negro. Conseguido: a todo color. */}
                      <BadgeArt
                        id={a.id}
                        locked={!state}
                        className={`h-14 w-14 transition-[filter,opacity] duration-300 sm:h-[72px] sm:w-[72px] ${state ? '' : 'opacity-60 grayscale'}`}
                      />
                      <span className="mt-1 text-[15px] font-black leading-tight sm:text-[17px]">{a.name}</span>
                      <span className="text-xs leading-snug text-slate sm:text-sm">{a.description}</span>
                      {a.note && !state && <span className="text-[11px] font-bold text-warn">{a.note}</span>}
                      {goal && (
                        <span className="mt-1 w-full max-w-[200px]">
                          <span className="progress-track block h-1.5"><span className="progress-fill block" style={{ width: `${Math.round((goal.value / goal.target) * 100)}%` }} /></span>
                          <span className="mt-1 block text-[11px] text-slate">{fmt(goal.value)} / {fmt(goal.target)}</span>
                        </span>
                      )}
                      <span className={`mt-auto pt-1 text-xs font-extrabold uppercase tracking-[0.08em] ${state ? 'text-forest' : 'text-slate'}`}>
                        {state ? (state.times > 1 ? `Conseguido ×${state.times}` : 'Conseguido') : 'Pendiente'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
