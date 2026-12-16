/* Who Can Help?: each step answered right says yes and why; what is
 * happening is said with its question; a wrong answer shows the right one
 * and says why. (Push or Pull's and Then and Now's new steps are answered
 * by their own specs, which go through every step.) */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { SAFETY_STEPS } from '../../src/content/safety';

const choice = (page: Page, n: string) => page.locator(`.mx-choice[data-n=${JSON.stringify(n)}]`);

async function startAt(page: Page, game: string, step: number, stage: string): Promise<void> {
  await seed(page, { [`maths-step:${game}`]: step });
  await openGame(page, game);
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(page.locator(stage).first()).toBeVisible();
}

test.describe('Who Can Help?', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const [i, step] of SAFETY_STEPS.entries()) {
    test(`${step.task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, 'who-can-help', i, '.sc-stage');
      await expect(page.locator('.sc-stage')).toHaveAttribute('data-task', step.task);
      const caption = (await page.locator('.sc-caption').textContent())!;
      const ask = (await page.locator('.mx-ask').textContent())!;
      await expect.poll(async () => (await said(page)).join(' | ')).toContain(`${caption} ${ask}`);
      await expectTapTargets(page, '.mx-choice');
      await choice(page, (await page.locator('.sc-stage').getAttribute('data-answer'))!).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('a wrong answer shows the right one and says why, with no "Yes!"', async ({ page }) => {
    await startAt(page, 'who-can-help', SAFETY_STEPS.findIndex((s) => s.task === 'emergency'), '.sc-stage');
    const answer = (await page.locator('.sc-stage').getAttribute('data-answer'))!;
    await page.locator(`.mx-choice:not([data-n=${JSON.stringify(answer)}])`).first().click();
    await expect(choice(page, answer)).toHaveClass(/right/);
    await expect(page.locator('.mx-note')).toContainText('000');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });
});
