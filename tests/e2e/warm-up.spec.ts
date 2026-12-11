/* The warm-up: planned from the steps he has missed lately, played as short
 * rounds in the games themselves, Next from one to the next, and done for
 * the day. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { FLASH_STEPS, SUM_STEPS } from '../../src/content/maths';

/** missed lately: Flash Count's second step most, then Scoreboard Sums' first */
const missed = () => ({
  practice: {
    'flash-count': { at: Date.now(), steps: { 1: '00001' } },
    'scoreboard-sums': { at: Date.now(), steps: { 0: '0011' } },
  },
});

async function tapNumber(page: Page, n: number): Promise<void> {
  const btn = page.locator(`.mx-choice[data-n="${n}"]`);
  await expect(btn).toBeEnabled({ timeout: 8000 });
  await btn.click();
}

/** count the dots while they show, then answer */
async function answerFlash(page: Page): Promise<void> {
  await expect(page.locator('.mx-flash .mx-dot').first()).toBeVisible({ timeout: 8000 });
  await tapNumber(page, await page.locator('.mx-flash .mx-dot').count());
}

async function answerSum(page: Page): Promise<void> {
  await expect(page.locator('.mx-choice').first()).toBeEnabled({ timeout: 8000 });
  const [a, op, b] = ((await page.locator('.mx-sum').textContent()) ?? '').split(' ');
  await tapNumber(page, op === '+' ? Number(a) + Number(b) : Number(a) - Number(b));
}

/** a short round of four, from Start to the results */
async function shortRound(page: Page, answer: (page: Page) => Promise<void>): Promise<void> {
  await page.getByRole('button', { name: '▶ Start' }).click();
  for (let i = 1; i <= 4; i += 1) {
    await expect(page.locator('.score')).toContainText(`Question ${i} of 4`, { timeout: 8000 });
    await answer(page);
  }
  await expect(page.locator('.results')).toBeVisible({ timeout: 8000 });
}

test.describe('the warm-up', () => {
  /* a voice that says at once when it has finished, as an iPad's does */
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('the steps he has missed, as short rounds, with Real or Silly? between, then done for the day', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, missed());
    await page.goto('/');
    const warm = page.locator('.warm-up');
    await expect(warm.locator('.name')).toHaveText('Warm-up');
    await expect(warm.locator('.why')).toHaveText('About 3 minutes: Flash Count, Real or Silly?, Scoreboard Sums');
    await warm.click();

    /* 1: Flash Count, at the step he has been missing, four questions */
    await expect(page).toHaveURL(/#\/flash-count$/);
    await expect(page.locator('.warm-chip')).toHaveText('🔥 Warm-up 1 of 3');
    await expect(page.locator('.mx-ready-step')).toHaveText(FLASH_STEPS[1].name);
    await shortRound(page, answerFlash);
    await page.getByRole('button', { name: 'Next: Real or Silly? ▶' }).click();

    /* 2: Real or Silly?, its shortest round */
    await expect(page).toHaveURL(/#\/real-or-silly$/);
    await expect(page.locator('.warm-chip')).toHaveText('🔥 Warm-up 2 of 3');
    await expect(page.locator('.score')).toContainText('of 8');
    for (let i = 0; i < 8; i += 1) {
      await page.locator('.ans.real').click({ timeout: 8000 });
      await expect(page.locator('.verdict.idle, .results:not([hidden])').first()).toBeVisible({ timeout: 8000 });
    }
    await page.getByRole('button', { name: 'Next: Scoreboard Sums ▶' }).click();

    /* 3: Scoreboard Sums, the last */
    await expect(page).toHaveURL(/#\/scoreboard-sums$/);
    await expect(page.locator('.warm-chip')).toHaveText('🔥 Warm-up 3 of 3');
    await expect(page.locator('.mx-ready-step')).toHaveText(SUM_STEPS[0].name);
    await shortRound(page, answerSum);
    await page.getByRole('button', { name: 'Warm-up done! ✅' }).click();

    /* home, done for today, and a game opened now is just the game */
    await expect(page.locator('.warm-up .why')).toHaveText('Done today! Tap to go again.');
    await openGame(page, 'scoreboard-sums');
    await expect(page.locator('.warm-chip')).toHaveCount(0);
    noProblems(watch);
  });

  test('carries on from the stop he left, and a game it did not send him to is just the game', async ({ page }) => {
    await seed(page, missed());
    await page.goto('/');
    await page.locator('.warm-up').click();
    await expect(page).toHaveURL(/#\/flash-count$/);
    await shortRound(page, answerFlash);
    await page.getByRole('button', { name: 'Next: Real or Silly? ▶' }).click();
    await expect(page).toHaveURL(/#\/real-or-silly$/);
    /* back home part way */
    await page.getByRole('button', { name: 'Back to the games' }).click();
    await expect(page.locator('.warm-up .name')).toHaveText('Carry on the warm-up');
    await expect(page.locator('.warm-up .why')).toHaveText('2 of 3: Real or Silly?');
    /* another game is not a stop */
    await openGame(page, 'flash-count');
    await expect(page.locator('.warm-chip')).toHaveCount(0);
    await expect(page.locator('.results .warm-next')).toHaveCount(0);
    await page.goto('/');
    await page.locator('.warm-up').click();
    await expect(page).toHaveURL(/#\/real-or-silly$/);
    await expect(page.locator('.warm-chip')).toHaveText('🔥 Warm-up 2 of 3');
  });

  test('every answer in a maths game is noted for the next warm-up', async ({ page }) => {
    await openGame(page, 'scoreboard-sums');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await answerSum(page);
    await expect(page.locator('.score')).toContainText('Question 2', { timeout: 8000 });
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sor:practice') ?? '{}'));
    expect(kept['scoreboard-sums'].steps).toEqual({ 0: '1' });
  });
});
