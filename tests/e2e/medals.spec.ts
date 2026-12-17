/* Medals: a round with every one right first time wins one, by the step it
 * started on (the maths frame) or the reading level of its words; shown on
 * the Start screen, in the results, on the game's tile and on the shelf. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, openSetup, recordSpeech, said, seed, standInVoice, watchPage } from './helpers';
import { SURVEY_STEPS } from '../../src/content/maths';
import { realWords, sound } from '../../src/content/index';
import { medalForLevel, medalForStep } from '../../src/lib/medals';

/** a round of Fan Survey, every answer right unless told to miss the first */
async function survey(page: Page, missFirst = false): Promise<void> {
  await openSetup(page);
  await page.getByLabel('How many questions').selectOption('8');
  await page.getByRole('button', { name: 'Set up this game' }).click();
  await page.getByRole('button', { name: '▶ Start' }).click();
  for (let i = 0; i < 8; i += 1) {
    await expect(page.locator('.score')).toContainText(`Question ${i + 1}`, { timeout: 8000 });
    await expect(page.locator('.mx-choice').first()).toBeEnabled({ timeout: 10_000 });
    const answer = (await page.locator('.fs-board').getAttribute('data-answer'))!;
    const pick = missFirst && i === 0 ? page.locator(`.mx-choice:not([data-n="${answer}"])`).first() : page.locator(`.mx-choice[data-n="${answer}"]`);
    await pick.click();
  }
  await expect(page.locator('.results')).toBeVisible({ timeout: 8000 });
}

test.describe('medals', () => {
  test('every one right from the first step wins bronze, on the tile and the shelf too', async ({ page }) => {
    const watch = watchPage(page);
    await standInVoice(page);
    await openGame(page, 'fan-survey');
    await expect(page.locator('.mx-ready-medal')).toHaveText('🥉 Every one right first time wins bronze');
    await expect(page.getByLabel('Start at').locator('option').first()).toHaveText(`Start at: ${SURVEY_STEPS[0].name} 🥉`);
    await expect(page.getByLabel('Start at').locator('option').last()).toHaveText(`Start at: ${SURVEY_STEPS.at(-1)!.name} 🥇`);
    await survey(page);
    await expect(page.locator('.results .medal-won')).toHaveText('🥉 Bronze medal! Every one right first time. 🥈 Silver is for the middle steps.');
    /* home: on the game's tile, and on the shelf */
    await page.getByRole('button', { name: 'Back to the games' }).click();
    await expect(page.locator('.tile-link[data-game="fan-survey"] .tile-medal')).toHaveText('🥉');
    await expect(page.locator('.medal-shelf .medal')).toHaveCount(1);
    await expect(page.locator('.medal-shelf .medal.bronze')).toHaveAttribute('aria-label', 'bronze medal, Fan Survey');
    await expect(page.locator('.medals h2')).toContainText('🥇 0 · 🥈 0 · 🥉 1');
    noProblems(watch);
  });

  test('a miss wins none, and the Start screen says which medal a step wins and when he has it', async ({ page }) => {
    await standInVoice(page);
    const step = SURVEY_STEPS.findIndex((s, i) => medalForStep(i, SURVEY_STEPS.length) === 'silver' && s.task === 'key');
    await seed(page, { 'maths-step:fan-survey': step, medals: { 'fan-survey': { silver: 1 } } });
    await openGame(page, 'fan-survey');
    await expect(page.locator('.mx-ready-medal')).toHaveText('🥈 You have the silver medal from here');
    await survey(page, true);
    await expect(page.locator('.results .medal-won')).toBeHidden();
  });

  test('a reading game wins the medal of its words\' reading level', async ({ page }) => {
    const watch = watchPage(page);
    await recordSpeech(page);
    await seed(page, { settings: { levels: [3, 4], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('sh-ch');
    let level = 0;
    for (let i = 0; i < 20 && !(await page.locator('.results:not([hidden])').count()); i += 1) {
      const text = (await page.locator('.hand').getAttribute('data-word'))!;
      const word = realWords().find((w) => w.text === text && ['sh', 'ch'].includes(w.sound))!;
      level = Math.max(level, sound(word.sound).level);
      await page.locator(`.bin[data-sound="${word.sound}"]`).click();
      await expect.poll(async () => (await page.locator('.hand').getAttribute('data-word')) !== text
        || (await page.locator('.results').isVisible()), { timeout: 4000 }).toBe(true);
    }
    const medal = medalForLevel(level);
    const name = `${medal[0].toUpperCase()}${medal.slice(1)}`;
    await expect(page.locator('.results .medal-won')).toContainText(`${name} medal! Every one right first time.`);
    await expect.poll(async () => (await said(page)).join(' | ')).toContain(`${name} medal!`);
    noProblems(watch);
  });
});
