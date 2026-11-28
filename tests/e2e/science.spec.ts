/* The science games: Push or Pull, Life Cycles, Made for the Job, Dress for
 * the Weather. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { FORCE_STEPS, LIFE_STEPS, MATERIAL_STEPS, WEATHER_STEPS } from '../../src/content/science';

async function startAt(page: Page, game: string, step: number): Promise<void> {
  await seed(page, { [`maths-step:${game}`]: step });
  await openGame(page, game);
  await page.getByRole('button', { name: '▶ Start' }).click();
}
async function question(page: Page, n: number): Promise<string> {
  await expect(page.locator('.score')).toContainText(`Question ${n} of`, { timeout: 10_000 });
  return (await page.locator('.sc-stage').getAttribute('data-answer'))!;
}

const GAMES: [string, { name: string; task: string }[]][] = [
  ['push-or-pull', FORCE_STEPS], ['life-cycles', LIFE_STEPS], ['made-for-the-job', MATERIAL_STEPS], ['dress-for-the-weather', WEATHER_STEPS],
];

for (const [game, steps] of GAMES) {
  test.describe(game, () => {
    test.beforeEach(async ({ page }) => { await recordSpeech(page); });

    for (const step of steps.filter((s) => s.task !== 'cycle')) {
      test(`${step.name}: the right answer says yes and why`, async ({ page }) => {
        const watch = watchPage(page);
        await startAt(page, game, steps.indexOf(step));
        const answer = await question(page, 1);
        await page.locator(`.mx-choice[data-n="${answer}"]`).click();
        await expect(page.locator('.mx-note')).toContainText('Yes! ');
        noProblems(watch);
      });
    }
  });
}

test.describe('Life Cycles in order', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('a stage tapped too soon is shaken back; in order, they fill the slots', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'life-cycles', LIFE_STEPS.findIndex((s) => s.task === 'cycle'));
    const order = (await question(page, 1)).split(', ');
    const card = (name: string) => page.locator(`.sc-card[data-name="${name}"]`);
    await card(order[order.length - 1]).click();
    await expect(page.locator('.mx-note')).toContainText('Not that one yet');
    for (const name of order) await card(name).click();
    await expect(page.locator('.sc-slot .sc-stagecard')).toHaveCount(order.length);
    await expect(page.locator('.score')).toContainText('Right first time 0');
    noProblems(watch);
  });
});

test.describe('Push or Pull picture', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('which way: a hand on one side, and the wrong way says why', async ({ page }) => {
    await startAt(page, 'push-or-pull', FORCE_STEPS.findIndex((s) => s.task === 'which-way'));
    const answer = await question(page, 1);
    await expect(page.locator('.sc-force .sc-hand')).toHaveCount(1);
    await page.locator(`.mx-choice[data-n="${answer === 'left' ? 'right' : 'left'}"]`).click();
    await expect(page.locator('.mx-choice.right')).toHaveAttribute('data-n', answer);
    await expect(page.locator('.mx-note')).toContainText(/A (push sends it away from|pull brings it towards) the hand/);
  });
});
