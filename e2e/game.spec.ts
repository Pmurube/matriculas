import { expect, test, type Page } from '@playwright/test';
import { plateDigits, seedProgress, solutionFor } from './helpers.ts';

async function solve(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await page.getByTestId('answer').fill(await solutionFor(page));
    await page.getByTestId('validate').click();
    await page.waitForTimeout(900); // ritmo humano (el servidor rechaza aciertos < 0,8 s)
  }
}

test('inicio: se puede jugar al momento; sin eventos visibles', async ({ page }) => {
  await seedProgress(page, null);
  await expect(page.getByTestId('start')).toBeEnabled();
  await expect(page.getByTestId('start')).toContainText('Contrarreloj');
  await expect(page.getByTestId('league-strip')).toContainText('Novato');
  await expect(page.getByTestId('plate-score')).toHaveText('0000');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByText('Combo de vocales')).toHaveCount(0);
  for (const t of ['tab-jugar', 'tab-liga', 'tab-garaje', 'open-howto']) await expect(page.getByTestId(t)).toBeVisible();
});

test('contrarreloj: 120 s, reglas, combo, Ñ excluida y matrículas de Novato', async ({ page }) => {
  await seedProgress(page, null);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('timer')).toContainText('02:00');
  await expect(page.getByTestId('section-tabs')).toHaveCount(0);
  await page.getByTestId('answer').fill('zzzz');
  await page.getByTestId('validate').click();
  await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'wrong');
  await page.getByTestId('answer').fill('cañón');
  await page.getByTestId('validate').click();
  await expect(page.getByTestId('feedback')).toContainText('Ñ');
  await page.getByTestId('answer').fill(await solutionFor(page));
  await page.getByTestId('answer').press('Enter');
  await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
  await expect(page.getByTestId('combo')).toContainText('× 1');
  expect(await plateDigits(page)).toMatch(/^\d{4}$/);
  for (let i = 0; i < 30; i++) {
    const l = ((await page.getByTestId('game').getByTestId('plate-letters').textContent()) ?? '').trim();
    expect('BCD').toContain(l[0]);
    expect(l).not.toContain('Ñ');
    await page.getByTestId('pass').click();
  }
  await expect(page.getByTestId('combo')).toContainText('× 0');
});

test('cómo jugar no reinicia la partida y explica las ligas', async ({ page }) => {
  await seedProgress(page, null);
  await page.getByTestId('start').click();
  await solve(page, 1);
  const game = page.getByTestId('game');
  const before = [await game.getByTestId('plate-score').textContent(), await game.getByTestId('plate-letters').textContent()];
  await page.getByTestId('open-howto').click();
  const dialog = page.getByRole('dialog', { name: 'Cómo jugar' });
  await expect(dialog.getByTestId('howto-leagues')).toContainText('Leyenda');
  await page.keyboard.press('Escape');
  expect([await game.getByTestId('plate-score').textContent(), await game.getByTestId('plate-letters').textContent()]).toEqual(before);
});

test('Puntos de Liga: se suman al terminar, persisten y no se duplican', async ({ page }) => {
  await page.clock.install();
  await seedProgress(page, null);
  await page.getByTestId('start').click();
  await solve(page, 2);
  await page.clock.fastForward('02:01');
  const score = Number(await page.getByTestId('result-Puntos').textContent());
  expect(score).toBeGreaterThan(0);
  await expect(page.getByTestId('result-league-points')).toHaveText(String(score));
  await expect(page.getByTestId('result-badges')).toContainText('Primera marcha');
  await page.reload();
  await expect(page.getByTestId('league-points')).toHaveText(String(score));
});

test('ascenso: 95 + partida → Bronce con F, G y H', async ({ page }) => {
  await page.clock.install();
  await seedProgress(page, { leaguePoints: 95 });
  await page.getByTestId('start').click();
  await solve(page, 2);
  await page.clock.fastForward('02:01');
  await expect(page.getByTestId('promotion')).toContainText('Bronce');
  await expect(page.getByTestId('new-consonants')).toHaveText('FGH');
  await page.getByTestId('tab-liga').click();
  await expect(page.locator('[data-testid=league-ladder] li[data-unlocked=true]')).toHaveCount(2);
  await expect(page.getByTestId('ranking-local')).toContainText('no se muestran jugadores');
});

test('garaje: racha, trofeos y récords', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const yesterday = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(Date.now() - 86_400_000)));
  await seedProgress(page, { leaguePoints: 50, days: [yesterday], streak: { current: 2, best: 2, lastDay: yesterday } });
  await page.getByTestId('start').click();
  await solve(page, 1);
  await page.clock.fastForward('02:01');
  await expect(page.getByTestId('result-badges')).toContainText('Racha de 3 días');
  await page.getByTestId('tab-garaje').click();
  await expect(page.getByTestId('streak-current')).toHaveText('3');
  await expect(page.locator('[data-id=infinita]')).toHaveCount(0);
  await expect(page.getByTestId('word-of-day')).toBeVisible();
  await expect(page.getByTestId('best-words').locator('li')).toHaveCount(1);
  await expect(page.locator('[data-id=coleccionista]')).toHaveCount(0);
  await expect(page.getByTestId('records').locator('li')).toHaveCount(1);
});
