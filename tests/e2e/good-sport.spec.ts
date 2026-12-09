/* Good Sport: each step answered right says yes and why; a moment is said
 * with its question; a wrong answer shows the kind one and says why. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { SPORT_STEPS } from '../../src/content/feelings';

const stage = (page: Page) => page.locator('.sc-stage');
/** an answer button by what it answers; some answers have quotes in them ("Nice goal.") */
const choice = (page: Page, n: string) => page.locator(`.mx-choice[data-n=${JSON.stringify(n)}]`);

async function startAt(page: Page, task: string): Promise<void> {
  await seed(page, { 'maths-step:good-sport': SPORT_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'good-sport');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

test.describe('Good Sport', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of SPORT_STEPS.map((s) => s.task)) {
    test(`${task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await choice(page, (await stage(page).getAttribute('data-answer'))!).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('a moment is said with its question, once, with one full stop', async ({ page }) => {
    await startAt(page, 'moment');
    const caption = (await page.locator('.sc-caption').textContent())!;
    await expect.poll(async () => (await said(page)).join(' | ')).toContain(`${caption} How might`);
    expect((await said(page)).join(' | ')).not.toContain('..');
  });

  test('a wrong answer shows the right one and says why, with no "Yes!"', async ({ page }) => {
    await startAt(page, 'fair');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.mx-choice:not([data-n=${JSON.stringify(answer)}])`).first().click();
    await expect(choice(page, answer)).toHaveClass(/right/);
    await expect(page.locator('.mx-note')).toContainText('fair play');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });
});
