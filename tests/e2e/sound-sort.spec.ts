/* Sound Sort, listen first: the word is heard, not written, until it is
 * sorted, where that can be done by ear. */

import { expect, test } from '@playwright/test';
import { noProblems, openGame, openSetup, recordSpeech, said, seed, watchPage } from './helpers';
import { realWords, sound } from '../../src/content/index';
import { CONTRASTS, obeysRule } from '../../src/content/contrasts';

test.describe('Sound Sort, listen first', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('the word is a question mark until it is sorted, then written with its sound lit', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { settings: { levels: [3, 4], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('sh-ch');
    await expect(page.locator('.hand .word')).toHaveText('?');
    const text = (await page.locator('.hand').getAttribute('data-word'))!;
    expect(await said(page)).toContain(text);
    const word = realWords().find((w) => w.text === text && ['sh', 'ch'].includes(w.sound))!;
    await page.locator(`.bin[data-sound="${word.sound}"]`).click();
    await expect(page.locator('.hand .word')).toHaveText(text);
    await expect(page.locator('.hand.right')).toBeVisible();
    noProblems(watch);
  });

  test('ai and ay: only words that keep the rule, and the rule is explained', async ({ page }) => {
    await seed(page, { settings: { levels: [5], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('ai-ay');
    await page.getByLabel('How many words').selectOption('16');
    await expect(page.locator('.sort-note')).toContainText('At the end of a word, or inside it?');
    const pair = CONTRASTS.find((c) => c.id === 'ai-ay')!;
    for (let i = 0; i < 16 && !(await page.locator('.results:not([hidden])').count()); i += 1) {
      await expect(page.locator('.hand .word')).toHaveText('?');
      const text = (await page.locator('.hand').getAttribute('data-word'))!;
      const word = realWords().find((w) => w.text === text && (w.sound === 'ai' || w.sound === 'ay'))!;
      expect(obeysRule(word, pair), `${text} keeps the rule`).toBe(true);
      await page.locator(`.bin[data-sound="${word.sound}"]`).click();
      await expect.poll(async () => (await page.locator('.hand').getAttribute('data-word')) !== text
        || (await page.locator('.results').isVisible()), { timeout: 3000 }).toBe(true);
    }
  });

  test('ee and ea: no rule between them, so the word shows, and says why', async ({ page }) => {
    await seed(page, { settings: { levels: [5], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('ee-ea');
    const text = (await page.locator('.hand').getAttribute('data-word'))!;
    await expect(page.locator('.hand .word')).toHaveText(text);
    await expect(page.locator('.sort-note')).toContainText('no rule');
    expect(sound('ee').phoneme).toBe(sound('ea').phoneme);
  });

  test('the word can be shown before sorting again, and that is remembered', async ({ page }) => {
    await seed(page, { settings: { levels: [3, 4], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('When the word shows').selectOption('before');
    const text = (await page.locator('.hand').getAttribute('data-word'))!;
    await expect(page.locator('.hand .word')).toHaveText(text);
    await page.reload();
    await expect(page.locator('.hand .word')).not.toHaveText('?');
  });

  test('a wrong bin says the word again', async ({ page }) => {
    await seed(page, { settings: { levels: [3, 4], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('sh-ch');
    const text = (await page.locator('.hand').getAttribute('data-word'))!;
    const word = realWords().find((w) => w.text === text && ['sh', 'ch'].includes(w.sound))!;
    const before = (await said(page)).filter((l) => l.startsWith(text)).length;
    await page.locator(`.bin[data-sound="${word.sound === 'sh' ? 'ch' : 'sh'}"]`).click();
    await expect.poll(async () => (await said(page)).filter((l) => l.startsWith(text)).length).toBeGreaterThan(before);
    await expect(page.locator('.hand .word')).toHaveText('?');
  });
});
