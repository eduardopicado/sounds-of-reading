/* The science games: one right answer each, the reasons said, and the
 * push-or-pull picture's answer worked out from where the hand is.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  ACTIONS, CYCLES, FORCE_STEPS, LIFE_STEPS, MATERIAL_STEPS, THINGS, WEATHER_STEPS,
  forceQuestion, lifeQuestion, materialQuestion, scienceLines, weatherQuestion, type SciQuestion,
} from '../../src/content/science';

function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2 ** 31; return s / 2 ** 31; };
}
const GAMES: [string, { task: string }[], (t: string, r: () => number) => SciQuestion][] = [
  ['force', FORCE_STEPS, forceQuestion], ['life', LIFE_STEPS, lifeQuestion], ['material', MATERIAL_STEPS, materialQuestion], ['weather', WEATHER_STEPS, weatherQuestion],
];

describe('the science games', () => {
  it('always have the answer among different choices, each with words on its button', () => {
    for (const [name, steps, make] of GAMES) {
      const r = seeded(name.length * 17);
      for (const step of steps) {
        for (let i = 0; i < 300; i += 1) {
          const q = make(step.task, r);
          expect(q.why, q.ask).toMatch(/[.!]$/);
          if (q.order) continue;
          expect(q.options, q.ask).toContain(q.answer);
          expect(new Set(q.options).size, q.ask).toBe(q.options.length);
          for (const o of q.options) expect(q.labels[o], `${q.ask} ${o}`).toBeTruthy();
        }
      }
    }
  });

  it('push or pull: none of the actions gives the answer away in its words', () => {
    for (const [, words] of ACTIONS) expect(words.toLowerCase()).not.toMatch(/\b(push|pull)/);
    expect(ACTIONS.filter((a) => a[2] === 'push').length).toBeGreaterThanOrEqual(6);
    expect(ACTIONS.filter((a) => a[2] === 'pull').length).toBeGreaterThanOrEqual(6);
  });

  it('which way: a push sends it away from the hand, a pull brings it towards the hand', () => {
    const r = seeded(4);
    for (let i = 0; i < 300; i += 1) {
      const q = forceQuestion('which-way', r);
      const f = q.force!;
      const towardsHand = f.from;
      const awayFromHand = f.from === 'left' ? 'right' : 'left';
      expect(q.answer).toBe(f.kind === 'push' ? awayFromHand : towardsHand);
    }
  });

  it('living or not: the tricky ones (a fire, a robot, a car) are not living, and say why', () => {
    for (const [, name, alive, tricky] of THINGS) if (['a fire', 'a robot', 'a car'].includes(name)) { expect(alive).toBe(false); expect(tricky).toBeTruthy(); }
    expect(THINGS.filter((t) => t[2]).length).toBeGreaterThanOrEqual(6);
    expect(THINGS.filter((t) => !t[2]).length).toBeGreaterThanOrEqual(6);
  });

  it('life cycles: three or four stages, each named, the cycle given in order', () => {
    for (const c of CYCLES) {
      expect(c.stages.length).toBeGreaterThanOrEqual(3);
      expect(new Set(c.stages.map((s) => s.name)).size).toBe(c.stages.length);
    }
    const q = lifeQuestion('cycle', () => 0);
    expect(q.answer).toBe(q.order!.map((s) => s.name).join(', '));
  });

  it('has its lines as sentences, for the recordings', () => {
    for (const l of scienceLines()) expect(l, l).toMatch(/^[A-Z].*[.!?]$/);
  });
});
