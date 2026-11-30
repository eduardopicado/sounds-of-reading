/* Fuel for the Match: every food in one group or a sometimes food, every
 * question with one right answer, and the lunchbox check.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  FOODS, FOOD_STEPS, GROUP, GROUPS, LUNCHBOX, MATCH_DAY, checkLunchbox, food, foodLines, foodQuestion, type Task,
} from '../../src/content/food';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const TASKS = FOOD_STEPS.map((s) => s.task);

describe('the foods', () => {
  it('each once, with a picture of its own', () => {
    expect(new Set(FOODS.map((f) => f.pic)).size).toBe(FOODS.length);
    expect(new Set(FOODS.map((f) => f.name)).size).toBe(FOODS.length);
  });

  it('every group has foods, and the protein, fruit, vegetable and grain groups three or more', () => {
    for (const g of GROUPS) expect(FOODS.filter((f) => f.group === g).length, g).toBeGreaterThanOrEqual(g === 'dairy' ? 2 : 3);
    expect(FOODS.filter((f) => !f.group).length).toBeGreaterThanOrEqual(6);
  });

  it('a group\'s button never shows a food that is asked about', () => {
    for (const g of GROUPS) {
      const pic = [...GROUP[g].label][0] + ([...GROUP[g].label][1] === '️' ? '️' : '');
      expect(FOODS.some((f) => f.pic === pic), GROUP[g].label).toBe(false);
    }
  });

  it('leaves out the foods whose group is not plain, and nuts', () => {
    const names = FOODS.map((f) => f.name).join(' ');
    for (const word of ['beans?', 'tomato', 'nuts?', 'peanut', 'butter', 'avocado']) expect(names, word).not.toMatch(new RegExp(`\\b${word}\\b`));
  });
});

describe('questions', () => {
  it('every step makes questions with one answer among the choices', () => {
    for (const task of TASKS) {
      const r = seeded(7);
      for (let i = 0; i < 300; i += 1) {
        const q = foodQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[.?:]$/);
        if (task === 'lunchbox') continue;
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
      }
    }
  });

  it('everyday or sometimes: the answer is the food\'s, and both come up', () => {
    const r = seeded(3);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const q = foodQuestion('everyday', r);
      expect(q.answer).toBe(food(q.picture!).group ? 'everyday' : 'sometimes');
      seen.add(q.answer);
    }
    expect(seen).toEqual(new Set(['everyday', 'sometimes']));
  });

  it('which group: never a sometimes food, and the answer is its group', () => {
    const r = seeded(5);
    for (let i = 0; i < 300; i += 1) {
      const q = foodQuestion('group', r);
      expect(food(q.picture!).group).toBe(q.answer);
    }
  });

  it('what is missing: four foods from four groups, none from the one missing', () => {
    const r = seeded(9);
    for (let i = 0; i < 300; i += 1) {
      const q = foodQuestion('missing', r);
      const groups = q.plate!.map((p) => food(p).group);
      expect(new Set(groups).size).toBe(4);
      expect(groups).not.toContain(q.answer);
      expect(groups).not.toContain(null);
    }
  });

  it('odd one out: three from one group, the answer from another', () => {
    const r = seeded(11);
    for (let i = 0; i < 300; i += 1) {
      const q = foodQuestion('odd', r);
      const others = q.options.filter((p) => p !== q.answer).map((p) => food(p).group);
      expect(new Set(others).size).toBe(1);
      expect(food(q.answer).group).not.toBe(others[0]);
      expect(food(q.answer).group).not.toBe(null);
    }
  });

  it('match day: the right answer is listed first in the content, and shuffled when asked', () => {
    const r = seeded(13);
    const firsts = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const q = foodQuestion('match', r);
      const m = MATCH_DAY.find((x) => x.ask === q.ask)!;
      expect(q.answer).toBe(m.options[0][0]);
      firsts.add(q.options[0]);
    }
    expect(firsts.size).toBeGreaterThan(MATCH_DAY.length);
  });
});

describe('the lunchbox', () => {
  it('has two foods from every group and two sometimes foods to pack from', () => {
    const r = seeded(17);
    for (let i = 0; i < 200; i += 1) {
      const tray = foodQuestion('lunchbox', r).tray!;
      expect(new Set(tray).size).toBe(12);
      for (const g of GROUPS) expect(tray.filter((p) => food(p).group === g)).toHaveLength(2);
      expect(tray.filter((p) => !food(p).group)).toHaveLength(2);
    }
  });

  it('one from each group is right', () => {
    expect(checkLunchbox(['🥕', '🍎', '🍞', '🥚', '🧀'])).toBeNull();
  });

  it('a sometimes food is named first, to swap', () => {
    expect(checkLunchbox(['🥕', '🍎', '🍩', '🥚', '🧀'])).toBe(LUNCHBOX.treat(food('🍩')));
    expect(checkLunchbox(['🥕', '🍎', '🍩', '🥚', '🧀'])).toBe('A doughnut is a sometimes food. Swap it for an everyday one.');
    expect(checkLunchbox(['🥕', '🍎', '🍬', '🥚', '🧀'])).toBe('Lollies are a sometimes food. Swap them for an everyday one.');
    expect(checkLunchbox(['🥕', '🍎', '🥤', '🥚', '🧀'])).toBe('Soft drink is a sometimes drink. Swap it for an everyday one.');
  });

  it('two from one group says which group has nothing', () => {
    expect(checkLunchbox(['🥕', '🍎', '🍌', '🥚', '🧀'])).toBe('There is no grain food yet. Swap one for a grain food.');
  });
});

describe('what it says', () => {
  const lines = new Set(foodLines());

  it('is every line the game can say, ready to record', () => {
    const said: string[] = [];
    for (const task of TASKS as Task[]) {
      const r = seeded(19);
      for (let i = 0; i < 400; i += 1) {
        const q = foodQuestion(task, r);
        /* the lunchbox is only ever said to be right */
        said.push(q.ask, `Yes! ${q.why}`);
        if (task !== 'lunchbox') said.push(q.why);
      }
    }
    for (const f of FOODS) if (!f.group) said.push(LUNCHBOX.treat(f));
    for (const g of GROUPS) said.push(LUNCHBOX.gap(g));
    expect(said.filter((s) => !lines.has(s))).toEqual([]);
  });

  it('every line is a sentence, and kind: no food is bad or junk', () => {
    for (const l of lines) {
      expect(l, l).toMatch(/^[A-Z].*[.!?:]$/);
      expect(l, l).not.toMatch(/\b(bad|junk|unhealthy|fat|naughty)\b/i);
    }
  });
});
