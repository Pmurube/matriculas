import type { AchievementId } from '../game/achievements.ts';
import type { LeagueId } from '../game/leagues.ts';

/**
 * Recursos gráficos del rediseño (public/brand/…). Solo rutas y colores: ninguna lógica.
 * Para cambiar un icono basta con sustituir el PNG con el mismo nombre.
 */
export const leagueIcon = (id: LeagueId) => `/brand/ligas/${id}.png`;

/** Trofeos con icono PNG. Los que no están aquí usan el dibujo SVG de BadgeArt. */
const TROPHY_PNG = new Set<AchievementId>([
  'primera_marcha', 'sin_calarse', 'a_fondo', 'turbo', 'sin_frenos', 'matricula_de_honor', 'leyenda_del_asfalto',
  'ni_una_marcha_atras', 'palabra_larga', 'kilometrica', 'amante_de_la_u', 'rey_de_la_i', 'vocalista',
  'diccionario_andante', 'conductor_habitual', 'kilometro_100', 'kilometro_1000', 'viajero_incansable',
  'siempre_en_ruta', 'vuelta_al_mundo', 'racha_3', 'racha_7', 'racha_14', 'racha_30', 'campeon_diario',
  'campeon_semanal', 'campeon_mensual', 'top10_liga', 'primero_historico', 'sin_gps',
]);

export const trophyIcon = (id: AchievementId): string | null => (TROPHY_PNG.has(id) ? `/brand/trofeos/${id}.png` : null);

/** Color dominante de cada icono (franja lateral de la tarjeta cuando está conseguido). */
export const TROPHY_ACCENT: Partial<Record<AchievementId, string>> = {
  primera_marcha: '#0b55cc', sin_calarse: '#f5840c', a_fondo: '#e0142a', turbo: '#14a09a', sin_frenos: '#6c54b4',
  matricula_de_honor: '#f5b20c', leyenda_del_asfalto: '#f2246c', ni_una_marcha_atras: '#14a09a', palabra_larga: '#3c9c3c',
  kilometrica: '#0b6ccc', amante_de_la_u: '#6c3cb4', rey_de_la_i: '#f5840c', vocalista: '#14a09a',
  diccionario_andante: '#f23c6c', conductor_habitual: '#3c9c3c', kilometro_100: '#0b55cc', kilometro_1000: '#6c3cb4',
  viajero_incansable: '#f59c0c', siempre_en_ruta: '#14a09a', vuelta_al_mundo: '#ec4c84', racha_3: '#3cb43c',
  racha_7: '#0b6ccc', racha_14: '#6c54b4', racha_30: '#f5b20c', campeon_diario: '#0c843c', campeon_semanal: '#0b6ccc',
  campeon_mensual: '#543cb4', top10_liga: '#e46c0c', primero_historico: '#e4243c', sin_gps: '#0c9c9c',
};

export const ICON_SCORE = '/brand/iconos/puntuacion.png';
export const ICON_BEST = '/brand/iconos/mejor.png';
