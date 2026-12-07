/* Profiles (src/lib/profiles.ts), every one the same kind of thing: with one,
 * the list still shows it and a way to add another; Add and switch plays as
 * the new one, under its own name, and the home screen says whose it is;
 * tapping a row switches back, and the other is as it was left; Edit changes
 * a name in place; the one playing can't be removed, another can. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';

const LUCAS = {
  settings: { name: 'Lucas', nickname: 'Luquinhas', levels: [3, 4], sounds: [], mergeTh: false, speech: true, sfx: true, voiceURI: null, pro: false, coach: true },
  stickers: [{ face: '⚽', game: 'match-report', at: 1765000000000 }],
  'maths-step:match-report': 3,
};

const row = (page: Page, name: string) => page.locator('.gu-profile', { has: page.locator('.gu-profile-name', { hasText: new RegExp(`^${name}$`) }) });

/** Add a profile, name it, pick how it starts, Add and switch: the page reloads into it */
async function addProfile(page: Page, name: string, start: string): Promise<void> {
  await page.getByRole('button', { name: /Add a profile/ }).click();
  await expect(page.getByLabel('New profile’s name')).toBeFocused();
  await page.getByLabel('New profile’s name').fill(name);
  await page.getByRole('radio', { name: new RegExp(`^${start}`) }).click();
  const reloaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Add and switch' }).click();
  await reloaded;
  await expect(row(page, name)).toHaveClass(/playing/);
}

test.describe('profiles', () => {
  test('with one, the list shows it and a way to add another, and home says nothing', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, LUCAS);
    await openGame(page, 'grown-ups');
    await expect(page.locator('.gu-card h2').first()).toHaveText('Who’s playing');
    await expect(page.locator('.gu-profile')).toHaveCount(1);
    await expect(row(page, 'Lucas')).toHaveClass(/playing/);
    await expect(row(page, 'Lucas')).toContainText('Playing now');
    await expect(row(page, 'Lucas')).not.toContainText('his');
    await expect(page.getByRole('button', { name: /Add a profile/ })).toBeVisible();
    await expect(page.locator('.gu-playing')).toBeHidden();
    await page.goto('/');
    await expect(page.locator('.profile-badge')).toHaveCount(0);
    await expect(page.locator('.tag').first()).toHaveText('Olá, Lucas! Pick a game.');
    noProblems(watch);
  });

  test('Add and switch plays as a fresh profile under its own name; tapping Lucas goes back, as he left it', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, LUCAS);
    await openGame(page, 'grown-ups');
    await page.getByRole('button', { name: /Add a profile/ }).click();
    /* a real name to start from, not an example that looks like one */
    await expect(page.getByLabel('New profile’s name')).toHaveValue('Testing');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await addProfile(page, 'Testing', 'A fresh start');
    await expect(row(page, 'Testing')).toContainText('Playing now · Fresh start');
    await expect(page.locator('.gu-playing')).toHaveText('🧪 Playing as Testing');

    await page.goto('/');
    await expect(page.locator('.profile-badge')).toContainText('🧪 Playing as Testing');
    await expect(page.locator('.profile-badge')).toContainText('Hold to change');
    await expect(page.locator('.tag').first()).toHaveText('Olá, Testing! Pick a game.');
    /* held, it opens Grown-ups */
    await page.locator('.profile-badge').dispatchEvent('pointerdown');
    await page.waitForURL(/#\/grown-ups/, { timeout: 5000 });

    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Switch to Lucas' }).click();
    await reloaded;
    await expect(row(page, 'Lucas')).toHaveClass(/playing/);
    await expect(page.locator('.gu-playing')).toHaveText('⭐ Playing as Lucas');
    const his = await page.evaluate(() => ({
      name: JSON.parse(localStorage.getItem('sor:settings')!).name, step: localStorage.getItem('sor:maths-step:match-report'),
    }));
    expect(his).toEqual({ name: 'Lucas', step: '3' });
    noProblems(watch);
  });

  test('a copy of Lucas starts at his levels, under its own name and no nickname', async ({ page }) => {
    await seed(page, LUCAS);
    await openGame(page, 'grown-ups');
    await addProfile(page, 'Trying', 'A copy of Lucas');
    await expect(row(page, 'Trying')).toContainText('Copy of Lucas');
    await expect(page.locator('.week .now')).toContainText('Level 3, 4');
    await page.getByRole('button', { name: 'Edit Trying' }).click();
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Trying');
    await expect(page.getByLabel('Nickname', { exact: true })).toHaveValue('');
    await page.goto('/');
    await expect(page.locator('.tag').first()).toHaveText('Olá, Trying! Pick a game.');
  });

  test('Edit changes a name in place and says it; a name another profile has is refused', async ({ page }) => {
    const watch = watchPage(page);
    await recordSpeech(page);
    await seed(page, LUCAS);
    await openGame(page, 'grown-ups');
    await addProfile(page, 'Testing', 'A fresh start');
    await page.getByRole('button', { name: 'Edit Lucas' }).click();
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lucas');
    await page.getByLabel('Name', { exact: true }).fill('Tom');
    await expect(row(page, 'Tom')).toBeVisible();
    await page.getByRole('button', { name: '🔊 Hear it' }).click();
    await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^(Tom|Luquinhas)$/);
    await page.getByLabel('Name', { exact: true }).fill('testing');
    await expect(page.locator('.gu-edit-said')).toHaveText('Another profile is already called testing.');
    await page.getByLabel('Nickname', { exact: true }).focus();
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Tom');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sor:settings')!).name)).toBe('Tom');
    noProblems(watch);
  });

  test('the one playing can\'t be removed; another goes with everything it saved', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, LUCAS);
    await openGame(page, 'grown-ups');
    await addProfile(page, 'Testing', 'A fresh start');
    await page.getByRole('button', { name: 'Edit Testing' }).click();
    await expect(row(page, 'Testing')).toContainText('The profile playing now can’t be removed. Switch to another one first.');

    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Switch to Lucas' }).click();
    await reloaded;
    await page.getByRole('button', { name: 'Edit Testing' }).click();
    await row(page, 'Testing').getByRole('button', { name: 'Remove Testing' }).click();
    await row(page, 'Testing').getByRole('button', { name: 'Tap again to remove Testing for good' }).click();
    await expect(page.locator('.gu-profile')).toHaveCount(1);
    await expect(page.locator('.gu-profile-said')).toHaveText('Removed Testing.');
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sor~') && k !== 'sor~profiles'));
    expect(left).toEqual([]);
    await page.getByRole('button', { name: 'Edit Lucas' }).click();
    await expect(row(page, 'Lucas')).toContainText('The only profile can’t be removed.');
    noProblems(watch);
  });
});
