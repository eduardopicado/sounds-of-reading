/* Bin Sort: a thing dragged into its bin, or the bin tapped; a wrong bin
 * shows the right one and says why; the drop-off in Careful!; the choice
 * questions; and bin night, sorted with a wrong one bouncing back. */

import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { BIN_STEPS, thing, type Task } from '../../src/content/bins';

const stage = (page: Page) => page.locator('.bn-stage');
const bin = (page: Page, b: string) => page.locator(`.bn-bin[data-bin="${b}"]`);

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:bin-sort': BIN_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'bin-sort');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

/** drag a card by mouse onto a bin, a few steps at a time like a finger */
async function dragTo(page: Page, from: Locator, to: Locator): Promise<void> {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

test.describe('Bin Sort', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('which bin: dragged into the right bin, it lands there and says yes', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'bin');
    await expect(page.locator('.bn-bin')).toHaveCount(3);
    await expectTapTargets(page, '.bn-bin');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await dragTo(page, page.locator('.bn-thing'), bin(page, answer));
    await expect(bin(page, answer)).toHaveClass(/right/);
    await expect(bin(page, answer).locator('.bn-chip')).toHaveCount(1);
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
    noProblems(watch);
  });

  test('which bin: a wrong bin tapped shows the right one and says why', async ({ page }) => {
    await startAt(page, 'bin');
    const pic = (await page.locator('.bn-thing').getAttribute('data-pic'))!;
    const answer = (await stage(page).getAttribute('data-answer'))!;
    const wrong = ['yellow', 'green', 'red'].find((b) => b !== answer)!;
    await bin(page, wrong).click();
    await expect(bin(page, wrong)).toHaveClass(/wrong/);
    await expect(bin(page, answer)).toHaveClass(/right/);
    await expect(page.locator('.mx-note')).toContainText(`in the ${answer} bin`);
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
    expect(thing(pic).bin).toBe(answer);
  });

  test('the thing is said with the question', async ({ page }) => {
    await startAt(page, 'bin');
    const pic = (await page.locator('.bn-thing').getAttribute('data-pic'))!;
    const name = thing(pic).name;
    await expect.poll(async () => (await said(page)).join(' | ')).toContain(`${name.charAt(0).toUpperCase()}${name.slice(1)}. Which bin does it go in?`);
  });

  test('careful: four places, one of them no bin at all', async ({ page }) => {
    const watch = watchPage(page);
    /* a third of these are tips, answered with words: start again until
       the first question is a thing to put somewhere */
    await startAt(page, 'tricky');
    for (let i = 0; i < 12 && !(await page.locator('.bn-thing').count()); i += 1) {
      await page.reload();
      await page.getByRole('button', { name: '▶ Start' }).click();
      await expect(stage(page)).toHaveAttribute('data-task', 'tricky');
    }
    await expect(page.locator('.bn-bin')).toHaveCount(4);
    await expect(bin(page, 'drop')).toContainText('Not in a bin');
    await expectTapTargets(page, '.bn-bin');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await bin(page, answer).click();
    await expect(page.locator('.mx-note')).toContainText('Yes! ');
    noProblems(watch);
  });

  for (const task of ['becomes', 'reuse'] as Task[]) {
    test(`${task}: the right answer says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const answer = (await stage(page).getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      noProblems(watch);
    });
  }

  test('bin night: a wrong bin bounces it back, then all sorted', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'night');
    const cards = page.locator('.bn-pile .bn-thing');
    await expect(cards).toHaveCount(6);
    await expectTapTargets(page, '.bn-pile .bn-thing');
    /* the first one into a wrong bin: it stays in the pile */
    const first = (await cards.first().getAttribute('data-pic'))!;
    const wrong = ['yellow', 'green', 'red'].find((b) => b !== thing(first).bin)!;
    await dragTo(page, cards.first(), bin(page, wrong));
    await expect(page.locator('.mx-note')).toContainText('Not that bin. Try another one.');
    await expect(cards).toHaveCount(6);
    /* then each in turn: some dragged, some tapped then their bin tapped */
    for (let i = 0; i < 6; i += 1) {
      const c = cards.first();
      const pic = (await c.getAttribute('data-pic'))!;
      if (i % 2) await dragTo(page, c, bin(page, thing(pic).bin));
      else {
        await c.click();
        await expect(c).toHaveClass(/picked/);
        await bin(page, thing(pic).bin).click();
      }
      await expect(cards).toHaveCount(5 - i);
    }
    await expect(page.locator('.bn-chip')).toHaveCount(6);
    await expect(page.locator('.mx-note')).toContainText('All sorted for bin night!');
    await expect(page.locator('.mx-note')).not.toContainText('Yes!');
    await expect(page.locator('.score')).toContainText('Right first time 0', { timeout: 15_000 });
    noProblems(watch);
  });

  test('bin night: all right first time counts', async ({ page }) => {
    await startAt(page, 'night');
    const cards = page.locator('.bn-pile .bn-thing');
    for (let i = 0; i < 6; i += 1) {
      const pic = (await cards.first().getAttribute('data-pic'))!;
      await dragTo(page, cards.first(), bin(page, thing(pic).bin));
      await expect(cards).toHaveCount(5 - i);
    }
    await expect(page.locator('.mx-note')).toContainText('Yes! All sorted for bin night!');
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 15_000 });
  });
});
