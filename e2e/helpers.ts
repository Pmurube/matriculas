import type { Page } from '@playwright/test';

/** Busca una solución real para la matrícula de la partida usando el diccionario público. */
export async function solutionFor(page: Page): Promise<string> {
  const letters = ((await page.getByTestId('game').getByTestId('plate-letters').textContent()) ?? '').trim().toLowerCase();
  return page.evaluate(async (l) => {
    const d = await (await fetch('/data/dictionary.json')).json();
    return d.patterns[l][0] as string;
  }, letters);
}

export async function plateDigits(page: Page): Promise<string> {
  return ((await page.getByTestId('game').getByTestId('plate-score').textContent()) ?? '').trim();
}

/** Prepara la progresión local (modo sin Supabase) antes de cargar la app. */
export async function seedProgress(page: Page, progress: Record<string, unknown> | null) {
  await page.goto('/');
  await page.evaluate((p) => {
    localStorage.clear();
    if (p) localStorage.setItem('matriculas.progress.v2', JSON.stringify({ version: 2, ...p }));
  }, progress);
  await page.reload();
}
