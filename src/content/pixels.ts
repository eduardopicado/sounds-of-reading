/* Pixel Code: a picture written as numbers, the way a computer keeps one.
 *
 * NSW Science and Technology K–6, Stage 1, digital technologies: data
 * represented as pictures and symbols, and following steps exactly. Each
 * row of a picture is a code, read left to right: "1 ⬜ 3 🟩 1 ⬜" is one
 * white square, three green, one white. Painting from the code, reading a
 * code to find its picture, writing a row's code, and finding the square
 * that does not match.
 *
 * Two colours only, white and green, so there is nothing to tell apart but
 * filled and empty: a child who cannot see colours can play. */

import type { Step } from './maths';

export type Task = 'row' | 'picture' | 'which' | 'code' | 'bug';
export interface PixelStep extends Step { task: Task }

export const PIXEL_STEPS: PixelStep[] = [
  { name: 'Paint a row', task: 'row' },
  { name: 'Paint a picture', task: 'picture' },
  { name: 'Which picture?', task: 'which' },
  { name: 'Which code?', task: 'code' },
  { name: 'Find the bug', task: 'bug' },
];

export const CHEER = 'Code cracked!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/* ── the pictures ────────────────────────────────────────────────────── */

export const SIZE = 5;
/** a picture: its name as said ("a heart"), and its rows, # for green */
export interface Picture { name: string; rows: string[] }
export const PICTURES: Picture[] = [
  { name: 'a heart', rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
  { name: 'a smiley face', rows: ['.#.#.', '.#.#.', '.....', '#...#', '.###.'] },
  { name: 'a house', rows: ['..#..', '.###.', '#####', '##.##', '##.##'] },
  { name: 'a tree', rows: ['..#..', '.###.', '#####', '..#..', '..#..'] },
  { name: 'a trophy', rows: ['#####', '#####', '.###.', '..#..', '.###.'] },
  { name: 'a football shirt', rows: ['##.##', '#####', '.###.', '.###.', '.###.'] },
  { name: 'a goal', rows: ['#####', '#...#', '#...#', '#...#', '#...#'] },
  { name: 'a ball', rows: ['.###.', '#...#', '#...#', '#...#', '.###.'] },
  { name: 'a plus sign', rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  { name: 'the letter T', rows: ['#####', '..#..', '..#..', '..#..', '..#..'] },
];

/** a run of one colour in a row's code: how many, and whether green */
export interface Run { n: number; green: boolean }

/** a row as its code: 1 white, 3 green, 1 white */
export function codeOf(row: string): Run[] {
  const out: Run[] = [];
  for (const ch of row) {
    const green = ch === '#';
    const last = out[out.length - 1];
    if (last && last.green === green) last.n += 1; else out.push({ n: 1, green });
  }
  return out;
}

/** a code back as its row */
export const rowOf = (code: readonly Run[]): string => code.map((r) => (r.green ? '#' : '.').repeat(r.n)).join('');

/** a code in words, as it is said */
export const codeWords = (code: readonly Run[]): string => code.map((r) => `${r.n} ${r.green ? 'green' : 'white'}`).join(', ');
/** a code as its key: 1w3g1w */
export const codeKey = (code: readonly Run[]): string => code.map((r) => `${r.n}${r.green ? 'g' : 'w'}`).join('');

/** codes near this one that make a different row of the same length: a
    run one longer and the next one shorter (to nothing, even), or every
    colour swapped */
export function nearCodes(code: readonly Run[]): Run[][] {
  const out: Run[][] = [];
  const add = (c: Run[]): void => {
    const row = rowOf(c);
    /* a run can go to nothing, joining its neighbours: .#.#. to ...#. */
    if (row.length !== SIZE || row === rowOf(code) || c.some((r) => r.n < 0)) return;
    if (out.some((o) => rowOf(o) === row)) return;
    out.push(codeOf(row));
  };
  for (let i = 0; i + 1 < code.length; i += 1) {
    add(code.map((r, j) => ({ ...r, n: j === i ? r.n + 1 : j === i + 1 ? r.n - 1 : r.n })));
    add(code.map((r, j) => ({ ...r, n: j === i ? r.n - 1 : j === i + 1 ? r.n + 1 : r.n })));
  }
  add(code.map((r) => ({ ...r, green: !r.green })));
  return out;
}

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  row: 'Paint the row from its code, then tap Done.',
  picture: 'Paint each row from its code. What will it be?',
  which: 'Which picture does the code make?',
  code: 'Which code is this row?',
  bug: 'One square does not match its code. Tap it.',
};
export const SAYS = {
  fix: 'Not quite. The squares that are wrong are marked: fix them, then tap Done.',
  row: 'Every square matches the code.',
  bug: (r: number, c: number): string => `Row ${r + 1}, square ${c + 1}, did not match its code.`,
};
export const madeWhy = (p: Picture): string => `It is ${p.name}!`;
export const codeWhy = (code: readonly Run[]): string => `The code is ${codeWords(code)}.`;

export interface PixelQuestion {
  task: Task;
  ask: string;
  /** the picture whose rows are painted or coded */
  picture: Picture;
  /** for a single row: which row of the picture */
  row?: number;
  /** "which picture": the pictures to choose from, by key */
  pictures?: Record<string, Picture>;
  /** "which code": the codes to choose from, by key */
  codes?: Record<string, Run[]>;
  /** "find the bug": the grid as painted, one square wrong, and which */
  painted?: string[];
  bug?: { r: number; c: number };
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const keyed = <T>(list: T[]): [string, T][] => list.map((x, i) => [String.fromCharCode(97 + i), x]);

export function pixelQuestion(task: Task, r: Rand = Math.random): PixelQuestion {
  const picture = pickOf(PICTURES, r);
  if (task === 'row' || task === 'code') {
    /* a row with something in it, not all one colour */
    const rows = picture.rows.map((_, i) => i).filter((i) => codeOf(picture.rows[i]).length > 1);
    const row = pickOf(rows, r);
    const code = codeOf(picture.rows[row]);
    if (task === 'row') {
      return { task, ask: ASK.row, picture, row, options: [], labels: {}, answer: picture.rows[row], why: SAYS.row };
    }
    const choices = keyed(shuffle([code, ...shuffle(nearCodes(code), r).slice(0, 2)], r));
    const answer = choices.find(([, c]) => codeKey(c) === codeKey(code))![0];
    return {
      task, ask: ASK.code, picture, row, codes: Object.fromEntries(choices), options: choices.map(([k]) => k),
      labels: Object.fromEntries(choices.map(([k, c]) => [k, codeWords(c)])), answer, why: codeWhy(code),
    };
  }
  if (task === 'which') {
    const choices = keyed(shuffle([picture, ...shuffle(PICTURES.filter((p) => p !== picture), r).slice(0, 2)], r));
    const answer = choices.find(([, p]) => p === picture)![0];
    return {
      task, ask: ASK.which, picture, pictures: Object.fromEntries(choices), options: choices.map(([k]) => k),
      labels: Object.fromEntries(choices.map(([k, p]) => [k, p.name])), answer, why: madeWhy(picture),
    };
  }
  if (task === 'bug') {
    const rr = int(r, SIZE);
    const cc = int(r, SIZE);
    const painted = picture.rows.map((row, i) => (i === rr
      ? row.split('').map((ch, j) => (j === cc ? (ch === '#' ? '.' : '#') : ch)).join('') : row));
    return { task, ask: ASK.bug, picture, painted, bug: { r: rr, c: cc }, options: [], labels: {}, answer: `${rr},${cc}`, why: SAYS.bug(rr, cc) };
  }
  return { task, ask: ASK.picture, picture, options: [], labels: {}, answer: picture.rows.join('/'), why: madeWhy(picture) };
}

/** the lines that are always the same, for the recordings */
export function pixelLines(): string[] {
  const out: string[] = [CHEER, ...Object.values(ASK), SAYS.fix, SAYS.row, `Yes! ${SAYS.row}`];
  for (const p of PICTURES) {
    out.push(madeWhy(p), `Yes! ${madeWhy(p)}`);
    for (const code of p.rows.map(codeOf).filter((c) => c.length > 1)) out.push(codeWhy(code), `Yes! ${codeWhy(code)}`);
  }
  for (let rr = 0; rr < SIZE; rr += 1) for (let cc = 0; cc < SIZE; cc += 1) out.push(SAYS.bug(rr, cc), `Yes! ${SAYS.bug(rr, cc)}`);
  return [...new Set(out)];
}
