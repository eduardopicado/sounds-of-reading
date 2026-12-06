/* Copy the Chant: which was louder or higher, keeping the beat, copying a
 * chant, reading one, and making one. Taps are sent from inside the page,
 * timed against the drum and the chant the game reports, as a finger would
 * land on them. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, seed, watchPage } from './helpers';
import { MUSIC_STEPS, onsets, type Cell, type Task } from '../../src/content/music';

const stage = (page: Page) => page.locator('.cc-stage');

async function startAt(page: Page, task: Task): Promise<void> {
  await seed(page, { 'maths-step:copy-the-chant': MUSIC_STEPS.findIndex((s) => s.task === task) });
  await openGame(page, 'copy-the-chant');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(page.locator('.score')).toContainText('Question 1 of', { timeout: 10_000 });
}

/** taps on the pad, each `at` ms from now, from inside the page so they land on time */
async function tapAt(page: Page, at: number[]): Promise<void> {
  await page.evaluate((times) => new Promise<void>((done) => {
    const pad = document.querySelector('.cc-pad')!;
    const start = performance.now();
    for (const t of times) {
      window.setTimeout(() => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), Math.max(0, start + t - performance.now()));
    }
    window.setTimeout(done, Math.max(...times, 0) + 50);
  }), at);
}

/** a tap `after` ms past each of these moments on the page's own clock, timed
    from inside the page. Reading the clock in one call and tapping from the
    next put every tap late by however long the round trip took, and on
    WebKit in CI that was more than the game forgives */
async function tapOnBeats(page: Page, beats: number[], after: number): Promise<void> {
  await page.evaluate(({ beats, after }) => new Promise<void>((done) => {
    const pad = document.querySelector('.cc-pad')!;
    for (const b of beats) {
      window.setTimeout(() => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), Math.max(0, b + after - performance.now()));
    }
    window.setTimeout(done, Math.max(0, Math.max(...beats) + after - performance.now()) + 50);
  }), { beats, after });
}

test.describe('Copy the Chant', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  for (const task of ['loud', 'fast', 'high', 'tune'] as Task[]) {
    test(`${task}: the answers come after the sounds, and the right one says yes and why`, async ({ page }) => {
      const watch = watchPage(page);
      await startAt(page, task);
      const answer = (await stage(page).getAttribute('data-answer'))!;
      await expect(page.locator('.mx-choice')).toHaveCount(task === 'tune' ? 3 : 2, { timeout: 12_000 });
      await expect(page.locator('.cc-again')).toBeVisible();
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
      await expect(page.locator('.mx-note')).toContainText('Yes! ');
      await expect(page.locator('.cc-board')).toHaveClass(/shown/);
      noProblems(watch);
    });
  }

  test('a wrong answer shows the right one and says why', async ({ page }) => {
    await startAt(page, 'high');
    const answer = (await stage(page).getAttribute('data-answer'))!;
    const wrong = answer === 'first' ? 'second' : 'first';
    await page.locator(`.mx-choice[data-n="${wrong}"]`).click({ timeout: 12_000 });
    await expect(page.locator('.mx-choice.right')).toHaveAttribute('data-n', answer);
    await expect(page.locator('.mx-note')).toContainText(new RegExp(`The ${answer} whistle was (higher|lower)`));
  });

  test('keeping the beat: a tap on every drum keeps it', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'beat');
    await expect(stage(page)).toHaveAttribute('data-beats', /,/, { timeout: 10_000 });
    const beats = (await stage(page).getAttribute('data-beats'))!.split(',').map(Number);
    /* a little after each drum, as a finger on glass is */
    await tapOnBeats(page, beats, 40);
    await expect(page.locator('.mx-note')).toContainText('Yes! You kept the beat!', { timeout: 10_000 });
    await expect(page.locator('.cc-mark')).toHaveCount(beats.length);
    await expect(stage(page)).toHaveAttribute('data-hits', String(beats.length));
    noProblems(watch);
  });

  test('keeping the beat: no taps is not keeping it', async ({ page }) => {
    await startAt(page, 'beat');
    await expect(page.locator('.mx-note')).toContainText('Keep clapping with every drum', { timeout: 20_000 });
    await expect(page.locator('.score')).toContainText('Right first time 0');
  });

  test('copying: the chant clapped back in time is copied', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'copy');
    await expect(stage(page)).toHaveAttribute('data-turn', '1', { timeout: 12_000 });
    const cells = (await stage(page).getAttribute('data-chant'))!.split(' ') as Cell[];
    const beat = Number(await stage(page).getAttribute('data-beat'));
    await expect(page.locator('.cc-slot')).toHaveCount(onsets(cells).length);
    await tapAt(page, onsets(cells).map((b) => b * beat * 1000));
    await expect(page.locator('.mx-note')).toContainText('Yes! You copied the chant!');
    await expect(page.locator('.cc-slot.full')).toHaveCount(onsets(cells).length);
    noProblems(watch);
  });

  test('copying: steady claps are not the chant; after two goes it is shown and clapped again', async ({ page }) => {
    await startAt(page, 'copy');
    await expect(stage(page)).toHaveAttribute('data-turn', '1', { timeout: 12_000 });
    const n = onsets((await stage(page).getAttribute('data-chant'))!.split(' ') as Cell[]).length;
    const steady = Array.from({ length: n }, (_, k) => k * 500);
    await tapAt(page, steady);
    await expect(page.locator('.mx-note')).toContainText('Listen again.');
    await expect(stage(page)).toHaveAttribute('data-turn', '2', { timeout: 15_000 });
    await tapAt(page, steady);
    await expect(page.locator('.mx-note')).toContainText('That was the chant.');
    await expect(page.locator('.score')).toContainText('Right first time 0');
  });

  test('by ear, the notes are covered until it is copied', async ({ page }) => {
    await startAt(page, 'ear');
    await expect(page.locator('.cc-chant')).toHaveClass(/covered/);
    await expect(stage(page)).toHaveAttribute('data-turn', '1', { timeout: 12_000 });
    const cells = (await stage(page).getAttribute('data-chant'))!.split(' ') as Cell[];
    const beat = Number(await stage(page).getAttribute('data-beat'));
    await tapAt(page, onsets(cells).map((b) => b * beat * 1000));
    await expect(page.locator('.mx-note')).toContainText('Yes! You copied the chant!');
    await expect(page.locator('.cc-chant')).not.toHaveClass(/covered/);
  });

  test('reading: the card the crowd clapped', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'read');
    await expect(page.locator('.cc-card')).toHaveCount(3);
    const answer = (await stage(page).getAttribute('data-answer'))!;
    await page.locator(`.cc-card[data-n="${answer}"]`).click({ timeout: 12_000 });
    await expect(page.locator('.cc-card.right')).toHaveAttribute('data-n', answer);
    await expect(page.locator('.mx-note')).toContainText('Yes! The crowd clapped this one.');
    noProblems(watch);
  });

  test('making a chant to the rule: the crowd claps it back, and it is kept', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 'make');
    const kind = (await stage(page).getAttribute('data-answer'))!;
    const ask = (await page.locator('.cc-stage .mx-ask').textContent())!;
    const n = Number(/(\d+) claps/.exec(ask)?.[1] ?? 0);
    const gap = kind === 'slow' ? 700 : kind === 'fast' ? 250 : 400;
    const taps = kind === 'speed-up' ? [0, 800, 1500, 1900, 2200, 2450] : Array.from({ length: n }, (_, k) => k * gap);
    await expect(page.locator('.cc-pad')).toBeEnabled({ timeout: 10_000 });
    await tapAt(page, taps);
    await expect(page.locator('.cc-tap')).toHaveCount(taps.length, { timeout: 5_000 });
    await expect(page.locator('.mx-note')).toContainText('Yes! ', { timeout: 10_000 });
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sor:music:my-chant') ?? '[]') as number[]);
    expect(kept).toHaveLength(taps.length);
    noProblems(watch);
  });
});
