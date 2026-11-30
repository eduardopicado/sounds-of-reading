/* One finger at a time (src/lib/drag.ts), and the game frame's screens.
 *
 * A second finger landing on what he is dragging used to restart the drag
 * from where it landed, and lifting it dropped the card while the first was
 * still holding on. Changing a setup option mid-question used to leave the
 * question being read out over the Start screen. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, noRecordings, openGame, openSetup, recordSpeech, seed, watchPage } from './helpers';
import { realWords } from '../../src/content/index';

/** a finger's event on whatever matches `selector`, at a point on the screen */
async function finger(page: Page, selector: string, type: string, id: number, x: number, y: number): Promise<void> {
  await page.evaluate(({ selector, type, id, x, y }) => {
    document.querySelector(selector)!.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y,
    }));
  }, { selector, type, id, x, y });
}
const middle = async (page: Page, selector: string): Promise<{ x: number; y: number }> => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test.describe('one finger at a time', () => {
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('Sound Sort: a second finger on the card neither moves it nor drops it', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { settings: { levels: [3, 4], sounds: [] } });
    await openGame(page, 'sound-sort');
    await openSetup(page);
    await page.getByLabel('Which sorting task').selectOption('sh-ch');
    const text = (await page.locator('.hand').getAttribute('data-word'))!;
    const word = realWords().find((w) => w.text === text && ['sh', 'ch'].includes(w.sound))!;
    /* the setup closed, and the bins on the screen: a drop is found by
       what is under the finger, which has to be in view */
    await page.getByRole('button', { name: 'Set up this game' }).click();
    await page.locator(`.bin[data-sound="${word.sound}"]`).scrollIntoViewIfNeeded();
    const start = await middle(page, '.hand');

    await finger(page, '.hand', 'pointerdown', 1, start.x, start.y);
    await finger(page, '.hand', 'pointermove', 1, start.x + 40, start.y + 40);
    await expect(page.locator('.hand')).toHaveClass(/dragging/);
    /* a second finger lands on the card, away from the first, and lifts */
    await finger(page, '.hand', 'pointerdown', 2, start.x + 200, start.y);
    await finger(page, '.hand', 'pointermove', 1, start.x + 60, start.y + 60);
    expect(await page.locator('.hand').evaluate((h) => (h as HTMLElement).style.transform)).toContain('translate(60px, 60px)');
    await finger(page, '.hand', 'pointerup', 2, start.x + 200, start.y);
    await expect(page.locator('.hand')).toHaveClass(/dragging/);
    await expect(page.locator('.hand .word')).toHaveText('?');

    /* the first finger carries it on to its bin and lets go */
    const bin = await middle(page, `.bin[data-sound="${word.sound}"]`);
    await finger(page, '.hand', 'pointermove', 1, bin.x, bin.y);
    await finger(page, '.hand', 'pointerup', 1, bin.x, bin.y);
    await expect(page.locator('.hand.right')).toBeVisible();
    await expect(page.locator('.hand .word')).toHaveText(text);
    noProblems(watch);
  });

  test('Map Jigsaw: a second finger lifting does not drop the piece the first is carrying', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { 'maths-step:map-jigsaw': 0 });
    await openGame(page, 'map-jigsaw');
    await page.getByRole('button', { name: '▶ Start' }).click();
    const board = page.locator('.jg-board');
    await expect(board).toHaveAttribute('data-piece', /.+/, { timeout: 8000 });
    const id = (await board.getAttribute('data-piece'))!;
    const [gx, gy] = (await board.getAttribute('data-goes'))!.split(' ').map(Number);
    const goes = await page.evaluate(([x, y]) => {
      const pt = new DOMPoint(x, y).matrixTransform(document.querySelector<SVGSVGElement>('.jg-board')!.getScreenCTM()!);
      return { x: pt.x, y: pt.y };
    }, [gx, gy]);
    const piece = '.jg-piece:not(.in)';
    const start = await middle(page, piece);

    await finger(page, piece, 'pointerdown', 1, start.x, start.y);
    await expect(page.locator(piece)).toHaveClass(/held/);
    await finger(page, piece, 'pointerdown', 2, start.x + 10, start.y + 10);
    await finger(page, piece, 'pointerup', 2, start.x + 10, start.y + 10);
    /* still held: not sent back to the tray, and nothing said about a miss */
    await expect(page.locator(piece)).toHaveClass(/held/);
    await expect(page.locator('.mx-note')).toHaveText('');

    await finger(page, piece, 'pointermove', 1, goes.x, goes.y);
    await finger(page, piece, 'pointerup', 1, goes.x, goes.y);
    await expect(page.locator(`.jg-piece.in[data-piece="${id}"]`)).toHaveCount(1);
    noProblems(watch);
  });
});

test.describe('the game frame', () => {
  /* a voice that keeps talking until it is stopped, so the test can see
     whether something stops it */
  test.beforeEach(async ({ page }) => {
    await noRecordings(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __talking: string | null; __stopped: string[] };
      w.__talking = null;
      w.__stopped = [];
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1; volume = 1; voice: unknown = null;
        onend: (() => void) | null = null; onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [{ name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'karen' }],
          speak: (u: FakeUtterance) => { w.__talking = u.text; },
          cancel: () => { if (w.__talking) w.__stopped.push(w.__talking); w.__talking = null; },
          addEventListener: () => undefined,
        },
      });
    });
  });

  test('changing a setup option mid-question goes back to Start, and the question stops being read out', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { 'maths-step:then-and-now': 0 });
    await openGame(page, 'then-and-now');
    const wrap = page.locator('.wrap[data-game="then-and-now"]');
    await expect(wrap).toHaveAttribute('data-screen', 'ready');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(wrap).toHaveAttribute('data-screen', 'playing');
    const asked = (await page.locator('.mx-ask').textContent())!;
    await expect.poll(() => page.evaluate(() => (window as unknown as { __talking: string | null }).__talking)).toBe(asked);

    await openSetup(page);
    await page.getByLabel('Start at').selectOption({ index: 1 });
    await expect(wrap).toHaveAttribute('data-screen', 'ready');
    await expect(page.locator('.mx-ready')).toBeVisible();
    await expect(page.locator('.mx-board')).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { __talking: string | null }).__talking)).toBeNull();
    expect(await page.evaluate(() => (window as unknown as { __stopped: string[] }).__stopped)).toContain(asked);
    noProblems(watch);
  });

  test('a round played to the end shows the results, and the score line stays', async ({ page }) => {
    await page.addInitScript(() => {
      /* this one's voice finishes at once, so the round can be played through */
      const s = window.speechSynthesis as unknown as { speak: (u: { onend: (() => void) | null }) => void };
      const talk = s.speak;
      s.speak = (u) => { talk(u); window.setTimeout(() => u.onend?.(), 0); };
    });
    await seed(page, { 'maths-step:fuel-for-the-match': 0 });
    await openGame(page, 'fuel-for-the-match');
    const wrap = page.locator('.wrap[data-game="fuel-for-the-match"]');
    await page.getByRole('button', { name: '▶ Start' }).click();
    for (let i = 0; i < 8; i += 1) {
      await expect(page.locator('.score')).toContainText(`Question ${i + 1} of 8`, { timeout: 10_000 });
      const answer = (await page.locator('.fu-stage').getAttribute('data-answer'))!;
      await page.locator(`.mx-choice[data-n="${answer}"]`).click();
    }
    await expect(wrap).toHaveAttribute('data-screen', 'results', { timeout: 15_000 });
    await expect(page.locator('.results')).toBeVisible();
    await expect(page.locator('.score')).toBeVisible();
    await expect(page.locator('.mx-board')).toBeHidden();
    await expect(page.locator('.mx-ready')).toBeHidden();
  });
});
