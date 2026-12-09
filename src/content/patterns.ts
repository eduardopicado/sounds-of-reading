/* Kit Patterns: repeating patterns of football shirts, then growing ones.
 *
 * NSW Mathematics K–10, Stage 1, and the Australian Curriculum's Year 1 and
 * Year 2 algebra: continue a repeating pattern and make one, find the part
 * that repeats, see the same pattern in different things (shirts, balls,
 * claps), then patterns that grow or shrink by the same amount each time,
 * and their rule.
 *
 * Every shirt has its own colour and its own look (plain, stripes, hoops,
 * sleeves, a band down the middle), so a pattern can be followed by the
 * look alone: about one boy in twelve cannot tell red from green.
 *
 * A pattern is a unit, written as letters (AAB: two the same, then a
 * different one), and the things that stand for its letters. Every row
 * shows the unit at least twice from its start, so what comes next is
 * never a guess; a row with a mistake in it shows it three times, so the
 * one that is wrong is the only one that is out of step. */

import type { Step } from './maths';

export type Task = 'next' | 'next2' | 'missing' | 'mistake' | 'unit' | 'same' | 'grow' | 'numbers' | 'rule';
export interface PatternStep extends Step { task: Task }

export const PATTERN_STEPS: PatternStep[] = [
  { name: 'What comes next?', task: 'next' },
  { name: 'Trickier patterns', task: 'next2' },
  { name: 'The missing shirt', task: 'missing' },
  { name: 'Spot the mistake', task: 'mistake' },
  { name: 'The part that repeats', task: 'unit' },
  { name: 'The same pattern', task: 'same' },
  { name: 'Growing patterns', task: 'grow' },
  { name: 'Shirt numbers', task: 'numbers' },
  { name: 'What is the rule?', task: 'rule' },
];

export const CHEER = 'Pattern spotter!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
export const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the things a pattern is made of ─────────────────────────────────── */

export type Look = 'plain' | 'stripes' | 'hoops' | 'sleeves' | 'band';
/** a shirt: its colour's name, its two colours, and its look */
export interface Shirt { id: string; name: string; colours: [string, string]; look: Look; says: string }
export const SHIRTS: Shirt[] = [
  { id: 'red', name: 'red', colours: ['#D7332B', '#FFFFFF'], look: 'plain', says: 'a plain red shirt' },
  { id: 'blue', name: 'blue', colours: ['#1F5FBF', '#FFFFFF'], look: 'stripes', says: 'a blue shirt with white stripes' },
  { id: 'yellow', name: 'yellow', colours: ['#F2C12E', '#1E6B3A'], look: 'hoops', says: 'a yellow shirt with green hoops' },
  { id: 'green', name: 'green', colours: ['#1E8A3A', '#FFFFFF'], look: 'sleeves', says: 'a green shirt with white sleeves' },
  { id: 'orange', name: 'orange', colours: ['#F08A24', '#1B2A5C'], look: 'band', says: 'an orange shirt with a navy band' },
];
export const shirt = (id: string): Shirt => {
  const s = SHIRTS.find((x) => x.id === id);
  if (!s) throw new Error(`no such shirt: ${id}`);
  return s;
};

/** the other things a pattern can be made of, for "the same pattern":
    balls, and the claps and stamps of Copy the Chant */
export const BALLS = ['⚽', '🏀', '🎾', '🏐'];
export const BODY = ['👏', '🦶'];
export const THING_NAMES: Record<string, string> = { '⚽': 'football', '🏀': 'basketball', '🎾': 'tennis ball', '🏐': 'volleyball', '👏': 'clap', '🦶': 'stamp' };

/* ── units ───────────────────────────────────────────────────────────── */

/** the units, each with how it goes in words */
export const UNITS: Record<string, string> = {
  AB: 'one, then another, over and over',
  AAB: 'two the same, then a different one',
  ABB: 'one, then two the same',
  ABC: 'three different ones, over and over',
  AABB: 'two of one, then two of another',
};
export const FIRST_UNITS = ['AB'];
export const HARDER_UNITS = ['AAB', 'ABB', 'ABC', 'AABB'];
/** the units that are one pattern started in a different place: red red
    blue, over and over, is also red blue red, and blue red red (ABB) */
export const KINDS: string[][] = [['AB'], ['AAB', 'ABB'], ['ABC'], ['AABB']];

/** a row's shape as letters, each new thing the next letter: red red blue → AAB */
export function shapeOf(row: readonly string[]): string {
  const seen: string[] = [];
  return row.map((x) => {
    if (!seen.includes(x)) seen.push(x);
    return String.fromCharCode(65 + seen.indexOf(x));
  }).join('');
}

/** the shortest part that, repeated from the start, makes the whole row */
export function unitOf(row: readonly string[]): string[] {
  for (let p = 1; p <= row.length; p += 1) {
    if (row.every((x, i) => x === row[i % p])) return row.slice(0, p);
  }
  return [...row];
}

/** `length` things, the unit over and over from its start */
export const repeat = (unit: readonly string[], length: number): string[] => Array.from({ length }, (_, i) => unit[i % unit.length]);

/** the unit's letters given things: AAB with red, blue → red red blue */
export const fill = (letters: string, things: readonly string[]): string[] => [...letters].map((l) => things[l.charCodeAt(0) - 65]);

/** is `part` the unit again, started somewhere else or said more than once? */
export function sameUnit(part: readonly string[], unit: readonly string[]): boolean {
  if (part.length % unit.length) return false;
  for (let shift = 0; shift < unit.length; shift += 1) {
    if (part.every((x, i) => x === unit[(i + shift) % unit.length])) return true;
  }
  return false;
}

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  next: 'What comes next?',
  missing: 'Which shirt is missing?',
  mistake: 'One shirt is wrong. Tap it.',
  unit: 'Which part repeats?',
  same: 'Which row has the same pattern?',
  grow: 'How many in the next one?',
  numberNext: 'What number comes next?',
  numberMissing: 'Which number is missing?',
  rule: 'What is the rule?',
};

export interface PatternQuestion {
  task: Task;
  ask: string;
  /** the row shown: shirt ids, with null where the answer goes */
  row?: (string | null)[];
  /** the shirts to choose from */
  shirts?: string[];
  /** "the part that repeats" and "the same pattern": rows to choose from, keyed by their option */
  rows?: Record<string, string[]>;
  /** a growing pattern: how many in each group shown */
  groups?: number[];
  /** shirt numbers, with null where the answer goes */
  numbers?: (number | null)[];
  options: string[];
  labels: Record<string, string>;
  answer: string;
  /** for the mistake: what the wrong shirt should have been */
  should?: string;
  why: string;
}

const names = (row: readonly string[]): string => row.map((x) => shirt(x).name).join(', ');
const sayRow = (row: readonly string[]): string => `${cap(names(row))}.`;

/** the shirts of a pattern, and one more to choose from that is not in it */
function choices(used: readonly string[], r: Rand): string[] {
  const other = pickOf(SHIRTS.filter((s) => !used.includes(s.id)), r).id;
  return shuffle([...new Set(used), other], r);
}
const shirtLabels = (ids: readonly string[]): Record<string, string> => Object.fromEntries(ids.map((id) => [id, cap(shirt(id).name)]));

function pattern(units: readonly string[], r: Rand): { letters: string; unit: string[] } {
  const letters = pickOf(units, r);
  const kinds = new Set(letters).size;
  const things = shuffle(SHIRTS.map((s) => s.id), r).slice(0, kinds);
  return { letters, unit: fill(letters, things) };
}

function nextQuestion(task: Task, units: readonly string[], r: Rand): PatternQuestion {
  const { letters, unit } = pattern(units, r);
  /* at least twice through, and a little more on the short ones */
  const shown = Math.max(2 * unit.length + int(r, unit.length), 5);
  const full = repeat(unit, shown + 1);
  const answer = full[shown];
  const options = choices(unit, r);
  return {
    task, ask: ASK.next, row: [...full.slice(0, shown), null], shirts: options, options, labels: shirtLabels(options), answer,
    why: `It goes ${names(unit)}: ${UNITS[letters]}. Next is ${shirt(answer).name}.`,
  };
}

function missingQuestion(r: Rand): PatternQuestion {
  const { letters, unit } = pattern([...FIRST_UNITS, ...HARDER_UNITS], r);
  const length = Math.max(2 * unit.length + 2, 6);
  const full = repeat(unit, length);
  /* not the first, so the pattern has started; not the last, which would be "what comes next" */
  const gap = 1 + int(r, length - 2);
  const options = choices(unit, r);
  return {
    task: 'missing', ask: ASK.missing, row: full.map((x, i) => (i === gap ? null : x)), shirts: options, options, labels: shirtLabels(options), answer: full[gap],
    why: `It goes ${names(unit)}: ${UNITS[letters]}. The missing one is ${shirt(full[gap]).name}.`,
  };
}

/** a row three times through its unit with one shirt changed: the only one
    out of step, since the others in its place in the unit agree */
function mistakeQuestion(r: Rand): PatternQuestion {
  const { letters, unit } = pattern([...FIRST_UNITS, ...HARDER_UNITS], r);
  const full = repeat(unit, 3 * unit.length);
  const at = int(r, full.length);
  /* most often a shirt from the pattern in the wrong place; sometimes one not in it at all */
  const others = SHIRTS.map((s) => s.id).filter((id) => id !== full[at]);
  const inPattern = others.filter((id) => unit.includes(id));
  const wrong = inPattern.length && r() < 0.7 ? pickOf(inPattern, r) : pickOf(others, r);
  const row = full.map((x, i) => (i === at ? wrong : x));
  return {
    task: 'mistake', ask: ASK.mistake, row, options: row.map((_, i) => String(i)), labels: Object.fromEntries(row.map((x, i) => [String(i), cap(shirt(x).name)])),
    answer: String(at), should: full[at], why: `It goes ${names(unit)}: ${UNITS[letters]}. That one should be ${shirt(full[at]).name}.`,
  };
}

/** parts that look like the unit but are not it: one too few, one too many,
    two swapped, never the unit started elsewhere or twice over */
export function notTheUnit(unit: readonly string[], r: Rand): string[][] {
  const out: string[][] = [];
  const add = (part: string[]): void => {
    if (part.length < 2 || sameUnit(part, unit) || out.some((o) => o.join() === part.join())) return;
    out.push(part);
  };
  add(unit.slice(0, -1));
  add([...unit, unit[unit.length - 1]]);
  add([...unit, unit[0]]);
  for (let i = 0; i + 1 < unit.length; i += 1) {
    const swapped = [...unit];
    [swapped[i], swapped[i + 1]] = [swapped[i + 1], swapped[i]];
    add(swapped);
  }
  return shuffle(out, r);
}

function unitQuestion(r: Rand): PatternQuestion {
  const { letters, unit } = pattern(HARDER_UNITS, r);
  const row = repeat(unit, 3 * unit.length);
  const wrong = notTheUnit(unit, r).slice(0, 2);
  const keyed: [string, string[]][] = shuffle([unit, ...wrong], r).map((part, i) => [String.fromCharCode(97 + i), part]);
  const answer = keyed.find(([, part]) => part === unit)![0];
  return {
    task: 'unit', ask: ASK.unit, row, rows: Object.fromEntries(keyed), options: keyed.map(([k]) => k),
    labels: Object.fromEntries(keyed.map(([k, part]) => [k, cap(names(part))])), answer,
    why: `${sayRow(unit)} ${cap(UNITS[letters])}.`,
  };
}

/** shirts in one pattern, and rows of balls or claps in three different
    ones: the row with the same shape is the answer */
function sameQuestion(r: Rand): PatternQuestion {
  const { letters, unit } = pattern([...FIRST_UNITS, ...HARDER_UNITS], r);
  const row = repeat(unit, 2 * unit.length + (unit.length === 2 ? 2 : 0));
  /* never two that are one pattern started in a different place: AAB and ABB */
  const others = shuffle(KINDS.filter((k) => !k.includes(letters)), r).slice(0, 2).map((k) => pickOf(k, r));
  const make = (l: string): string[] => {
    const kinds = new Set(l).size;
    const things = kinds <= 2 && r() < 0.4 ? shuffle(BODY, r) : shuffle(BALLS, r).slice(0, kinds);
    const u = fill(l, things);
    return repeat(u, Math.max(6, 2 * u.length));
  };
  const keyed: [string, string[]][] = shuffle([letters, ...others], r).map((l, i) => [String.fromCharCode(97 + i), make(l)]);
  const answer = keyed.find(([, part]) => shapeOf(unitOf(part)) === letters)![0];
  return {
    task: 'same', ask: ASK.same, row, rows: Object.fromEntries(keyed), options: keyed.map(([k]) => k),
    labels: Object.fromEntries(keyed.map(([k, part]) => [k, part.slice(0, 6).map((x) => THING_NAMES[x]).join(', ')])), answer,
    why: `Both go ${UNITS[letters]}.`,
  };
}

/** numbers around the answer, none below 0, the answer among them */
function numberChoices(answer: number, step: number, r: Rand): number[] {
  const near = [answer + 1, answer - 1, answer + step, answer - step, answer + 2 * step, answer + 10, answer - 10]
    .filter((n) => n >= 0 && n !== answer);
  return shuffle([answer, ...shuffle([...new Set(near)], r).slice(0, 2)], r);
}

/** how a number pattern goes, in words */
export const ruleWords = (step: number): string => (step > 0 ? `Add ${step} each time` : `Take away ${-step} each time`);

/** a growing pattern of balls: a few, then a few more each time */
function growQuestion(r: Rand): PatternQuestion {
  const first = 1 + int(r, 4);
  const step = 1 + int(r, 3);
  const groups = [first, first + step, first + 2 * step];
  const answer = first + 3 * step;
  const options = numberChoices(answer, step, r).map(String);
  return {
    task: 'grow', ask: ASK.grow, groups, options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: String(answer),
    why: `${groups.join(', ')}: ${step} more each time. ${answer - step} and ${step} more is ${answer}.`,
  };
}

/** the steps a number pattern goes up or down by, and how far */
export const STEPS = [1, 2, 3, 5, 10];

/** numbers on shirts, up or down by the same each time, from 0 to 100 */
export function numberRow(r: Rand, length = 5): { numbers: number[]; step: number } {
  const size = pickOf(STEPS, r);
  const up = r() < 0.6;
  const span = size * (length - 1);
  /* counting in 5s and 10s from a multiple, as a child does first; 1s, 2s and 3s from anywhere */
  const base = size >= 5 ? size : 1;
  const starts = Array.from({ length: 101 }, (_, n) => n).filter((n) => n % base === 0 && (up ? n + span <= 100 : n - span >= 0));
  const start = pickOf(starts, r);
  const step = up ? size : -size;
  return { numbers: Array.from({ length }, (_, i) => start + i * step), step };
}

function numbersQuestion(r: Rand): PatternQuestion {
  const { numbers, step } = numberRow(r);
  const gap = r() < 0.6 ? numbers.length - 1 : 1 + int(r, numbers.length - 2);
  const answer = numbers[gap];
  const options = numberChoices(answer, Math.abs(step), r).map(String);
  return {
    task: 'numbers', ask: gap === numbers.length - 1 ? ASK.numberNext : ASK.numberMissing, numbers: numbers.map((n, i) => (i === gap ? null : n)),
    options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: String(answer),
    why: `${ruleWords(step)}: ${numbers.join(', ')}.`,
  };
}

function ruleQuestion(r: Rand): PatternQuestion {
  const { numbers, step } = numberRow(r);
  const size = Math.abs(step);
  const other = pickOf(STEPS.filter((s) => s !== size), r);
  const options = shuffle([step, -step, step > 0 ? other : -other], r).map(String);
  return {
    task: 'rule', ask: ASK.rule, numbers, options, labels: Object.fromEntries(options.map((o) => [o, ruleWords(Number(o))])), answer: String(step),
    why: `${numbers.join(', ')}: ${ruleWords(step).toLowerCase()}.`,
  };
}

export function patternQuestion(task: Task, r: Rand = Math.random): PatternQuestion {
  if (task === 'next') return nextQuestion(task, FIRST_UNITS, r);
  if (task === 'next2') return nextQuestion(task, HARDER_UNITS, r);
  if (task === 'missing') return missingQuestion(r);
  if (task === 'mistake') return mistakeQuestion(r);
  if (task === 'unit') return unitQuestion(r);
  if (task === 'same') return sameQuestion(r);
  if (task === 'grow') return growQuestion(r);
  if (task === 'numbers') return numbersQuestion(r);
  return ruleQuestion(r);
}

/** the lines that are always the same, for the recordings */
export function patternLines(): string[] {
  const out: string[] = [CHEER, ...Object.values(ASK)];
  for (const words of Object.values(UNITS)) out.push(`Both go ${words}.`, `Yes! Both go ${words}.`);
  return [...new Set(out)];
}
