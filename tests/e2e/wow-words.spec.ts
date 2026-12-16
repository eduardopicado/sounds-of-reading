/* Wow Words: a sentence with its plain word underlined, the better word
 * chosen, then the plain one crossed out with the better one after it; and
 * the plain word found in a sentence where nothing marks it. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { ALL_WOWS, WOW_STEPS, type WowTask } from '../../src/content/wow-words';

const stage = (page: Page) => page.locator('.ww-stage');

async function startAt(page: Page, task: WowTask): Promise<void> {
  await seed(page, { 'maths-step:wow-words': WOW_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'wow-words');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** the sentence on the card, and what it is */
async function shownWow(page: Page) {
  const text = (await page.locator('.ww-sentence').textContent())!;
  const wow = ALL_WOWS.find((w) => w.sentence === text)!;
  expect(wow, text).toBeTruthy();
  return wow;
}

test.describe('Wow Words', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['said', 'went', 'describe'] as WowTask[]) {
    test(`${task}: the better word crosses out the plain one`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const wow = await shownWow(page);
      expect(wow.task).toBe(task);
      await expect(page.locator('.ww-plain')).toHaveText(wow.plain);
      await expect.poll(async () => (await said(page)).join(' | ')).toContain(`${wow.sentence} Which word is better than "${wow.plain}"?`);
      await expectTapTargets(page, '.mx-choice');
      await page.locator(`.mx-choice[data-n="${wow.word}"]`).click();
      await expect(page.locator('.ww-plain')).toHaveClass(/struck/);
      await expect(page.locator('.ww-wow')).toHaveText(wow.word);
      await expect(page.locator('.mx-note')).toContainText(`Yes! ${wow.better}`);
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('a word that does not fit is not right, and the better one is shown', async ({ page }) => {
    await startAt(page, 'said');
    const wow = await shownWow(page);
    await page.locator(`.mx-choice[data-n="${wow.wrong[0]}"]`).click();
    await expect(page.locator('.ww-wow')).toHaveText(wow.word);
    await expect(page.locator('.mx-note')).toContainText(wow.better);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });

  test('spot: every word can be tapped, and the plain one is crossed out and made better', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'spot');
    const wow = await shownWow(page);
    await expect(page.locator('.ww-plain')).toHaveCount(0);
    await expectTapTargets(page, '.ww-word');
    await page.locator(`.ww-word[data-word="${wow.plain}"]`).click();
    await expect(page.locator(`.ww-word[data-word="${wow.plain}"]`)).toHaveClass(/struck/);
    await expect(page.locator('.ww-wow')).toHaveText(wow.word);
    await expect(page.locator('.mx-note')).toContainText(`Yes! "`);
    noProblems(watch);
  });

  test('spot: another word tapped is not right, and the plain one is still shown', async ({ page }) => {
    await startAt(page, 'spot');
    const wow = await shownWow(page);
    const other = page.locator(`.ww-word:not([data-word="${wow.plain}"])`).first();
    await other.click();
    await expect(page.locator(`.ww-word[data-word="${wow.plain}"]`)).toHaveClass(/struck/);
    await expect(page.locator('.ww-word:enabled')).toHaveCount(0);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
  });
});
