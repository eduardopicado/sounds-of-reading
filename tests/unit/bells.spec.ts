/* Echo Bells: tunes on the bars out for each step, never one note all
 * through; "same or different" changes one note or none; "which tune" has
 * three shapes of their own; the bars are told apart by more than colour.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { BAR, BELLS, BELL_STEPS, SET, bellLines, bellQuestion, shapeOf, tune } from '../../src/content/bells';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('echo bells', () => {
  it('each bar its own colour, low to high', () => {
    expect(new Set(Object.values(BAR)).size).toBe(BELLS.length);
    expect(BELLS).toEqual(['do', 're', 'mi', 'so', 'la']);
    expect(SET['echo-sm']).toEqual(['mi', 'so']);
  });

  it('a tune uses only the bars out, never one note all through, never three alike in a row', () => {
    const r = seeded(3);
    for (let i = 0; i < 500; i += 1) {
      const t = tune(['mi', 'so'], 4, r);
      expect(new Set(t).size).toBe(2);
      for (let j = 2; j < t.length; j += 1) expect(t[j] === t[j - 1] && t[j] === t[j - 2]).toBe(false);
    }
    expect(shapeOf(['so', 'mi', 'so'])).toBe('du');
    expect(shapeOf(['mi', 'mi', 'la'])).toBe('su');
  });

  it('every step asks with the bars out for it, and one answer', () => {
    for (const { task } of BELL_STEPS) {
      const r = seeded(7);
      for (let i = 0; i < 300; i += 1) {
        const q = bellQuestion(task, r);
        for (const b of q.tune) expect(SET[task]).toContain(b);
        if (task === 'same') {
          const diff = q.tune.filter((b, j) => b !== q.second![j]).length;
          expect(diff).toBe(q.answer === 'same' ? 0 : 1);
        } else if (task === 'which') {
          const shapes = Object.values(q.tunes!).map(shapeOf);
          expect(new Set(shapes).size).toBe(3);
          expect(q.tunes![q.answer]).toEqual(q.tune);
        } else {
          expect(q.answer).toBe(q.tune.join(' '));
        }
      }
    }
  });

  it('every question asked is there to record', () => {
    const lines = new Set(bellLines());
    for (const { task } of BELL_STEPS) expect(lines.has(bellQuestion(task, seeded(1)).ask)).toBe(true);
  });
});
