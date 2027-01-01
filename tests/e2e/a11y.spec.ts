/* Accessibility, checked rather than assumed. The definition of done asks for
 * a Lighthouse accessibility score of 95+, and axe covers the same rules.
 *
 * Run at the phone's size and the iPad's upright (playwright.config.ts): what
 * axe checks, names, roles and colour contrast, comes out the same with the
 * iPad on its side and in WebKit, so those two would only repeat it. */

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openGame, seed } from './helpers';
import { GAMES } from '../../src/games/catalog';

/* The games in the maths frame all open on the same Start screen: the
   topbar, the step, the line under it and ▶ Start. It is checked once, with
   the first of them, and the test after the loop makes sure they still all
   open on it; each game's own screen is checked below with a question up,
   topbar and all. Short Hand, Long Hand and Word Search open straight onto
   their question, so the check here is the one that sees it. Times Table
   Blocks has its whole table on its Start screen, so that one is checked too. */
const OPEN_ON_QUESTION = ['clock-trainer', 'word-search'];
const OWN_START = ['times-table-blocks'];
const ON_START = GAMES.filter((g) => g.ladder && !OPEN_ON_QUESTION.includes(g.path));
const SAME_START = ON_START.filter((g) => !OWN_START.includes(g.path));

const PAGES: [string, string][] = [
  ['home', '/'],
  ['Grown-ups corner', '/#/grown-ups'],
  ...GAMES.filter((g) => !SAME_START.includes(g) || g === SAME_START[0])
    .map((g): [string, string] => [g.name, `/#/${g.path}`]),
];

for (const [name, path] of PAGES) {
  test(`${name} has no accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)),
    }));
    expect(summary).toEqual([]);
  });
}

test('every game in the maths frame opens on the same Start screen, so one check covers them all', async ({ page }) => {
  /* what shows outside the topbar, element by element */
  const shape = () => page.evaluate(() => [...document.querySelectorAll('#app *')]
    .filter((n) => (n as HTMLElement).checkVisibility() && !n.closest('.topbar'))
    .map((n) => `${n.tagName.toLowerCase()}.${[...n.classList].sort().join('.')}`)
    .join(' '));
  await page.goto(`/#/${SAME_START[0].path}`);
  await expect(page.locator('.mx-ready')).toBeVisible();
  const first = await shape();
  expect(first).toBe('div.wrap div.mx-ready.tray p.mx-ready-step p.mx-ready-medal p.mx-ready-how button.btn.mx-go');
  for (const g of SAME_START.slice(1)) {
    await page.goto(`/#/${g.path}`);
    await expect(page.locator('.mx-ready'), g.path).toBeVisible();
    expect(await shape(), g.path).toBe(first);
  }
});

/* the shootout's first screen is the kick-off; the pitch it covers is only
   checked once the match is under way */
test('Penalty Shootout mid-match has no accessibility violations', async ({ page }) => {
  await openGame(page, 'penalty-shootout');
  await page.getByRole('button', { name: 'Kick off ⚽' }).click();
  await expect(page.locator('.pk-pitch[data-ready="1"]')).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)) }))).toEqual([]);
});

/* A game that waits for Start shows only the Start tray when it opens, so
   the check above never saw a question. Each is checked again with its
   first question up: the choices, the picture, the feedback line. Short
   Hand, Long Hand and Word Search open straight onto their question, which
   the check above already sees. */
for (const game of ON_START) {
  test(`${game.name}, with a question up, has no accessibility violations`, async ({ page }) => {
    await openGame(page, game.path);
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.mx-board')).toBeVisible();
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)) }))).toEqual([]);
  });
}

/* the Years 3–4 boards: a grid with its letters and numbers, the compass, a
   corner; two treats to compare and to add, and a $20 note; the kitchen
   scale, a scale numbered only now and then, and two bags; a long match,
   and the scoreboard near the end */
for (const [game, step] of [
  ['coach-whiteboard', 5], ['coach-whiteboard', 6], ['coach-whiteboard', 7], ['coach-whiteboard', 8],
  ['ice-cream-van', 6], ['ice-cream-van', 8], ['ice-cream-van', 9], ['ice-cream-van', 10],
  ['weigh-in', 6], ['weigh-in', 8], ['weigh-in', 9],
  ['match-maths', 7], ['match-maths', 8], ['match-maths', 9],
] as const) {
  test(`${game} step ${step + 1}, with a question up, has no accessibility violations`, async ({ page }) => {
    await seed(page, { [`maths-step:${game}`]: step });
    await openGame(page, game);
    await page.getByRole('button', { name: '▶ Start' }).click();
    await expect(page.locator('.mx-choice, .cw-cell:enabled, .iv-pick:enabled').first()).toBeVisible({ timeout: 10000 });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)) }))).toEqual([]);
  });
}

test('every control can be reached and named', async ({ page }) => {
  await openGame(page, 'bingo');
  const unnamed = await page.locator('button, a, select').evaluateAll((nodes) =>
    nodes
      .filter((n) => {
        const label = (n.getAttribute('aria-label') ?? n.textContent ?? '').trim();
        return label === '' && !n.hasAttribute('aria-hidden');
      })
      .map((n) => n.outerHTML.slice(0, 100)),
  );
  expect(unnamed).toEqual([]);
});

test('the page declares Australian English', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-AU');
});
