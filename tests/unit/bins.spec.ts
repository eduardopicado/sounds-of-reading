/* Bin Sort: every thing in one bin, only things whose bin is the same in
 * every council, every question with one right answer, and bin night's pile.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  ALL_BINS, BIN, BIN_STEPS, FATE, KERBSIDE, MADE, PLAIN, REUSE, THINGS, TIPS, binLines, binQuestion, pileOf, whyOf,
} from '../../src/content/bins';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('the things', () => {
  it('each once, with a picture of its own', () => {
    expect(new Set(THINGS.map((t) => t.pic)).size).toBe(THINGS.length);
    expect(new Set(THINGS.map((t) => t.name)).size).toBe(THINGS.length);
  });

  it('every bin has things, the kerbside ones plainly', () => {
    for (const b of ALL_BINS) expect(THINGS.filter((t) => t.bin === b).length, b).toBeGreaterThanOrEqual(4);
    for (const b of KERBSIDE) expect(PLAIN.filter((t) => t.bin === b).length, b).toBeGreaterThanOrEqual(5);
  });

  it('a recycled thing says what it is made of, and only those', () => {
    for (const t of THINGS) expect(!!t.made, t.name).toBe(t.bin === 'yellow' || t.bin === 'green');
    for (const t of THINGS.filter((x) => x.bin === 'green')) expect(t.made).toBe('garden');
  });

  it('leaves out what councils do not agree on', () => {
    const names = THINGS.map((t) => t.name).join(' | ');
    for (const word of ['food scraps', 'scraps?', 'leftovers', 'peel', 'apple', 'banana', 'plastic bag', 'wrapper', 'chip', 'pizza', 'carton', 'juice', 'cup', 'lid', 'tissues?', 'foil', 'spray', 'nappy', 'coffee'])
      expect(names, word).not.toMatch(new RegExp(`\\b${word}\\b`));
  });

  it('every thing that goes in no bin says where it does go', () => {
    for (const t of THINGS.filter((x) => x.bin === 'drop')) expect(whyOf(t), t.name).toMatch(/drop-off/);
    for (const t of THINGS) expect(whyOf(t), t.name).toMatch(/\.$/);
  });
});

describe('questions', () => {
  it('every step makes questions with one answer among the choices', () => {
    for (const { task } of BIN_STEPS) {
      const r = seeded(11);
      for (let i = 0; i < 300; i += 1) {
        const q = binQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[.?!]$/);
        if (task === 'night') continue;
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
        if (q.thing) {
          expect(q.answer).toBe(q.thing.bin);
          expect(q.bins).toEqual(q.options);
        }
      }
    }
  });

  it('the first step is the three kerbside bins and the plain things; the drop-off only comes in Careful!', () => {
    const r = seeded(3);
    for (let i = 0; i < 300; i += 1) {
      const q = binQuestion('bin', r);
      expect(q.bins).toEqual(KERBSIDE);
      expect(q.thing!.tricky).toBeFalsy();
      const t = binQuestion('tricky', r);
      if (t.thing) expect(t.bins).toEqual(ALL_BINS);
    }
  });

  it('what happens next: each bin its own fate, each material its own new things', () => {
    expect(Object.keys(FATE).sort()).toEqual(KERBSIDE.map((b) => BIN[b].fate).sort());
    const r = seeded(5);
    for (let i = 0; i < 300; i += 1) {
      const q = binQuestion('becomes', r);
      if (q.bin) expect(q.answer).toBe(BIN[q.bin].fate);
      else {
        expect(Object.keys(MADE)).toContain(q.answer);
        expect(q.options).toHaveLength(3);
      }
    }
  });

  it('a fixed question\'s right answer is its first, never also a wrong one', () => {
    for (const f of [...REUSE, ...TIPS]) {
      expect(new Set(f.options).size, f.ask).toBe(f.options.length);
      expect(f.options.length, f.ask).toBeGreaterThanOrEqual(2);
      expect(f.why, f.ask).toMatch(/[.!]$/);
    }
  });

  it('bin night: six things, every kerbside bin among them, none twice, none tricky', () => {
    const r = seeded(9);
    for (let i = 0; i < 300; i += 1) {
      const pile = pileOf(6, r);
      expect(pile).toHaveLength(6);
      expect(new Set(pile).size).toBe(6);
      for (const b of KERBSIDE) expect(pile.some((t) => t.bin === b), b).toBe(true);
      for (const t of pile) expect(t.tricky).toBeFalsy();
    }
  });
});

describe('the lines', () => {
  it('every line the game says is there to record', () => {
    const lines = new Set(binLines());
    for (const { task } of BIN_STEPS) {
      const r = seeded(21);
      for (let i = 0; i < 200; i += 1) {
        const q = binQuestion(task, r);
        expect(lines.has(q.caption ? `${q.caption}. ${q.ask}` : q.ask), q.ask).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
      }
    }
  });
});
