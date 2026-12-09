/* Kit Patterns: each step answered right says yes; a wrong shirt shows the
 * right one on the empty peg; the wrong shirt on the line is changed for
 * the right one; the rows to choose from; the numbers on his team's shirts. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { PATTERN_STEPS, type Task } from '../../src/content/patterns';

const stage = (page: Page) => page.locator('.kp-stage');
const answerOf = async (page: Page): Promise<string> => (await stage(page).getAttribute('data-answer'))!;

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:kit-patterns': PATTERN_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'kit-patterns');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** the button that answers: a shirt or row of the game's own, or one of the kit's */
const answerButton = (page: Page, answer: string) => page.locator(`.kp-choice[data-n="${answer}"], .kp-line.tap .kp-peg[data-n="${answer}"], .mx-choice[data-n="${answer}"]`);

test.describe('Kit Patterns', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of PATTERN_STEPS.map((s) => s.task)) {
    test(`${task}: the right answer says yes`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await answerButton(page, await answerOf(page)).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('what comes next: the row is said, and a wrong shirt puts the right one on the empty peg', async ({ page }) => {
    await startAt(page, 'next');
    await expect.poll(async () => (await said(page)).join(' | ')).toMatch(/^(Red|Blue|Yellow|Green|Orange), .*What comes next\?/);
    await expectTapTargets(page, '.kp-choice');
    const answer = await answerOf(page);
    const wrong = page.locator(`.kp-choice:not([data-n="${answer}"])`).first();
    await wrong.click();
    await expect(wrong).toHaveClass(/wrong/);
    await expect(page.locator(`.kp-choice[data-n="${answer}"]`)).toHaveClass(/right/);
    await expect(page.locator('.kp-peg.gap .kp-shirt')).toHaveAttribute('data-shirt', answer);
    await expect(page.locator('.mx-note')).toContainText(`Next is ${answer}.`);
  });

  test('spot the mistake: the wrong shirt is changed for the right one', async ({ page }) => {
    await startAt(page, 'mistake');
    await expectTapTargets(page, '.kp-line.tap .kp-peg');
    const answer = await answerOf(page);
    const other = page.locator(`.kp-line.tap .kp-peg:not([data-n="${answer}"])`).first();
    await other.click();
    await expect(other).toHaveClass(/wrong/);
    await expect(page.locator(`.kp-line.tap .kp-peg[data-n="${answer}"]`)).toHaveClass(/right/);
    await expect(page.locator('.mx-note')).toContainText('That one should be');
  });

  test('the same pattern: rows of balls or claps to choose from', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'same');
    await expect(page.locator('.kp-choice.row')).toHaveCount(3);
    await expect(page.locator('.kp-choice.row .kp-thing').first()).toBeVisible();
    await expectTapTargets(page, '.kp-choice.row');
    noProblems(watch);
  });

  test('shirt numbers: in his team\'s kit, the missing number filled in once answered', async ({ page }) => {
    await startAt(page, 'numbers');
    await expect(page.locator('.kp-line.numbers .kp-peg')).toHaveCount(5);
    await expect(page.locator('.kp-peg.gap .kp-number')).toHaveText('?');
    const answer = await answerOf(page);
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(page.locator('.kp-peg.gap .kp-number')).toHaveText(answer);
  });
});
