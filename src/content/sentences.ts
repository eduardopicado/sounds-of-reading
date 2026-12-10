/* Build a Sentence: writing a sentence, a word at a time.
 *
 * NSW English K–10, Stage 1, creating written texts: a sentence has its
 * words in order, a capital at the start and a mark at the end; joining
 * words (and, but, so, because) join two ideas; two sentences can be made
 * one. The sentences are PUNCTUATION_SENTENCES, JOIN_SENTENCES and
 * TWO_SENTENCES in words.ts, every word one he can read.
 *
 * A sentence to build is said first and built from what he heard, so its
 * order is never a guess: "the frog sat on a log" could be "a frog sat on
 * the log" too, but only one of them was said. */

import type { Step } from './maths';
import { JOIN_SENTENCES, PUNCTUATION_NAMES, PUNCTUATION_SENTENCES, TWO_SENTENCES } from './words';

export type Task = 'build' | 'build-long' | 'join' | 'two';
export interface SentenceStep extends Step { task: Task }

export const SENTENCE_STEPS: SentenceStep[] = [
  { name: 'Hear it, build it', task: 'build' },
  { name: 'Longer sentences', task: 'build-long' },
  { name: 'Joining words', task: 'join' },
  { name: 'Two into one', task: 'two' },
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

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  build: 'Listen, then build the sentence.',
  join: 'Which joining word fits?',
  two: 'Which sentence makes them one?',
  again: 'Listen again.',
};
export const twoWhy = (t: Two): string => `${t.joined} "And" joins them, and the words that are the same are said once.`;

export interface SentenceQuestion {
  task: Task;
  ask: string;
  /** the sentence to build, and its tiles in a muddle */
  sentence?: string;
  tiles?: string[];
  join?: Join;
  two?: Two;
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
  return [...new Set(out)];
}
