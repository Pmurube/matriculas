import { useCallback, useEffect, useState } from 'react';
import { emptyProgress, type Progress } from '../game/progression.ts';
import { loadProgress, type ProgressSource } from '../lib/progress-repo.ts';

/**
 * Progresión visible en la app. Fuente: este navegador (local, provisional) o Supabase (online).
 * `reload()` se llama al terminar cada partida.
 */
export function useProgress(source: ProgressSource) {
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    loadProgress(source)
      .then((p) => {
        setProgress(p);
        setError(null);
      })
      .catch(() => setError('No se pudo cargar tu progreso del servidor.'));
  }, [source]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { progress, source, error, reload };
}
