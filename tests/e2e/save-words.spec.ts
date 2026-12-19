/* Words for a trip, in Grown-ups: every recorded word saved at once, with
 * the count as it goes, a stop, and plain words when there is no internet.
 * A handful of recordings stand in for the thousands, and the service
 * worker is kept out, so the page saves them itself as on a first visit. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, onlyRecordings, openGame, watchPage } from './helpers';

const few = (id: string) => id.startsWith('00');

async function open(page: Page) {
  await onlyRecordings(page, few);
  await openGame(page, 'grown-ups');
  const card = page.locator('.gu-card.words');
  await expect(card).toBeVisible();
  const said = card.locator('.gu-words-said');
  await expect(said).toHaveText(/^0 of \d+ words are on this iPad\.$/);
  const total = Number((await said.textContent())!.match(/of (\d+)/)![1]);
  expect(total).toBeGreaterThan(3);
  return { card, said, total };
}

const savedCount = (page: Page) =>
  page.evaluate(async () => (await (await caches.open('sor-words-v1')).keys()).length);

test.describe('words for a trip', () => {
  test.use({ serviceWorkers: 'block' });

  test('saves every recorded word, and says when they are all on the iPad', async ({ page }) => {
    const watch = watchPage(page);
    const { card, said, total } = await open(page);
    await card.getByRole('button', { name: /^⬇️ Save all words \(under 1 MB\)$/ }).click();
    await expect(said).toHaveText(`All ${total} words are saved. He can play anywhere, with or without internet.`);
    await expect(card.getByRole('button', { name: '✅ All saved' })).toBeDisabled();
    expect(await savedCount(page)).toBe(total);
    /* opened again, it counts what is already there. Left and come back to
       rather than reloaded: in CI's WebKit the words came back empty after a
       reload (its test browser runs as a private session), which says
       nothing of the iPad's home screen app */
    await page.getByRole('button', { name: 'Back to the games' }).click();
    await expect(page.locator('.tiles').first()).toBeVisible();
    await openGame(page, 'grown-ups');
    await expect(page.locator('.gu-words-said')).toHaveText(`All ${total} words are on this iPad.`);
    noProblems(watch);
  });

  test('stops when asked, and carries on from there', async ({ page }) => {
    const { card, said, total } = await open(page);
    /* two downloads come straight through, and the rest are held until Stop
       is tapped, so it is always still saving then. (A delay was not enough:
       a handful of words six at a time is saved in a second, and a busy
       test machine could take longer than that to tap Stop.) */
    let through = 2;
    let release = (): void => undefined;
    const stopped = new Promise<void>((r) => { release = r; });
    await page.route(/\/audio\/[0-9a-z]+\.mp3$/, async (route) => {
      if (through > 0) { through -= 1; await route.continue(); return; }
      await stopped;
      /* Stop has cancelled the downloads held here */
      await route.continue().catch(() => undefined);
    });
    await card.getByRole('button', { name: /Save all words/ }).click();
    await expect(said).toHaveText(`Saving… 2 of ${total} words`);
    await card.getByRole('button', { name: '■ Stop' }).click();
    await expect(said).toHaveText(`Stopped. 2 of ${total} words are on this iPad; tap Save to carry on.`);
    await expect(card).toHaveAttribute('data-state', 'ready');
    expect(await savedCount(page)).toBe(2);
    /* Save again finishes the rest */
    release();
    await page.unroute(/\/audio\/[0-9a-z]+\.mp3$/);
    await card.getByRole('button', { name: /Save all words/ }).click();
    await expect(said).toHaveText(new RegExp(`^All ${total} words are saved\\.`));
    expect(await savedCount(page)).toBe(total);
  });

  test('says it needs the internet when there is none', async ({ page, context }) => {
    const { card, said, total } = await open(page);
    await context.setOffline(true);
    await card.getByRole('button', { name: /Save all words/ }).click();
    await expect(said).toHaveText(`No internet. 0 of ${total} words are on this iPad; connect to Wi-Fi and tap Save to carry on.`);
    expect(await savedCount(page)).toBe(0);
    await context.setOffline(false);
  });
});
