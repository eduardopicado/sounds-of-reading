/* Save and restore, in the Grown-ups corner (src/lib/backup.ts): his progress
 * saved to a file, through the share sheet where there is one and as a
 * download where not, and put back into an app that has nothing, after a
 * look at what is in it. A file the app did not make changes nothing. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, seed, watchPage } from './helpers';

const CREST = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const PROGRESS = {
  settings: { name: 'Lucas', nickname: '', levels: [1, 2, 3, 4], sounds: [], mergeTh: false, speech: true, sfx: true, voiceURI: null, pro: false, coach: true },
  stickers: [{ face: '⚽', game: 'match-report', at: 1765000000000 }],
  crests: { you: CREST },
  'maths-step:match-report': 3,
};

/** what the app has saved now, by key */
const saved = (page: Page): Promise<Record<string, unknown>> => page.evaluate(() => Object.fromEntries(
  Object.keys(localStorage).filter((k) => k.startsWith('sor:')).map((k) => [k.slice(4), JSON.parse(localStorage.getItem(k)!)])));

/** a saved file, as made by Save progress through the download */
async function saveByDownload(page: Page): Promise<string> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '💾 Save progress' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^sounds-progress-lucas-\d{4}-\d{2}-\d{2}\.json$/);
  const chunks: Buffer[] = [];
  for await (const c of (await file.createReadStream())) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

const choose = (page: Page, text: string, name = 'sounds-progress-2026-12-06.json') =>
  page.getByLabel('Choose a saved progress file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });

test.describe('Save and restore', () => {
  test('saves everything to a file, and puts it all back into an app that has nothing', async ({ page, browser }) => {
    const watch = watchPage(page);
    await seed(page, PROGRESS);
    await openGame(page, 'grown-ups');
    const text = await saveByDownload(page);
    await expect(page.locator('.gu-backup-said')).toContainText('Saved as sounds-progress-');
    const file = JSON.parse(text);
    expect(file.app).toBe('sounds-of-reading');
    expect(file.items).toMatchObject(PROGRESS);
    noProblems(watch);

    /* a new home-screen app: nothing saved, and its own progress of a day */
    const fresh = await browser.newPage();
    const freshWatch = watchPage(fresh);
    await seed(fresh, { 'maths-step:clock-trainer': 2 });
    await openGame(fresh, 'grown-ups');
    await choose(fresh, text);
    await expect(fresh.locator('.gu-backup-summary')).toContainText('Lucas, 1 sticker, 1 crest, levels 1–4 and how far he got in 1 game.');
    await expect(fresh.locator('.gu-backup-summary')).toContainText('Restoring replaces everything');
    /* nothing changed yet */
    expect(Object.keys(await saved(fresh))).toEqual(['maths-step:clock-trainer']);

    const reloaded = fresh.waitForEvent('load');
    await fresh.getByRole('button', { name: 'Restore', exact: true }).click();
    await reloaded;
    await expect(fresh.locator('.gu-profile.playing .gu-profile-name')).toHaveText('Lucas');
    await expect(fresh.locator('.gu-crest-slot.you img')).toHaveAttribute('src', CREST);
    /* exactly what was saved, and the day's own progress replaced */
    expect(await saved(fresh)).toEqual(file.items);
    noProblems(freshWatch);
  });

  test('on the iPad, Save progress hands the file to the share sheet', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shared: string | null };
      w.__shared = null;
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: { files?: File[] }) => !!d.files?.length });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (d: { files: File[] }) => { w.__shared = `${d.files[0].name}\n${await d.files[0].text()}`; },
      });
    });
    await seed(page, PROGRESS);
    await openGame(page, 'grown-ups');
    await page.getByRole('button', { name: '💾 Save progress' }).click();
    const shared = (): Promise<string | null> => page.evaluate(() => (window as unknown as { __shared: string | null }).__shared);
    await expect.poll(shared).not.toBeNull();
    const got = (await shared())!;
    const cut = got.indexOf('\n');
    expect(got.slice(0, cut)).toMatch(/^sounds-progress-lucas-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(got.slice(cut + 1)).items).toMatchObject(PROGRESS);
    await expect(page.locator('.gu-backup-said')).toContainText('Saved as sounds-progress-');
  });

  test('closing the share sheet saves nothing, and says so', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('cancelled', 'AbortError'); } });
    });
    await openGame(page, 'grown-ups');
    await page.getByRole('button', { name: '💾 Save progress' }).click();
    await expect(page.locator('.gu-backup-said')).toHaveText('Not saved.');
  });

  test('a file the app did not make changes nothing', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, PROGRESS);
    await openGame(page, 'grown-ups');
    const before = await saved(page);
    await choose(page, 'a shopping list', 'list.txt');
    await expect(page.locator('.gu-backup-said')).toHaveText('That is not a progress file from this app. Nothing was changed.');
    await expect(page.locator('.gu-backup-confirm')).toBeHidden();
    await choose(page, JSON.stringify({ app: 'sounds-of-reading', version: 9, saved: '2030-01-01T00:00:00Z', items: { a: 1 } }));
    await expect(page.locator('.gu-backup-said')).toContainText('saved by a newer version of the app');
    expect(await saved(page)).toEqual(before);
    noProblems(watch);
  });

  test('Cancel after looking at the file changes nothing', async ({ page }) => {
    await seed(page, PROGRESS);
    await openGame(page, 'grown-ups');
    const before = await saved(page);
    await choose(page, JSON.stringify({ app: 'sounds-of-reading', version: 1, saved: '2026-12-01T09:00:00Z', items: { settings: { name: 'Tom', levels: [5] } } }));
    await expect(page.locator('.gu-backup-summary')).toContainText('Tom and level 5.');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.gu-backup-confirm')).toBeHidden();
    expect(await saved(page)).toEqual(before);
    await expect(page.locator('.gu-profile.playing .gu-profile-name')).toHaveText('Lucas');
  });
});
