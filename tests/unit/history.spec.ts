/* Then and Now: the older one is always older, a wrong "today" choice can
 * never do the job, and every line is said both ways.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { HISTORY_STEPS, JOBS, historyLines, historyQuestion } from '../../src/content/history';

function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2 ** 31; return s / 2 ** 31; };
}

describe('Then and Now', () => {
  it('has every question\'s answer among different choices, each with words both ways', () => {
    const r = seeded(3);
    for (const step of HISTORY_STEPS) {
      for (let i = 0; i < 300; i += 1) {
        const q = historyQuestion(step.task, r);
        expect(q.ask.pt.length && q.why.pt.length).toBeTruthy();
        if (q.order) continue;
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o].en && q.labels[o].pt, o).toBeTruthy();
      }
    }
  });

  it('which is older: the answer is the earlier of the two in its job', () => {
    const r = seeded(5);
    for (let i = 0; i < 300; i += 1) {
      const q = historyQuestion('older', r);
      const pics = q.options.map((k) => q.labels[k].pic!);
      const job = JOBS.find((j) => pics.every((p) => j.things.some((t) => t.pic === p)))!;
      const at = (pic: string) => job.things.findIndex((t) => t.pic === pic);
      const older = pics.reduce((a, b) => (at(a) < at(b) ? a : b));
      expect(q.labels[q.answer].pic).toBe(older);
    }
  });

  it('what we use today: never a phone, tablet or computer as a wrong choice', () => {
    const r = seeded(7);
    for (let i = 0; i < 300; i += 1) {
      const q = historyQuestion('today', r);
      const screens = new Set(JOBS.flatMap((j) => j.things.filter((t) => t.screen).map((t) => t.pic)));
      for (const o of q.options.filter((x) => x !== q.answer)) expect(screens.has(o), `${q.ask.en}: ${o}`).toBe(false);
    }
  });

  it('every job has three things, oldest first, each named both ways', () => {
    for (const j of JOBS) {
      expect(j.things).toHaveLength(3);
      for (const t of j.things) expect(t.name.en && t.name.pt).toBeTruthy();
    }
    const q = historyQuestion('timeline', () => 0);
    expect(q.answer).toBe(q.order!.map((t) => t.pic).join(' '));
  });

  it('has every line as a sentence, both ways, for the recordings', () => {
    for (const lang of ['en', 'pt'] as const) {
      const lines = historyLines(lang);
      expect(lines.length).toBeGreaterThan(40);
      for (const l of lines) expect(l, l).toMatch(/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ].*[.!?]$/);
    }
  });
});
