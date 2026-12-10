/* Mirror Kit: the other half painted to match, wrong squares marked to fix,
 * two colours by tapping again, which picture matches, the square that does
 * not, and the mirror lying down; and it all fits, phone included. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { MIRROR_STEPS, type Task } from '../../src/content/mirror';

const stage = (page: Page) => page.locator('.mir-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:mirror-kit': MIRROR_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'mirror-kit');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** the picture to make */
const target = async (page: Page): Promise<string[]> => (await stage(page).getAttribute('data-target'))!.split('/');

/** paint his half to match: a tap for blue, two for yellow */
async function paintHalf(page: Page): Promise<void> {
  const rows = await target(page);
  for (const cell of await page.locator('button.mir-cell').all()) {
    const r = Number(await cell.getAttribute('data-r'));
    const c = Number(await cell.getAttribute('data-c'));
    const want = rows[r][c];
    for (let i = 0; i < (want === 'b' ? 1 : want === 'y' ? 2 : 0); i += 1) await cell.click();
  }
}

test.describe('Mirror Kit', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['small', 'half', 'colours', 'sideways'] as Task[]) {
    test(`${task}: the other half painted to match, right first time`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await expectTapTargets(page, 'button.mir-cell');
      /* the half given is shown, his half is blank */
      const rows = await target(page);
      const cells = rows.length * rows[0].length;
      await expect(page.locator('.mir-cell')).toHaveCount(cells);
      await expect(page.locator('button.mir-cell')).toHaveCount(cells / 2);
      await expect(page.locator('.mir-grid')).toHaveClass(task === 'sideways' ? /across/ : /down/);
      await paintHalf(page);
      await page.locator('.mir-done').click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('Done too soon marks the squares that do not match, then fixed it is not right first time', async ({ page }) => {
    await startAt(page, 'half');
    const rows = await target(page);
    const half = rows[0].length / 2;
    await page.locator('.mir-done').click();
    await expect(page.locator('.mx-note')).toContainText('Not yet');
    const painted = rows.flatMap((row) => [...row.slice(half)]).filter((p) => p !== '.').length;
    await expect(page.locator('.mir-cell.off')).toHaveCount(painted);
    await paintHalf(page);
    await page.locator('.mir-done').click();
    await expect(page.locator('.mx-note')).toContainText(/^It is (a|an|the) .+, the same on both sides\.$/);
  });

  test('a square tapped again turns yellow, and once more white', async ({ page }) => {
    await startAt(page, 'colours');
    const cell = page.locator('button.mir-cell').first();
    await cell.click();
    await expect(cell).toHaveAttribute('data-paint', 'b');
    await expect(cell).toHaveAttribute('aria-label', /: blue$/);
    await cell.click();
    await expect(cell).toHaveAttribute('data-paint', 'y');
    await cell.click();
    await expect(cell).toHaveAttribute('data-paint', '.');
    await expect(cell).toHaveAttribute('aria-label', /: white$/);
  });

  test('which: the one the same on both sides says yes', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'which');
    await expectTapTargets(page, '.mir-choice');
    await page.locator(`.mir-choice[data-n="${await stage(page).getAttribute('data-answer')}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! That one is the same on both sides of the mirror.');
    noProblems(watch);
  });

  test('the bug: the square on the right that does not match', async ({ page }) => {
    await startAt(page, 'bug');
    const [r, c] = (await stage(page).getAttribute('data-answer'))!.split(',');
    await page.locator(`button.mir-cell[data-r="${r}"][data-c="${c}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! That square does not match');
  });

  for (const task of ['half', 'sideways', 'which'] as Task[]) {
    test(`fits (${task}): nothing to scroll sideways`, async ({ page }) => {
      await startAt(page, task);
      const view = page.viewportSize()!;
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(view.width);
      for (const sel of ['.mir-grid', '.mir-choices']) {
        if (!(await page.locator(sel).count())) continue;
        const b = (await page.locator(sel).boundingBox())!;
        expect(b.x, sel).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, sel).toBeLessThanOrEqual(view.width);
      }
    });
  }
});
