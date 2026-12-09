/* Kit Patterns: every question has one answer among its choices; a row is
 * always long enough to show its pattern; the shirt that is wrong is the
 * only one that can be changed to make the row a pattern again; the part
 * that repeats is never offered twice over or started elsewhere; the same
 * pattern is never offered beside one that is only it started elsewhere.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  KINDS, PATTERN_STEPS, SHIRTS, STEPS, UNITS, numberRow, notTheUnit, patternLines, patternQuestion, repeat, sameUnit, shapeOf, unitOf,
} from '../../src/content/patterns';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** a row made of one part over and over, at least twice through */
const repeats = (row: readonly string[]): boolean => {
  const u = unitOf(row);
  return u.length * 2 <= row.length;
};

describe('the shirts', () => {
  it('each its own colour and its own look, so the look alone tells them apart', () => {
    expect(new Set(SHIRTS.map((s) => s.look)).size).toBe(SHIRTS.length);
    expect(new Set(SHIRTS.map((s) => s.colours[0])).size).toBe(SHIRTS.length);
  });
});

describe('units', () => {
  it('shapeOf and unitOf', () => {
    expect(shapeOf(['r', 'r', 'b'])).toBe('AAB');
    expect(unitOf(repeat(['r', 'b', 'b'], 7))).toEqual(['r', 'b', 'b']);
    for (const l of Object.keys(UNITS)) expect(shapeOf(unitOf(repeat([...l], 3 * l.length)))).toBe(l);
  });

  it('sameUnit knows a unit started elsewhere or twice over', () => {
    expect(sameUnit(['b', 'r', 'r'], ['r', 'r', 'b'])).toBe(true);
    expect(sameUnit(['r', 'b', 'r', 'b'], ['r', 'b'])).toBe(true);
    expect(sameUnit(['r', 'b', 'b'], ['r', 'r', 'b'])).toBe(false);
  });

  it('a wrong part to choose is never the unit in disguise', () => {
    const r = seeded(4);
    for (const l of Object.keys(UNITS)) {
      const unit = [...l];
      const wrong = notTheUnit(unit, r);
      expect(wrong.length, l).toBeGreaterThanOrEqual(2);
      for (const w of wrong) expect(sameUnit(w, unit), `${l}: ${w.join('')}`).toBe(false);
    }
  });

  it('every unit is in one kind, and AAB and ABB share one', () => {
    expect(KINDS.flat().sort()).toEqual(Object.keys(UNITS).sort());
    expect(KINDS.find((k) => k.includes('AAB'))).toContain('ABB');
  });
});

describe('questions', () => {
  it('every step makes questions with one answer among the choices', () => {
    for (const { task } of PATTERN_STEPS) {
      const r = seeded(13);
      for (let i = 0; i < 400; i += 1) {
        const q = patternQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[.?]$/);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size, q.options.join()).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
        expect(q.why).toMatch(/[.]$/);
      }
    }
  });

  it('what comes next, and the missing one: the row shows its pattern twice, and the answer fits it', () => {
    for (const task of ['next', 'next2', 'missing'] as const) {
      const r = seeded(17);
      for (let i = 0; i < 400; i += 1) {
        const q = patternQuestion(task, r);
        const row = q.row!.map((x) => x ?? q.answer);
        expect(repeats(row), row.join()).toBe(true);
        expect(q.row!.filter((x) => x === null)).toHaveLength(1);
        if (task === 'next') expect(shapeOf(unitOf(row))).toBe('AB');
        if (task === 'next2') expect(shapeOf(unitOf(row))).not.toBe('AB');
        if (task !== 'missing') expect(q.row![q.row!.length - 1]).toBeNull();
        else expect(q.row![0]).not.toBeNull();
        /* the choices are the pattern's shirts and one more */
        expect(q.shirts!.length).toBe(new Set(unitOf(row)).size + 1);
      }
    }
  });

  it('the mistake: changing that shirt, and only that one, makes the row a pattern again', () => {
    const r = seeded(23);
    const ids = SHIRTS.map((s) => s.id);
    for (let i = 0; i < 400; i += 1) {
      const q = patternQuestion('mistake', r);
      const row = q.row as string[];
      const fixes: number[] = [];
      row.forEach((_, at) => {
        for (const id of ids) {
          if (id === row[at]) continue;
          const changed = row.map((x, j) => (j === at ? id : x));
          if (repeats(changed)) fixes.push(at);
        }
      });
      expect([...new Set(fixes)], row.join()).toEqual([Number(q.answer)]);
      expect(row[Number(q.answer)]).not.toBe(q.should);
    }
  });

  it('the part that repeats: the answer makes the row; no other choice does', () => {
    const r = seeded(29);
    for (let i = 0; i < 400; i += 1) {
      const q = patternQuestion('unit', r);
      const row = q.row as string[];
      for (const [k, part] of Object.entries(q.rows!)) {
        const makes = repeat(part, row.length).join() === row.join() && row.length % part.length === 0;
        expect(makes, `${k}: ${part.join()}`).toBe(k === q.answer);
      }
    }
  });

  it('the same pattern: one row has it, and no other is the same pattern started elsewhere', () => {
    const r = seeded(31);
    const kindOf = (row: readonly string[]): number => KINDS.findIndex((k) => k.includes(shapeOf(unitOf(row))));
    for (let i = 0; i < 400; i += 1) {
      const q = patternQuestion('same', r);
      const want = kindOf(q.row as string[]);
      const kinds = Object.values(q.rows!).map(kindOf);
      expect(new Set(kinds).size).toBe(kinds.length);
      for (const [k, part] of Object.entries(q.rows!)) {
        expect(repeats(part)).toBe(true);
        expect(kindOf(part) === want, k).toBe(k === q.answer);
        expect(shapeOf(unitOf(part)) === shapeOf(unitOf(q.row as string[])), k).toBe(k === q.answer);
      }
    }
  });

  it('growing patterns: the same more each time, and the answer the next', () => {
    const r = seeded(37);
    for (let i = 0; i < 400; i += 1) {
      const q = patternQuestion('grow', r);
      const [a, b, c] = q.groups!;
      expect(b - a).toBe(c - b);
      expect(b - a).toBeGreaterThan(0);
      expect(Number(q.answer)).toBe(c + (c - b));
      for (const o of q.options) expect(Number(o)).toBeGreaterThanOrEqual(0);
    }
  });

  it('shirt numbers: from 0 to 100, the same step each time, 5s and 10s from their own multiples', () => {
    const r = seeded(41);
    for (let i = 0; i < 1000; i += 1) {
      const { numbers, step } = numberRow(r);
      expect(STEPS).toContain(Math.abs(step));
      for (const n of numbers) { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(100); }
      numbers.slice(1).forEach((n, j) => expect(n - numbers[j]).toBe(step));
      if (Math.abs(step) >= 5) expect(numbers[0] % Math.abs(step)).toBe(0);
    }
  });

  it('the rule: the step the numbers go by, never the same step the other way', () => {
    const r = seeded(43);
    for (let i = 0; i < 400; i += 1) {
      const q = patternQuestion('rule', r);
      const n = q.numbers as number[];
      expect(Number(q.answer)).toBe(n[1] - n[0]);
      expect(q.options).toContain(String(-Number(q.answer)));
    }
  });
});

describe('the lines', () => {
  it('every question asked is there to record', () => {
    const lines = new Set(patternLines());
    for (const { task } of PATTERN_STEPS) {
      const r = seeded(47);
      for (let i = 0; i < 100; i += 1) expect(lines.has(patternQuestion(task, r).ask)).toBe(true);
    }
  });
});
