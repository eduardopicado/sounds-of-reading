/* Pixel Code: a row's code makes the row again; the codes offered beside a
 * row's own make other rows of the same length; the pictures are all
 * different; the bug is the one square that does not match.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { PICTURES, PIXEL_STEPS, SIZE, codeKey, codeOf, codeWords, nearCodes, pixelLines, pixelQuestion, rowOf } from '../../src/content/pixels';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('pixel code', () => {
  it('a code makes its row again, and says it in words', () => {
    expect(codeWords(codeOf('.###.'))).toBe('1 white, 3 green, 1 white');
    for (const p of PICTURES) {
      expect(p.rows).toHaveLength(SIZE);
      for (const row of p.rows) { expect(row).toHaveLength(SIZE); expect(rowOf(codeOf(row))).toBe(row); }
    }
    expect(new Set(PICTURES.map((p) => p.rows.join('/'))).size).toBe(PICTURES.length);
  });

  it('a code near a row\'s own makes another row of five, and there are always two', () => {
    for (const p of PICTURES) {
      for (const row of p.rows.filter((r) => codeOf(r).length > 1)) {
        const near = nearCodes(codeOf(row));
        expect(near.length, row).toBeGreaterThanOrEqual(2);
        for (const c of near) { expect(rowOf(c)).toHaveLength(SIZE); expect(rowOf(c)).not.toBe(row); }
      }
    }
  });

  it('every step asks with one answer', () => {
    for (const { task } of PIXEL_STEPS) {
      const r = seeded(19);
      for (let i = 0; i < 300; i += 1) {
        const q = pixelQuestion(task, r);
        if (task === 'code') {
          const keys = Object.values(q.codes!).map(codeKey);
          expect(new Set(keys).size).toBe(3);
          expect(rowOf(q.codes![q.answer])).toBe(q.picture.rows[q.row!]);
        }
        if (task === 'which') expect(q.pictures![q.answer]).toBe(q.picture);
        if (task === 'bug') {
          const diffs = q.painted!.flatMap((row, ri) => row.split('').map((ch, c) => (ch !== q.picture.rows[ri][c] ? `${ri},${c}` : null)).filter(Boolean));
          expect(diffs).toEqual([q.answer]);
        }
        if (task === 'row') expect(codeOf(q.answer).length).toBeGreaterThan(1);
      }
    }
  });

  it('every question and why is there to record', () => {
    const lines = new Set(pixelLines());
    for (const { task } of PIXEL_STEPS) {
      const r = seeded(23);
      for (let i = 0; i < 100; i += 1) {
        const q = pixelQuestion(task, r);
        expect(lines.has(q.ask)).toBe(true);
        if (task !== 'code') expect(lines.has(q.why), q.why).toBe(true);
      }
    }
  });
});
