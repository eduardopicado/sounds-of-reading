/* Mix the Kit: each step answered right says yes; the bowl fills with what
 * the paints make; the kit is painted wrong, told what it made, shown the
 * paints, then painted right. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { PAINT_STEPS, recipe, type Task } from '../../src/content/paint';

const stage = (page: Page) => page.locator('.mk-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:mix-the-kit': PAINT_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'mix-the-kit');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** the kit's colour, from the question */
const kitColour = async (page: Page): Promise<string> =>
  (await page.locator('.mx-ask').textContent())!.match(/play in ([a-z ]+)\.|wants a ([a-z ]+) shirt/)!.slice(1).find(Boolean)!;

test.describe('Mix the Kit', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['mix', 'which', 'light', 'primary'] as Task[]) {
    test(`${task}: the right answer says yes`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      await expectTapTargets(page, '.mk-choice');
      await page.locator(`.mk-choice[data-n="${await stage(page).getAttribute('data-answer')}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
      noProblems(watch);
    });
  }

  test('what they make: the bowl fills with the mix once answered', async ({ page }) => {
    await startAt(page, 'mix');
    await expect(page.locator('.mk-unknown')).toHaveCount(1);
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.mk-choice:not([data-n="${answer}"])`).first().click();
    await expect(page.locator('.mk-unknown')).toHaveCount(0);
    await expect(page.locator('.mk-sum .mk-name').last()).toHaveText(answer.charAt(0).toUpperCase() + answer.slice(1));
    await expect(page.locator('.mx-note')).toContainText(` make ${answer}.`);
  });

  test('the kit: painted right first time', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'kit');
    await expectTapTargets(page, '.mk-pot');
    const colour = await kitColour(page);
    await expect(page.locator('.mk-go')).toBeDisabled();
    for (const p of recipe(colour)) await page.locator(`.mk-pot[data-pot="${p}"]`).click();
    await expect(page.locator('.mk-mixing .mk-name')).toHaveText(colour.charAt(0).toUpperCase() + colour.slice(1));
    await page.locator('.mk-go').click();
    await expect(page.locator('.mx-note')).toContainText(`Yes! `);
    await expect(page.locator('.mk-shirt')).toHaveAttribute('aria-label', new RegExp(`painted ${colour}$`));
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
    noProblems(watch);
  });

  test('the kit: wrong twice, told what it made, then shown the paints', async ({ page }) => {
    await startAt(page, 'kit');
    const colour = await kitColour(page);
    const wrong = recipe(colour).includes('black') ? 'yellow' : 'black';
    await page.locator(`.mk-pot[data-pot="${wrong}"]`).click();
    await expect(page.locator('.mk-pot[aria-pressed="true"]')).toHaveCount(1);
    await page.locator('.mk-go').click();
    await expect(page.locator('.mx-note')).toContainText(`That makes ${wrong}. We need ${colour}. Try again.`);
    await expect(page.locator('.mk-pot[aria-pressed="true"]')).toHaveCount(0);
    await page.locator(`.mk-pot[data-pot="${wrong}"]`).click();
    await page.locator('.mk-go').click();
    await expect(page.locator('.mk-pot.hint')).toHaveCount(recipe(colour).length);
    for (const p of recipe(colour)) await page.locator(`.mk-pot[data-pot="${p}"]`).click();
    await page.locator('.mk-go').click();
    await expect(page.locator('.mx-note')).toContainText(` make ${colour}.`);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
    await expect(page.locator('.score')).toContainText('Right first time 0', { timeout: 15_000 });
  });
});
