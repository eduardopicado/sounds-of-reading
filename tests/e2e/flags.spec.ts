/* Flags of the World: which flag is which country, and where it is. */

import { expect, test, type Page } from '@playwright/test';
import { noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { COUNTRIES, LOOKALIKES, country, namedIn } from '../../src/content/flags';

async function startAt(page: Page, step: number): Promise<void> {
  await seed(page, { 'maths-step:flags': step });
  await openGame(page, 'flags');
  await page.getByRole('button', { name: '▶ Start' }).click();
}

/** the country the question is after, once it is up */
async function wanted(page: Page, n: number): Promise<string> {
  await expect(page.locator('.score')).toContainText(`Question ${n}`, { timeout: 8000 });
  return (await page.locator('.fl-stage').getAttribute('data-answer'))!;
}

/** a point well inside a country on the screen: of the points on its
    biggest part, the one nearest their middle, so a tap is not on a border */
async function inside(page: Page, id: string): Promise<{ x: number; y: number }> {
  const at = await page.evaluate((id) => {
    const paths = [...document.querySelectorAll<SVGPathElement>(`.wm-map path[data-country="${id}"]`)];
    let best: { x: number; y: number }[] = [];
    for (const path of paths) {
      const box = path.getBBox();
      const svg = path.ownerSVGElement!;
      const m = path.getScreenCTM()!;
      const found: { x: number; y: number }[] = [];
      for (let i = 1; i < 20; i += 1) {
        for (let j = 1; j < 20; j += 1) {
          const p = svg.createSVGPoint();
          p.x = box.x + (box.width * i) / 20;
          p.y = box.y + (box.height * j) / 20;
          if (!path.isPointInFill(p)) continue;
          const s = p.matrixTransform(m);
          /* and nothing else on top of it there */
          if (document.elementFromPoint(s.x, s.y)?.getAttribute('data-country') === id) found.push({ x: s.x, y: s.y });
        }
      }
      /* Alaska is part of the United States, but not the part to tap */
      if (found.length > best.length) best = found;
    }
    if (!best.length) return null;
    const mx = best.reduce((a, p) => a + p.x, 0) / best.length;
    const my = best.reduce((a, p) => a + p.y, 0) / best.length;
    return best.reduce((a, p) => (Math.hypot(p.x - mx, p.y - my) < Math.hypot(a.x - mx, a.y - my) ? p : a));
  }, id);
  expect(at, id).not.toBeNull();
  return at!;
}

/** a point on a country's land wherever the map is, on the screen or off it,
    and whether a tap there would land on it */
async function land(page: Page, id: string): Promise<{ x: number; y: number; hit: boolean }> {
  const at = await page.evaluate((id) => {
    let best: { x: number; y: number }[] = [];
    for (const path of document.querySelectorAll<SVGPathElement>(`.wm-map path[data-country="${id}"]`)) {
      const box = path.getBBox();
      const m = path.getScreenCTM()!;
      const found: { x: number; y: number }[] = [];
      for (let i = 1; i < 40; i += 1) {
        for (let j = 1; j < 40; j += 1) {
          const p = path.ownerSVGElement!.createSVGPoint();
          p.x = box.x + (box.width * i) / 40;
          p.y = box.y + (box.height * j) / 40;
          if (path.isPointInFill(p)) found.push(p.matrixTransform(m));
        }
      }
      if (found.length > best.length) best = found;
    }
    if (!best.length) return null;
    const mx = best.reduce((a, p) => a + p.x, 0) / best.length;
    const my = best.reduce((a, p) => a + p.y, 0) / best.length;
    const { x, y } = best.reduce((a, p) => (Math.hypot(p.x - mx, p.y - my) < Math.hypot(a.x - mx, a.y - my) ? p : a));
    return { x, y, hit: document.elementFromPoint(x, y)?.getAttribute('data-country') === id };
  }, id);
  expect(at, id).not.toBeNull();
  return at!;
}

test.describe('Flags of the World', () => {
  /* a voice that says at once when it has finished, as an iPad's does: the
     game waits for the end of what is said before the next question */
  test.beforeEach(async ({ page }) => { await recordSpeech(page); });

  test('a whole round, from picking the flag to naming it, to the sticker', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 0);
    for (let i = 1; i <= 8; i += 1) {
      const want = await wanted(page, i);
      await page.locator(`.mx-choice[data-n="${want}"]`).click();
      await expect(page.locator('.mx-note')).toHaveText(`Yes! ${country(want).looks}`);
    }
    await expect(page.locator('.results .sticker')).toHaveText('🎌', { timeout: 8000 });
    noProblems(watch);
  });

  test('a wrong flag says whose it is, and what the right one looks like', async ({ page }) => {
    await startAt(page, 0);
    const want = await wanted(page, 1);
    const other = (await page.locator('.mx-choice').evaluateAll((bs, w) =>
      bs.map((b) => (b as HTMLElement).dataset.n!).find((n) => n !== w), want))!;
    await expect(page.locator('.mx-ask')).toHaveText(`Which is the flag of ${country(want).name}?`);
    await page.locator(`.mx-choice[data-n="${other}"]`).click();
    await expect(page.locator('.mx-note')).toHaveText(`That is the flag of ${country(other).name}. ${country(want).looks}`);
    await expect(page.locator(`.mx-choice[data-n="${want}"]`)).toHaveClass(/right/);
  });

  test('whose flag: the flag is shown, and the names are to read', async ({ page }) => {
    await startAt(page, 1);
    const want = await wanted(page, 1);
    await expect(page.locator('.fl-flag')).toHaveText(country(want).flag);
    const names = await page.locator('.mx-choice').allTextContents();
    expect(names).toHaveLength(3);
    await page.locator(`.mx-choice[data-n="${want}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes!');
  });

  test('finds the country on the map, with its flag beside the question', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 3);
    for (let i = 1; i <= 3; i += 1) {
      const want = await wanted(page, i);
      await expect(page.locator('.mx-ask')).toHaveText(`Where is ${country(want).name}?`);
      await expect(page.locator('.fl-flag')).toHaveText(country(want).flag);
      const at = await inside(page, want);
      await page.mouse.click(at.x, at.y);
      await expect(page.locator('.mx-note')).toHaveText(`Yes! That is ${country(want).name}.`);
      await expect(page.locator(`.wm-map path[data-country="${want}"]`).first()).toHaveClass(/right/);
    }
    noProblems(watch);
  });

  test('a wrong country on the map is named, and the right one shown', async ({ page }) => {
    await startAt(page, 3);
    const want = await wanted(page, 1);
    /* another of the big countries he knows */
    const other = COUNTRIES.find((c) => c.big && c.id !== want)!;
    const at = await inside(page, other.id);
    await page.mouse.click(at.x, at.y);
    const here = `${country(want).name[0].toUpperCase()}${country(want).name.slice(1)} is here.`;
    await expect(page.locator('.mx-note')).toHaveText(`That is ${other.name}. ${here}`);
    await expect(page.locator(`.wm-map path[data-country="${other.id}"]`).first()).toHaveClass(/wrong/);
  });

  test('a tap in the sea is a slip: it says which ocean, asks again, and costs nothing', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 3);
    const want = await wanted(page, 1);
    /* the middle of the South Pacific, nowhere near a country */
    const box = (await page.locator('.wm-map').boundingBox())!;
    for (let i = 0; i < 2; i += 1) {
      await page.mouse.click(box.x + box.width * 0.1, box.y + box.height * 0.6);
      await expect(page.locator('.mx-note')).toHaveText('That is the Pacific Ocean.');
      await expect(page.locator('.mx-ask')).toHaveText(`Where is ${country(want).name}?`);
    }
    await expect.poll(() => said(page)).toContain('That is the Pacific Ocean.');
    await expect(page.locator('.wm-map .wrong, .wm-map .right')).toHaveCount(0);
    /* and the country, found after all, is still right first time */
    const at = await inside(page, want);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('.mx-note')).toHaveText(`Yes! That is ${country(want).name}.`);
    await expect(page.locator('.score')).toContainText('Right first time 1');
    noProblems(watch);
  });

  test('after a wrong country the right one is ringed and named, then seen close up, with time to look', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 7);
    /* until it asks for a small one: a right answer moves on to the next */
    let want = await wanted(page, 1);
    for (let i = 1; !['BEL', 'PRT', 'NLD', 'IRL', 'KOR', 'URY', 'POL', 'DEU', 'KEN', 'ESP', 'FRA', 'ITA', 'JPN', 'EGY', 'NZL', 'PNG', 'ZAF'].includes(want); i += 1) {
      const at = await inside(page, want);
      await page.mouse.click(at.x, at.y);
      want = await wanted(page, i + 1);
    }
    const n = Number(/Question (\d+)/.exec((await page.locator('.score').textContent())!)![1]);
    const wrap = page.locator('.wm-wrap');
    await expect(wrap).toHaveAttribute('data-zoom', '1.00');
    await expect(page.locator('.wm-here')).toBeHidden();
    const other = await inside(page, 'AUS');
    await page.mouse.click(other.x, other.y);
    await expect(page.locator('.mx-note')).toContainText('That is Australia.');
    const missed = Date.now();
    await expect(page.locator('.wm-tag')).toBeVisible();
    await expect(page.locator('.wm-tag')).toHaveText(`${country(want).flag} ${namedIn(country(want), 'en')}`);
    await expect(page.locator('.wm-ring')).toBeVisible();
    /* closer, with the whole country on the map */
    await expect.poll(async () => Number(await wrap.getAttribute('data-zoom'))).toBeGreaterThan(2);
    const at = await inside(page, want);
    const box = (await page.locator('.wm-map').boundingBox())!;
    expect(at.x > box.x && at.x < box.x + box.width && at.y > box.y && at.y < box.y + box.height).toBe(true);
    /* and it stays: this voice takes no time at all, so the wait is for looking */
    if (n < 8) {
      await wanted(page, n + 1);
      expect(Date.now() - missed).toBeGreaterThan(5500);
      await expect(wrap).toHaveAttribute('data-zoom', '1.00');
      await expect(page.locator('.wm-here')).toBeHidden();
    }
    noProblems(watch);
  });

  test('the map zooms with + and −, a finger moves it, and a small country can be tapped', async ({ page }) => {
    const watch = watchPage(page);
    await startAt(page, 7);
    const want = await wanted(page, 1);
    const wrap = page.locator('.wm-wrap');
    const further = page.getByRole('button', { name: 'Zoom out' });
    const closer = page.getByRole('button', { name: 'Zoom in' });
    await expect(further).toBeDisabled();
    const belgium = page.locator('.wm-map path[data-country="BEL"]');
    const before = (await belgium.boundingBox())!;
    for (const zoom of ['2.00', '4.00', '8.00']) {
      await closer.click();
      await expect(wrap).toHaveAttribute('data-zoom', zoom);
    }
    await expect(closer).toBeDisabled();
    expect((await belgium.boundingBox())!.width).toBeGreaterThan(before.width * 7.5);
    /* a drag moves the map under the finger and answers nothing; so does the
       next, and the next; and let go, the map stays where it was left */
    const box = (await page.locator('.wm-map').boundingBox())!;
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const drag = async (x: number, y: number): Promise<void> => {
      await page.mouse.move(mid.x, mid.y);
      await page.mouse.down();
      await page.mouse.move(mid.x + x / 2, mid.y + y / 2);
      await page.mouse.move(mid.x + x, mid.y + y);
      await page.mouse.up();
      await page.mouse.move(mid.x, mid.y);
    };
    for (const [x, y] of [[60, 40], [90, -30], [-70, 20], [90, 30], [-120, -40]]) {
      const was = (await belgium.boundingBox())!;
      await drag(x, y);
      const is = (await belgium.boundingBox())!;
      expect(is.x - was.x).toBeCloseTo(x, 0);
      expect(is.y - was.y).toBeCloseTo(y, 0);
    }
    await expect(page.locator('.mx-note')).toHaveText('');
    /* bring the country asked for onto the screen, and tap it */
    let at = await land(page, want);
    for (let i = 0; i < 20 && !at.hit; i += 1) {
      const step = (d: number, most: number): number => Math.max(-most, Math.min(most, d));
      await drag(step(mid.x - at.x, box.width * 0.45), step(mid.y - at.y, box.height * 0.45));
      at = await land(page, want);
    }
    expect(at.hit, `${want} on the screen`).toBe(true);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('.mx-note')).toHaveText(`Yes! That is ${country(want).name}.`);
    noProblems(watch);
  });

  test('two fingers zoom the map in, about the place between them', async ({ page }) => {
    await startAt(page, 3);
    await wanted(page, 1);
    const map = page.locator('.wm-map');
    const box = (await map.boundingBox())!;
    const italy = page.locator('.wm-map path[data-country="ITA"]');
    const c = (await italy.boundingBox())!;
    const at = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
    const finger = (type: string, id: number, x: number): Promise<void> => map.dispatchEvent(type, {
      pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: at.y, bubbles: true,
    });
    const d = box.width * 0.05;
    await finger('pointerdown', 1, at.x - d);
    await finger('pointerdown', 2, at.x + d);
    for (let k = 1.5; k <= 3; k += 0.5) {
      await finger('pointermove', 1, at.x - d * k);
      await finger('pointermove', 2, at.x + d * k);
    }
    await finger('pointerup', 1, at.x - d * 3);
    await finger('pointerup', 2, at.x + d * 3);
    await expect(page.locator('.wm-wrap')).toHaveAttribute('data-zoom', /^(2\.9|3\.0)/);
    const after = (await italy.boundingBox())!;
    expect(Math.abs(after.x + after.width / 2 - at.x)).toBeLessThan(6);
    expect(Math.abs(after.y + after.height / 2 - at.y)).toBeLessThan(6);
    await expect(page.locator('.mx-note')).toHaveText('');
  });

  test('look closely: the flags that are easy to mix up, and how to tell them apart', async ({ page }) => {
    await startAt(page, 4);
    const want = await wanted(page, 1);
    const group = LOOKALIKES.find((l) => l.ids.includes(want))!;
    const offered = await page.locator('.mx-choice').evaluateAll((bs) => bs.map((b) => (b as HTMLElement).dataset.n!));
    expect(offered.sort()).toEqual([...group.ids].sort());
    await page.locator(`.mx-choice[data-n="${want}"]`).click();
    await expect(page.locator('.mx-note')).toHaveText(`Yes! ${group.tell}`);
  });

  test("what's on the flag: one flag offered has it", async ({ page }) => {
    await startAt(page, 5);
    const want = await wanted(page, 1);
    await expect(page.locator('.mx-ask')).toHaveText(/^Which flag has .+\?$/);
    await page.locator(`.mx-choice[data-n="${want}"]`).click();
    await expect(page.locator('.mx-note')).toHaveText(`Yes! ${country(want).looks}`);
  });

  test('in Portuguese: whose flag, with the names to read in Portuguese', async ({ page }) => {
    const watch = watchPage(page);
    await seed(page, { 'maths-step:flags': 1, 'geo-lang': 'pt' });
    await openGame(page, 'flags');
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.mx-ask')).toHaveText('De que país é esta bandeira?', { timeout: 8000 });
    const id = (await page.locator('.fl-stage').getAttribute('data-answer'))!;
    await expect(page.locator(`.mx-choice[data-n="${id}"]`)).toHaveText(country(id).pt.name);
    /* and back to English mid-question, the same buttons relabelled */
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('.mx-ask')).toHaveText('Whose flag is this?');
    await page.locator(`.mx-choice[data-n="${id}"]`).click();
    await expect(page.locator('.mx-note')).toContainText('Yes!');
    noProblems(watch);
  });
});
