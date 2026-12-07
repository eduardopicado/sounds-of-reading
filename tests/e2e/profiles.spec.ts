/* Profiles (src/lib/profiles.ts): a grown-up adds one to test with, plays
 * as it, and his name, stickers and progress are as he left them; a copy of
 * his starts where he is; the home screen says whose it is when it is not
 * his; removing the one playing goes back to his and takes all it saved. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, seed, watchPage } from './helpers';

const HIS = {
  settings: { name: 'Lucas', nickname: '', levels: [3, 4], sounds: [], mergeTh: false, speech: true, sfx: true, voiceURI: null, pro: false, coach: true },
  stickers: [{ face: '⚽', game: 'match-report', at: 1765000000000 }],
  'maths-step:match-report': 3,
};

/** every key the app has saved, as a sorted list */
const keys = (page: Page): Promise<string[]> => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sor')).sort());
const row = (page: Page, name: RegExp | string) => page.locator('.gu-profile', { hasText: name });

async function playAs(page: Page, name: string): Promise<void> {
  const reloaded = page.waitForEvent('load');
  await page.getByRole('button', { name: `Play as ${name}` }).click();
  await reloaded;
  await expect(row(page, name)).toContainText('Playing now');
}

test.describe('profiles', () => {
  test('a Testing profile keeps its own progress, and his is as he left it', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, HIS);
    await openGame(page, 'grown-ups');
    await expect(page.locator('.gu-card h2').first()).toHaveText('Who’s playing');
    await expect(row(page, 'Lucas (his)')).toContainText('Playing now');

    await page.getByLabel('New profile’s name').fill('Testing');
    await page.getByRole('button', { name: '➕ New, empty' }).click();
    await expect(page.locator('.gu-profile-said')).toHaveText('Added 🧪 Testing. Tap Play as to use it.');
    await playAs(page, 'Testing');
    /* a fresh start: no name, and his untouched */
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('');
    await page.getByLabel('Name', { exact: true }).fill('Dad');

    await page.goto('/');
    await expect(page.locator('.profile-badge')).toHaveText('🧪 Playing as Testing');
    await expect(page.locator('.tag').first()).not.toContainText('Lucas');

    await openGame(page, 'grown-ups');
    await playAs(page, 'Lucas');
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lucas');
    await page.goto('/');
    await expect(page.locator('.profile-badge')).toHaveCount(0);
    await expect(page.locator('.tag').first()).toContainText('Lucas');
    const his = await page.evaluate(() => ({
      settings: JSON.parse(localStorage.getItem('sor:settings')!), step: localStorage.getItem('sor:maths-step:match-report'),
    }));
    expect(his.settings.name).toBe('Lucas');
    expect(his.step).toBe('3');
    noProblems(watch);
  });

  test('a copy of his progress starts where he is', async ({ page }) => {
    await seed(page, HIS);
    await openGame(page, 'grown-ups');
    await page.getByLabel('New profile’s name').fill('Trying his level');
    await page.getByRole('button', { name: '➕ New, a copy of Lucas’s progress' }).click();
    await playAs(page, 'Trying his level');
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lucas');
    await expect(page.locator('.week .now')).toContainText('Level 3, 4');
    const copied = (await keys(page)).filter((k) => k.startsWith('sor~'));
    expect(copied.some((k) => k.endsWith(':maths-step:match-report'))).toBe(true);
  });

  test('removing the profile playing goes back to his, and takes all it saved', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, HIS);
    await openGame(page, 'grown-ups');
    const before = await keys(page);
    await page.getByLabel('New profile’s name').fill('Testing');
    await page.getByRole('button', { name: '➕ New, empty' }).click();
    await playAs(page, 'Testing');
    await page.getByLabel('Name', { exact: true }).fill('Dad');

    const remove = row(page, 'Testing').getByRole('button', { name: 'Remove' });
    await remove.click();
    await expect(row(page, 'Testing').getByRole('button', { name: 'Tap again to remove it and all it saved' })).toBeVisible();
    const reloaded = page.waitForEvent('load');
    await row(page, 'Testing').getByRole('button', { name: 'Tap again to remove it and all it saved' }).click();
    await reloaded;
    await expect(page.locator('.gu-profile')).toHaveCount(1);
    await expect(row(page, 'Lucas (his)')).toContainText('Playing now');
    /* nothing of it left but the list of profiles, which is his alone now */
    expect((await keys(page)).filter((k) => k !== 'sor~profiles')).toEqual(before);
    noProblems(watch);
  });
});
