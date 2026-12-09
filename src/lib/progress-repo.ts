import { normalizeProgress, type Progress } from '../game/progression.ts';
import { loadLocalProgress } from './local-store.ts';
import { getSupabase } from './supabase.ts';

/**
 * Capa de persistencia de la progresión.
 * - local: este navegador (provisional, antes de conectar Supabase). No cuenta para rankings.
 * - online: Supabase. El servidor valida cada partida y es quien suma puntos y trofeos;
 *   el navegador solo LEE con `get_my_progress()`.
 */
export type ProgressSource = 'local' | 'online';

export async function loadProgress(source: ProgressSource): Promise<Progress> {
  if (source === 'local') return loadLocalProgress();
  const p = getSupabase();
  if (!p) return loadLocalProgress();
  const sb = await p;
  const { data, error } = await sb.rpc('get_my_progress');
  if (error) throw new Error(error.message);
  return normalizeProgress(data);
}
