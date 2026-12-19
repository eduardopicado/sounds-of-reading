/* My games: holding a game's tile stars it into My games at the top, without
 * opening it; held again it comes out; a quick tap still opens a game; a
 * finger that moves is scrolling, not holding; and it is kept after a reload. */

import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, seed, watchPage } from './helpers';
import { SECTIONS } from '../../src/games/catalog';

/** a finger held on a tile for a moment, then lifted */
async function hold(page: Page, tile: Locator, ms = 900): Promise<void> {
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

test.describe('My games', () => {
  /* every section open, so the tiles held here are on the screen */
  test.beforeEach(async ({ page }) => { await seed(page, { 'home-open': SECTIONS.map((s) => s.id) }); });

  test('holding a tile stars it into My games without opening it, and holding again takes it out', async ({ page }) => {
    const watch = watchPage(page);
    await page.goto('/');
    await expect(page.locator('.mine-note')).toHaveText('Hold a game for a moment to add it here.');
    await expect(page.locator('.mine-link')).toHaveCount(0);

    const tile = page.locator('.tile-link[data-game="rhyme-time"]');
    await tile.scrollIntoViewIfNeeded();
    await hold(page, tile);
    /* still on home, the star on, and the game at the top */
    expect(page.url()).not.toContain('#/rhyme-time');
    await expect(tile).toHaveClass(/fav/);
    await expect(page.locator('.mine-link[data-game="rhyme-time"]')).toBeVisible();
    await expect(page.locator('.mine-note')).toContainText('Rhyme Time is in My games.');
    await expectTapTargets(page, '.mine-link');

    /* kept: after a reload it is still there */
    await page.reload();
    await expect(page.locator('.mine-link[data-game="rhyme-time"]')).toBeVisible();
    await expect(page.locator('.tile-link[data-game="rhyme-time"]')).toHaveClass(/fav/);

    /* a quick tap on it opens the game */
    await page.locator('.mine-link[data-game="rhyme-time"]').click();
    await expect(page).toHaveURL(/#\/rhyme-time/);
    await page.getByRole('button', { name: 'Back to the games' }).click();

    /* held again, out it comes */
    await hold(page, page.locator('.mine-link[data-game="rhyme-time"]'));
    await expect(page.locator('.mine-link')).toHaveCount(0);
    await expect(page.locator('.tile-link[data-game="rhyme-time"]')).not.toHaveClass(/fav/);
    await expect(page.locator('.mine-note')).toContainText('Rhyme Time is out of My games.');
    noProblems(watch);
  });

  test('a quick tap opens the game, and a finger that moves is scrolling, not holding', async ({ page }) => {
    await page.goto('/');
    const tile = page.locator('.tile-link[data-game="bin-sort"]');
    await tile.scrollIntoViewIfNeeded();
    const box = (await tile.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40, { steps: 4 });
    await page.waitForTimeout(900);
    await page.mouse.up();
    await expect(page.locator('.mine-link')).toHaveCount(0);
    await page.goto('/');
    await page.locator('.tile-link[data-game="bin-sort"]').click();
    await expect(page).toHaveURL(/#\/bin-sort/);
  });

  test('a key works as a finger: Enter held stars a game, and a quick Enter opens it', async ({ page }) => {
    await page.goto('/');
    const tile = page.locator('.tile-link[data-game="bin-sort"]');
    await tile.scrollIntoViewIfNeeded();
    await tile.focus();
    await page.keyboard.down('Enter');
    await expect(tile).toHaveAttribute('data-press', 'pressing');
    await page.waitForTimeout(900);
    await page.keyboard.up('Enter');
    expect(page.url()).not.toContain('#/bin-sort');
    await expect(page.locator('.mine-link[data-game="bin-sort"]')).toBeVisible();
    await expect(tile).toHaveAttribute('data-press', 'idle');
    /* a tap of the key, after the hold, opens it */
    await tile.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/bin-sort/);
  });
});
