/* Times Table Blocks: the whole table to tap and slide on, its tables
 * counted, and each kind of question answered on it, right and wrong. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, openSetup, recordSpeech, said, seed, watchPage } from './helpers';
import { BLOCKS_STEPS, type Task } from '../../src/content/times-blocks';

const ID = 'times-table-blocks';
const look = (page: Page) => page.locator('.tt-look');
const stage = (page: Page) => page.locator('.tt-stage');
/** a square of the table he looks round, or of the question's */
const square = (page: Page, r: number, c: number, on: 'look' | 'stage' = 'look') =>
  page.locator(`.tt-${on} [data-r="${r}"][data-c="${c}"]`);

async function startAt(page: Page, step: number): Promise<void> {
  await seed(page, { [`maths-step:${ID}`]: step });
  await openGame(page, ID);
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(stage(page)).toHaveAttribute('data-task', BLOCKS_STEPS[step].task);
}
const stepOf = (task: Task): number => BLOCKS_STEPS.findIndex((s) => s.task === task);

/** the square a question is about */
async function asked(page: Page): Promise<{ r: number; c: number; n: number }> {
  const d = await stage(page).evaluate((n) => ({ ...(n as HTMLElement).dataset }));
  return { r: Number(d.r), c: Number(d.c), n: Number(d.n) };
}

/** tap a square, then Done */
async function choose(page: Page, r: number, c: number): Promise<void> {
  await expect(page.locator('.tt-done')).toBeDisabled();
  await square(page, r, c, 'stage').click();
  await page.locator('.tt-done').click();
}

test.beforeEach(async ({ page }) => { await recordSpeech(page); });

test.describe('the whole table', () => {
  test('a tap lights the row and the column, says the sum and builds its blocks', async ({ page }) => {
    const watch = watchPage(page);
    await openGame(page, ID);
    await expect(page.locator('.tt-sum')).toHaveText('Tap a square!');
    await expect(page.locator('.tt-look .tt-cell')).toHaveCount(144);

    await square(page, 5, 6).click();
    await expect(look(page)).toHaveAttribute('data-look', 'square');
    await expect(page.locator('.tt-sum')).toHaveText('5 × 6 = 30');
    /* all of row 5 and column 6, both numbers at the edge, and the square itself */
    await expect(page.locator('.tt-look [data-lit]')).toHaveCount(23);
    await expect(page.locator('.tt-look .tt-head[data-on]')).toHaveText(['6', '5']);
    await expect(page.locator('.tt-look [data-at]')).toHaveText('30');
    /* the other 30s */
    await expect(page.locator('.tt-look [data-ring]')).toHaveText(['30', '30', '30']);
    /* 5 rows of 6 blocks, counted up */
    await expect(page.locator('.tt-cube')).toHaveCount(30);
    await expect(page.locator('.tt-so-far')).toHaveText(['6', '12', '18', '24', '30']);
    await expect(page.locator('.tt-told')).toContainText('5 rows of 6 make 30.');
    expect(await said(page)).toContain('5 times 6 is 30.');

    /* and its twin */
    await page.getByRole('button', { name: 'Swap it round' }).click();
    await expect(page.locator('.tt-sum')).toHaveText('6 × 5 = 30');
    await expect(page.locator('.tt-so-far')).toHaveCount(6);
    noProblems(watch);
  });

  test('a finger slides from square to square, and the sum is said where it lifts', async ({ page }) => {
    await openGame(page, ID);
    const middle = async (r: number, c: number): Promise<[number, number]> => {
      const b = (await square(page, r, c).boundingBox())!;
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    await square(page, 2, 2).scrollIntoViewIfNeeded();
    await page.mouse.move(...await middle(2, 2));
    await page.mouse.down();
    await expect(page.locator('.tt-sum')).toHaveText('2 × 2 = 4');
    await page.mouse.move(...await middle(7, 8), { steps: 12 });
    await expect(page.locator('.tt-sum')).toHaveText('7 × 8 = 56');
    expect(await said(page)).toEqual([]);
    await page.mouse.up();
    await expect.poll(() => said(page)).toEqual(['7 times 8 is 56.']);
  });

  test('a number at the edge counts its table, and another tap stops it', async ({ page }) => {
    test.setTimeout(60_000);
    await openGame(page, ID);
    await square(page, 5, 0).click();
    await expect(look(page)).toHaveAttribute('data-look', 'counting');
    await expect(look(page)).toHaveAttribute('data-look', 'counted', { timeout: 30_000 });
    expect(await said(page)).toEqual(['The 5 times table.', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60']);
    await expect(page.locator('.tt-sum')).toHaveText('5 × 12 = 60');
    await expect(page.locator('.tt-look [data-lit]')).toHaveCount(12);

    /* the square numbers, stopped by a tap on another square. Any one of them
       will do: each shows for under a second, so waiting for a particular one
       can miss it */
    await page.getByRole('button', { name: 'Square numbers' }).click();
    await expect(page.locator('.tt-sum')).toHaveText(/^(\d+) × \1 = \d+$/);
    await square(page, 3, 7).click();
    await expect(page.locator('.tt-sum')).toHaveText('3 × 7 = 21');
    await page.waitForTimeout(1500);
    await expect(page.locator('.tt-sum')).toHaveText('3 × 7 = 21');
    expect((await said(page)).at(-1)).toBe('3 times 7 is 21.');
  });

  test('▶ Start stops a count, and the results lead back to the table', async ({ page }) => {
    test.setTimeout(90_000);
    await openGame(page, ID);
    await square(page, 0, 3).click();
    await expect(look(page)).toHaveAttribute('data-look', 'counting');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(look(page)).toBeHidden();
    await expect(look(page)).toHaveAttribute('data-look', 'rest');
    for (let i = 0; i < 8; i += 1) {
      await expect(page.locator('.score')).toContainText(`Question ${i + 1} of`, { timeout: 10_000 });
      await expect(stage(page)).toHaveAttribute('data-turn', /aiming|numbers/, { timeout: 10_000 });
      const { r, c, n } = await asked(page);
      const task = await stage(page).getAttribute('data-task');
      if (task === 'gap' || task === 'square') await page.locator(`.mx-choice[data-n="${n}"]`).click();
      else if (task === 'twin') await choose(page, c, r);
      else await choose(page, r, c);
      await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    }
    await expect(page.locator('.results')).toContainText('8 of 8 right first time', { timeout: 10_000 });
    await expect(page.locator('.results .sticker')).toHaveText('🟦');
    await page.getByRole('button', { name: 'The whole table' }).click();
    await expect(look(page).locator('.tt-grid')).toBeVisible();
    await expect(page.locator('.tt-sum')).toHaveText('Tap a square!');
  });

  test('the arrow keys move over it too, and Enter says the sum', async ({ page }) => {
    await openGame(page, ID);
    await page.locator('.tt-look .tt-grid').focus();
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Enter']) await page.keyboard.press(key);
    await expect(page.locator('.tt-sum')).toHaveText('2 × 2 = 4');
    await expect.poll(() => said(page)).toContain('2 times 2 is 4. A square number!');
  });

  test('it all fits: nothing off the side, and on an iPad the whole table without scrolling', async ({ page }) => {
    await openGame(page, ID);
    await square(page, 12, 12).click();
    const { over, left } = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth, left: document.documentElement.scrollHeight - innerHeight,
    }));
    expect(over).toBeLessThanOrEqual(0);
    const box = (await page.locator('.tt-look .tt-card').boundingBox())!;
    const { width, height } = page.viewportSize()!;
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    if (width >= 800) {
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      expect(left, 'the page scrolls').toBeLessThanOrEqual(0);
    }
  });
});

test.describe('the questions', () => {
  test('find: the square where they meet, its twin too; Done waits for a square', async ({ page }) => {
    await startAt(page, stepOf('find'));
    const { r, c, n } = await asked(page);
    await expect(page.locator('.mx-ask')).toHaveText(`Find ${r} × ${c} on the table.`);
    await choose(page, c, r);
    await expect(page.locator('.mx-note')).toContainText('Yes!');
    await expect(page.locator('.tt-stage [data-at]')).toHaveText(String(n));
    await expect(page.locator('.score')).toContainText('Right first time 1', { timeout: 10_000 });
  });

  test('build: the blocks grow under his finger, and a wrong one is shown put right', async ({ page }) => {
    await startAt(page, stepOf('build'));
    const { r, c, n } = await asked(page);
    await expect(page.locator('.mx-ask')).toHaveText(`Build ${r} rows of ${c}.`);
    const wrong = r === 2 ? 3 : r - 1;
    await square(page, wrong, c, 'stage').click();
    await expect(page.locator('.tt-stage [data-block="built"]')).toHaveCount(wrong * c);
    /* no numbers on it until it is answered */
    await expect(page.locator('.tt-stage .tt-cell').filter({ hasText: /\d/ })).toHaveCount(0);
    await page.locator('.tt-done').click();
    await expect(page.locator('.mx-note')).toContainText(`That is ${wrong} rows of ${c}.`);
    await expect(page.locator('.tt-stage [data-block="built"]')).toHaveCount(n);
    /* its rows counted up, down the last column */
    await expect(page.locator('.tt-stage .tt-cell').filter({ hasText: /\d/ })).toHaveText(Array.from({ length: r }, (_, i) => String((i + 1) * c)));
    await expect(page.locator('.score')).toContainText('Question 2 of', { timeout: 10_000 });
    await expect(page.locator('.score')).toContainText('Right first time 0');
  });

  for (const step of [2, 5]) {
    test(`${BLOCKS_STEPS[step].name}: the number that goes there`, async ({ page }) => {
      await startAt(page, step);
      const { n } = await asked(page);
      await expect(page.locator('.tt-stage [data-at]')).toHaveText('?');
      await expect(page.locator('.tt-done')).toBeHidden();
      await page.locator(`.mx-choice[data-n="${n}"]`).click();
      await expect(page.locator('.mx-note.good')).toContainText(`= ${n}`);
      await expect(page.locator('.tt-stage [data-at]')).toHaveText(String(n));
    });
  }

  test('twin: the same sum the other way round', async ({ page }) => {
    await startAt(page, stepOf('twin'));
    const { r, c, n } = await asked(page);
    await expect(page.locator('.tt-stage [data-ring]')).toHaveText(String(n));
    await choose(page, c, r);
    await expect(page.locator('.mx-note.good')).toContainText(`${c} × ${r} = ${n} too`);
  });

  test('square numbers: a wrong one is shown the square', async ({ page }) => {
    await startAt(page, stepOf('square'));
    const { r, n } = await asked(page);
    await page.locator(`.mx-choice:not([data-n="${n}"])`).first().click();
    await expect(page.locator('.mx-note')).toHaveText(`${n} is a square number. ${r} rows of ${r} make a square.`);
    await expect(page.locator('.tt-stage [data-block="built"]')).toHaveCount(n);
  });

  test('build a number: any block of that many is right, and the others are shown', async ({ page }) => {
    await startAt(page, stepOf('make'));
    const { r, c, n } = await asked(page);
    await expect(page.locator('.mx-ask')).toHaveText(`Build a block of ${n}.`);
    /* turned round, when the question had the other way in mind */
    await choose(page, c, r);
    await expect(page.locator('.mx-note.good')).toContainText('You can also build');
    const rings = page.locator('.tt-stage [data-ring]');
    expect(await rings.count()).toBeGreaterThanOrEqual(3);
    for (const text of await rings.allTextContents()) expect(text).toBe(String(n));
  });

  test('every step fits across the screen, and its table on an iPad', async ({ page }) => {
    test.setTimeout(60_000);
    await openGame(page, ID);
    const { width, height } = page.viewportSize()!;
    for (const [i, step] of BLOCKS_STEPS.entries()) {
      await openSetup(page);
      await page.getByLabel('Start at').selectOption(String(i));
      await page.getByRole('button', { name: 'Set up this game' }).click();
      await page.getByRole('button', { name: '▶ Start' }).click();
      await expect(stage(page)).toHaveAttribute('data-task', step.task);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), step.name).toBeLessThanOrEqual(0);
      const box = (await page.locator('.tt-stage .tt-card').boundingBox())!;
      if (width >= 800) expect(box.y + box.height, step.name).toBeLessThanOrEqual(height);
    }
  });
});

test('in the warm-up it goes straight to its questions, with no table to play on', async ({ page }) => {
  const now = Date.now();
  const d = new Date(now);
  await seed(page, {
    'warm-up': {
      day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, at: 0, done: false, touched: now,
      stops: [{ path: ID, step: 0, questions: 4 }, { path: 'real-or-silly', questions: 8 }],
    },
  });
  await openGame(page, ID);
  await expect(page.getByRole('button', { name: '▶ Start' })).toBeVisible();
  await expect(look(page)).toHaveCount(0);
});
