/* Build a Sentence: the tiles are the sentence's own words, never handed
 * over in order; a joining word's choices hold only one that fits; two
 * sentences made one has one right way among wrong ones; every line said
 * is there to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { JOINS, LONG, SENTENCE_STEPS, SHORT, TWOS, sentenceLines, sentenceQuestion, tileOf, wordsOf, wrongJoins } from '../../src/content/sentences';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('build a sentence', () => {
  it("tiles: the sentence's own words, small letters but names and I, never in order", () => {
    const r = seeded(3);
    for (let i = 0; i < 400; i += 1) {
      const q = sentenceQuestion(i % 2 ? 'build' : 'build-long', r);
      const inOrder = wordsOf(q.sentence!).map(tileOf);
      expect([...q.tiles!].sort()).toEqual([...inOrder].sort());
      expect(q.tiles!.join(' ')).not.toBe(inOrder.join(' '));
      expect(q.tiles!.filter((t) => /^[A-Z]/.test(t)).every((t) => t === 'I' || ['Sam', 'Tom', 'Ben', 'Max', 'Meg', 'Kim', 'Jack', 'Ted', 'Dan', 'Pat'].includes(t))).toBe(true);
    }
    expect(tileOf('The')).toBe('the');
    expect(tileOf('Sam')).toBe('Sam');
    expect(SHORT.every((t) => wordsOf(t).length >= 3 && wordsOf(t).length <= 5)).toBe(true);
    expect(LONG.every((t) => wordsOf(t).length >= 6)).toBe(true);
  });

  it('joining words: the right one among choices that are plainly wrong', () => {
    expect(JOINS.length).toBeGreaterThanOrEqual(12);
    const r = seeded(5);
    for (let i = 0; i < 300; i += 1) {
      const q = sentenceQuestion('join', r);
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.join!.wrong).not.toContain(q.answer);
      expect(q.join!.full).toBe(`${q.join!.before} ${q.answer} ${q.join!.after}`);
    }
  });

  it('two into one: the joined sentence, and wrong ones without "and" or with it out of place', () => {
    for (const t of TWOS) {
      const wrong = wrongJoins(t.joined);
      expect(wrong).toHaveLength(2);
      expect(wrong).not.toContain(t.joined);
      expect(wrong[0]).not.toMatch(/ and /);
    }
    const r = seeded(7);
    for (let i = 0; i < 100; i += 1) {
      const q = sentenceQuestion('two', r);
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(3);
    }
  });

  it('every line said is there to record', () => {
    const lines = new Set(sentenceLines());
    for (const { task } of SENTENCE_STEPS) {
      const r = seeded(11);
      for (let i = 0; i < 200; i += 1) {
        const q = sentenceQuestion(task, r);
        const said = q.sentence ? `${q.ask} ${q.sentence}` : q.two ? `${q.two.first} ${q.two.second} ${q.ask}` : q.ask;
        expect(lines.has(said), said).toBe(true);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
        if (q.sentence) expect(lines.has(`Listen again. ${q.sentence}`)).toBe(true);
      }
    }
  });
});
