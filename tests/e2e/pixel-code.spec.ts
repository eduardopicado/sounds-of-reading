/* Pixel Code: a row and a picture painted from their codes, wrong squares
 * marked to fix; which picture and which code; the bug found. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { PIXEL_STEPS, type Task } from '../../src/content/pixels';

const stage = (page: Page) => page.locator('.px-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:pixel-code': PIXEL_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'pixel-code');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** tap the squares that should be green, row by row */
async function paintRows(page: Page, rows: string[]): Promise<void> {
  for (const [ri, row] of rows.entries()) {
    for (const [c, ch] of [...row].entries()) if (ch === '#') await page.locator(`.px-cell[data-r="${ri}"][data-c="${c}"]`).click();
  }
}

test.describe('Pixel Code', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('a row painted from its code, right first time', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'row');
    await expectTapTargets(page, '.px-cell');
    await paintRows(page, [(await stage(page).getAttribute('data-answer'))!]);
    await page.locator('.px-done').click();
    await expect(page.locator('.mx-note')).toContainText('Yes! Every square matches the code.');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
    noProblems(watch);
  });

  test('a picture: Done too soon marks the wrong squares, then fixed it says what it is', async ({ page }) => {
    await startAt(page, 'picture');
    const rows = (await stage(page).getAttribute('data-answer'))!.split('/');
    await page.locator('.px-done').click();
    await expect(page.locator('.mx-note')).toContainText('Not quite.');
    await expect(page.locator('.px-cell.off')).toHaveCount(rows.join('').split('').filter((c) => c === '#').length);
    await paintRows(page, rows);
    await page.locator('.px-done').click();
    await expect(page.locator('.mx-note')).toContainText(/It is (a|the) /);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  for (const task of ['which', 'code'] as Task[]) {
    test(`${task}: the right one says yes`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await expectTapTargets(page, '.px-choice');
      await page.locator(`.px-choice[data-n="${await stage(page).getAttribute('data-answer')}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      noProblems(watch);
    });
  }

  test('find the bug: the square that does not match', async ({ page }) => {
    await startAt(page, 'bug');
    const [r, c] = (await stage(page).getAttribute('data-answer'))!.split(',');
    await page.locator(`.px-cell[data-r="${r}"][data-c="${c}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('did not match its code');
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
  });
});
