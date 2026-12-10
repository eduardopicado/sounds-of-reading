/* Special Days: each step answered right says yes and why; the days put in
 * order through the year. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { DAY_STEPS } from '../../src/content/celebrations';

const stage = (page: Page) => page.locator('.sc-stage');

async function startAt(page: Page, task: string): Promise<void> {
  await seed(page, { 'maths-step:special-days': DAY_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'special-days');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

test.describe('Special Days', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['which', 'what', 'when']) {
    test(`${task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const answer = (await stage(page).getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n=${JSON.stringify(answer)}]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('through the year: tapped in month order, right first time', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'order');
    const names = (await stage(page).getAttribute('data-answer'))!.split(', ');
    for (const n of names) await page.locator(`.sc-card[data-name=${JSON.stringify(n)}]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! That is their order through the year.');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
    noProblems(watch);
  });
});
