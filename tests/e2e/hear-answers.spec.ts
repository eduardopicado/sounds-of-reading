/* Hear the answers: in the games whose answers are sentences, a 🔊 beside
 * each answer says it, without its picture, and leaves the question open;
 * a reading game has none, since reading the answer is the point. */

import { expect, test } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { SPORT_STEPS } from '../../src/content/feelings';
import { RHYME_STEPS } from '../../src/content/rhyme';

test.describe('Hear the answers', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('a 🔊 beside each answer says it, and the question stays open', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { 'maths-step:good-sport': SPORT_STEPS.findIndex((s) => s.task === 'calm') });
    await openGame(page, 'good-sport');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
    const answers = page.locator('.mx-choice');
    await expect(page.locator('.mx-hear')).toHaveCount(await answers.count());
    await expectTapTargets(page, '.mx-hear');
    const words = (await answers.first().textContent())!.replace(/^[^A-Za-z"]+/, '').trim();
    await page.locator('.mx-hear').first().click();
    await expect.poll(async () => (await said(page)).at(-1)).toBe(words);
    /* hearing is not answering */
    await expect(answers.first()).toBeEnabled();
    await expect(page.locator('.score')).toContainText('Question 1 of');
    noProblems(watch);
  });

  test('a picture in front of an answer is not said', async ({ page }) => {
    await seed(page, { 'maths-step:good-sport': SPORT_STEPS.findIndex((s) => s.task === 'moment') });
    await openGame(page, 'good-sport');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.mx-hear').first()).toBeVisible({ timeout: 10_000 });
    await page.locator('.mx-hear').first().click();
    await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^(Happy|Proud|Excited|Sad|Angry|Scared|Worried|Disappointed)$/);
  });

  for (const path of ['push-or-pull', 'bin-sort', 'fuel-for-the-match']) {
    test(`${path} has them too`, async ({ page }) => {
      await openGame(page, path);
      await page.getByRole('button', { name: '▶ Start' }).click();
      await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
      /* bin-sort's first step answers with the bins, fuel's lunchbox with food: only where there are word answers */
      if (await page.locator('.mx-choice.word').count()) await expect(page.locator('.mx-hear').first()).toBeVisible();
    });
  }

  test('a reading game has none: reading the answer is the point', async ({ page }) => {
    await seed(page, { 'maths-step:rhyme-time': RHYME_STEPS.findIndex((s) => s.task === 'pick') });
    await openGame(page, 'rhyme-time');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.mx-choice').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.mx-hear')).toHaveCount(0);
  });
});
