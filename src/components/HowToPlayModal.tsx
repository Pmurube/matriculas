import { RARE_CONSONANTS } from '../game/config.ts';
import { LEAGUES } from '../game/leagues.ts';
import { Modal } from './Modal.tsx';
import { Plate } from './Plate.tsx';
import { IconCheck, IconX } from './Icons.tsx';

/** Consonantes raras agrupadas por puntos (de config.ts): [[2, 'W, K, X'], [1, 'Q, Y, Z']]. */
const RARE_ROWS: [number, string][] = Object.entries(
  Object.entries(RARE_CONSONANTS).reduce<Record<number, string[]>>((acc, [c, v]) => {
    if (v && v > 0) (acc[v] ??= []).push(c.toUpperCase());
    return acc;
  }, {}),
)
  .map(([pts, cs]) => [Number(pts), cs.join(', ')] as [number, string])
  .sort((a, b) => b[0] - a[0]);

/** [matrícula, palabra, válida, motivo]. Todas comprobadas contra el diccionario del juego. */
const EXAMPLES: [string, string, boolean, string][] = [
  ['BRC', 'BARCO', true, 'B · R · C en orden'],
  ['BRC', 'BARCA', true, 'Mismas consonantes, otras vocales'],
  ['BRC', 'ABARCA', true, 'Vocales delante también valen'],
  ['BRC', 'BARRACA', false, 'Repite la R'],
  ['BRC', 'ABARCO', false, 'Verbo conjugado'],
  ['MNS', 'MONOS', false, 'Plural'],
];

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Cómo jugar" onClose={onClose} wide>
      <div className="space-y-6 text-sm">
        <div>
          <Plate score={27} pattern="brc" explain className="max-w-sm" label="Ejemplo de matrícula 0027 BRC" />
          <div className="mx-auto mt-2 grid max-w-sm grid-cols-2 gap-2 text-xs">
            <span className="rounded-lg bg-road-soft p-2 text-road"><b>Números</b> = tu puntuación acumulada (siempre 4 cifras).</span>
            <span className="rounded-lg bg-combo-soft p-2 text-combo"><b>Letras</b> = el reto: las 3 consonantes que debes usar.</span>
          </div>
        </div>

        <section>
          <h3 className="mb-2 font-black uppercase tracking-wide">Reglas</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Usa <b>exactamente</b> las tres consonantes, <b>una vez cada una</b> y <b>en el mismo orden</b>.</li>
            <li>Solo puedes <b>añadir vocales</b> (con o sin tilde). No añadas, quites, repitas ni cambies consonantes.</li>
            <li>La palabra debe estar en el diccionario del juego: sin nombres propios, abreviaturas, plurales ni verbos conjugados. Infinitivos, gerundios y participios sí.</li>
            <li>La <b>Ñ</b> no se usa en este juego.</li>
            <li>Puedes intentarlo las veces que quieras o pulsar <b>PASAR</b>.</li>
          </ul>
        </section>

        <section>
          <h3 className="mb-2 font-black uppercase tracking-wide">Ejemplos</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {EXAMPLES.map(([plate, w, ok, why]) => (
              <li key={w} className={`flex items-center gap-2 rounded-lg px-3 py-2 ${ok ? 'bg-road-soft' : 'bg-warn-soft'}`} data-testid="howto-example">
                <span className={ok ? 'text-road' : 'text-warn'}>{ok ? <IconCheck /> : <IconX />}</span>
                <span className="plate-chars rounded border border-ink/40 bg-plate px-1 text-sm">{plate}</span>
                <b className="plate-chars text-xl">{w}</b>
                <span className="text-xs text-muted">{why}</span>
                <span className="sr-only">{ok ? 'válida' : 'no válida'}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mb-2 font-black uppercase tracking-wide">Puntuación</h3>
          <table className="w-full text-left">
            <tbody className="[&_td]:border-b [&_td]:border-ink/5 [&_td]:py-1.5">
              <tr><td>A, E, O</td><td className="text-right font-bold">+1 cada una</td></tr>
              <tr><td>I, U (Ü = U)</td><td className="text-right font-bold">+2 cada una</td></tr>
              <tr><td>5–6 letras · 7–8 · 9 o más</td><td className="text-right font-bold">+1 · +2 · +3</td></tr>
              {RARE_ROWS.map(([pts, letters]) => (
                <tr key={pts} data-testid="howto-rare">
                  <td>Consonante rara: {letters}</td>
                  <td className="text-right font-bold">+{pts} cada una</td>
                </tr>
              ))}
              <tr><td>Combo en Contrarreloj (2.º acierto seguido · 3.º y más)</td><td className="text-right font-bold">+1 · +2</td></tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Fallar o pasar rompe el combo. Ejemplo: BARCO = 2 vocales (A, O) + 1 por 5 letras = 3 puntos.</p>
        </section>

        <section>
          <h3 className="mb-2 font-black uppercase tracking-wide">Contrarreloj</h3>
          <p>120 segundos y tantas matrículas como puedas. Cada partida es distinta y puedes jugar todas las que quieras.</p>
        </section>

        <section data-testid="howto-leagues">
          <h3 className="mb-2 font-black uppercase tracking-wide">Ligas y progresión</h3>
          <ul className="mb-3 list-disc space-y-1 pl-5">
            <li>Cada punto de una partida terminada suma <b>1 Punto de Liga</b>. Se acumulan y <b>nunca se pierden</b>.</li>
            <li>Con los Puntos de Liga subes de liga y desbloqueas nuevas <b>consonantes de salida</b>: la primera letra de la matrícula. La segunda y la tercera pueden ser cualquiera.</li>
            <li>Las consonantes desbloqueadas se suman a las anteriores. Si subes varias ligas en una partida, las consigues todas.</li>
          </ul>
          <table className="w-full text-left">
            <tbody className="[&_td]:border-b [&_td]:border-ink/5 [&_td]:py-1.5">
              {LEAGUES.map((l) => (
                <tr key={l.id}>
                  <td className="font-bold">{l.name}</td>
                  <td className="text-muted">{l.min === 0 ? 'Desde 0' : `Desde ${l.min.toLocaleString('es-ES')}`}</td>
                  <td className="plate-chars text-right text-lg">{l.unlocks.join(' ').toUpperCase()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h3 className="mb-2 font-black uppercase tracking-wide">Clasificación, racha y trofeos</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Mejores partidas</b>: las 10 partidas con más puntos. Puedes verlas de hoy, de la semana, del mes o de siempre, y de todas las ligas o de una en concreto.</li>
            <li><b>Total</b>: Puntos de Liga acumulados con todas tus partidas.</li>
            <li><b>Insignias de campeón</b>: la mejor partida del día, de la semana o del mes en una liga, y entrar en el top 10 del día de una liga.</li>
            <li><b>Racha de conducción</b>: días seguidos con al menos una partida. Si pasa un día entero sin jugar, vuelve a empezar.</li>
            <li>Tus trofeos, récords y estadísticas están en el <b>Garaje</b>.</li>
          </ul>
        </section>
        <button type="button" className="btn-primary w-full" onClick={onClose}>Entendido</button>
      </div>
    </Modal>
  );
}
