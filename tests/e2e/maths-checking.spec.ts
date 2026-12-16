/* The maths steps from the school report: Fan Survey's true or false about
 * a graph, Kit and Ball Shapes' faces, edges and corners and roll, stack or
 * slide, and Jump Line's checking a take-away. Each step starts where it is
 * on the ladder and is answered by reading the screen, as he does. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, seed, standInVoice, watchPage } from './helpers';
import { JUMP_STEPS, SHAPE_STEPS, SURVEY_STEPS } from '../../src/content/maths';

test.beforeEach(async ({ page }) => { await standInVoice(page); });

async function startAt(page: Page, game: string, step: number): Promise<void> {
  await seed(page, { [`maths-step:${game}`]: step });
  await openGame(page, game);
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.mx-choice').first()).toBeEnabled({ timeout: 10_000 });
}

const survey = (task: string) => SURVEY_STEPS.findIndex((s) => s.task === task);
const shapes = (task: string) => SHAPE_STEPS.findIndex((s) => s.task === task);
const jumps = (check: string) => JUMP_STEPS.findIndex((s) => s.check === check);

test.describe('checking and comparing', () => {
  for (const task of ['true-false', 'true-sums']) {
    test(`Fan Survey ${task}: what is said about the graph, true or false`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, 'fan-survey', survey(task));
      await expect(page.locator('.fs-bar')).toHaveCount(SURVEY_STEPS[survey(task)].teams);
      await expect(page.locator('.fs-claim')).toHaveText(task === 'true-false' ? /(more|fewer|most|fewest)/ : /(more|together|twice)/);
      await expect(page.locator('.mx-ask')).toHaveText('True or false?');
      await expect(page.locator('.mx-choice')).toHaveText(['✅ True', '❌ False']);
      await expectTapTargets(page, '.mx-choice');
      const answer = (await page.locator('.fs-board').getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
      await expect(page.locator('.mx-note')).toContainText(`Yes! `);
      await expect(page.locator('.mx-note')).toContainText(answer === 'true' ? 'True.' : 'False.');
      noProblems(watch);
    });
  }

  test('Fan Survey: the wrong one of true or false says why, with the numbers', async ({ page }) => {
    await startAt(page, 'fan-survey', survey('true-sums'));
    const answer = (await page.locator('.fs-board').getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${answer === 'true' ? 'false' : 'true'}"]`).click();
    await expect(page.locator('.mx-note')).toContainText(/\d/);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  test('Kit and Ball Shapes: faces, edges and corners of a solid', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'kit-shapes', shapes('parts'));
    await expect(page.locator('.mx-ask')).toHaveText(/^How many (flat faces|edges|corners) has this /);
    await expect(page.locator('.mx-choice')).toHaveCount(4);
    const answer = (await page.locator('.ks-board').getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });

  test('Kit and Ball Shapes: roll, stack or slide, three solids drawn to choose from', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'kit-shapes', shapes('move'));
    await expect(page.locator('.mx-ask')).toHaveText(/^Which one /);
    await expect(page.locator('.ks-pick')).toHaveCount(3);
    await expect(page.locator('.mx-choice')).toHaveCount(3);
    const answer = (await page.locator('.ks-board').getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });

  test('Jump Line: find the wrong count, the counts in the order they were said', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'jump-line', jumps('wrong-count'));
    await expect(page.locator('.mx-ask')).toContainText('One count is wrong. Tap it.');
    const counts = (await page.locator('.mx-choice').allTextContents()).map(Number);
    /* counting back: each one smaller than the one before */
    for (let i = 1; i < counts.length; i += 1) expect(counts[i]).toBeLessThan(counts[i - 1]);
    await expectTapTargets(page, '.mx-choice');
    const answer = (await page.locator('.jl-line').getAttribute('data-answer'))!;
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    await expect(page.locator('.mx-sum')).toHaveText(/ = \d+$/);
    await expect(page.locator('.jl-arc.way')).toHaveCount(Number((await page.locator('.mx-sum').textContent())!.split(' − ')[1].split(' ')[0]));
    noProblems(watch);
  });

  test('Jump Line: check by adding back, and see whether it gets home', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'jump-line', jumps('add-back'));
    const sum = (await page.locator('.mx-sum').textContent())!;
    const [, a, b, claim] = /^(\d+) − (\d+) = (\d+)\?$/.exec(sum)!.map(Number);
    await expect(page.locator('.mx-ask')).toHaveText(`Check it: add back. ${claim} + ${b} = ?`);
    await page.locator(`.mx-choice[data-n="${claim + b}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    await expect(page.locator('.mx-sum')).toHaveText(`${a} − ${b} = ${claim} ${claim + b === a ? '✓' : '✗'}`);
    await expect(page.locator('.mx-note')).toContainText(claim + b === a ? 'is right' : `It is ${a - b}.`);
    noProblems(watch);
  });
});
