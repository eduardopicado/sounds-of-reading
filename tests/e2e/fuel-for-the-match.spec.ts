/* Fuel for the Match: the questions with their answers, and the lunchbox,
 * packed wrong, fixed, and packed right. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { FOOD_STEPS, GROUPS, type Task } from '../../src/content/food';

const stage = (page: Page) => page.locator('.fu-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:fuel-for-the-match': FOOD_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'fuel-for-the-match');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
}

test.describe('Fuel for the Match', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['everyday', 'group', 'match', 'missing', 'odd'] as Task[]) {
    test(`${task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const answer = (await stage(page).getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      noProblems(watch);
    });
  }

  test('a wrong group shows the right one and says why', async ({ page }) => {
    await startAt(page, 'group');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${GROUPS.find((g) => g !== answer)}"]`).click();
    await expect(page.locator('.mx-choice.right')).toHaveAttribute('data-n', answer);
    await expect(page.locator('.mx-note')).toContainText(' group.');
  });

  test('what is missing: a lunch of four on the plate', async ({ page }) => {
    await startAt(page, 'missing');
    await expect(page.locator('.fu-on-plate')).toHaveCount(4);
  });

  test('the lunchbox: a sometimes food is named to swap, then one from each group is right', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'lunchbox');
    await expect(page.locator('.fu-choice')).toHaveCount(12);
    await expect(page.locator('.fu-slot')).toHaveCount(5);
    const food = (group: string, n = 0) => page.locator(`.fu-choice[data-group="${group}"]`).nth(n);
    /* four groups and a sometimes food */
    for (const g of ['veg', 'fruit', 'grain', 'protein']) await food(g).click();
    const treat = (await food('sometimes').getAttribute('data-pic'))!;
    await food('sometimes').click();
    await expect(page.locator('.mx-note')).toContainText(/(is|are) a sometimes (food|drink)\. Swap (it|them) for an everyday one\./);
    /* a sixth will not fit */
    await food('dairy').click();
    await expect(page.locator('.mx-note')).toContainText('The lunchbox is full.');
    /* swap the sometimes food for a dairy food */
    await page.locator(`.fu-packed[data-pic="${treat}"]`).click();
    await expect(page.locator('.fu-packed')).toHaveCount(4);
    await food('dairy').click();
    await expect(page.locator('.mx-note')).toContainText('Yes! Your lunchbox has a food from every group!');
    await expect(page.locator('.score')).toContainText('Right first time 0');
    noProblems(watch);
  });

  test('the lunchbox: one from each group first time counts', async ({ page }) => {
    await startAt(page, 'lunchbox');
    for (const g of GROUPS) await page.locator(`.fu-choice[data-group="${g}"]`).first().click();
    await expect(page.locator('.mx-note')).toContainText('Yes! Your lunchbox has a food from every group!');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 10_000 });
  });
});
