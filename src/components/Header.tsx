import type { ReactNode } from 'react';
import { IconCar, IconHelp, IconPlay, IconTrophy, IconUser } from './Icons.tsx';

export type Overlay = 'howto' | 'account' | null;
export type Section = 'jugar' | 'liga' | 'garaje';

/** Logo oficial. Siempre funciona como botón de vuelta a la pantalla principal. */
export function Logo({ onHome }: { onHome: () => void }) {
  return (
    <button type="button" onClick={onHome} className="block shrink-0 rounded-md" aria-label="Matrículas · ir a la pantalla principal" data-testid="logo-home">
      <img src="/brand/logo.png" alt="" width={469} height={120} className="h-9 w-auto sm:h-12" draggable={false} />
    </button>
  );
}

export function Header({ open, onHome }: { open: (o: Overlay) => void; onHome: () => void }) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-3 sm:px-8 sm:py-4">
      <div className="flex min-w-0 items-center gap-4">
        <h1 className="m-0"><Logo onHome={onHome} /></h1>
        <p className="hidden whitespace-nowrap text-[13px] font-extrabold uppercase tracking-[0.12em] text-slate md:block">Añade vocales, forma palabras</p>
      </div>
      <nav aria-label="Ayuda y cuenta" className="flex gap-1.5 sm:gap-2.5">
        <button type="button" className="btn-ghost" onClick={() => open('howto')} aria-label="Cómo jugar" data-testid="open-howto">
          <IconHelp />
          <span className="hidden sm:inline">¿Cómo jugar?</span>
        </button>
        <button type="button" className="btn-ghost" onClick={() => open('account')} aria-label="Mi cuenta" data-testid="open-account">
          <IconUser />
        </button>
      </nav>
    </header>
  );
}

/** Navegación principal: JUGAR (protagonista), LIGA y GARAJE. Sin recargas. */
export function SectionTabs({ value, onChange }: { value: Section; onChange: (s: Section) => void }) {
  const items: { id: Section; label: string; icon: ReactNode }[] = [
    { id: 'jugar', label: 'Jugar', icon: <IconPlay /> },
    { id: 'liga', label: 'Liga', icon: <IconTrophy /> },
    { id: 'garaje', label: 'Garaje', icon: <IconCar /> },
  ];
  return (
    <nav aria-label="Apartados" className="grid grid-cols-3 gap-1.5 border-b border-line bg-surface px-3 py-2.5 sm:gap-3 sm:px-8" data-testid="section-tabs">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onChange(it.id)}
            aria-current={on ? 'page' : undefined}
            data-testid={`tab-${it.id}`}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl text-[13px] font-extrabold uppercase tracking-[0.08em] transition-colors sm:min-h-[52px] ${on ? 'tab-active' : 'text-ink hover:bg-ink/[0.04]'}`}
          >
            {it.icon}
            {it.label}
          </button>
        );
      })}
    </nav>
  );
}
