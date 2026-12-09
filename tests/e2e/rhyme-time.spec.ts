/* Rhyme Time: each step answered right says yes and marks the endings that
 * rhyme; a made-up word is named as one; the odd one out is crossed out; a
 * chant is finished with its rhyme. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { RHYME_STEPS, type Task } from '../../src/content/rhyme';

const card = (page: Page) => page.locator('.rt-card');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:rhyme-time': RHYME_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'rhyme-time');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(page.locator('.rt-stage')).toHaveAttribute('data-task', task);
}
const answerOf = async (page: Page): Promise<string> => (await card(page).getAttribute('data-answer'))!;

test.describe('Rhyme Time', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of RHYME_STEPS.map((s) => s.task)) {
    test(`${task}: the right answer says yes, and the endings that rhyme are marked`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      /* nothing marked before he answers */
      await expect(card(page).locator('.gr')).toHaveCount(0);
      await page.locator(`.mx-choice[data-n="${await answerOf(page)}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      if (task !== 'same' || (await answerOf(page)) === 'yes') await expect(card(page).locator('.gr').first()).toBeVisible();
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('the question is said, every word in it too', async ({ page }) => {
    await startAt(page, 'pick');
    const target = (await card(page).locator('.rt-word').first().getAttribute('data-word'))!;
    await expect.poll(async () => (await said(page)).join(' | ')).toMatch(new RegExp(`Which one rhymes with\\W+${target}\\b`));
  });

  test('make a rhyme: a made-up word is named as one, and the real one shown', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'make');
    const answer = await answerOf(page);
    const wrong = page.locator(`.mx-choice:not([data-n="${answer}"])`).first();
    const silly = (await wrong.textContent())!.trim();
    await wrong.click();
    await expect(page.locator('.mx-note')).toContainText(`is a made-up word.`);
    await expect(page.locator('.mx-note')).toContainText(silly.charAt(0).toUpperCase() + silly.slice(1));
    await expect(card(page).locator('.rt-word')).toHaveCount(2);
    noProblems(watch);
  });

  test('odd one out: the word that doesn\'t rhyme is crossed out, the others marked', async ({ page }) => {
    await startAt(page, 'odd');
    const odd = await answerOf(page);
    await page.locator(`.mx-choice[data-n="${odd}"]`).click();
    await expect(card(page).locator('.rt-word.odd')).toHaveAttribute('data-word', odd);
    await expect(card(page).locator('.rt-word .gr')).toHaveCount(3);
  });

  test('finish the chant: the line is shown with a gap, then filled with the rhyme', async ({ page }) => {
    await startAt(page, 'chant');
    await expect(card(page).locator('.rt-blank')).toBeVisible();
    const answer = await answerOf(page);
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(card(page).locator('.rt-blank')).toHaveCount(0);
    await expect(card(page).locator(`.rt-word[data-word="${answer}"]`)).toBeVisible();
    await expect(card(page).locator('.rt-word')).toHaveCount(2);
  });
});
