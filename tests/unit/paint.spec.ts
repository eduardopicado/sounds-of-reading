/* Mix the Kit: the mixes are the ones a classroom's paints make; every
 * question has one answer among its choices; a kit's colour is one that
 * has to be mixed; and every fixed line is there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  COLOUR, KITS, MIXES, PAINT_STEPS, POTS, PRIMARY, bowlColour, mixOf, mixWhy, paintLines, paintQuestion, recipe,
} from '../../src/content/paint';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('the paints', () => {
  it('mix as paint does', () => {
    expect(mixOf(['red', 'yellow'])).toBe('orange');
    expect(mixOf(['yellow', 'blue'])).toBe('green');
    expect(mixOf(['blue', 'red'])).toBe('purple');
    expect(mixOf(['red', 'yellow', 'blue'])).toBe('brown');
    expect(mixOf(['red', 'white'])).toBe('pink');
    expect(mixOf(['red', 'green' as never])).toBeUndefined();
    expect(mixWhy('green')).toBe('Yellow and blue make green.');
  });

  it('no primary colour is made by a mix, and every colour has its paint', () => {
    for (const m of MIXES) expect(PRIMARY as string[]).not.toContain(m.makes);
    for (const c of [...POTS, ...MIXES.map((m) => m.makes)]) expect(COLOUR[c], c).toMatch(/^#[0-9A-F]{6}$/);
    expect(new Set(MIXES.map((m) => m.makes)).size).toBe(MIXES.length);
  });

  it('the bowl shows the mix, one paint as itself, and anything else muddy', () => {
    expect(bowlColour(['red', 'yellow'])).toBe(COLOUR.orange);
    expect(bowlColour(['red'])).toBe(COLOUR.red);
    expect(bowlColour(['red', 'yellow', 'white'])).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('a kit is always a colour that has to be mixed', () => {
    for (const k of KITS) expect(recipe(k.colour).length, k.colour).toBeGreaterThanOrEqual(2);
  });
});

describe('questions', () => {
  it('every step makes questions with one answer among the choices', () => {
    for (const { task } of PAINT_STEPS) {
      const r = seeded(29);
      for (let i = 0; i < 300; i += 1) {
        const q = paintQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[.?]$/);
        if (task === 'kit') { expect(q.kit).toBeTruthy(); continue; }
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
      }
    }
  });

  it('what they make: the answer is what the paints shown make', () => {
    const r = seeded(31);
    for (let i = 0; i < 300; i += 1) {
      const q = paintQuestion('mix', r);
      expect(mixOf(q.pots!)).toBe(q.answer);
    }
  });

  it('can\'t be made: the answer is a primary colour, the others are mixes', () => {
    const r = seeded(37);
    for (let i = 0; i < 300; i += 1) {
      const q = paintQuestion('primary', r);
      expect(PRIMARY as string[]).toContain(q.answer);
      for (const o of q.options.filter((x) => x !== q.answer)) expect(PRIMARY as string[]).not.toContain(o);
    }
  });
});

describe('the lines', () => {
  it('every question asked, and why, is there to record', () => {
    const lines = new Set(paintLines());
    for (const { task } of PAINT_STEPS) {
      const r = seeded(41);
      for (let i = 0; i < 200; i += 1) {
        const q = paintQuestion(task, r);
        expect(lines.has(q.ask), q.ask).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
      }
    }
  });
});
