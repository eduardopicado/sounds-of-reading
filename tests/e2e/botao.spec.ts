/* Futebol de Botão: turn the arrow to the angle, and hit the ball. */

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { expectTapTargets, noProblems, openGame, recordSpeech, said, seed, watchPage } from './helpers';
import { ANGLE_STEPS, targetsFor } from '../../src/content/angles';

/* a voice that says when it has finished, as an iPad's does (the game waits for the end of what it
   says), and no recordings, so a test hears every line from it */
test.beforeEach(async ({ page }) => { await recordSpeech(page); });

const stage = (page: Page) => page.locator('.bo-stage');
const hitIt = (page: Page) => page.getByRole('button', { name: 'Hit it' });

async function start(page: Page, task: string): Promise<void> {
  await seed(page, {
    'botao-steps': 'angles', 'maths-step:futebol-de-botao': ANGLE_STEPS.findIndex((s) => s.task === task),
    /* the goal is not shouted: what is said about the angle is what counts here */
    'football-narration': 'off',
  });
  await openGame(page, 'futebol-de-botao');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(stage(page)).toHaveAttribute('data-task', task);
}

const target = async (page: Page): Promise<number> => Number(await stage(page).getAttribute('data-target'));

/** where an angle is on the screen, this far from the ball in table units */
async function point(page: Page, angle: number, r = 80): Promise<[number, number]> {
  const box = (await page.locator('.bo-table').boundingBox())!;
  const [x, y, w] = (await page.locator('.bo-table').getAttribute('viewBox'))!.split(' ').map(Number);
  const k = box.width / w;
  const a = (angle * Math.PI) / 180;
  return [box.x + (r * Math.cos(a) - x) * k, box.y + (-r * Math.sin(a) - y) * k];
}

/** a finger down by the line, round to the angle, and up */
async function turnTo(page: Page, angle: number): Promise<void> {
  await page.mouse.move(...await point(page, 8));
  await page.mouse.down();
  for (const a of [angle / 2, angle]) await page.mouse.move(...await point(page, a), { steps: 3 });
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute('data-angle', String(angle));
}

test.describe('Futebol de Botão', () => {
  test('the degrees show as he turns; at the angle asked for it is a goal, and the next starts from the line again', async ({ page }) => {
    const watch = watchPage(page);
    await start(page, 'live');
    /* a round begins with the right angle, the arrow along the line, and nothing to hit yet */
    await expect(page.locator('.mx-ask')).toHaveText('Hit the ball at 90°.');
    await expect(stage(page)).toHaveAttribute('data-angle', '0');
    await expect(hitIt(page)).toBeDisabled();
    const ball = await page.locator('.bo-ball').boundingBox();
    await expectTapTargets(page, '.bo-stage button');

    await turnTo(page, 45);
    await expect(page.locator('.bo-tag')).toHaveText('45°');
    /* a finger lifted hits nothing: he can go on turning it */
    await turnTo(page, 90);
    await expect(page.locator('.bo-tag')).toHaveText('90°');
    await expect(page.locator('.bo-goal')).toHaveCount(0);
    await hitIt(page).click();
    await expect(stage(page)).toHaveAttribute('data-result', 'goal');
    await expect(page.locator('.bo-goal')).toHaveCount(1);
    await expect(page.locator('.mx-note.good')).toHaveText('GOL! This is 90°: a right angle, a square corner.');
    await expect.poll(async () => (await said(page)).at(-1)).toBe('This is 90 degrees: a right angle, a square corner.');

    await expect(page.locator('.score')).toContainText('Shot 2 of 8', { timeout: 8000 });
    await expect(page.locator('.score')).toContainText('Goals 1');
    await expect(stage(page)).toHaveAttribute('data-angle', '0');
    await expect(page.locator('.bo-goal')).toHaveCount(0);
    expect(await page.locator('.bo-ball').boundingBox()).toEqual(ball);
    noProblems(watch);
  });

  test('after a miss both shots are on the table with their degrees, and he has time to look', async ({ page }) => {
    await start(page, 'live');
    await turnTo(page, 45);
    await hitIt(page).click();
    await expect(stage(page)).toHaveAttribute('data-result', 'miss');
    const from = Date.now();
    await expect(page.locator('.bo-tag.his')).toHaveText('45°');
    await expect(page.locator('.bo-tag.answer')).toHaveText('90°');
    await expect(page.locator('.mx-note')).toHaveText('You hit it at 45°. This is 90°: a right angle, a square corner.');
    await expect(page.locator('.score')).toContainText('Shot 2 of 8', { timeout: 12000 });
    expect(Date.now() - from).toBeGreaterThan(5000);
    await expect(page.locator('.score')).toContainText('Goals 0');
  });

  test('a right angle, an acute one and an obtuse one: any of its kind will do', async ({ page }) => {
    await start(page, 'kind');
    const shots = { right: [90, 'a right angle'], acute: [30, 'an acute angle'], obtuse: [150, 'an obtuse angle'] } as const;
    for (let i = 1; i <= 2; i += 1) {
      await expect(page.locator('.score')).toContainText(`Shot ${i} of 8`, { timeout: 8000 });
      const kind = (await stage(page).getAttribute('data-kind')) as keyof typeof shots;
      if (i === 1) expect(kind).toBe('right');
      /* the right angle is drawn to compare with, but not when it is the question */
      await expect(page.locator('.bo-beside')).toHaveCount(kind === 'right' ? 0 : 1);
      await turnTo(page, shots[kind][0]);
      /* no number while he aims: it is the corner he is judging */
      await expect(page.locator('.bo-tag')).toHaveCount(0);
      await hitIt(page).click();
      await expect(page.locator('.mx-note.good')).toContainText(shots[kind][1]);
      await expect(page.locator('.bo-tag.answer')).toHaveText(`${shots[kind][0]}°`);
    }
  });

  test('saying what angle the ball went at: nothing to turn, four answers in degrees', async ({ page }) => {
    await start(page, 'read');
    await expect(page.locator('.mx-choice')).toHaveCount(4);
    await expect(hitIt(page)).toBeHidden();
    await expect(page.getByRole('slider')).toHaveCount(0);
    const t = await target(page);
    await page.locator('.mx-choices').getByRole('button', { name: `${t}°`, exact: true }).click();
    await expect(page.locator('.mx-note.good')).toContainText(`This is ${t}°`);
  });

  test('wider and narrower: the first shot is there with its degrees, and the sum is said', async ({ page }) => {
    await start(page, 'wider');
    const t = await target(page);
    const ask = (await page.locator('.mx-ask').textContent())!;
    const [, first, by, way] = /^That one went at (\d+)°\. Hit yours (\d+)° (wider|narrower)\.$/.exec(ask)!;
    expect(Number(first) + (way === 'wider' ? 1 : -1) * Number(by)).toBe(t);
    await expect(page.locator('.bo-tag.first')).toHaveText(`${first}°`);
    await turnTo(page, t);
    await hitIt(page).click();
    await expect(page.locator('.mx-note.good')).toContainText(`is ${t}°.`);
  });

  test('with no dial, close counts, and it says what it really was', async ({ page }) => {
    await start(page, 'guess');
    await expect(page.locator('.bo-mark')).toHaveCount(0);
    const t = await target(page);
    await turnTo(page, t - 5);
    await hitIt(page).click();
    await expect(page.locator('.mx-note.good')).toHaveText(new RegExp(`^GOL! You hit it at ${t - 5}°\\. This is ${t}°`));
    /* the dial comes up to check it by */
    await expect(page.locator('.bo-mark').first()).toBeAttached();
  });

  test('a whole round, up through the steps, to the sticker and the medal', async ({ page }) => {
    const watch = watchPage(page);
    await start(page, 'kind');
    const tasks = new Set<string>();
    for (let i = 1; i <= 8; i += 1) {
      await expect(page.locator('.score')).toContainText(`Shot ${i} of 8`, { timeout: 8000 });
      const t = await target(page);
      tasks.add((await stage(page).getAttribute('data-task'))!);
      if (await stage(page).getAttribute('data-task') === 'read') await page.locator(`.mx-choice[data-n="${t}"]`).click();
      else { await turnTo(page, t); await hitIt(page).click(); }
      await expect(stage(page)).toHaveAttribute('data-result', 'goal');
    }
    expect([...tasks]).toEqual(['kind', 'live', 'dial']);
    await expect(page.locator('.results')).toContainText('8 of 8 goals.', { timeout: 8000 });
    await expect(page.locator('.results .sticker')).toHaveText('🔘');
    await expect(page.locator('.medal-won')).toContainText('Bronze medal!');
    noProblems(watch);
  });

  test('aiming, and after a miss, there are no accessibility violations', async ({ page }) => {
    await start(page, 'live');
    const violations = async (): Promise<string[]> =>
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => v.id);
    expect(await violations()).toEqual([]);
    await turnTo(page, 45);
    await hitIt(page).click();
    await expect(page.locator('.bo-tag.answer')).toBeVisible();
    expect(await violations()).toEqual([]);
  });

  test('the arrow keys turn it too, a click at a time, and stop at the ends', async ({ page }) => {
    await start(page, 'dial');
    const arrow = page.getByRole('slider', { name: 'Which way to hit the ball' });
    await arrow.focus();
    await page.keyboard.press('ArrowRight');
    await expect(arrow).toHaveAttribute('aria-valuenow', '0');
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowLeft');
    await expect(arrow).toHaveAttribute('aria-valuetext', '45 degrees');
    await expect(hitIt(page)).toBeEnabled();
  });

  test('a place saved on the steps of the old table game starts from the beginning, once', async ({ page }) => {
    await seed(page, { 'maths-step:futebol-de-botao': 5 });
    await openGame(page, 'futebol-de-botao');
    await expect(page.locator('.mx-ready-step')).toHaveText(ANGLE_STEPS[0].name);
    await page.evaluate(() => localStorage.setItem('sor:maths-step:futebol-de-botao', '2'));
    await page.reload();
    await expect(page.locator('.mx-ready-step')).toHaveText(ANGLE_STEPS[2].name);
  });

  /* each step's table, question and answers on the screen without scrolling, at every size */
  for (const { task } of ANGLE_STEPS) {
    test(`${task}: everything fits, and every angle it can ask for is inside the table`, async ({ page }) => {
      const watch = watchPage(page);
      await start(page, task);
      if (task === 'read') await expect(page.locator('.mx-choice')).toHaveCount(4);
      const fits = () => page.evaluate(() => {
        const d = document.scrollingElement!;
        return [d.scrollWidth - window.innerWidth, d.scrollHeight - window.innerHeight].map((n) => Math.max(0, n));
      });
      expect(await fits()).toEqual([0, 0]);
      const t = await target(page);
      expect(targetsFor(task)).toContain(t);
      if (task === 'read') await page.locator('.mx-choice').first().click();
      else { await turnTo(page, t > 90 ? t - 60 : t + 60); await hitIt(page).click(); }
      await expect(page.locator('.bo-tag.answer')).toBeVisible();
      /* nothing drawn hangs over the table's edge */
      const over = await page.evaluate(() => {
        const box = document.querySelector('.bo-table')!.getBoundingClientRect();
        return [...document.querySelectorAll('.bo-tag, .bo-number, .bo-goal, .bo-btn')].map((n) => n.getBoundingClientRect())
          .filter((r) => r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom).length;
      });
      expect(over).toBe(0);
      expect(await fits()).toEqual([0, 0]);
      noProblems(watch);
    });
  }
});
