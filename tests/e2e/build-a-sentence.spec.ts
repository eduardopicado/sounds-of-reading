/* Build a Sentence: the sentence is said and built from its tiles in the
 * order heard, then written properly; a tile out of turn shakes and the
 * sentence is said again; joining words and two into one answered right. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { SENTENCE_STEPS, tileOf, wordsOf, type Task } from '../../src/content/sentences';

const stage = (page: Page) => page.locator('.bs-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:build-a-sentence': SENTENCE_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'build-a-sentence');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** tap the tiles in the sentence's order */
async function buildRight(page: Page, sentence: string): Promise<void> {
  for (const w of wordsOf(sentence).map(tileOf)) await page.locator(`.bs-tile[data-word="${w}"]`).first().click();
}

test.describe('Build a Sentence', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['build', 'build-long'] as Task[]) {
    test(`${task}: heard, built in order, then written properly`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const sentence = (await stage(page).getAttribute('data-answer'))!;
      await expect.poll(async () => (await said(page)).join(' | ')).toContain(sentence);
      await expectTapTargets(page, '.bs-tile');
      await buildRight(page, sentence);
      await expect(page.locator('.bs-done')).toHaveText(sentence);
      await expect(page.locator('.mx-note')).toContainText(`Yes! ${sentence}`);
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('a tile out of turn shakes, the sentence is said again, and it is not right first time', async ({ page }) => {
    await startAt(page, 'build');
    const sentence = (await stage(page).getAttribute('data-answer'))!;
    const words = wordsOf(sentence).map(tileOf);
    const wrong = words.find((w) => w !== words[0])!;
    await page.locator(`.bs-tile[data-word="${wrong}"]`).first().click();
    await expect(page.locator('.mx-note')).toContainText('Listen again.');
    await expect.poll(async () => (await said(page)).at(-1)).toBe(`Listen again. ${sentence}`);
    await expect(page.locator('.bs-slot.filled')).toHaveCount(0);
    await buildRight(page, sentence);
    await expect(page.locator('.bs-done')).toHaveText(sentence);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  for (const task of ['join', 'two'] as Task[]) {
    test(`${task}: the right answer says yes`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const answer = (await stage(page).getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n=${JSON.stringify(answer)}]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      if (task === 'join') await expect(page.locator('.bs-blank')).toHaveText(answer);
      noProblems(watch);
    });
  }
});
