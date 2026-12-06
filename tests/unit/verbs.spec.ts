/* Match Report: every question at every level with one right answer, the
 * mistake a child makes among the choices, and every line it can say ready
 * to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  ASK, BREAKERS, FOLLOWERS, SAYS, VERB_STEPS, WHY, changed, familiesUpTo, pairSaid, trapOf, upTo, verbLines, verbQuestion,
  type Pair, type Task, type VerbQuestion,
} from '../../src/content/verbs';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const TASKS = VERB_STEPS.map((s) => s.task);
const pair = (present: string): Pair => BREAKERS.find((p) => p.present === present)!;

/** every question each task asks, at every level */
function each(fn: (q: VerbQuestion, task: Task, level: number) => void): void {
  for (const task of TASKS) {
    for (let level = 1; level <= 10; level += 1) {
      const r = seeded(level * 31 + task.length);
      for (let i = 0; i < 60; i += 1) fn(verbQuestion(task, level, r), task, level);
    }
  }
}

describe('the words', () => {
  it('reads PAST_TENSES into pairs, each in its family or none', () => {
    expect(pair('swim')).toEqual({ present: 'swim', past: 'swam', level: 3, family: 'i to a' });
    expect(pair('go')).toEqual({ present: 'go', past: 'went', level: 2, family: null });
    expect(BREAKERS.length).toBeGreaterThanOrEqual(45);
  });

  it('takes the ones that follow the rule from Word Parts, -ed on by its spelling rules', () => {
    const past = Object.fromEntries(FOLLOWERS.map((p) => [p.present, p.past]));
    expect([past.hop, past.smile, past.cry, past.kick]).toEqual(['hopped', 'smiled', 'cried', 'kicked']);
  });

  it('the mistake is the rule put on: runned, goed, eated; none where it makes a word', () => {
    expect(['run', 'go', 'eat', 'sleep', 'sit'].map((w) => trapOf(pair(w)))).toEqual(['runned', 'goed', 'eated', 'sleeped', 'sitted']);
    /* see takes just d, as agree does, and seed is a word */
    expect(['see', 'sing', 'ring', 'fly', 'put'].map((w) => trapOf(pair(w)))).toEqual([null, null, null, null, null]);
  });

  it('marks the letters that change', () => {
    const letters = (p: Pair): string[] => changed(p).map((spans, i) =>
      spans.map((s) => (i ? p.past : p.present).slice(s.at, s.at + s.len)).join(''));
    expect(letters(pair('sing'))).toEqual(['i', 'a']);
    expect(letters(pair('grow'))).toEqual(['o', 'e']);
    expect(letters(pair('go'))).toEqual(['go', 'went']);
    expect(changed(pair('cut'))).toEqual([[], []]);
  });

  it('gives the words for his level, or the easiest few before there are enough', () => {
    expect(upTo(BREAKERS, 2).every((p) => p.level <= 2)).toBe(true);
    const first = upTo(BREAKERS, 1);
    expect(first).toHaveLength(6);
    expect(first.map((p) => p.level).sort((a, b) => a - b)).toEqual(BREAKERS.map((p) => p.level).sort((a, b) => a - b).slice(0, 6));
    /* the families with two he can read at level 2; the easiest before then */
    expect(familiesUpTo(2).sort()).toEqual(['i to a', 'i to u']);
    expect(familiesUpTo(1).length).toBeGreaterThanOrEqual(1);
  });
});

describe('the questions', () => {
  it('a choice has one right answer among different ones', () => {
    each((q, task) => {
      if (task === 'pairs' || task === 'write') return;
      expect(q.options.filter((o) => o === q.answer), `${task} ${q.answer}`).toHaveLength(1);
      expect(new Set(q.options).size, `${task} ${q.options}`).toBe(q.options.length);
      expect(q.options.length, task).toBeGreaterThanOrEqual(2);
    });
  });

  it('today and yesterday: the word for yesterday, the mistake, and the word for today', () => {
    each((q, task) => {
      if (task !== 'pick') return;
      const p = q.pair!;
      expect(q.answer).toBe(p.past);
      expect(q.options).toContain(p.present === p.past ? p.past : p.present);
      const trap = trapOf(p);
      if (trap) expect(q.options).toContain(trap);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('follow or break the rule: the word, and which it does', () => {
    each((q, task) => {
      if (task !== 'sort') return;
      expect(q.options).toEqual(['follows', 'breaks']);
      expect(q.answer).toBe(BREAKERS.includes(q.pair!) ? 'breaks' : 'follows');
      expect(q.why).toBe(q.answer === 'breaks' ? WHY.breaks(q.pair!) : WHY.follows(q.pair!));
    });
  });

  it('pairs: three, six different words, none that stays the same', () => {
    each((q, task) => {
      if (task !== 'pairs') return;
      const board = q.board!;
      expect(board).toHaveLength(3);
      const words = board.flatMap((p) => [p.present, p.past]);
      expect(new Set(words).size).toBe(6);
      expect(board.filter((p) => p.present === p.past)).toEqual([]);
    });
  });

  it('families: the answer changes the way the example does, and the others do not', () => {
    each((q, task, level) => {
      if (task !== 'family') return;
      const key = (p: Pair): string => `${p.present} → ${p.past}`;
      const all = [...BREAKERS, ...FOLLOWERS];
      const byKey = (k: string): Pair => all.find((p) => key(p) === k)!;
      expect(q.example!.family).toBeTruthy();
      expect(q.example).not.toBe(q.pair);
      expect(byKey(q.answer).family).toBe(q.example!.family);
      for (const o of q.options.filter((x) => x !== q.answer)) expect(byKey(o).family, `${o} at ${level}`).not.toBe(q.example!.family);
      expect(q.options).toHaveLength(3);
    });
  });

  it('fix the report: one word is the mistake, and it is the one to tap', () => {
    each((q, task) => {
      if (task !== 'fix') return;
      const { words, wrongAt } = q.report!;
      expect(words[wrongAt]).toBe(trapOf(q.pair!));
      expect(q.answer).toBe(String(wrongAt));
      expect(q.why).toContain(`It should be ${q.pair!.past}.`);
    });
  });

  it('write it: every letter of the word among the tiles, and letters from the mistake besides', () => {
    each((q, task) => {
      if (task !== 'write') return;
      const { word, tiles } = q.spell!;
      expect(word).toBe(q.pair!.past);
      expect(q.pair!.present).not.toBe(word);
      const left = [...tiles];
      for (const ch of word) {
        const i = left.indexOf(ch);
        expect(i, `${ch} of ${word} in ${tiles}`).toBeGreaterThanOrEqual(0);
        left.splice(i, 1);
      }
      expect(left.length, `${word}: ${tiles}`).toBeGreaterThanOrEqual(1);
      expect(left.length).toBeLessThanOrEqual(3);
    });
  });

  it('keeps to his level once there are enough words for it', () => {
    each((q, task, level) => {
      if (level < 5 || task === 'pairs' || task === 'family') return;
      expect(q.pair!.level, `${task} ${q.pair!.present} at ${level}`).toBeLessThanOrEqual(level);
    });
  });
});

describe('what it says', () => {
  const lines = new Set(verbLines());

  it('is every line the game can say, ready to record', () => {
    const said: string[] = [SAYS.again, 'What a match report!'];
    each((q) => {
      said.push(...q.said, SAYS.yes, q.why);
      for (const p of q.board ?? []) said.push(pairSaid(p));
    });
    said.push(WHY.pairs, WHY.pairsSlow, ASK.write);
    expect([...new Set(said)].filter((s) => !lines.has(s))).toEqual([]);
  });
});
