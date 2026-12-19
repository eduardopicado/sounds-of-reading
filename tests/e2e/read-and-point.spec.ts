/* Read and Point: a little story read together, and the sight words in it
 * found with a tap; or read in scoops, a phrase at a time. */

import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, openSetup, recordSpeech, said, watchPage } from './helpers';
import { ALL_STORIES } from '../../src/content/index';
import { sightSetsUpTo, sightWordsIn } from '../../src/content/sight';
import { askable, scoopsOf } from '../../src/content/stories';

/** every copy of a word in the story, tapped */
async function tapEvery(page: Page, word: string): Promise<void> {
  const copies = page.locator(`.rp-word[data-word="${word}"]`);
  const n = await copies.count();
  for (let i = 0; i < n; i += 1) await copies.nth(i).click();
}

test.describe('Read and Point', () => {
  test('one word: find every copy, a wrong tap says what it was, and three stories end the round', async ({ page }) => {
    const watch = watchPage(page);
    await recordSpeech(page);
    await openGame(page, 'read-and-point');
    for (let story = 1; story <= 3; story += 1) {
      await expect(page.locator('.score')).toContainText(`Story ${story}`);
      const target = (await page.locator('.rp-find-word').textContent())!;
      const copies = await page.locator(`.rp-word[data-word="${target}"]`).count();
      expect(copies).toBeGreaterThanOrEqual(2);
      await expect(page.locator('.rp-tally')).toHaveText(`0 of ${copies}`);
      expect((await said(page)).at(-1)).toBe(`Find every ${target}.`);

      if (story === 1) {
        /* a word that is not it: shaken, said, and named */
        const other = page.locator(`.rp-word:not([data-word="${target}"])`).first();
        const word = (await other.getAttribute('data-word'))!;
        await other.click();
        await expect(other).toHaveClass(/nope/);
        expect((await said(page)).at(-1)).toBe(word);
        await expect(page.locator('.rp-note')).toHaveText(`That says ${word}.`);
      }

      await tapEvery(page, target);
      await expect(page.locator('.rp-tally')).toHaveText(`${copies} of ${copies}`);
      await expect(page.locator(`.rp-word.found`)).toHaveCount(copies);
      await expect(page.locator('.rp-note')).toHaveText(`You found every ${target}!`);
      await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', 'found');
      if (story === 2) {
        /* once every one is found, a tap only says the word: never a miss */
        const other = page.locator(`.rp-word:not([data-word="${target}"])`).first();
        await other.click();
        expect((await said(page)).at(-1)).toBe(await other.getAttribute('data-word'));
        await expect(other).not.toHaveClass(/nope/);
        await expect(page.locator('.rp-note')).toHaveText(`You found every ${target}!`);
      }
      await page.getByRole('button', { name: story < 3 ? 'Next story ▶' : 'Finish' }).click();
    }
    await expect(page.locator('.results')).toBeVisible();
    await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', 'results');
    await expect(page.locator('.rp-book')).toBeHidden();
    await expect(page.locator('.results li')).toHaveCount(3);
    await expect(page.locator('.results li.miss')).toHaveCount(1);
    noProblems(watch);
  });

  test('every sight word: all the school words up to his level, wherever they are', async ({ page }) => {
    const watch = watchPage(page);
    await openGame(page, 'read-and-point');
    await openSetup(page);
    await page.getByLabel('What to find').selectOption('all');
    await page.getByLabel('Stories up to').selectOption('3');
    await expect(page.locator('.rp-ask')).toContainText('Find every sight word');
    const sight = new Set(sightWordsIn(sightSetsUpTo([3])).map((w) => w.text.toLowerCase()));
    const words = await page.locator('.rp-word').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.word!));
    const wanted = words.filter((w) => sight.has(w));
    await expect(page.locator('.rp-tally')).toHaveText(`0 of ${wanted.length}`);
    for (const w of new Set(wanted)) await tapEvery(page, w);
    await expect(page.locator('.rp-tally')).toHaveText(`${wanted.length} of ${wanted.length}`);
    await expect(page.locator('.rp-note')).toHaveText('You found every sight word!');
    /* the stories asked for are at his level or below */
    const title = (await page.locator('.rp-title').textContent())!;
    expect(ALL_STORIES.find((s) => s.title === title)!.level).toBeLessThanOrEqual(3);
    noProblems(watch);
  });

  test('reads the story aloud a sentence at a time, and a tap stops it', async ({ page }) => {
    await recordSpeech(page);
    await openGame(page, 'read-and-point');
    const title = (await page.locator('.rp-title').textContent())!;
    const story = ALL_STORIES.find((s) => s.title === title)!;
    await page.getByRole('button', { name: '🔊 Read it to me' }).click();
    await expect.poll(async () => (await said(page)).filter((t) => story.sentences.includes(t)).length, { timeout: 15000 })
      .toBeGreaterThanOrEqual(2);
    const heard = (await said(page)).filter((t) => story.sentences.includes(t));
    expect(heard).toEqual(story.sentences.slice(0, heard.length));
    /* a tap on a word stops the reading, and no sentence stays lit */
    await page.locator('.rp-word').first().click();
    await expect(page.locator('.rp-word.reading')).toHaveCount(0);
  });

  test('read in scoops: each scoop in turn, said as it is tapped, then which reads like talking', async ({ page }) => {
    const watch = watchPage(page);
    await recordSpeech(page);
    await openGame(page, 'read-and-point');
    await openSetup(page);
    await page.getByLabel('What to find').selectOption('scoops');
    await expect(page.locator('.rp-ask')).toContainText('Read it in scoops');
    const title = (await page.locator('.rp-title').textContent())!;
    const story = ALL_STORIES.find((s) => s.title === title)!;
    const scoops = scoopsOf(story);
    await expect(page.locator('.rp-scoop')).toHaveText(scoops);
    await expect(page.locator('.rp-tally')).toHaveText(`0 of ${scoops.length} scoops`);
    await expectTapTargets(page, '.rp-scoop');
    /* out of turn: the next one shows itself, and nothing is counted */
    await page.locator('.rp-scoop').nth(1).click();
    await expect(page.locator('.rp-scoop').first()).toHaveClass(/next/);
    await expect(page.locator('.rp-tally')).toHaveText(`0 of ${scoops.length} scoops`);
    for (let k = 0; k < scoops.length; k += 1) {
      await page.locator('.rp-scoop').nth(k).click();
      await expect.poll(async () => (await said(page)).at(-1)).toBe(scoops[k]);
    }
    await expect(page.locator('.rp-scoop.read')).toHaveCount(scoops.length);
    await expect(page.locator('.rp-which')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', 'which');
    await expect(page.getByRole('button', { name: 'Next story ▶' })).toBeHidden();
    await expect(page.locator('.rp-way')).toHaveCount(2);
    const right = (await page.locator('.rp-way[data-way="right"] .rp-way-scoop').allTextContents());
    const q = askable(story).find((x) => x.right.join(' / ') === right.join(' / '))!;
    expect(q, right.join(' / ')).toBeTruthy();
    await expect(page.locator('.rp-way[data-way="bad"] .rp-way-scoop')).toHaveText(q.bad.scoops);
    await page.locator('.rp-way[data-way="right"]').click();
    await expect(page.locator('.rp-note')).toHaveText(`Yes! ${q.why}`);
    await expect(page.locator('.rp-way:disabled')).toHaveCount(2);
    await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', 'answered');
    await page.getByRole('button', { name: 'Next story ▶' }).click();
    await expect(page.locator('.score')).toContainText('Story 2');
    await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', 'scooping');
    await expect(page.locator('.rp-which')).toBeHidden();
    noProblems(watch);
  });

  test('read in scoops: the wrong way is shown and counted, and Read it to me goes a scoop at a time', async ({ page }) => {
    await recordSpeech(page);
    await openGame(page, 'read-and-point');
    await openSetup(page);
    await page.getByLabel('What to find').selectOption('scoops');
    const title = (await page.locator('.rp-title').textContent())!;
    const scoops = scoopsOf(ALL_STORIES.find((s) => s.title === title)!);
    await page.getByRole('button', { name: '🔊 Read it to me' }).click();
    await expect.poll(async () => (await said(page)).filter((t) => scoops.includes(t)).length, { timeout: 15000 })
      .toBeGreaterThanOrEqual(2);
    expect((await said(page)).filter((t) => scoops.includes(t)).slice(0, 2)).toEqual(scoops.slice(0, 2));
    for (let k = 0; k < scoops.length; k += 1) await page.locator('.rp-scoop').nth(k).click();
    await expect(page.locator('.rp-which')).toBeVisible({ timeout: 10_000 });
    await page.locator('.rp-way[data-way="bad"]').click();
    await expect(page.locator('.rp-way[data-way="bad"]')).toHaveClass(/wrong/);
    await expect(page.locator('.rp-way[data-way="right"]')).toHaveClass(/right/);
    await expect(page.locator('.rp-note')).toContainText('We never stop after');
    await expect(page.locator('.rp-note')).not.toContainText('Yes!');
  });
});
