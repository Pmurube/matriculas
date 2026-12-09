import type { ReactElement } from 'react';
import type { AchievementId } from '../game/achievements.ts';
import { trophyIcon } from './brand.ts';

/**
 * Ilustraciones de insignias inspiradas en señales de tráfico españolas.
 * SVG vectorial: nítido en cualquier tamaño. Bloqueadas = gris (filtro CSS).
 */
const INK = '#0d0d0f';
const BLUE = '#004eb0';
const RED = '#c8102e';
const GREEN = '#0a7a3c';
const PURPLE = '#5a2bd3';
const GOLD = '#e0a91b';
const GOLD_DARK = '#9a6d06';
const WHITE = '#fdfcfc';
const FONT = '"MatriculaMESPREG", "MESPREG", "Arial Narrow", Arial, sans-serif';

function T({ x = 50, y, size, fill = WHITE, children }: { x?: number; y: number; size: number; fill?: string; children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" fontFamily={FONT} fontWeight={700}>
      {children}
    </text>
  );
}

/** Insignia de campeón: escudo con laurel, color del modo y letra del periodo. */
function Champion({ color, letter }: { color: string; letter: string }) {
  return (
    <>
      <path d="M50 6 88 18v30c0 24-17 38-38 46C29 86 12 72 12 48V18Z" fill={GOLD} stroke={GOLD_DARK} strokeWidth="3" />
      <path d="M50 14 80 23.5V48c0 19-13 30.5-30 37.5C33 78.5 20 67 20 48V23.5Z" fill={color} />
      <g fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round">
        <path d="M30 66c-6-8-7-18-3-27" />
        <path d="M70 66c6-8 7-18 3-27" />
      </g>
      <g fill={GOLD}>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <ellipse cx={26 - i * 0.6} cy={44 + i * 8} rx="2.4" ry="4.6" transform={`rotate(-30 ${26 - i * 0.6} ${44 + i * 8})`} />
            <ellipse cx={74 + i * 0.6} cy={44 + i * 8} rx="2.4" ry="4.6" transform={`rotate(30 ${74 + i * 0.6} ${44 + i * 8})`} />
          </g>
        ))}
      </g>
      <path d="m50 24 3.2 6.6 7.2 1-5.2 5 1.3 7.2L50 40.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1Z" fill={GOLD} />
      <T y={72} size={26}>{letter}</T>
    </>
  );
}

/** Límite de velocidad (círculo blanco con borde rojo) con un número. */
function SpeedSign({ value, size = 34 }: { value: string; size?: number }) {
  return (
    <>
      <circle cx="50" cy="50" r="44" fill={WHITE} stroke={RED} strokeWidth="9" />
      <T y={50 + size * 0.36} size={size} fill={INK}>{value}</T>
    </>
  );
}

/** Cartel azul de autopista con carretera en perspectiva y un rótulo. */
function Highway({ label }: { label: string }) {
  return (
    <>
      <rect x="6" y="10" width="88" height="80" rx="10" fill={BLUE} stroke={WHITE} strokeWidth="3" />
      <path d="M18 82 44 26h12l26 56Z" fill={INK} opacity=".55" />
      <g stroke={WHITE} strokeWidth="3.5" strokeLinecap="round">
        <path d="M50 30v6M50 44v8M50 60v10" />
      </g>
      <path d="M18 82 44 26M82 82 56 26" stroke={WHITE} strokeWidth="3" />
      <rect x="56" y="15" width="34" height="18" rx="3" fill={WHITE} />
      <T x={73} y={29} size={14} fill={BLUE}>{label}</T>
    </>
  );
}

/** Señal cuadrada azul de información con una letra grande y una cifra. */
function InfoLetter({ letter, value }: { letter: string; value: string }) {
  return (
    <>
      <rect x="8" y="8" width="84" height="84" rx="12" fill={BLUE} stroke={WHITE} strokeWidth="3" />
      <rect x="26" y="16" width="48" height="48" rx="8" fill={WHITE} />
      <T y={56} size={40} fill={BLUE}>{letter}</T>
      <T y={86} size={17}>{value}</T>
    </>
  );
}

/** Hito kilométrico (poste blanco con capuchón rojo). */
function KmPost({ value, size = 22 }: { value: string; size?: number }) {
  return (
    <>
      <rect x="22" y="8" width="56" height="86" rx="10" fill={WHITE} stroke={INK} strokeWidth="3" />
      <path d="M22 18a10 10 0 0 1 10-10h36a10 10 0 0 1 10 10v14H22Z" fill={RED} />
      <T y={27} size={12}>KM</T>
      <T y={58 + size * 0.36} size={size} fill={INK}>{value}</T>
      <rect x="30" y="80" width="40" height="5" rx="2.5" fill={INK} opacity=".15" />
    </>
  );
}

/** Calendario con los días jugados. */
function Calendar({ value }: { value: string }) {
  return (
    <>
      <rect x="10" y="16" width="80" height="74" rx="10" fill={WHITE} stroke={INK} strokeWidth="3" />
      <path d="M10 26a10 10 0 0 1 10-10h60a10 10 0 0 1 10 10v12H10Z" fill={GREEN} />
      <path d="M30 8v16M70 8v16" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <T y={76} size={30} fill={INK}>{value}</T>
    </>
  );
}

/** Racha: llama sobre señal triangular. */
function Streak({ value }: { value: string }) {
  return (
    <>
      <path d="M50 6 95 88H5Z" fill={PURPLE} stroke={WHITE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M50 30s14 12 14 26a14 14 0 0 1-28 0c0-7 4-11 4-11s1 7 6 7c0-11 4-22 4-22Z" fill={GOLD} />
      <T y={84} size={14}>{value}</T>
    </>
  );
}

const ART: Record<AchievementId, () => ReactElement> = {
  // ── Habilidad ──
  // Señal azul circular de obligación con el "1" de la palanca de cambios.
  primera_marcha: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={BLUE} stroke={WHITE} strokeWidth="4" />
      <circle cx="50" cy="50" r="46" fill="none" stroke={INK} strokeWidth="2" opacity=".15" />
      <g stroke={WHITE} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M34 30v40M50 30v40M66 30v20M34 50h32" />
      </g>
      <circle cx="34" cy="30" r="7" fill={WHITE} />
      <T x={34} y={34} size={11} fill={BLUE}>1</T>
    </>
  ),
  // Velocímetro verde con la aguja a tope: ×10 seguidas.
  sin_calarse: () => (
    <>
      <rect x="6" y="6" width="88" height="88" rx="18" fill={GREEN} />
      <path d="M22 62a28 28 0 1 1 56 0" fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" />
      <g stroke={WHITE} strokeWidth="3" strokeLinecap="round">
        <path d="M27 48l4 2M37 37l3 3.5M50 33v5M63 37l-3 3.5M73 48l-4 2" />
      </g>
      <path d="M50 62 72 44" stroke={GOLD} strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="62" r="5" fill={WHITE} />
      <T y={86} size={18}>×10</T>
    </>
  ),
  a_fondo: () => <SpeedSign value="15" />,
  turbo: () => <SpeedSign value="20" />,
  sin_frenos: () => <SpeedSign value="25" />,
  // Mini matrícula dorada con estrella.
  matricula_de_honor: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={GOLD} stroke={GOLD_DARK} strokeWidth="3" />
      <rect x="14" y="36" width="72" height="28" rx="4" fill={WHITE} stroke={INK} strokeWidth="3" />
      <rect x="15.5" y="37.5" width="10" height="25" rx="2" fill={BLUE} />
      <path d="m56 40 3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1-7.2-3.8-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2Z" fill={GOLD} stroke={GOLD_DARK} strokeWidth="1.2" />
    </>
  ),
  // Matrícula sobre asfalto con «150».
  leyenda_del_asfalto: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={INK} stroke={GOLD} strokeWidth="4" />
      <path d="M14 66h72" stroke={GOLD} strokeWidth="3" strokeDasharray="8 6" />
      <rect x="14" y="32" width="72" height="28" rx="4" fill={WHITE} stroke={GOLD} strokeWidth="3" />
      <rect x="15.5" y="33.5" width="10" height="25" rx="2" fill={BLUE} />
      <T x={56} y={54} size={20} fill={INK}>150</T>
    </>
  ),
  // Prohibido marcha atrás: «R» tachada.
  ni_una_marcha_atras: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={WHITE} stroke={RED} strokeWidth="9" />
      <T y={65} size={44} fill={INK}>R</T>
      <path d="M22 78 78 22" stroke={RED} strokeWidth="8" strokeLinecap="round" />
    </>
  ),
  // ── Palabras ──
  palabra_larga: () => <Highway label="8+" />,
  kilometrica: () => <Highway label="10+" />,
  amante_de_la_u: () => <InfoLetter letter="U" value="100" />,
  rey_de_la_i: () => <InfoLetter letter="I" value="100" />,
  // Las cinco vocales como fichas de colores.
  vocalista: () => (
    <>
      <rect x="6" y="6" width="88" height="88" rx="18" fill={PURPLE} />
      {(
        [
          ['A', 28, 28, GREEN],
          ['E', 72, 28, GOLD],
          ['I', 50, 46, WHITE],
          ['O', 28, 64, GOLD],
          ['U', 72, 64, GREEN],
        ] as const
      ).map(([l, x, y, c]) => (
        <g key={l}>
          <rect x={x - 10} y={y - 10} width="20" height="20" rx="5" fill={c} />
          <T x={x} y={y + 6} size={15} fill={c === WHITE ? PURPLE : WHITE}>{l}</T>
        </g>
      ))}
      <T y={90} size={13}>1.000</T>
    </>
  ),
  // Libro abierto con «500».
  diccionario_andante: () => (
    <>
      <rect x="6" y="6" width="88" height="88" rx="18" fill={BLUE} />
      <path d="M50 30c-8-6-20-7-32-4v46c12-3 24-2 32 4 8-6 20-7 32-4V26c-12-3-24-2-32 4Z" fill={WHITE} />
      <path d="M50 30v46" stroke={BLUE} strokeWidth="3" />
      <T y={64} x={33} size={13} fill={BLUE}>500</T>
    </>
  ),
  // ── Constancia ──
  conductor_habitual: () => <Calendar value="7" />,
  siempre_en_ruta: () => <Calendar value="30" />,
  kilometro_100: () => <KmPost value="100" />,
  kilometro_1000: () => <KmPost value="1.000" size={17} />,
  viajero_incansable: () => (
    <>
      <rect x="6" y="6" width="88" height="88" rx="18" fill={GREEN} />
      <path d="M22 60l5-13a5 5 0 0 1 4.7-3.3h36.6a5 5 0 0 1 4.7 3.3l5 13v12H22Z" fill={WHITE} />
      <circle cx="34" cy="72" r="7" fill={INK} />
      <circle cx="66" cy="72" r="7" fill={INK} />
      <T y={34} size={20}>100</T>
    </>
  ),
  vuelta_al_mundo: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={BLUE} />
      <g fill="none" stroke={WHITE} strokeWidth="3">
        <circle cx="50" cy="44" r="24" />
        <ellipse cx="50" cy="44" rx="11" ry="24" />
        <path d="M26 44h48M30 32h40M30 56h40" />
      </g>
      <T y={86} size={13}>10.000</T>
    </>
  ),
  // ── Rachas ──
  racha_3: () => <Streak value="3 DÍAS" />,
  racha_7: () => <Streak value="7 DÍAS" />,
  racha_14: () => <Streak value="14 DÍAS" />,
  racha_30: () => <Streak value="30 DÍAS" />,
  // ── Competición ──
  campeon_diario: () => <Champion color={GREEN} letter="D" />,
  campeon_semanal: () => <Champion color={GREEN} letter="S" />,
  campeon_mensual: () => <Champion color={GREEN} letter="M" />,
  top10_liga: () => <Champion color={BLUE} letter="10" />,
  primero_historico: () => <Champion color={INK} letter="1" />,
  // ── Eventos ──
  // Señal de prohibición sobre un pin de GPS.
  sin_gps: () => (
    <>
      <circle cx="50" cy="50" r="44" fill={WHITE} stroke={RED} strokeWidth="9" />
      <path d="M50 26a14 14 0 0 1 14 14c0 11-14 28-14 28S36 51 36 40a14 14 0 0 1 14-14Z" fill={INK} />
      <circle cx="50" cy="40" r="5" fill={WHITE} />
      <path d="M22 78 78 22" stroke={RED} strokeWidth="8" strokeLinecap="round" />
    </>
  ),
};

export function BadgeArt({ id, locked = false, className = 'h-14 w-14' }: { id: AchievementId; locked?: boolean; className?: string }) {
  const png = trophyIcon(id);
  if (png) {
    // Iconos originales (PNG): conservan su proporción; nunca se deforman.
    return (
      <img
        src={png}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${className} shrink-0 object-contain ${locked ? 'opacity-90' : ''}`}
        data-testid={`badge-art-${id}`}
      />
    );
  }
  const Art = ART[id];
  return (
    <svg viewBox="0 0 100 100" className={`${className} shrink-0`} aria-hidden data-testid={`badge-art-${id}`}>
      <Art />
    </svg>
  );
}
