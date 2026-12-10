import type { GameMode } from './config.ts';

/**
 * Catálogo de trofeos e insignias (SPEC.md §12). Para añadir uno nuevo basta con
 * añadir una entrada a ACHIEVEMENTS (y su arte en components/BadgeArt.tsx).
 * Los mismos ids se siembran en Supabase (supabase/seed.sql).
 *
 * - No son acumulables: una sola insignia por id; se guarda cuántas veces se ha ganado.
 * - `repeatable`: se puede volver a ganar en otra partida (suma `times`).
 * - Las competitivas NUNCA se conceden en local: solo el servidor con ranking real.
 */
export type AchievementId =
  // Habilidad
  | 'primera_marcha'
  | 'sin_calarse'
  | 'a_fondo'
  | 'turbo'
  | 'sin_frenos'
  | 'matricula_de_honor'
  | 'leyenda_del_asfalto'
  | 'ni_una_marcha_atras'
  // Palabras
  | 'palabra_larga'
  | 'kilometrica'
  | 'amante_de_la_u'
  | 'rey_de_la_i'
  | 'vocalista'
  | 'diccionario_andante'
  // Constancia
  | 'conductor_habitual'
  | 'kilometro_100'
  | 'kilometro_1000'
  | 'viajero_incansable'
  | 'siempre_en_ruta'
  | 'vuelta_al_mundo'
  // Rachas
  | 'racha_3'
  | 'racha_7'
  | 'racha_14'
  | 'racha_30'
  // Competición (solo servidor)
  | 'campeon_diario'
  | 'campeon_semanal'
  | 'campeon_mensual'
  | 'top10_liga'
  | 'primero_historico'
  // Eventos (modo Clásico, desactivado)
  | 'sin_gps';

export type AchievementCategory = 'habilidad' | 'palabras' | 'constancia' | 'rachas' | 'competicion' | 'eventos';

export const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  habilidad: 'Habilidad',
  palabras: 'Palabras',
  constancia: 'Constancia',
  rachas: 'Racha de conducción',
  competicion: 'Competición',
  eventos: 'Eventos',
};

/** Datos de la partida que se evalúan (los mismos en cliente y servidor). */
export interface GameFacts {
  mode: GameMode;
  score: number;
  solved: number;
  passed: number;
  maxStreak: number;
  /** Palabras válidas usadas en la partida (forma canónica). */
  words: string[];
  longestWordLength: number;
  /** Puntos de cada palabra SIN combo ni reto (vocales + longitud + rareza). Opcional. */
  wordScores?: { word: string; points: number }[];
}

/** Totales acumulados del jugador DESPUÉS de aplicar la partida. */
export interface ProgressTotals {
  solved: number;
  games: number;
  vowels: number;
  uCount: number;
  iCount: number;
  distinctWords: number;
  distinctDays: number;
  streak: number;
}

export interface AchievementContext {
  game: GameFacts;
  totals: ProgressTotals;
}

export interface AchievementDef {
  id: AchievementId;
  name: string;
  description: string;
  category: AchievementCategory;
  kind: 'progress' | 'competitive';
  /** Se puede volver a ganar en otra partida (suma veces). */
  repeatable?: boolean;
  /** Solo se muestra si se ha conseguido (p. ej. trofeos de eventos desactivados). */
  hidden?: boolean;
  /** Imposible con el diccionario actual (se indica en el Garaje). */
  note?: string;
  check?: (ctx: AchievementContext) => boolean;
  /** Progreso para trofeos acumulativos: valor actual y objetivo. */
  goal?: (t: ProgressTotals) => { value: number; target: number };
}

const isCR = (g: GameFacts) => g.mode === 'contrarreloj';
const cumulative = (key: keyof ProgressTotals, target: number) => ({
  check: (c: AchievementContext) => c.totals[key] >= target,
  goal: (t: ProgressTotals) => ({ value: Math.min(t[key], target), target }),
});

export const ACHIEVEMENTS: AchievementDef[] = [
  // ── Habilidad ──
  { id: 'primera_marcha', name: 'Primera marcha', description: 'Completa tu primera partida.', category: 'habilidad', kind: 'progress', check: () => true },
  { id: 'sin_calarse', name: 'Sin calarse', description: 'Consigue 10 aciertos consecutivos.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => c.game.maxStreak >= 10 },
  { id: 'a_fondo', name: 'A fondo', description: 'Resuelve 15 matrículas en una partida Contrarreloj.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => isCR(c.game) && c.game.solved >= 15 },
  { id: 'turbo', name: 'Turbo', description: 'Resuelve 20 matrículas en una partida Contrarreloj.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => isCR(c.game) && c.game.solved >= 20 },
  { id: 'sin_frenos', name: 'Sin frenos', description: 'Resuelve 25 matrículas en una partida Contrarreloj.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => isCR(c.game) && c.game.solved >= 25 },
  { id: 'matricula_de_honor', name: 'Matrícula de honor', description: 'Consigue 100 puntos en una partida.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => c.game.score >= 100 },
  { id: 'leyenda_del_asfalto', name: 'Leyenda del asfalto', description: 'Consigue 150 puntos en una partida.', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => c.game.score >= 150 },
  { id: 'ni_una_marcha_atras', name: 'Ni una marcha atrás', description: 'Termina una partida sin usar PASAR (con al menos un acierto).', category: 'habilidad', kind: 'progress', repeatable: true, check: (c) => c.game.passed === 0 && c.game.solved >= 1 },
  // ── Palabras ──
  { id: 'palabra_larga', name: 'Palabra larga', description: 'Usa una palabra de 8 letras o más.', category: 'palabras', kind: 'progress', repeatable: true, check: (c) => c.game.longestWordLength >= 8 },
  { id: 'kilometrica', name: 'Kilométrica', description: 'Usa una palabra de 10 letras o más.', category: 'palabras', kind: 'progress', repeatable: true, check: (c) => c.game.longestWordLength >= 10 },
  { id: 'amante_de_la_u', name: 'Amante de la U', description: 'Usa 100 letras U en total.', category: 'palabras', kind: 'progress', ...cumulative('uCount', 100) },
  { id: 'rey_de_la_i', name: 'Rey de la I', description: 'Usa 100 letras I en total.', category: 'palabras', kind: 'progress', ...cumulative('iCount', 100) },
  { id: 'vocalista', name: 'Vocalista', description: 'Introduce 1.000 vocales en respuestas válidas.', category: 'palabras', kind: 'progress', ...cumulative('vowels', 1000) },
  { id: 'diccionario_andante', name: 'Diccionario andante', description: 'Usa 500 palabras válidas diferentes.', category: 'palabras', kind: 'progress', ...cumulative('distinctWords', 500) },
  // ── Constancia ──
  { id: 'conductor_habitual', name: 'Conductor habitual', description: 'Juega 7 días diferentes.', category: 'constancia', kind: 'progress', ...cumulative('distinctDays', 7) },
  { id: 'kilometro_100', name: 'Kilómetro 100', description: 'Resuelve 100 matrículas.', category: 'constancia', kind: 'progress', ...cumulative('solved', 100) },
  { id: 'kilometro_1000', name: 'Kilómetro 1.000', description: 'Resuelve 1.000 matrículas.', category: 'constancia', kind: 'progress', ...cumulative('solved', 1000) },
  { id: 'viajero_incansable', name: 'Viajero incansable', description: 'Completa 150 partidas.', category: 'constancia', kind: 'progress', ...cumulative('games', 150) },
  { id: 'siempre_en_ruta', name: 'Siempre en ruta', description: 'Juega 30 días diferentes.', category: 'constancia', kind: 'progress', ...cumulative('distinctDays', 30) },
  { id: 'vuelta_al_mundo', name: 'Vuelta al mundo', description: 'Resuelve 10.000 matrículas.', category: 'constancia', kind: 'progress', ...cumulative('solved', 10000) },
  // ── Rachas ──
  { id: 'racha_3', name: 'Racha de 3 días', description: 'Juega 3 días consecutivos.', category: 'rachas', kind: 'progress', ...cumulative('streak', 3) },
  { id: 'racha_7', name: 'Racha de 7 días', description: 'Juega 7 días consecutivos.', category: 'rachas', kind: 'progress', ...cumulative('streak', 7) },
  { id: 'racha_14', name: 'Racha de 14 días', description: 'Juega 14 días consecutivos.', category: 'rachas', kind: 'progress', ...cumulative('streak', 14) },
  { id: 'racha_30', name: 'Racha de 30 días', description: 'Juega 30 días consecutivos.', category: 'rachas', kind: 'progress', ...cumulative('streak', 30) },
  // ── Competición (las concede el servidor al cerrar cada periodo) ──
  { id: 'campeon_diario', name: 'Campeón diario', description: 'Logra la mejor partida del día en una liga.', category: 'competicion', kind: 'competitive' },
  { id: 'campeon_semanal', name: 'Campeón semanal', description: 'Logra la mejor partida de la semana en una liga.', category: 'competicion', kind: 'competitive' },
  { id: 'campeon_mensual', name: 'Campeón mensual', description: 'Logra la mejor partida del mes en una liga.', category: 'competicion', kind: 'competitive' },
  { id: 'top10_liga', name: 'Top 10 de la liga', description: 'Entra en el top 10 de mejores partidas del día en una liga.', category: 'competicion', kind: 'competitive' },
  { id: 'primero_historico', name: 'Primera posición histórica', description: 'Nº 1 de la clasificación Total de Puntos de Liga.', category: 'competicion', kind: 'competitive' },
  // ── Eventos (Clásico desactivado: solo visible si ya se tiene) ──
  { id: 'sin_gps', name: 'Sin GPS', description: 'Completa Clásico sin pasar.', category: 'eventos', kind: 'progress', repeatable: true, hidden: true, check: (c) => c.game.mode === 'clasico' && c.game.passed === 0 && c.game.solved === 10 },
];

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievement(id: string): AchievementDef | undefined {
  return BY_ID.get(id as AchievementId);
}

/** Ids antiguos → nuevos (para conservar lo ya conseguido). `null` = eliminado. */
export const LEGACY_ACHIEVEMENTS: Record<string, AchievementId | null> = {
  hora_punta: 'a_fondo',
  larga_distancia: 'kilometrica',
  coleccionista: null,
  campeon_diario_contrarreloj: 'campeon_diario',
  campeon_mensual_contrarreloj: 'campeon_mensual',
  campeon_diario_clasico: null,
  campeon_historico_clasico: null,
  infinita: null,
};

/** Trofeos de progreso que cumple esta partida (competitivos excluidos). */
export function evaluateAchievements(ctx: AchievementContext): AchievementId[] {
  return ACHIEVEMENTS.filter((a) => a.kind === 'progress' && a.check?.(ctx)).map((a) => a.id);
}
