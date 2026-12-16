/* Build a Sentence: writing a sentence, a word at a time.
 *
 * NSW English K–10, Stage 1, creating written texts: a sentence has its
 * words in order, a capital at the start and a mark at the end; joining
 * words (and, but, so, because) join two ideas; two sentences can be made
 * one. Then reading it back to see it makes sense: a word left out, or two
 * the wrong way round. The sentences are PUNCTUATION_SENTENCES,
 * JOIN_SENTENCES, TWO_SENTENCES, SENSE_MISSING and SENSE_SWAPS in words.ts,
 * every word one he can read.
 *
 * A sentence to build is said first and built from what he heard, so its
 * order is never a guess: "the frog sat on a log" could be "a frog sat on
 * the log" too, but only one of them was said. */

import type { Step } from './maths';
import { JOIN_SENTENCES, PUNCTUATION_NAMES, PUNCTUATION_SENTENCES, SENSE_MISSING, SENSE_SWAPS, TWO_SENTENCES } from './words';

export type Task = 'build' | 'build-long' | 'join' | 'two' | 'missing' | 'swap';
export interface SentenceStep extends Step { task: Task }

export const SENTENCE_STEPS: SentenceStep[] = [
  { name: 'Hear it, build it', task: 'build' },
  { name: 'Longer sentences', task: 'build-long' },
  { name: 'Joining words', task: 'join' },
  { name: 'Two into one', task: 'two' },
  /* after the others, so a step he has saved keeps its place */
  { name: 'A word is missing', task: 'missing' },
  { name: 'Two words swapped', task: 'swap' },
];

export const CHEER = 'What a writer!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
export const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/* ── building a sentence ─────────────────────────────────────────────── */

const NAMES = new Set(PUNCTUATION_NAMES);
/** a sentence's words, without its mark */
export const wordsOf = (sentence: string): string[] => sentence.replace(/[.?!]$/, '').split(/\s+/);
/** a word as its tile shows it: small letters, but a name and "I" keep their capital */
export const tileOf = (word: string): string => (NAMES.has(word) || word === 'I' ? word : word.toLowerCase());

/** short ones to start, longer ones after; never one of a word or two
    ("Help!"), which has no order to put right */
export const SHORT = PUNCTUATION_SENTENCES.filter((t) => wordsOf(t).length >= 3 && wordsOf(t).length <= 5);
export const LONG = PUNCTUATION_SENTENCES.filter((t) => wordsOf(t).length >= 6);

/* ── joining words ───────────────────────────────────────────────────── */

export type Joiner = 'and' | 'but' | 'so' | 'because';
export const JOINERS: Joiner[] = ['and', 'but', 'so', 'because'];
/** what each joining word does */
export const JOIN_WHY: Record<Joiner, string> = {
  and: '"And" adds one more thing.',
  but: '"But" tells you something different is coming.',
  so: '"So" tells you what happened next.',
  because: '"Because" tells you why.',
};

export interface Join { before: string; word: Joiner; after: string; wrong: Joiner[]; full: string }
export const JOINS: Join[] = JOIN_SENTENCES.map((line) => {
  const [text, wrong] = line.split(' | ');
  const m = /^(.*) \[(\w+)\] (.*)$/.exec(text)!;
  return { before: m[1], word: m[2] as Joiner, after: m[3], wrong: wrong.split(' ') as Joiner[], full: `${m[1]} ${m[2]} ${m[3]}` };
});

/* ── two sentences into one ──────────────────────────────────────────── */

export interface Two { first: string; second: string; joined: string }
export const TWOS: Two[] = TWO_SENTENCES.map((line) => {
  const [first, second, joined] = line.split(' | ');
  return { first, second, joined };
});

/** the joined sentence gone wrong: "and" left out, or put in the wrong place */
export function wrongJoins(joined: string): string[] {
  const words = wordsOf(joined);
  const mark = joined.slice(-1);
  const without = words.filter((w) => w !== 'and');
  const moved = [without[0], 'and', ...without.slice(1)];
  return [`${without.join(' ')}${mark}`, `${moved.join(' ')}${mark}`].filter((s) => s !== joined);
}

/* ── does it make sense? ─────────────────────────────────────────────── */

/** a sentence with a word left out: "We play the park." */
export interface Missing { before: string; word: string; after: string; wrong: string[]; full: string; shown: string }
export const MISSINGS: Missing[] = SENSE_MISSING.map((line) => {
  const [text, wrong] = line.split(' | ');
  const m = /^(.*?) ?\[(\w+)\] ?(.*)$/.exec(text)!;
  const [, before, word, after] = m;
  const join = (...parts: string[]): string => parts.filter(Boolean).join(' ').replace(/ ([.?!])$/, '$1');
  return { before, word, after, wrong: wrong.split(' '), full: join(before, word, after), shown: join(before, after) };
});

/** a sentence with two words the wrong way round: "The dog in is the mud." */
export interface Swap { words: string[]; at: number; full: string; shown: string }
export const SWAPS: Swap[] = SENSE_SWAPS.map((line) => {
  const mark = line.slice(-1);
  const plain = line.replace(/[{}]/g, '');
  const words = wordsOf(plain);
  const at = wordsOf(line.slice(0, line.indexOf('{'))).filter(Boolean).length;
  const muddled = [...words];
  [muddled[at], muddled[at + 1]] = [words[at + 1], words[at]];
  return { words: muddled, at, full: plain, shown: `${muddled.join(' ')}${mark}` };
});

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  build: 'Listen, then build the sentence.',
  join: 'Which joining word fits?',
  two: 'Which sentence makes them one?',
  again: 'Listen again.',
  missing: 'A word is missing. Which one?',
  swap: 'Two words are the wrong way round. Tap them.',
  swapAgain: 'Read it again. Which two are muddled?',
};
export const twoWhy = (t: Two): string => `${t.joined} "And" joins them, and the words that are the same are said once.`;
export const missingWhy = (m: Missing): string => `${m.full} The missing word was "${m.word}".`;
export const swapWhy = (s: Swap): string => `${s.full} Now it makes sense.`;

export interface SentenceQuestion {
  task: Task;
  ask: string;
  /** the sentence to build, and its tiles in a muddle */
  sentence?: string;
  tiles?: string[];
  join?: Join;
  two?: Two;
  missing?: Missing;
  swap?: Swap;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));

export function sentenceQuestion(task: Task, r: Rand = Math.random): SentenceQuestion {
  if (task === 'build' || task === 'build-long') {
    const sentence = pickOf(task === 'build' ? SHORT : LONG, r);
    const inOrder = wordsOf(sentence).map(tileOf);
    let tiles = shuffle(inOrder, r);
    /* never handed over already in order */
    for (let i = 0; i < 10 && tiles.join(' ') === inOrder.join(' '); i += 1) tiles = shuffle(inOrder, r);
    if (tiles.join(' ') === inOrder.join(' ')) tiles = [...inOrder].reverse();
    return { task, ask: ASK.build, sentence, tiles, options: [], labels: {}, answer: sentence, why: sentence };
  }
  if (task === 'join') {
    const join = pickOf(JOINS, r);
    const options = shuffle([join.word, ...join.wrong], r);
    return { task, ask: ASK.join, join, options, labels: same(options), answer: join.word, why: `${join.full} ${JOIN_WHY[join.word]}` };
  }
  if (task === 'missing') {
    const missing = pickOf(MISSINGS, r);
    const options = shuffle([missing.word, ...missing.wrong], r);
    return { task, ask: ASK.missing, missing, options, labels: same(options), answer: missing.word, why: missingWhy(missing) };
  }
  if (task === 'swap') {
    const swap = pickOf(SWAPS, r);
    const pair = `${swap.at} ${swap.at + 1}`;
    return { task, ask: ASK.swap, swap, options: [], labels: {}, answer: pair, why: swapWhy(swap) };
  }
  const two = pickOf(TWOS, r);
  const options = shuffle([two.joined, ...wrongJoins(two.joined)], r);
  return { task, ask: ASK.two, two, options, labels: same(options), answer: two.joined, why: twoWhy(two) };
}

/** the lines that are always the same, for the recordings */
export function sentenceLines(): string[] {
  const out: string[] = [CHEER, ...Object.values(ASK), ...PUNCTUATION_SENTENCES];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const s of PUNCTUATION_SENTENCES) out.push(`Yes! ${s}`, `${ASK.build} ${s}`, `${ASK.again} ${s}`);
  for (const j of JOINS) both(`${j.full} ${JOIN_WHY[j.word]}`);
  for (const t of TWOS) { out.push(`${t.first} ${t.second} ${ASK.two}`); both(twoWhy(t)); }
  for (const m of MISSINGS) { out.push(`${m.shown} ${ASK.missing}`); both(missingWhy(m)); }
  for (const s of SWAPS) { out.push(`${s.shown} ${ASK.swap}`); both(swapWhy(s)); }
  return [...new Set(out)];
}
