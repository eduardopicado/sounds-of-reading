/* Good Sport: every question has one plainly right answer; a feeling is
 * only offered beside feelings of the other kind; look-alike faces never
 * side by side; the children are called by name, never he or she; and
 * every line said is there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  CALM, FACES, FAIR, FEELINGS, LOOK_ALIKE, MOMENTS, SPORT_STEPS, TEAMMATE, WIN_LOSE, sportLines, sportQuestion,
} from '../../src/content/feelings';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('the content', () => {
  it('each face its own feeling; each moment a feeling that is listed', () => {
    expect(new Set(FACES.map((f) => f.feeling)).size).toBe(FACES.length);
    expect(new Set(FACES.map((f) => f.pic)).size).toBe(FACES.length);
    for (const m of MOMENTS) expect(FEELINGS[m.feeling], m.what).toBeTruthy();
  });

  it('good and hard feelings both come up in the moments', () => {
    expect(MOMENTS.filter((m) => FEELINGS[m.feeling].good).length).toBeGreaterThanOrEqual(5);
    expect(MOMENTS.filter((m) => !FEELINGS[m.feeling].good).length).toBeGreaterThanOrEqual(5);
    expect(FAIR.filter((f) => f.fair).length).toBeGreaterThanOrEqual(3);
    expect(FAIR.filter((f) => !f.fair).length).toBeGreaterThanOrEqual(3);
  });

  it('children are called by their names, never he, she, his or her', () => {
    const text = [
      ...MOMENTS.flatMap((m) => [m.what, m.why]), ...FAIR.flatMap((f) => [f.what, f.why]),
      ...[...TEAMMATE, ...CALM, ...WIN_LOSE].flatMap((f) => [f.ask, f.why, ...f.options]),
    ].join(' ');
    expect(text).not.toMatch(/\b(he|she|his|her|him|hers)\b/i);
  });

  it('a moment\'s picture is never a face, which would give the feeling away', () => {
    const faces = new Set([...FACES.map((f) => f.pic), ...Object.values(FEELINGS).map((f) => [...f.label][0])]);
    for (const m of MOMENTS) expect(faces.has(m.pic), m.what).toBe(false);
  });
});

describe('questions', () => {
  it('every step makes questions with one answer among the choices', () => {
    for (const { task } of SPORT_STEPS) {
      const r = seeded(19);
      for (let i = 0; i < 300; i += 1) {
        const q = sportQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[?.]$/);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
        expect(q.why).toMatch(/[.!]$/);
      }
    }
  });

  it('a feeling in a moment is offered only beside feelings of the other kind', () => {
    const r = seeded(3);
    for (let i = 0; i < 400; i += 1) {
      const q = sportQuestion('moment', r);
      const good = FEELINGS[q.answer].good;
      for (const o of q.options) if (o !== q.answer) expect(FEELINGS[o].good, `${q.caption} ${o}`).toBe(!good);
    }
  });

  it('look-alike faces are never offered side by side', () => {
    const r = seeded(5);
    for (let i = 0; i < 400; i += 1) {
      const q = sportQuestion('face', r);
      for (const [a, b] of LOOK_ALIKE) expect(q.options.includes(a) && q.options.includes(b), q.options.join()).toBe(false);
      expect(FACES.find((f) => f.pic === q.picture)!.feeling).toBe(q.answer);
    }
  });
});

describe('the lines', () => {
  it('every line said as a question comes up, and after it, is there to record', () => {
    const lines = new Set(sportLines());
    for (const { task } of SPORT_STEPS) {
      const r = seeded(23);
      for (let i = 0; i < 200; i += 1) {
        const q = sportQuestion(task, r);
        /* as science-kit.ts says it: the words under the picture, then the question */
        const said = q.caption ? `${q.caption}${/[.!?]$/.test(q.caption) ? '' : '.'} ${q.ask}` : q.ask;
        expect(lines.has(said), said).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
      }
    }
  });
});
