/* Then and Now: long ago or today, in both languages. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { HISTORY_STEPS } from '../../src/content/history';

async function startAt(page: Page, step: number, lang: 'en' | 'pt' = 'en'): Promise<void> {
  await seed(page, { 'maths-step:then-and-now': step, 'geo-lang': lang });
  await openGame(page, 'then-and-now');
  await page.getByRole('button', { name: '▶ Start' }).click();
}
async function question(page: Page, n: number): Promise<string> {
  await expect(page.locator('.score')).toContainText(`Question ${n} of`, { timeout: 10_000 });
  return (await page.locator('.tn-stage').getAttribute('data-answer'))!;
}

test.describe('Then and Now', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const step of HISTORY_STEPS.filter((s) => s.task !== 'timeline')) {
    test(`${step.name}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, HISTORY_STEPS.indexOf(step));
      const answer = await question(page, 1);
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      noProblems(watch);
    });
  }

  test('oldest to newest: a newer one tapped first is shaken back, then they fill the slots', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, HISTORY_STEPS.findIndex((s) => s.task === 'timeline'));
    const order = (await question(page, 1)).split(' ');
    const card = (pic: string) => page.locator(`.tn-card[data-pic="${pic}"]`);
    await card(order[2]).click();
    await expect(page.locator('.mx-note')).toContainText('Not that one yet');
    for (const pic of order) await card(pic).click();
    await expect(page.locator('.tn-slot .tn-thing')).toHaveCount(3);
    await expect(page.locator('.score')).toContainText('Right first time 0');
    noProblems(watch);
  });

  test('in Portuguese, and switched half way', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, HISTORY_STEPS.findIndex((s) => s.task === 'grandparents'), 'pt');
    const answer = await question(page, 1);
    await expect(page.locator('.mx-ask')).toContainText('Quando seus avós tinham seis anos');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('.mx-ask')).toContainText('When your grandparents were six');
    await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });
});
