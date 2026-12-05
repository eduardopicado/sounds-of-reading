/* Match Report: each step answered, the mistake a child makes (runned)
 * among the choices and crossed out in the report, the pairs matched, and a
 * word for yesterday spelt from letters, wrong once and then right. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { BREAKERS, VERB_STEPS, trapOf, type Task } from '../../src/content/verbs';

const card = (page: Page) => page.locator('.mr-card');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:match-report': VERB_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'match-report');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(page.locator('.mr-stage')).toHaveAttribute('data-task', task);
}
const answerOf = async (page: Page): Promise<string> => (await card(page).getAttribute('data-answer'))!;

test.describe('Match Report', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['pick', 'sort', 'family'] as Task[]) {
    test(`${task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await page.locator(`.mx-choice[data-n="${await answerOf(page)}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('today and yesterday: the mistake is offered, crossed out when picked, and the word written in', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'pick');
    const past = await answerOf(page);
    const now = (await page.locator('.mr-now').textContent())!;
    const pair = BREAKERS.find((x) => x.present === now)!;
    expect(pair.past).toBe(past);
    /* the mistake, or today's word where the rule makes a real word (sing, singed) */
    const wrong = trapOf(pair) ?? now;
    await page.locator(`.mx-choice[data-n="${wrong}"]`).click();
    await expect(page.locator('.mx-choice.right')).toHaveAttribute('data-n', past);
    await expect(page.locator('.mr-line .mr-word')).toHaveText(past);
    await expect(page.locator('.mx-note')).toContainText('is a rule-breaker');
    noProblems(watch);
  });

  test('fix the report: tapping the mistake crosses it out and writes the right word', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'fix');
    const at = await answerOf(page);
    const wrong = (await page.locator(`.mr-w[data-i="${at}"]`).textContent())!;
    await page.locator(`.mr-w[data-i="${at}"]`).click();
    await expect(page.locator('.mr-struck')).toHaveText(wrong);
    const pair = BREAKERS.find((x) => trapOf(x) === wrong)!;
    await expect(page.locator('.mr-pen')).toHaveText(pair.past);
    await expect(page.locator('.mx-note')).toContainText(`Yes! It should be ${pair.past}.`);
    await expect(page.locator('.mr-w:not(:disabled)')).toHaveCount(0);
    noProblems(watch);
  });

  test('fix the report: tapping a right word shows which was wrong', async ({ page }) => {
    await startAt(page, 'fix');
    const at = await answerOf(page);
    await page.locator(`.mr-w:not([data-i="${at}"])`).first().click();
    await expect(page.locator(`.mr-w[data-i="${at}"] .mr-struck`)).toBeVisible();
    await expect(page.locator('.mx-note')).toContainText('It should be');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  test('pairs: a wrong match shakes, three right ones finish it', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'pairs');
    const pairs = (await page.locator('.mr-columns').getAttribute('data-pairs'))!.split(' ').map((x) => x.split('-'));
    expect(pairs).toHaveLength(3);
    /* one miss still counts as right */
    await page.locator(`.mr-today[data-word="${pairs[0][0]}"]`).click();
    await page.locator(`.mr-yesterday[data-word="${pairs[1][1]}"]`).click();
    await expect(page.locator('.mr-card-word.found')).toHaveCount(0);
    for (const [now, then] of pairs) {
      await page.locator(`.mr-yesterday[data-word="${then}"]`).click();
      await page.locator(`.mr-today[data-word="${now}"]`).click();
    }
    await expect(page.locator('.mr-card-word.found')).toHaveCount(6);
    await expect(page.locator('.mx-note')).toContainText('Every pair found');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
    noProblems(watch);
  });

  test('write it: a wrong spelling keeps the right letters and sends the others back; then right', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'write');
    const word = await answerOf(page);
    const tiles = await page.locator('.mr-tile').evaluateAll((ts) => ts.map((t) => (t as HTMLElement).dataset.letter!));
    const spare = [...tiles];
    for (const ch of word) spare.splice(spare.indexOf(ch), 1);
    const decoy = spare.find((ch) => ch !== word[0])!;
    expect(decoy).toBeTruthy();
    const tap = (ch: string) => page.locator(`.mr-tile[data-letter="${ch}"]:visible`).first().click();
    /* the decoy first, then the rest of the word */
    await tap(decoy);
    for (const ch of word.slice(1)) await tap(ch);
    await expect(page.locator('.mx-note')).toHaveText('Not quite. Try again.');
    await expect(page.locator('.mr-slot.locked')).toHaveCount(word.length - 1);
    await expect(page.locator('.mr-slot:not(.filled)')).toHaveCount(1);
    await tap(word[0]);
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    await expect(page.locator('.mr-slot')).toHaveText(word.split(''));
    await expect(page.locator('.score')).toContainText('Right first time 0', { timeout: 15_000 });
    noProblems(watch);
  });

  test('write it: a letter taken back goes back to the tray', async ({ page }) => {
    await startAt(page, 'write');
    const before = await page.locator('.mr-tile:visible').count();
    await page.locator('.mr-tile:visible').first().click();
    await expect(page.locator('.mr-tile:visible')).toHaveCount(before - 1);
    await page.locator('.mr-slot.filled').click();
    await expect(page.locator('.mr-tile:visible')).toHaveCount(before);
    await expect(page.locator('.mr-slot.filled')).toHaveCount(0);
  });
});
