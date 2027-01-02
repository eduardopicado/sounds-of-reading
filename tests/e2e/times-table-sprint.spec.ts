/* Times Table Sprint: the times tables to 12 × 12, typed on a number pad,
 * quick or not, with each fact remembered. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, openSetup, recordSpeech, said, seed, watchPage } from './helpers';
import { KNOWN_BOX, TIMES_STEPS, timesFacts } from '../../src/content/maths';

/* a voice that says when it has finished, as an iPad's does (the game waits for the end of what it
   says), and no recordings, so a test hears every line from it */
test.beforeEach(async ({ page }) => { await recordSpeech(page); });

async function start(page: Page): Promise<void> {
  await openGame(page, 'times-table-sprint');
  await page.getByRole('button', { name: '▶ Start' }).click();
}

/** the answer to the sum on screen, once it is waiting for him */
async function asked(page: Page): Promise<number> {
  const sum = page.locator('.ts-sum');
  await expect(sum).toContainText('= ?', { timeout: 10000 });
  return Number(await sum.getAttribute('data-answer'));
}

/** tap the digits of a number: the answer counts once it is all there */
async function type(page: Page, n: number | string): Promise<void> {
  for (const d of String(n)) await page.locator('.ts-pad').getByRole('button', { name: d, exact: true }).click();
}

/** a number that is not the answer, nor becomes it on the way to being typed */
const wrongFor = (answer: number): number => (answer < 10 ? (answer % 9) + 1 : Number(`${String(answer).slice(0, -1)}${(answer + 1) % 10}`));

test.describe('Times Table Sprint', () => {
  test('a whole round, typed quickly and right, to the sticker', async ({ page }) => {
    const watch = watchPage(page);
    await openGame(page, 'times-table-sprint');
    await openSetup(page);
    await page.getByLabel('How many questions').selectOption('12');
    await page.getByRole('button', { name: 'Set up this game' }).click();
    await page.getByRole('button', { name: '▶ Start' }).click();
    for (let i = 0; i < 12; i += 1) {
      await expect(page.locator('.score')).toContainText(`Question ${i + 1}`, { timeout: 8000 });
      await type(page, await asked(page));
      await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    }
    await expect(page.locator('.results')).toContainText('12 of 12 quick and right');
    await expect(page.locator('.results .sticker')).toHaveText('⏱️');
    noProblems(watch);
  });

  test('the first step is the 2 and 10 times tables, both ways round', async ({ page }) => {
    await start(page);
    for (let i = 0; i < 6; i += 1) {
      await asked(page);
      const [a, op, b] = ((await page.locator('.ts-sum').textContent()) ?? '').split(' ');
      expect(op).toBe('×');
      expect([Number(a), Number(b)].some((x) => x === 2 || x === 10)).toBe(true);
      await type(page, Number(a) * Number(b));
    }
  });

  test('a wrong answer shows the right one built from easier facts, and the fact comes back', async ({ page }) => {
    await seed(page, { 'sprint-pace': 'steady' });
    await start(page);
    const answer = await asked(page);
    const sum = ((await page.locator('.ts-sum').textContent()) ?? '').replace(' = ?', '');
    await type(page, wrongFor(answer));
    /* not a miss until the bar runs out: 8 seconds at this pace */
    await expect(page.locator('.mx-note')).toBeEmpty();
    await page.waitForTimeout(2500);
    await expect(page.locator('.mx-note')).toBeEmpty();
    await expect(page.locator('.ts-entry.wrong')).toHaveText(String(answer), { timeout: 12000 });
    await expect(page.locator('.mx-note')).toContainText(`= ${answer}`);
    await expect(page.locator('.ts-help svg[role="img"]')).toBeVisible();
    /* it is asked again within the next few questions, either way round */
    const [a, , b] = sum.split(' ').map(Number);
    let back = false;
    for (let i = 0; i < 5 && !back; i += 1) {
      const n = await asked(page);
      const [x, , y] = ((await page.locator('.ts-sum').textContent()) ?? '').split(' ').map(Number);
      back = (x === a && y === b) || (x === b && y === a);
      await type(page, n);
    }
    expect(back).toBe(true);
  });

  test('when the time is up with nothing typed, the game gives the answer, explains it, and goes on by itself', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { 'sprint-pace': 'quick' });
    await start(page);
    const answer = await asked(page);
    await expect(page.locator('.ts-entry.late')).toHaveText(String(answer), { timeout: 8000 });
    await expect(page.locator('.mx-note')).toContainText(`= ${answer}`);
    await expect(page.locator('.mx-note')).toContainText("Time's up!");
    await expect(page.locator('.ts-help svg[role="img"]')).toBeVisible();
    await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^Time's up! /);
    /* all of it on the screen, in the number pad's place */
    await expect(page.locator('.ts-pad')).toBeHidden();
    await expect(page.locator('.mx-note')).toBeInViewport({ ratio: 1 });
    /* typing it now is too late to count */
    await page.keyboard.type(String(answer));
    await expect(page.locator('.score')).toContainText('Question 2', { timeout: 10000 });
    await expect(page.locator('.score')).toContainText('Quick and right 0');
    /* and the next question is a fresh one */
    await asked(page);
    await expect(page.locator('.ts-entry')).toHaveText('?');
    await expect(page.locator('.ts-entry')).not.toHaveClass(/late/);
    await expect(page.locator('.ts-pad')).toBeVisible();
    noProblems(watch);
  });

  test('the answer counts as soon as it is typed, with no ✓; a slip can be deleted while the bar runs', async ({ page }) => {
    await seed(page, { 'sprint-pace': 'relaxed' });
    await start(page);
    const answer = await asked(page);
    const wrong = wrongFor(answer);
    await type(page, wrong);
    await expect(page.locator('.ts-entry')).toHaveText(String(wrong));
    /* seconds to see it, and it is still his to put right */
    await page.waitForTimeout(3000);
    await expect(page.locator('.mx-note')).toBeEmpty();
    for (const _ of String(wrong)) await page.getByRole('button', { name: 'Delete' }).click();
    await type(page, answer);
    await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    await expect(page.locator('.score')).toContainText('Quick and right 1');
    await expect(page.getByRole('button', { name: 'Check' })).toHaveCount(0);
  });

  test('the start of the answer waits for the rest, and when the time is up it is out of time, not wrong', async ({ page }) => {
    /* the ÷ step aside, the top of the ladder: answers of two digits and three */
    await seed(page, { 'maths-step:times-table-sprint': TIMES_STEPS.length - 2 });
    await start(page);
    /* the next answer of more than one digit */
    const long = async (): Promise<string> => {
      for (;;) { const n = await asked(page); if (n >= 10) return String(n); await type(page, n); }
    };
    let answer = await long();
    await type(page, answer[0]);
    await page.waitForTimeout(2500);
    await expect(page.locator('.mx-note')).toBeEmpty();
    await type(page, answer.slice(1));
    await expect(page.locator('.mx-note.good')).toContainText(`= ${answer}`);
    answer = await long();
    await type(page, answer[0]);
    await expect(page.locator('.ts-entry.late')).toHaveText(answer, { timeout: 12000 });
  });

  test('a keyboard types the answer too', async ({ page }) => {
    await seed(page, { 'sprint-pace': 'steady' });
    await start(page);
    const answer = await asked(page);
    const wrong = wrongFor(answer);
    await page.keyboard.type(String(wrong));
    await expect(page.locator('.ts-entry')).toHaveText(String(wrong));
    for (const _ of String(wrong)) await page.keyboard.press('Backspace');
    await page.keyboard.type(String(answer));
    await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    await page.keyboard.type(String(wrongFor(await asked(page))));
    await expect(page.locator('.ts-entry.wrong')).toBeVisible({ timeout: 12000 });
  });

  test('in Portuguese, switched in the middle of a question: the sum is said again, and so is what comes after', async ({ page }) => {
    const watch = watchPage(page);
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'karen' },
        { name: 'Luciana', lang: 'pt-BR', localService: true, default: false, voiceURI: 'luciana' },
      ];
      Object.assign(window.speechSynthesis, { getVoices: () => voices });
    });
    await seed(page, { 'sprint-pace': 'quick' });
    await start(page);
    const answer = await asked(page);
    await page.getByRole('button', { name: 'Português' }).click();
    await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^(uma vez|duas vezes|\d+ vezes) \d+$/);
    await type(page, wrongFor(answer));
    await expect(page.locator('.mx-note')).toContainText(/grupo|Conte de/, { timeout: 8000 });
    await expect.poll(async () => (await said(page)).at(-1)).toMatch(/é igual a/);
    /* and back again, in place */
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('.mx-note')).toContainText(/lots? of|Count in/);
    /* it is remembered */
    await page.getByRole('button', { name: 'Português' }).click();
    await type(page, await asked(page));
    await expect(page.locator('.mx-note.good')).toContainText('Isso!');
    await page.reload();
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.getByRole('button', { name: 'Português' })).toHaveAttribute('aria-pressed', 'true');
    noProblems(watch);
  });

  test('moves up a table only once every fact in this one is known', async ({ page }) => {
    /* all of ×2 and ×10 known but one */
    const facts = timesFacts(TIMES_STEPS[0].tables);
    const boxes = Object.fromEntries(facts.map((f) => [f, KNOWN_BOX]));
    await seed(page, { 'times-facts': boxes, 'maths-step:times-table-sprint': 0 });
    await start(page);
    for (let i = 0; i < 3; i += 1) {
      await type(page, await asked(page));
      await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    }
    /* every fact was already known, so a right answer takes him up to ×5 */
    await expect(page.locator('.mx-step')).toHaveText(TIMES_STEPS[1].name);
  });

  test('three right in a row is not enough on its own', async ({ page }) => {
    await seed(page, { 'maths-step:times-table-sprint': 0 });
    await start(page);
    for (let i = 0; i < 4; i += 1) {
      await type(page, await asked(page));
      await expect(page.locator('.mx-note.good')).toContainText('Yes!');
    }
    await expect(page.locator('.mx-step')).toHaveText(TIMES_STEPS[0].name);
  });

  test('at the top, the same facts the other way round: division', async ({ page }) => {
    await seed(page, { 'maths-step:times-table-sprint': TIMES_STEPS.length - 1, 'sprint-pace': 'quick' });
    await start(page);
    const answer = await asked(page);
    const [a, op, b] = ((await page.locator('.ts-sum').textContent()) ?? '').split(' ');
    expect(op).toBe('÷');
    expect(Number(a) / Number(b)).toBe(answer);
    await type(page, wrongFor(answer));
    await expect(page.locator('.mx-note')).toContainText(`because ${answer} × ${b} = ${a}`, { timeout: 8000 });
  });

  test('the number pad keys are big enough to tap', async ({ page }) => {
    await start(page);
    await asked(page);
    await expectTapTargets(page, '.ts-key');
  });
});
