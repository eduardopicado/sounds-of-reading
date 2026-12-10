/* Special Days: every question has one answer among its choices; "when"
 * never offers a month that also fits; "through the year" is in month
 * order, never a day whose date moves or two in one month; and every line
 * said is there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { DAYS, DAY_STEPS, day, dayLines, dayQuestion } from '../../src/content/celebrations';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('special days', () => {
  it('each day once, a picture of its own, and a day with a month has a "when"', () => {
    expect(new Set(DAYS.map((d) => d.name)).size).toBe(DAYS.length);
    expect(new Set(DAYS.map((d) => d.pic)).size).toBe(DAYS.length);
    for (const d of DAYS) if (d.month) expect(d.when, d.name).toBeTruthy();
    /* no two days placed in the same month */
    const months = DAYS.filter((d) => d.month).map((d) => d.month);
    expect(new Set(months).size).toBe(months.length);
    expect(day('Eid al-Fitr').when).toBeUndefined();
  });

  it('every step asks with one answer among its choices', () => {
    for (const { task } of DAY_STEPS) {
      const r = seeded(13);
      for (let i = 0; i < 300; i += 1) {
        const q = dayQuestion(task, r);
        expect(q.task).toBe(task);
        if (task === 'order') {
          const months = q.order!.map((o) => day(o.name).month!);
          expect([...months].sort((a, b) => a - b)).toEqual(months);
          expect(q.order!.length).toBeGreaterThanOrEqual(3);
          continue;
        }
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        if (task === 'when') {
          /* never "November" beside "October or November" */
          for (const o of q.options) if (o !== q.answer) expect(o.includes(q.answer) || q.answer.includes(o), o).toBe(false);
        }
      }
    }
  });

  it('every line said is there to record', () => {
    const lines = new Set(dayLines());
    for (const { task } of DAY_STEPS) {
      const r = seeded(17);
      for (let i = 0; i < 200; i += 1) {
        const q = dayQuestion(task, r);
        const said = q.caption ? `${q.caption}. ${q.ask}` : q.ask;
        expect(lines.has(said), said).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
      }
    }
  });
});
