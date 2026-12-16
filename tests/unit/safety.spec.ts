/* Who Can Help?: every question has one right answer, offered among
 * different ones; emergencies and not-emergencies both come up; the
 * answers say what Australian services teach children; and every line the
 * game says is there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { CALL, EMERGENCIES, SAFE, SAFETY_STEPS, WHO, safetyLines, safetyQuestion } from '../../src/content/safety';
import { SURFACE, forceQuestion } from '../../src/content/science';
import { DIFFERENCE, HISTORY_STEPS, historyLines, historyQuestion } from '../../src/content/history';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('Who Can Help?', () => {
  it('asks every step, the answer always among different choices', () => {
    const r = seeded(7);
    for (const step of SAFETY_STEPS) {
      for (let i = 0; i < 200; i += 1) {
        const q = safetyQuestion(step.task, r);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.caption).toBeTruthy();
        expect(q.why.length).toBeGreaterThan(10);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
      }
    }
  });

  it('has emergencies and things that are not, a few of each', () => {
    expect(EMERGENCIES.filter(([, , yes]) => yes).length).toBeGreaterThanOrEqual(4);
    expect(EMERGENCIES.filter(([, , yes]) => !yes).length).toBeGreaterThanOrEqual(4);
  });

  it('says what the services teach: a grown-up calls 000, 000 asks which service, get down low and go', () => {
    const yes = safetyQuestion('emergency', () => 0);
    expect(yes.answer).toBe('yes');
    expect(yes.why).toMatch(/Tell a grown-up, who calls Triple Zero, 000\. If there is no grown-up, you can call 000 yourself\./);
    expect(CALL.find((c) => c.ask === 'What number do you call?')!.options[0]).toBe('000');
    expect(SAFE.find((s) => s.caption.includes('smoke'))!.options[0]).toBe('Get down low and go, go, go');
    expect(SAFE.find((s) => s.caption.includes('clothes'))!.options[0]).toMatch(/^Stop, drop, cover/);
    expect(SAFE.find((s) => s.caption.includes('road'))!.options[0]).toMatch(/^Hold a grown-up's hand/);
    expect(SAFE.find((s) => s.caption.includes('beach'))!.options[0]).toBe('Between the red and yellow flags');
    /* someone you do not know is never the help */
    for (const s of WHO) expect(s.options[0]).not.toMatch(/come to their car|someone you do not know/i);
  });

  it('has every line it says to record: what is happening and the question, and why, both ways', () => {
    const lines = new Set(safetyLines());
    for (const s of [...WHO, ...CALL, ...SAFE]) {
      expect(lines.has(`${s.caption} ${s.ask}`), s.caption).toBe(true);
      expect(lines.has(`Yes! ${s.why}`), s.why).toBe(true);
    }
  });
});

describe('Push or Pull: smooth or rough', () => {
  it('asks about the same push on different ground, the smooth one going further', () => {
    const r = seeded(3);
    for (let i = 0; i < 100; i += 1) {
      const q = forceQuestion('surface', r);
      expect(q.options).toContain(q.answer);
      expect(SURFACE.map((s) => s.ask)).toContain(q.ask);
    }
    expect(SURFACE.length).toBeGreaterThanOrEqual(6);
  });
});

describe('Then and Now: what difference did it make?', () => {
  it('comes last on the ladder, and has every line both ways', () => {
    expect(HISTORY_STEPS.at(-1)!.task).toBe('difference');
    const en = new Set(historyLines('en'));
    const pt = new Set(historyLines('pt'));
    for (const d of DIFFERENCE) {
      expect(en.has(d.ask.en) && en.has(d.why.en), d.ask.en).toBe(true);
      expect(pt.has(d.ask.pt) && pt.has(d.why.pt), d.ask.pt).toBe(true);
      expect(new Set(d.options.map((o) => o.en)).size).toBe(d.options.length);
      expect(new Set(d.options.map((o) => o.pt)).size).toBe(d.options.length);
    }
    const r = seeded(5);
    for (let i = 0; i < 50; i += 1) {
      const q = historyQuestion('difference', r);
      expect(q.answer).toBe('0');
      expect(DIFFERENCE.map((d) => d.ask.en)).toContain(q.ask.en);
    }
  });
});
