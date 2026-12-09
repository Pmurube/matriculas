import { useEffect, useState } from 'react';
import { MODE_LABEL, type GameMode } from './game/config.ts';
import type { Dictionary } from './game/dictionary.ts';
import { PERMANENT_MODE, playableModes } from './game/events.ts';
import { leagueFor } from './game/leagues.ts';
import { AccountModal } from './components/AccountModal.tsx';
import { AnswerForm } from './components/AnswerForm.tsx';
import { FeedbackBar } from './components/FeedbackBar.tsx';
import { GameHud } from './components/GameHud.tsx';
import { GarageView } from './components/GarageView.tsx';
import { Header, SectionTabs, type Overlay, type Section } from './components/Header.tsx';
import { HowToPlayModal } from './components/HowToPlayModal.tsx';
import { LeagueStrip } from './components/LeagueProgress.tsx';
import { LeagueView } from './components/LeagueView.tsx';
import { ModeSelector } from './components/ModeSelector.tsx';
import { ConsonantHint, Plate } from './components/Plate.tsx';
import { ResultPanel } from './components/ResultPanel.tsx';
import { StatCards } from './components/StatCards.tsx';
import { useAccount } from './hooks/useAccount.ts';
import { useGame } from './hooks/useGame.ts';
import { useProgress } from './hooks/useProgress.ts';
import { loadDictionary } from './lib/dictionary-loader.ts';
import { ONLINE } from './lib/env.ts';

/**
 * SPA de una sola pantalla (SPEC §6): JUGAR (protagonista), LIGA y GARAJE conviven aquí,
 * sin rutas ni recargas. Al entrar se puede jugar inmediatamente.
 */
export default function App() {
  const [dict, setDict] = useState<Dictionary | null>(null);
  const [dictError, setDictError] = useState(false);
  const modes = playableModes();
  const [mode, setMode] = useState<GameMode>(PERMANENT_MODE);
  const [section, setSection] = useState<Section>('jugar');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const { account, updateAlias, linkEmail, signOut } = useAccount();
  const online = ONLINE && account.status === 'ready';
  const { progress, error: progressError, reload } = useProgress(online ? 'online' : 'local');
  const game = useGame(dict, online, progress.leaguePoints, reload);
  const league = leagueFor(progress.leaguePoints);

  useEffect(() => {
    loadDictionary().then(setDict).catch(() => setDictError(true));
  }, []);

  const playing = game.phase === 'playing' || game.phase === 'submitting' || game.phase === 'starting';
  const st = game.state;
  const plate = st && !st.finished ? st.plates[st.index] : null;
  const fb = game.feedback?.fb;
  const pulse = game.feedback && (fb?.kind === 'correct' ? { kind: 'pop' as const, id: game.feedback.id } : fb?.kind === 'wrong' ? { kind: 'shake' as const, id: game.feedback.id } : null);

  const start = () => {
    setSection('jugar');
    void game.start(modes.includes(mode) ? mode : PERMANENT_MODE);
  };
  /** Logo = volver a la pantalla principal (salvo durante el segundo en que se valida una partida). */
  const goHome = () => {
    setOverlay(null);
    setSection('jugar');
    if (game.phase !== 'submitting' && game.phase !== 'starting') game.reset();
  };
  const openLeague = () => setSection('liga');

  return (
    <div className="mx-auto min-h-dvh max-w-[1040px] sm:px-6 sm:py-8">
      <div className="min-h-dvh overflow-hidden bg-white sm:min-h-0 sm:rounded-[28px] sm:border sm:border-line sm:shadow-[0_1px_2px_rgb(16_24_40/0.04),0_30px_70px_-30px_rgb(16_24_40/0.28)]">
        <Header open={setOverlay} onHome={goHome} />
        {!playing && <SectionTabs value={section} onChange={setSection} />}
        <main className="space-y-5 bg-gradient-to-b from-surface to-white px-4 py-5 sm:space-y-6 sm:px-12 sm:py-8">
          {dictError && <p role="alert" className="rounded-xl bg-warn-soft p-4 text-sm text-warn">No se pudo cargar el diccionario. Recarga la página.</p>}
          {progressError && <p role="alert" className="rounded-xl bg-warn-soft p-3 text-sm text-warn">{progressError}</p>}
          {game.notice && <p role="status" className="rounded-xl bg-asphalt p-3 text-sm">{game.notice}</p>}

          {section === 'jugar' && game.phase === 'idle' && (
            <section aria-label="Jugar" className="space-y-5" data-testid="home">
              {modes.length > 1 && <ModeSelector value={mode} onChange={setMode} />}
              <LeagueStrip points={progress.leaguePoints} onOpen={openLeague} />
              <Plate score={0} pattern="brc" label="Matrícula de ejemplo 0000 BRC" />
              <p className="text-center text-sm text-slate sm:text-[15px]">Las letras son el reto. Los números, tu puntuación. Añade vocales y forma palabras.</p>
              <button type="button" className="btn-primary relative w-full overflow-hidden whitespace-nowrap px-3 text-base tracking-[0.04em] sm:min-h-[64px] sm:text-lg sm:tracking-[0.08em]" onClick={start} disabled={!dict} data-testid="start">
                <span>Arrancar · {MODE_LABEL[modes.includes(mode) ? mode : PERMANENT_MODE]}</span>
                <span className="pointer-events-none absolute right-5 hidden items-center sm:flex" aria-hidden>
                  <svg viewBox="0 0 48 24" className="h-6 w-12">
                    <path d="M4 2h9l10 10-10 10H4l10-10Z" fill="rgb(255 255 255 / 0.14)" />
                    <path d="M18 2h9l10 10-10 10h-9l10-10Z" fill="rgb(255 255 255 / 0.22)" />
                    <path d="m33 6 6 6-6 6" fill="none" stroke="rgb(255 255 255 / 0.75)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>
              <StatCards score={0} best={progress.bestScore} leagueName={league.name} onLeague={openLeague} />
            </section>
          )}

          {playing && st && (
            <section aria-label={`Partida ${MODE_LABEL[st.mode]}`} className="space-y-4" data-testid="game">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-widest text-muted">{MODE_LABEL[st.mode]}</p>
                <button type="button" className="text-xs font-bold text-muted underline" onClick={game.reset} disabled={game.phase === 'submitting'}>Salir</button>
              </div>
              <GameHud state={st} remainingMs={game.remainingMs} />
              <Plate score={st.score} pattern={plate?.pattern ?? 'fin'} pulse={pulse} />
              {plate && <ConsonantHint key={`${st.index}-${plate.pattern}`} pattern={plate.pattern} />}
              <AnswerForm onSubmit={game.submitWord} onPass={game.pass} disabled={game.phase !== 'playing'} resetKey={st.index} />
              {game.phase === 'submitting' ? <p role="status" className="text-center text-sm font-bold">Validando partida…</p> : <FeedbackBar feedback={game.feedback} mode={st.mode} />}
              <StatCards score={st.score} best={progress.bestScore} leagueName={league.name} />
            </section>
          )}

          {section === 'jugar' && game.phase === 'result' && game.result && st && (
            <>
              <Plate score={game.result.score} pattern="fin" label={`Resultado final: ${game.result.score} puntos`} />
              <ResultPanel result={game.result} state={st} onReplay={start} onHome={goHome} />
            </>
          )}

          {section === 'liga' && !playing && <LeagueView progress={progress} online={online} />}
          {section === 'garaje' && !playing && <GarageView progress={progress} online={online} dict={dict} />}
        </main>
        <footer className="px-4 pb-6 sm:px-12">
          <div className="road-dash" aria-hidden />
          <p className="mt-3 flex items-center justify-center gap-2 text-center text-xs text-muted">
            <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-road' : 'bg-[#6ba46b]'}`} aria-hidden />
            {ONLINE ? (online ? `Jugando como ${account.alias || '…'}` : 'Conectando…') : 'Modo local · progreso guardado en este dispositivo · sin ranking'}
          </p>
        </footer>
      </div>

      {overlay === 'howto' && <HowToPlayModal onClose={() => setOverlay(null)} />}
      {overlay === 'account' && <AccountModal onClose={() => setOverlay(null)} account={account} updateAlias={updateAlias} linkEmail={linkEmail} signOut={signOut} />}
    </div>
  );
}
