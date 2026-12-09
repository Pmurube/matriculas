import type { GameMode } from './config.ts';

/**
 * Modos disponibles (SPEC §5). Contrarreloj es el único modo permanente.
 * Clásico y Combo de vocales se conservan íntegros como EVENTOS TEMPORALES futuros:
 * para activarlos, cambia `enabled` a true (cliente y servidor leen esta misma tabla).
 * No hay calendario, temporizadores ni recompensas de eventos todavía.
 */
export const PERMANENT_MODE: GameMode = 'contrarreloj';

export interface EventModeConfig {
  enabled: boolean;
}

export const EVENT_MODES: Record<Exclude<GameMode, 'contrarreloj'>, EventModeConfig> = {
  clasico: { enabled: false },
  combo_vocales: { enabled: false },
};

export function isModePlayable(mode: GameMode): boolean {
  if (mode === PERMANENT_MODE) return true;
  return EVENT_MODES[mode as keyof typeof EVENT_MODES]?.enabled === true;
}

export function playableModes(): GameMode[] {
  return [PERMANENT_MODE, ...(Object.keys(EVENT_MODES) as GameMode[]).filter(isModePlayable)];
}

/** Solo Contrarreloj suma Puntos de Liga, racha y rankings. */
export function countsForProgress(mode: GameMode): boolean {
  return mode === PERMANENT_MODE;
}
