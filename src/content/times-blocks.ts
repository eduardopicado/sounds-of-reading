/* Times Table Blocks: the whole table to 12 × 12, and every sum on it as a
 * block of blocks.
 *
 * Times Table Sprint is for knowing the facts by heart; this is for seeing
 * where they come from. The square where row 5 and column 6 meet is 30, and
 * it is 30 because 5 rows of 6 blocks fit between it and the corner: the
 * table is a picture of the answer, not only a list of them. So everything
 * here is about the squares themselves: which row and column meet there, the
 * block from the corner to it, its twin across the diagonal (6 × 5), and the
 * square numbers, whose blocks are as tall as they are wide.
 *
 * Rows come first, as he says it: 5 × 6 is 5 rows of 6, so row 5, column 6.
 *
 * NSW: reading rows and columns as equal groups is Year 2 (Stage 1); facts to
 * 10 × 10, turning them round and building on known ones are Years 3–4. */

import { pick, shuffle } from '../lib/random';
import { TIMES_TOP, factChoices, factKey, spokenSum, timesHelp, type Step } from './maths';

/** a square of the table: how many rows, and how many in each */
export interface Square { r: number; c: number }

export const sameSquare = (a: Square, b: Square): boolean => a.r === b.r && a.c === b.c;
export const twinOf = (s: Square): Square => ({ r: s.c, c: s.r });
export const sumOf = (s: Square): string => `${s.r} × ${s.c} = ${s.r * s.c}`;

/** a colour for each number, 1 to 12, always under dark ink (checked in the
    unit test) and never the only sign of anything: the number is written on
    it. Neighbours are far apart in hue, and in lightness where they are red
    and green, for a child who cannot tell those two apart. */
export const NUMBER_COLOURS: readonly string[] = [
  '#8CC8F5', '#F6C177', '#CDA9F2', '#F5E27A', '#7FD9D3', '#F2A7A0',
  '#A9B4F7', '#C9E58A', '#F0A6DC', '#8FD8A8', '#D9B894', '#C3CBD1',
];
export const colourOf = (n: number): string => NUMBER_COLOURS[n - 1];

const range = (lo: number, hi: number): number[] => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** every square with this number on it, the fewest rows first: 12 is 1 × 12,
    2 × 6, 3 × 4, 4 × 3, 6 × 2 and 12 × 1 */
export function waysToMake(n: number, top = TIMES_TOP): Square[] {
  return range(1, top).filter((r) => n % r === 0 && n / r <= top).map((r) => ({ r, c: n / r }));
}

export const isSquareNumber = (n: number): boolean => Number.isInteger(Math.sqrt(n));

const list = (items: readonly string[], joiner: string): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${joiner} ${items[items.length - 1]}`;
const rowsOf = (s: Square): string => `${s.r} ${s.r === 1 ? 'row' : 'rows'} of ${s.c}`;

/* ── looking round the table ─────────────────────────────────────────── */

/** a line of the table to count along: a row, a column, or the square numbers */
export type Line = { way: 'row' | 'col'; n: number } | { way: 'squares' };

/** the squares along a line, in order */
export const alongLine = (line: Line): Square[] => range(1, TIMES_TOP).map((k) =>
  line.way === 'squares' ? { r: k, c: k } : line.way === 'row' ? { r: line.n, c: k } : { r: k, c: line.n });

/** what a line is, as it starts to be counted */
export const lineSaid = (line: Line): string =>
  line.way === 'squares' ? 'Square numbers.' : `The ${line.n} times table.`;

/** and what is written at the top, short enough for one line on a phone */
export const lineTitle = (line: Line): string =>
  line.way === 'squares' ? 'Square numbers' : `Counting in ${line.n}s`;

/** what a square says when he lands on it */
export const squareSaid = (s: Square): string =>
  `${s.r} times ${s.c} is ${s.r * s.c}.${s.r === s.c ? ' A square number!' : ''}`;

/** the block in words, and the other squares with the same number, each sum
    kept together on its line */
export function squareTold(s: Square): { block: string; also: string } {
  const n = s.r * s.c;
  const others = waysToMake(n).filter((w) => !sameSquare(w, s)).map((w) => `${w.r}\u00A0×\u00A0${w.c}`);
  return {
    block: `${rowsOf(s)} ${s.r === 1 ? 'is' : 'make'} ${n}.${s.r === s.c ? ' A square!' : ''}`,
    also: others.length ? `${n} is also ${list(others, 'and')}.` : `${n} is only here on the table.`,
  };
}

/* ── the questions ───────────────────────────────────────────────────── */

/** find: the square where a row and a column meet
    build: so many rows of so many, made in blocks on an empty table
    gap: the number hidden on one square
    twin: the same sum the other way round
    square: which of four numbers is a square number
    make: any block with this many in it */
export type Task = 'find' | 'build' | 'gap' | 'twin' | 'square' | 'make';

export interface BlocksStep extends Step {
  task: Task;
  /** how big a table: 6 is a 6 × 6 one, with bigger squares to tap */
  size: number;
  /** gap: one of the two numbers comes from these tables */
  tables?: number[];
  /** gap: only the rows and columns he can build on are showing */
  sparse?: boolean;
}

/** the rows and columns left showing when the rest are covered: the easy
    ones, which every other is built from */
export const HELPERS: readonly number[] = [1, 2, 5, 10];

export const BLOCKS_STEPS: BlocksStep[] = [
  { name: 'Find the square', task: 'find', size: 6 },
  { name: 'Build it in blocks', task: 'build', size: 8 },
  { name: 'What is hidden?', task: 'gap', size: 10, tables: [2, 3, 4, 5, 10] },
  { name: 'Find its twin', task: 'twin', size: 10 },
  { name: 'Square numbers', task: 'square', size: 12 },
  { name: 'Hidden, to 12 × 12', task: 'gap', size: 12, tables: [3, 4, 6, 7, 8, 9, 11, 12], sparse: true },
  { name: 'Build a number', task: 'make', size: 12 },
];

/** the numbers to build: each can be made at least two different ways */
export const TO_MAKE: readonly number[] = range(1, TIMES_TOP * TIMES_TOP).filter((n) => waysToMake(n).length >= 4);

export interface BlocksQuestion {
  task: Task;
  size: number;
  /** the square asked about; for make, one of the ways */
  at: Square;
  /** the number on it */
  n: number;
  ask: string;
  /** the numbers to choose from, for gap and square */
  options?: number[];
  /** gap: only HELPERS' rows and columns show their numbers */
  sparse?: boolean;
  /** the same question again, whichever way it is put */
  key: string;
}

/** three numbers from the table near a square number that are not one */
function besideSquare(n: number): number[] {
  const all = new Set(range(1, TIMES_TOP).flatMap((r) => range(r + 1, TIMES_TOP).map((c) => r * c)));
  return [...all].filter((x) => !isSquareNumber(x)).sort((a, b) => Math.abs(a - n) - Math.abs(b - n)).slice(0, 6);
}

/** what each question asks, about one square */
const ASKS: Record<Task, (at: Square) => string> = {
  find: (at) => `Find ${at.r} × ${at.c} on the table.`,
  build: (at) => `Build ${rowsOf(at)}.`,
  gap: () => 'What number is hidden?',
  twin: (at) => `${sumOf(at)}. Swap it round. Where is its twin?`,
  square: () => 'Which one is a square number?',
  make: (at) => `Build a block of ${at.r * at.c}.`,
};

function make(step: BlocksStep): BlocksQuestion {
  const { task, size } = step;
  const nums = range(2, size);
  const done = (at: Square, more: Partial<BlocksQuestion> = {}): BlocksQuestion =>
    ({ task, size, at, n: at.r * at.c, ask: ASKS[task](at), key: `${task}:${at.r}-${at.c}`, ...more });
  switch (task) {
    case 'find':
    case 'build': return done({ r: pick(nums), c: pick(nums) });
    case 'gap': {
      const a = pick(step.tables!);
      const b = pick(step.sparse ? step.tables! : nums);
      const at = Math.random() < 0.5 ? { r: a, c: b } : { r: b, c: a };
      return done(at, { options: factChoices(at.r, at.c), sparse: step.sparse, key: `gap:${factKey(a, b)}` });
    }
    case 'twin': {
      const [r, c] = shuffle(nums);
      return done({ r, c }, { key: `twin:${factKey(r, c)}` });
    }
    case 'square': {
      const k = pick(nums);
      return done({ r: k, c: k },
        { options: [k * k, ...shuffle(besideSquare(k * k)).slice(0, 3)].sort((a, b) => a - b) });
    }
    case 'make': {
      const n = pick(TO_MAKE);
      return done(pick(waysToMake(n)), { key: `make:${n}` });
    }
  }
}

/** the next question, and not one of the last few */
export function blocksQuestion(step: BlocksStep, recent: readonly string[] = []): BlocksQuestion {
  let q = make(step);
  for (let i = 0; i < 40 && recent.includes(q.key); i += 1) q = make(step);
  return q;
}

/** does the table show this square's number while the question is up? */
export function showsNumber(q: BlocksQuestion, s: Square): boolean {
  if (q.task === 'build' || q.task === 'make') return false;
  if (q.task !== 'gap') return true;
  return !sameSquare(s, q.at) && (!q.sparse || HELPERS.includes(s.r) || HELPERS.includes(s.c));
}

/** is the square he chose right? 4 × 3 is as good a place to find 3 × 4, the
    answer being the same; but 4 rows of 3 are not 3 rows of 4 */
export function rightSquare(q: BlocksQuestion, s: Square): boolean {
  switch (q.task) {
    case 'find': return sameSquare(s, q.at) || sameSquare(s, twinOf(q.at));
    case 'twin': return sameSquare(s, twinOf(q.at));
    case 'make': return s.r * s.c === q.n;
    default: return sameSquare(s, q.at);
  }
}

/** counting up a block a row at a time: 4, 8, 12 */
const countRows = (s: Square): string => range(1, s.r).map((k) => k * s.c).join(', ');

/** the square whose block is shown once it is answered: his own where it is
    right, as there can be more than one */
export function blockShown(q: BlocksQuestion, chosen: Square | null): Square {
  if (chosen && rightSquare(q, chosen)) return chosen;
  return q.task === 'twin' ? twinOf(q.at) : q.at;
}

/** the rows of that block in its two easier parts, 5 and 2 more; the second
    is 0 when it is counted straight up */
export function blockParts(q: BlocksQuestion): [number, number] {
  return q.task === 'gap' ? gapHelp(q).parts : [blockShown(q, null).r, 0];
}

const gapHelp = (q: BlocksQuestion): { text: string; parts: [number, number] } =>
  timesHelp({ a: q.at.r, b: q.at.c, op: '×', answer: q.n, table: q.at.c, lots: q.at.r, fact: factKey(q.at.r, q.at.c) }, 'rows');

/** the two-number blocks that make n, each once: 2 rows of 12, 3 rows of 8 */
const blocksOf = (n: number, not?: Square): Square[] =>
  waysToMake(n).filter((w) => w.r <= w.c && !(not && (sameSquare(w, not) || sameSquare(w, twinOf(not)))));

/** why, said after every answer: the working out is the lesson. `chosen` is
    the square he tapped, where the question was answered on the table */
export function blocksWhy(q: BlocksQuestion, chosen: Square | null = null): string {
  const { at, n } = q;
  const ok = !!chosen && rightSquare(q, chosen);
  switch (q.task) {
    case 'find': {
      if (ok && !sameSquare(chosen, at)) return `${sumOf(chosen)}, and ${at.r} × ${at.c} is the same.`;
      const meet = `Row ${at.r} and column ${at.c} meet at ${n}. ${sumOf(at)}.`;
      return ok || !chosen ? meet : `That is ${chosen.r} × ${chosen.c}. ${meet}`;
    }
    case 'build': {
      const built = `${rowsOf(at)}: ${countRows(at)}. ${sumOf(at)}.`;
      if (ok || !chosen) return built;
      return sameSquare(chosen, twinOf(at))
        ? `That is ${rowsOf(chosen)}. It has ${n} too, turned on its side. ${built}`
        : `That is ${rowsOf(chosen)}. ${built}`;
    }
    case 'gap': return gapHelp(q).text;
    case 'twin': {
      const twin = twinOf(at);
      const why = `${sumOf(twin)} too. Turn ${rowsOf(at)} on its side and it is ${rowsOf(twin)}.`;
      return ok || !chosen ? why : `That is ${chosen.r} × ${chosen.c}. ${why}`;
    }
    case 'square': return `${n} is a square number. ${rowsOf(at)} make a square.`;
    case 'make': {
      if (ok) return `${rowsOf(chosen)} is ${n}. You can also build ${list(blocksOf(n, chosen).map(rowsOf), 'or')}.`;
      const ways = list(blocksOf(n).map(rowsOf), 'or');
      return chosen ? `${rowsOf(chosen)} is ${chosen.r * chosen.c}. ${n} is ${ways}.` : `${n} is ${ways}.`;
    }
  }
}

/** the squares a step can ask about */
function askedAbout(step: BlocksStep): Square[] {
  const nums = range(2, step.size);
  const all = nums.flatMap((r) => nums.map((c) => ({ r, c })));
  const inTables = (n: number): boolean => !!step.tables?.includes(n);
  switch (step.task) {
    case 'gap': return all.filter((s) => (step.sparse ? inTables(s.r) && inTables(s.c) : inTables(s.r) || inTables(s.c)));
    case 'twin': return all.filter((s) => s.r !== s.c);
    case 'square': return all.filter((s) => s.r === s.c);
    case 'make': return TO_MAKE.flatMap((n) => waysToMake(n));
    default: return all;
  }
}

/**
 * Everything the game says, for the recordings: looking round the table, and
 * every question with why it is so. A wrong square is said first ("That is 3
 * times 7."), then the same why, so each of those is here with two questions
 * (it is right for one of them) and not with all of them: it is recorded a
 * sentence at a time.
 */
export function blocksLines(): string[] {
  const nums = range(1, TIMES_TOP);
  const out = new Set([
    ...nums.flatMap((r) => nums.map((c) => squareSaid({ r, c }))),
    ...nums.map((n) => lineSaid({ way: 'row', n })), lineSaid({ way: 'squares' }),
  ]);
  for (const step of BLOCKS_STEPS) {
    const asked = askedAbout(step).map((at): BlocksQuestion =>
      ({ task: step.task, size: step.size, at, n: at.r * at.c, ask: ASKS[step.task](at), key: '' }));
    for (const q of asked) {
      out.add(spokenSum(q.ask)).add(spokenSum(blocksWhy(q)));
      if (step.task === 'gap' || step.task === 'square') { out.add(`Yes! ${spokenSum(blocksWhy(q))}`); continue; }
      const squares = range(1, step.size).flatMap((r) => range(1, step.size).map((c) => ({ r, c })));
      const every = q === asked[0] || q === asked[asked.length - 1];
      for (const s of squares) {
        const right = rightSquare(q, s);
        if (right || every || sameSquare(s, twinOf(q.at))) out.add(spokenSum(`${right ? 'Yes! ' : ''}${blocksWhy(q, s)}`));
      }
    }
  }
  return [...out];
}
