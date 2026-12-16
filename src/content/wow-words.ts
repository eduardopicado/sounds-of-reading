/* Wow Words: a plain word swapped for one that says more.
 *
 * NSW English K–10, Stage 1, vocabulary: choosing words for what is
 * happening ("whispered" for a sleeping baby, "raced" for as fast as he
 * could). The sentences are WOW_SAID, WOW_WENT and WOW_DESCRIBE in
 * words.ts: the plain word in brackets, the better word, words that do not
 * fit what is happening, and what the better word means. Every word in a
 * sentence and every choice is one he can read (the content test).
 *
 * The last step turns it round: a sentence with its plain word in place,
 * and he finds the plain one, as he would reading his own writing back. */

import type { Step } from './maths';
import { WOW_DESCRIBE, WOW_SAID, WOW_WENT } from './words';

export type WowTask = 'said' | 'went' | 'describe' | 'spot';
export interface WowStep extends Step { task: WowTask }

export const WOW_STEPS: WowStep[] = [
  { name: 'Better than "said"', task: 'said' },
  { name: 'Better than "went"', task: 'went' },
  { name: 'Better describing words', task: 'describe' },
  { name: 'Spot the plain word', task: 'spot' },
];

export const CHEER = 'Wow words!';

export interface Wow {
  picture: string;
  /** the sentence's words before and after the plain word, as written */
  before: string;
  after: string;
  plain: string;
  /** the better word, and the words that do not fit */
  word: string;
  wrong: string[];
  /** what the better word means: "said very softly" */
  means: string;
  /** the sentence as he might write it, and with the better word */
  sentence: string;
  better: string;
  task: Exclude<WowTask, 'spot'>;
}

const parse = (task: Wow['task']) => (line: string): Wow => {
  const [picture, text, word, wrong, means] = line.split(' | ');
  const m = /^(.*)\[(\w+)\](.*)$/.exec(text)!;
  const [, before, plain, after] = m;
  return {
    picture, before, after, plain, word, wrong: wrong.split(' '), means, task,
    sentence: `${before}${plain}${after}`, better: `${before}${word}${after}`,
  };
};

export const WOWS: Record<Wow['task'], Wow[]> = {
  said: WOW_SAID.map(parse('said')),
  went: WOW_WENT.map(parse('went')),
  describe: WOW_DESCRIBE.map(parse('describe')),
};
export const ALL_WOWS: Wow[] = [...WOWS.said, ...WOWS.went, ...WOWS.describe];

/** the plain words: a sentence for spotting has exactly one of them (the
    content test) */
export const PLAIN = [...new Set(ALL_WOWS.map((w) => w.plain))];

/** a sentence's words as tapped, each with what is stuck to it: '"Goal!"',
    'Tom,' — and the word itself, for knowing which was tapped */
export function tokensOf(sentence: string): { text: string; word: string }[] {
  return sentence.split(' ').map((text) => ({ text, word: text.replace(/[^A-Za-z']/g, '').toLowerCase() }));
}

const cap = (w: string): string => w[0].toUpperCase() + w.slice(1);

export const ASK = {
  said: 'Which word is better than "said"?',
  went: 'Which word is better than "went"?',
  describe: (plain: string): string => `Which word is better than "${plain}"?`,
  spot: 'Which word is plain? Tap it.',
};

export const askOf = (w: Wow): string => (w.task === 'describe' ? ASK.describe(w.plain) : ASK[w.task]);
/** the better sentence, and what its word means */
export const whyOf = (w: Wow): string => `${w.better} "${cap(w.word)}" means ${w.means}.`;
/** found or not, the plain word and the sentence made better */
export const spotWhy = (w: Wow): string => `"${cap(w.plain)}" is the plain word. ${w.better}`;

export interface WowQuestion {
  task: WowTask;
  wow: Wow;
  ask: string;
  /** what is said: the sentence, then the question */
  said: string;
  options: string[];
  answer: string;
  why: string;
}

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

export function wowQuestion(task: WowTask, r: Rand = Math.random): WowQuestion {
  if (task === 'spot') {
    const wow = ALL_WOWS[int(r, ALL_WOWS.length)];
    return { task, wow, ask: ASK.spot, said: `${wow.sentence} ${ASK.spot}`, options: [], answer: wow.plain, why: spotWhy(wow) };
  }
  const list = WOWS[task];
  const wow = list[int(r, list.length)];
  const ask = askOf(wow);
  return { task, wow, ask, said: `${wow.sentence} ${ask}`, options: shuffle([wow.word, ...wow.wrong], r), answer: wow.word, why: whyOf(wow) };
}

/** every line the game says, for the recordings */
export function wowLines(): string[] {
  const out: string[] = [CHEER, ASK.said, ASK.went, ASK.spot];
  for (const w of ALL_WOWS) {
    out.push(w.sentence, askOf(w), `${w.sentence} ${askOf(w)}`, whyOf(w), `Yes! ${whyOf(w)}`);
    out.push(`${w.sentence} ${ASK.spot}`, spotWhy(w), `Yes! ${spotWhy(w)}`);
  }
  return [...new Set(out)];
}
