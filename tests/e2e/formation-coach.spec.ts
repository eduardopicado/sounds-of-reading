/* Formation Coach: whose job, where on the pitch (named once answered),
 * the sums, and a formation set up line by line. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { FORMATION_STEPS, type Task } from '../../src/content/formations';

const stage = (page: Page) => page.locator('.fc-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:formation-coach': FORMATION_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'formation-coach');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

test.describe('Formation Coach', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['job', 'count'] as Task[]) {
    test(`${task}: the right answer says yes`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await page.locator(`.mx-choice[data-n="${await stage(page).getAttribute('data-answer')}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('where they play: the zones are named only once he has tapped one', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'zone');
    await expectTapTargets(page, '.fc-zone');
    await expect(page.locator('.fc-zone-name').first()).toHaveText('');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.fc-zone[data-n="${answer}"]`).click();
    await expect(page.locator(`.fc-zone[data-n="${answer}"]`)).toHaveClass(/right/);
    await expect(page.locator('.fc-zone-name').first()).toHaveText('Attack');
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });

  test('set up the formation: Done too soon says count again, then set right', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'make');
    await expectTapTargets(page, '.fc-step');
    const f = (await stage(page).getAttribute('data-answer'))!.split('-').map(Number);
    await page.locator('.fc-done').click();
    await expect(page.locator('.mx-note')).toContainText('count each line again');
    for (const [i, n] of f.entries()) {
      const plus = page.locator(`.fc-make-row[data-line="${i}"] .fc-step`).nth(1);
      for (let k = 0; k < n; k += 1) await plus.click();
    }
    await page.locator('.fc-done').click();
    await expect(page.locator('.mx-note')).toContainText('11 players.');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
    noProblems(watch);
  });
});
