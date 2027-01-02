/* Times Table Blocks: every sum it writes is right, every question has one
 * right answer where it says it has, and the number colours carry dark text.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  BLOCKS_STEPS, HELPERS, NUMBER_COLOURS, TO_MAKE, alongLine, blockParts, blockShown, blocksLines, blocksQuestion, blocksWhy,
  isSquareNumber, lineSaid, lineTitle, rightSquare, showsNumber, squareSaid, squareTold, twinOf, waysToMake,
  type BlocksQuestion, type Square, type Task,
} from '../../src/content/times-blocks';

const stepOf = (task: Task, sparse = false) => BLOCKS_STEPS.find((s) => s.task === task && !!s.sparse === sparse)!;
const many = (task: Task, sparse = false, n = 400): BlocksQuestion[] =>
  Array.from({ length: n }, () => blocksQuestion(stepOf(task, sparse)));
/** every square of a table this big */
const squares = (size: number): Square[] =>
  Array.from({ length: size * size }, (_, i) => ({ r: Math.floor(i / size) + 1, c: (i % size) + 1 }));

/** every sum and every block in a line of words is right */
function checkSums(text: string): void {
  for (const [whole, a, b, n] of text.matchAll(/(\d+) × (\d+) = (\d+)/g)) expect(Number(a) * Number(b), whole).toBe(Number(n));
  for (const [whole, a, b, n] of text.matchAll(/(\d+) rows? of (\d+) (?:is|make) (\d+)\b(?! rows| tens)/g)) expect(Number(a) * Number(b), whole).toBe(Number(n));
}

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('the table', () => {
  it('has a colour of its own for each number, readable under dark ink', () => {
    expect(new Set(NUMBER_COLOURS).size).toBe(12);
    for (const c of NUMBER_COLOURS) expect(contrast(c, '#14312F'), c).toBeGreaterThan(4.5);
  });

  it('knows every square with a number on it', () => {
    expect(waysToMake(12).map((w) => `${w.r}×${w.c}`)).toEqual(['1×12', '2×6', '3×4', '4×3', '6×2', '12×1']);
    expect(waysToMake(49)).toEqual([{ r: 7, c: 7 }]);
    expect(waysToMake(13)).toEqual([]);
    /* nothing missed: every square is one of its number's ways */
    for (const s of squares(12)) expect(waysToMake(s.r * s.c)).toContainEqual(s);
  });

  it('counts along a row, down a column and down the square numbers', () => {
    const numbers = (line: Parameters<typeof alongLine>[0]): number[] => alongLine(line).map((s) => s.r * s.c);
    expect(numbers({ way: 'row', n: 5 })).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
    expect(numbers({ way: 'col', n: 5 })).toEqual(numbers({ way: 'row', n: 5 }));
    expect(alongLine({ way: 'col', n: 5 })[2]).toEqual({ r: 3, c: 5 });
    expect(numbers({ way: 'squares' })).toEqual([1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144]);
    expect(lineSaid({ way: 'col', n: 7 })).toBe('The 7 times table.');
    expect(lineTitle({ way: 'col', n: 7 })).toBe('Counting in 7s');
  });

  it('says a square, and where else its number is', () => {
    expect(squareSaid({ r: 5, c: 6 })).toBe('5 times 6 is 30.');
    expect(squareSaid({ r: 4, c: 4 })).toBe('4 times 4 is 16. A square number!');
    const told = (r: number, c: number): string => { const t = squareTold({ r, c }); return `${t.block} ${t.also}`.replace(/\u00A0/g, ' '); };
    expect(told(5, 6)).toBe('5 rows of 6 make 30. 30 is also 3 × 10, 6 × 5 and 10 × 3.');
    expect(told(1, 7)).toBe('1 row of 7 is 7. 7 is also 7 × 1.');
    expect(told(12, 12)).toBe('12 rows of 12 make 144. A square! 144 is only here on the table.');
  });

  it('every line to record is said as words, once', () => {
    const lines = blocksLines();
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) expect(line).not.toMatch(/[×=]/);
  });
});

describe('the questions', () => {
  it('climb from finding a square to building a number', () => {
    expect(BLOCKS_STEPS.map((s) => s.task)).toEqual(['find', 'build', 'gap', 'twin', 'square', 'gap', 'make']);
  });

  it('all sit on their table, and every sum written about them is right', () => {
    for (const step of BLOCKS_STEPS) {
      for (let i = 0; i < 300; i += 1) {
        const q = blocksQuestion(step);
        expect(q.at.r * q.at.c).toBe(q.n);
        expect(Math.max(q.at.r, q.at.c)).toBeLessThanOrEqual(step.size);
        checkSums(q.ask);
        checkSums(blocksWhy(q));
        /* and wherever he taps */
        if (!q.options) for (const s of squares(q.size)) checkSums(blocksWhy(q, s));
      }
    }
  });

  it('do not come straight back', () => {
    for (const step of BLOCKS_STEPS) {
      const recent: string[] = [];
      for (let i = 0; i < 200; i += 1) {
        const q = blocksQuestion(step, recent);
        expect(recent, step.name).not.toContain(q.key);
        recent.push(q.key);
        if (recent.length > 6) recent.shift();
      }
    }
  });

  it('find: the twin square will do, the number on it being the same', () => {
    const q = many('find').find((x) => x.at.r !== x.at.c)!;
    expect(squares(q.size).filter((s) => rightSquare(q, s))).toHaveLength(2);
    expect(blocksWhy(q, twinOf(q.at))).toContain('is the same');
  });

  it('build: only so many rows of so many, and the twin is told it has as many', () => {
    const q = many('build').find((x) => x.at.r !== x.at.c)!;
    expect(squares(q.size).filter((s) => rightSquare(q, s))).toEqual([q.at]);
    expect(blocksWhy(q, twinOf(q.at))).toContain(`It has ${q.n} too`);
    /* an empty table: the numbers would give it away */
    expect(squares(q.size).some((s) => showsNumber(q, s))).toBe(false);
  });

  it('twin: the same sum the other way round, and never a square number, which has none', () => {
    for (const q of many('twin')) {
      expect(q.at.r).not.toBe(q.at.c);
      expect(squares(q.size).filter((s) => rightSquare(q, s))).toEqual([twinOf(q.at)]);
      expect(blockShown(q, null)).toEqual(twinOf(q.at));
    }
  });

  it('hidden: the answer is offered once, with three others, and not showing on its square', () => {
    for (const q of [...many('gap'), ...many('gap', true)]) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.n);
      expect(showsNumber(q, q.at)).toBe(false);
      const [first, more] = blockParts(q);
      expect(first + more).toBe(q.at.r);
    }
  });

  it('hidden, to 12 × 12: only the easy rows and columns show, and never the answer in them', () => {
    for (const q of many('gap', true)) {
      for (const s of squares(12)) expect(showsNumber(q, s)).toBe(HELPERS.includes(s.r) || HELPERS.includes(s.c));
      expect(HELPERS).not.toContain(q.at.r);
      expect(HELPERS).not.toContain(q.at.c);
    }
  });

  it('square numbers: exactly one of the four is', () => {
    for (const q of many('square')) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options!.filter(isSquareNumber)).toEqual([q.n]);
    }
  });

  it('build a number: any block of that many, and each can be made two ways at least', () => {
    for (const n of TO_MAKE) expect(waysToMake(n).filter((w) => w.r <= w.c).length, String(n)).toBeGreaterThan(1);
    expect(TO_MAKE).toContain(24);
    for (const q of many('make')) {
      const right = squares(12).filter((s) => rightSquare(q, s));
      expect(right).toEqual(waysToMake(q.n));
      for (const s of right) {
        expect(blockShown(q, s)).toEqual(s);
        expect(blocksWhy(q, s)).toMatch(/You can also build \d+ rows? of/);
      }
    }
  });
});
