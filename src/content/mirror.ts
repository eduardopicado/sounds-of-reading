/* Mirror Kit: symmetry, in paint (NSW Mathematics K–2 and Creative Arts:
 * "recognise and create symmetrical patterns and pictures").
 *
 * A picture on a grid with a mirror line down the middle: one half painted,
 * he paints the other half to match, square by square. First small pictures,
 * then bigger ones; which of three is the same on both sides; two colours;
 * the one square on the right that does not match; and the mirror lying
 * down, the top half given and the bottom to paint.
 *
 * Only blue and yellow, which stay apart for a child who cannot tell red
 * from green, on white. A picture is rows of '.' (white), 'b' (blue) and 'y'
 * (yellow), checked by the unit tests to match itself in its mirror. */

import type { Step } from './maths';

type Rand = () => number;

const pickOf = <T>(items: readonly T[], r: Rand): T => items[Math.floor(r() * items.length)];
const shuffled = <T>(items: readonly T[], r: Rand): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export type Task = 'small' | 'half' | 'which' | 'colours' | 'bug' | 'sideways';
export interface MirrorStep extends Step { task: Task }

export const MIRROR_STEPS: MirrorStep[] = [
  { name: 'Small pictures', task: 'small' },
  { name: 'Paint the other half', task: 'half' },
  { name: 'Which is the same on both sides?', task: 'which' },
  { name: 'Two colours', task: 'colours' },
  { name: 'Find the square that does not match', task: 'bug' },
  { name: 'The mirror lying down', task: 'sideways' },
];

export const CHEER = 'Mirror magic!';

export type Paint = '.' | 'b' | 'y';
export const PAINTS: Paint[] = ['.', 'b', 'y'];
export const PAINT_NAME: Record<Paint, string> = { '.': 'white', b: 'blue', y: 'yellow' };

export interface Picture {
  /** as said: "a heart" */
  name: string;
  rows: string[];
}

/* 4 squares wide: two each side of the line */
export const SMALL: Picture[] = [
  { name: 'a smiley face', rows: ['b..b', '....', 'b..b', '.bb.'] },
  { name: 'a cup', rows: ['b..b', 'b..b', 'bbbb', '.bb.'] },
  { name: 'the letter T', rows: ['bbbb', '.bb.', '.bb.', '.bb.'] },
  { name: 'a box', rows: ['bbbb', 'b..b', 'b..b', 'bbbb'] },
  { name: 'an arrow', rows: ['.bb.', 'bbbb', '.bb.', '.bb.'] },
  { name: 'a bridge', rows: ['bbbb', 'bbbb', 'b..b', 'b..b'] },
];

/* 6 squares wide: three each side */
export const BIG: Picture[] = [
  { name: 'a football shirt', rows: ['bb..bb', 'bbbbbb', '.bbbb.', '.bbbb.', '.bbbb.'] },
  { name: 'a heart', rows: ['bb..bb', 'bbbbbb', 'bbbbbb', '.bbbb.', '..bb..'] },
  { name: 'a house', rows: ['..bb..', '.bbbb.', 'bbbbbb', 'bb..bb', 'bb..bb'] },
  { name: 'a butterfly', rows: ['b....b', 'bb..bb', 'bbbbbb', 'bb..bb', 'b....b'] },
  { name: 'a rocket', rows: ['..bb..', '.bbbb.', '.bbbb.', '.bbbb.', 'b.bb.b'] },
  { name: 'a trophy', rows: ['bbbbbb', '.bbbb.', '..bb..', '..bb..', '.bbbb.'] },
  { name: 'a goal', rows: ['bbbbbb', 'b....b', 'b....b', 'b....b', 'b....b'] },
  { name: 'a tree', rows: ['..bb..', '.bbbb.', 'bbbbbb', '..bb..', '..bb..'] },
];

/* two colours */
export const KITS: Picture[] = [
  { name: 'a shirt with a yellow band', rows: ['bb..bb', 'bbbbbb', 'yyyyyy', '.bbbb.', '.bbbb.'] },
  { name: 'a shirt with yellow stripes', rows: ['yb..by', 'ybyyby', '.byyb.', '.byyb.', '.byyb.'] },
  { name: 'a crest', rows: ['.yyyy.', 'ybbbby', 'ybyyby', '.ybby.', '..yy..'] },
  { name: 'a flower', rows: ['.y..y.', 'yybbyy', '.ybby.', '..bb..', '..bb..'] },
  { name: 'a rocket', rows: ['..yy..', '.bbbb.', '.byyb.', '.bbbb.', 'y.bb.y'] },
  { name: 'a shirt with a yellow collar', rows: ['bbyybb', 'bbbbbb', '.bbbb.', '.byyb.', '.bbbb.'] },
];

export const ASK: Record<Task, string> = {
  small: 'Paint the other half, like a mirror.',
  half: 'Paint the other half, like a mirror.',
  which: 'Which one is the same on both sides of the mirror?',
  colours: 'Paint the other half, like a mirror. Tap a square again to change its colour.',
  bug: 'One square on the right does not match. Tap it.',
  sideways: 'The mirror is lying down. Paint the bottom half to match the top.',
};

export const SAYS = {
  fix: 'Not yet: a square that does not match is marked. Fix it, then tap Done.',
  which: 'That one is the same on both sides of the mirror.',
  bug: 'That square does not match the one across the mirror.',
  sideways: 'The top and the bottom match, like a mirror.',
};

export const madeWhy = (name: string): string => `It is ${name}, the same on both sides.`;

/** the picture seen in a mirror down the middle */
export const flipped = (rows: readonly string[]): string[] => rows.map((r) => [...r].reverse().join(''));
/** the same on both sides of a line down the middle? */
export const matchesDown = (rows: readonly string[]): boolean => flipped(rows).every((r, i) => r === rows[i]);
/** the same above and below a line across the middle? */
export const matchesAcross = (rows: readonly string[]): boolean => rows.every((r, i) => r === rows[rows.length - 1 - i]);
/** turned on its side, so a mirror down the middle becomes one across it */
export const onItsSide = (rows: readonly string[]): string[] =>
  Array.from({ length: rows[0].length }, (_, c) => rows.map((r) => r[c]).join(''));

/** the next paint in a tap: white, blue, then yellow where there is yellow */
export const nextPaint = (p: Paint, colours: boolean): Paint =>
  p === '.' ? 'b' : p === 'b' && colours ? 'y' : '.';

export interface MirrorQuestion {
  task: Task;
  ask: string;
  why: string;
  /** the picture to make, or the one the bug is in */
  picture: Picture;
  /** where the line is: down the middle, or across it */
  axis: 'down' | 'across';
  /** can a square be yellow? */
  colours: boolean;
  /** "which": the pictures to choose from, by key, and the right one */
  options: string[];
  pictures: Record<string, string[]>;
  labels: Record<string, string>;
  answer: string;
  /** "bug": the picture as painted, and the square that does not match */
  painted?: string[];
  bug?: { r: number; c: number };
}

/** the picture with one square on the right changed to another paint */
function withBug(rows: readonly string[], row: number, c: number, colours: boolean, r: Rand): string[] {
  const now = rows[row][c] as Paint;
  const other = colours ? pickOf(PAINTS.filter((p) => p !== now), r) : now === '.' ? 'b' : '.';
  return rows.map((line, i) => (i === row ? line.slice(0, c) + other + line.slice(c + 1) : line));
}

export function mirrorQuestion(task: Task, r: Rand = Math.random): MirrorQuestion {
  const blank = { options: [], pictures: {}, labels: {} };
  if (task === 'small' || task === 'half' || task === 'colours') {
    const picture = pickOf(task === 'small' ? SMALL : task === 'half' ? BIG : KITS, r);
    return { task, ask: ASK[task], why: madeWhy(picture.name), picture, axis: 'down', colours: task === 'colours', ...blank, answer: picture.name };
  }
  if (task === 'sideways') {
    const from = pickOf(BIG, r);
    const picture = { name: from.name, rows: onItsSide(from.rows) };
    return { task, ask: ASK.sideways, why: SAYS.sideways, picture, axis: 'across', colours: false, ...blank, answer: picture.name };
  }
  if (task === 'which') {
    const [right, a, b] = shuffled(BIG, r).slice(0, 3);
    /* the other two each with one square changed on one side, so they no
       longer match; never one that happens to match again */
    const spoil = (p: Picture): string[] => {
      const row = Math.floor(r() * p.rows.length);
      const col = Math.floor(r() * p.rows[0].length);
      return withBug(p.rows, row, col, false, r);
    };
    const pictures: Record<string, string[]> = { right: right.rows, a: spoil(a), b: spoil(b) };
    const options = shuffled(['right', 'a', 'b'], r);
    const labels: Record<string, string> = { right: right.name, a: a.name, b: b.name };
    return { task, ask: ASK.which, why: SAYS.which, picture: right, axis: 'down', colours: false, options, pictures, labels, answer: 'right' };
  }
  /* bug: a two-colour picture, one square on the right not matching */
  const picture = pickOf(KITS, r);
  const half = picture.rows[0].length / 2;
  const row = Math.floor(r() * picture.rows.length);
  const col = half + Math.floor(r() * half);
  return {
    task, ask: ASK.bug, why: SAYS.bug, picture, axis: 'down', colours: true, ...blank,
    answer: `${row},${col}`, painted: withBug(picture.rows, row, col, true, r), bug: { r: row, c: col },
  };
}

/** every line Mirror Kit says, for the recordings */
export function mirrorLines(): string[] {
  const out = new Set<string>([...Object.values(ASK), ...Object.values(SAYS), CHEER]);
  for (const p of [...SMALL, ...BIG, ...KITS]) {
    out.add(madeWhy(p.name));
    out.add(`Yes! ${madeWhy(p.name)}`);
  }
  for (const line of [SAYS.which, SAYS.bug, SAYS.sideways]) out.add(`Yes! ${line}`);
  return [...out];
}
