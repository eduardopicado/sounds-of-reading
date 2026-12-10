/* Echo Bells: the tune plays and the bars light; played back right it says
 * so; a wrong bar plays the tune again from the start; same or different
 * and which tune answered right. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { BELL_STEPS, type Task } from '../../src/content/bells';

const stage = (page: Page) => page.locator('.eb-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:echo-bells': BELL_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'echo-bells');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** wait for the tune to finish and his turn to come */
const myTurn = (page: Page) => expect(page.locator('.mx-note')).toHaveText('Your turn.', { timeout: 15_000 });

test.describe('Echo Bells', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['echo-sm', 'echo-sml', 'echo-all'] as Task[]) {
    test(`${task}: played back right says so`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await myTurn(page);
      await expectTapTargets(page, '.eb-bar');
      const tune = (await stage(page).getAttribute('data-tune'))!.split(' ');
      for (const b of tune) await page.locator(`.eb-bar[data-bell="${b}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! You played it back!');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('a wrong bar: listen again, the tune plays from the start, then right is not right first time', async ({ page }) => {
    await startAt(page, 'echo-sm');
    await myTurn(page);
    const tune = (await stage(page).getAttribute('data-tune'))!.split(' ');
    const wrong = tune[0] === 'so' ? 'mi' : 'so';
    await page.locator(`.eb-bar[data-bell="${wrong}"]`).click();
    await expect(page.locator('.mx-note')).toHaveText('Listen again.');
    await myTurn(page);
    for (const b of tune) await page.locator(`.eb-bar[data-bell="${b}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('You played it back!');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  test('same or different: answered after both tunes', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'same');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${answer}"]`).click({ timeout: 15_000 });
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });

  test('which tune: three shapes, the one heard is right', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'which');
    await expect(page.locator('.eb-choice')).toHaveCount(3);
    await expectTapTargets(page, '.eb-choice');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.eb-choice[data-n="${answer}"]`).click({ timeout: 15_000 });
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });
});
