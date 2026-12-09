/* Rhyme Time: every question at every level with one right answer, words
 * that don't rhyme always from another group, and every line it can say
 * ready to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  CHANTS, RHYME_STEPS, RHYME_WORDS, SAYS, TWINS, chantLine, rhymeLines, rhymeQuestion, rhymeWord, rhymes, rimeSpan,
  type RhymeQuestion, type Task,
} from '../../src/content/rhyme';
import { ALL_FAMILIES, buildWord } from '../../src/content/index';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const TASKS = RHYME_STEPS.map((s) => s.task);

function each(fn: (q: RhymeQuestion, task: Task, level: number) => void): void {
  for (const task of TASKS) {
    for (let level = 1; level <= 10; level += 1) {
      const r = seeded(level * 17 + task.length);
      for (let i = 0; i < 50; i += 1) fn(rhymeQuestion(task, level, r), task, level);
    }
  }
}

describe('the rhyming sets', () => {
  it('are the families\' words in his reading lists, cat and hat together, and tail with whale', () => {
    expect(rhymes('cat', 'hat')).toBe(true);
    expect(rhymes('cat', 'cap')).toBe(false);
    expect(rhymes('tail', 'whale')).toBe(true);
    expect(rhymes('saw', 'more')).toBe(true);
    expect(rhymeWord('when')).toBeUndefined();
    expect(RHYME_WORDS.length).toBeGreaterThan(150);
  });

  it('marks the ending that rhymes', () => {
    const end = (w: string) => { const s = rimeSpan(w); return w.slice(s.at, s.at + s.len); };
    expect([end('cat'), end('night'), end('kite'), end('sky'), end('splash')]).toEqual(['at', 'ight', 'ite', 'y', 'ash']);
  });
});

describe('the questions', () => {
  it('a choice has one right answer among different ones', () => {
    each((q, task) => {
      expect(q.options.filter((o) => o === q.answer), `${task} ${q.answer}`).toHaveLength(1);
      expect(new Set(q.options).size, `${task} ${q.options}`).toBe(q.options.length);
    });
  });

  it('do they rhyme: yes only for a pair that rhymes', () => {
    each((q, task) => {
      if (task !== 'same') return;
      const [a, b] = q.shown;
      expect(q.answer).toBe(rhymes(a, b) ? 'yes' : 'no');
      expect(a).not.toBe(b);
    });
  });

  it('which one rhymes: exactly one option rhymes with the word', () => {
    each((q, task) => {
      if (task !== 'pick') return;
      expect(q.options.filter((o) => rhymes(o, q.shown[0]))).toEqual([q.answer]);
    });
  });

  it('odd one out: three that rhyme with each other, and one that rhymes with none of them', () => {
    each((q, task) => {
      if (task !== 'odd') return;
      const rest = q.options.filter((o) => o !== q.answer);
      expect(rest).toHaveLength(3);
      expect(rhymes(rest[0], rest[1]) && rhymes(rest[1], rest[2])).toBe(true);
      for (const o of rest) expect(rhymes(o, q.answer)).toBe(false);
    });
  });

  it('a word that doesn\'t rhyme often starts like the word asked about, or shares its vowel', () => {
    let near = 0;
    let all = 0;
    each((q, task) => {
      if (task !== 'pick') return;
      const t = q.shown[0];
      for (const o of q.options.filter((x) => x !== q.answer)) {
        all += 1;
        if (o[0] === t[0] || (o.match(/[aeiou]/)?.[0] === t.match(/[aeiou]/)?.[0])) near += 1;
      }
    });
    expect(near / all).toBeGreaterThan(0.5);
  });

  it('make a rhyme: one tile makes a real word in the family; the rest made-up words', () => {
    const real = new Set(ALL_FAMILIES.flatMap((f) => f.real.map((o) => buildWord(f, o))));
    each((q, task) => {
      if (task !== 'make') return;
      const made = q.options.map((o) => `${o}${q.rime}`);
      expect(made.filter((w) => real.has(w))).toEqual([`${q.answer}${q.rime}`]);
      expect(q.pair![1]).toBe(`${q.answer}${q.rime}`);
      expect(q.pair![1]).not.toBe(q.shown[0]);
    });
  });

  it('chants and twins come from the content, at his level once there are enough', () => {
    each((q, task, level) => {
      if (task === 'chant') {
        expect(CHANTS).toContain(q.chant);
        if (level >= 5) expect(q.chant!.level).toBeLessThanOrEqual(level);
      }
      if (task === 'twins') {
        const t = TWINS.find((x) => q.answer === `${x.a} · ${x.b}`);
        expect(t, q.answer).toBeTruthy();
        expect(q.shown.sort()).toEqual([t!.a, t!.b, t!.decoy].sort());
        if (level >= 8) expect(t!.level).toBeLessThanOrEqual(level);
      }
    });
  });
});

describe('what it says', () => {
  it('is every line the game can say, ready to record', () => {
    const lines = new Set(rhymeLines());
    const said = new Set<string>([SAYS.yes, SAYS.madeUp, 'What a lot of rhymes!']);
    each((q) => { for (const s of [...q.said, ...q.why]) said.add(s); });
    for (const c of CHANTS) said.add(chantLine(c));
    expect([...said].filter((s) => !lines.has(s))).toEqual([]);
  });
});
