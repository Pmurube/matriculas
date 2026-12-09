import { normalizeProgress, type Progress } from '../game/progression.ts';

/**
 * Almacenamiento LOCAL provisional de la progresión (este navegador).
 * Mientras Supabase no esté conectado es la única fuente; cuando lo esté, la fuente
 * real es el servidor (ver lib/progress-repo.ts) y esto no se usa para rankings.
 */
const KEY = 'matriculas.progress.v2';
/** Formato anterior (estadísticas e insignias de la versión con tres modos). */
const LEGACY_KEY = 'matriculas.local.v1';

interface LegacyStats {
  gamesPlayed?: number;
  solvedTotal?: number;
  passedTotal?: number;
  best?: Partial<Record<string, number>>;
  bestCombo?: number;
  longestWord?: string;
  achievements?: Record<string, { first: string; last: string; times: number }>;
}

/**
 * Convierte los datos antiguos: conserva estadísticas e insignias compatibles.
 * Los Puntos de Liga empiezan en 0 porque las partidas anteriores no guardaban su puntuación.
 */
export function migrateLegacy(old: LegacyStats): Progress {
  return normalizeProgress({
    games: old.gamesPlayed,
    solved: old.solvedTotal,
    passed: old.passedTotal,
    bestScore: old.best?.contrarreloj,
    bestCombo: old.bestCombo,
    longestWord: old.longestWord,
    achievements: old.achievements,
  });
}

export function loadLocalProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalizeProgress(JSON.parse(raw));
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = migrateLegacy(JSON.parse(legacy) as LegacyStats);
      saveLocalProgress(migrated);
      return migrated;
    }
  } catch {
    /* datos corruptos o almacenamiento bloqueado */
  }
  return normalizeProgress(null);
}

export function saveLocalProgress(p: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
