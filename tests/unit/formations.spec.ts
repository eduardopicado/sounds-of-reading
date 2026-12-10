/* Formation Coach: every formation adds to 10; every job is one position's;
 * each sum's answer is right and among its choices; every line said is
 * there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { FORMATIONS, FORMATION_STEPS, JOBS, POSITIONS, POSITION, formationLines, formationQuestion } from '../../src/content/formations';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('formation coach', () => {
  it('every formation is 10 outfield players, each line at least one', () => {
    for (const f of FORMATIONS) { expect(f.reduce((a, b) => a + b, 0), f.join('-')).toBe(10); for (const n of f) expect(n).toBeGreaterThanOrEqual(1); }
    expect(FORMATIONS.map((f) => f.join('-'))).toContain('4-2-4');
  });

  it('every position has two jobs, and every job is one position\'s', () => {
    for (const p of POSITIONS) expect(JOBS.filter(([, q]) => q === p).length, p).toBeGreaterThanOrEqual(2);
    expect(new Set(JOBS.map(([j]) => j)).size).toBe(JOBS.length);
  });

  it('every step asks with one answer, and a sum\'s answer is right', () => {
    for (const { task } of FORMATION_STEPS) {
      const r = seeded(29);
      for (let i = 0; i < 300; i += 1) {
        const q = formationQuestion(task, r);
        if (task === 'make') { expect(q.answer).toBe(q.formation!.join('-')); continue; }
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        if (task === 'zone') expect(q.answer).toBe(POSITION[q.position!].zone);
        if (task === 'count') {
          const f = q.formation!;
          const n = Number(q.answer);
          if (q.hidden !== undefined) expect(n).toBe(10 - f.reduce((a, b, i2) => a + (i2 === q.hidden ? 0 : b), 0));
          else expect([11, 10, ...f]).toContain(n);
          for (const o of q.options) expect(Number(o)).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('every fixed line said is there to record', () => {
    const lines = new Set(formationLines());
    for (const task of ['job', 'zone', 'make'] as const) {
      const r = seeded(31);
      for (let i = 0; i < 100; i += 1) {
        const q = formationQuestion(task, r);
        expect(lines.has(q.caption ? `${q.caption}. ${q.ask}` : q.ask), q.ask).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
      }
    }
  });
});
