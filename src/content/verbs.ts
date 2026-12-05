/* Match Report: the doing words that break the -ed rule.
 *
 * A reporter writes up yesterday's match, and he gets the doing words
 * right. Kick follows the rule and becomes kicked (Word Parts teaches the
 * rule); run breaks it and becomes ran, hit stays hit. The rule-breakers
 * come in families that change the same way (sing, sang; ring, rang), so
 * they are learnt as patterns, not one by one.
 *
 * The wrong answers include the mistake a six-year-old really makes, the
 * rule put on a word that breaks it (runned, goed), crossed out with the
 * reason, never one that is a real word (seed, ringed). Every word he reads
 * is one he can read at his level: PAST_TENSES in words.ts gives each pair
 * its level, and the content test checks it against the spellings.
 *
 * NSW English K–10, Stage 1: verbs, and tense in what he writes (Creating
 * written texts, Spelling). */

import type { Step } from './maths';
import type { Span } from './spans';
import { MATCH_REPORT_SENTENCES, PAST_TENSES, PAST_TENSE_REAL_TRAPS } from './words';
import { PART_WORDS, readableAt, withEnding } from './word-parts';

export type Task = 'pick' | 'sort' | 'pairs' | 'family' | 'fix' | 'write';
export interface VerbStep extends Step { task: Task }

export const VERB_STEPS: VerbStep[] = [
  { name: 'Today and yesterday', task: 'pick' },
  { name: 'Follow or break the rule', task: 'sort' },
  { name: 'Pairs', task: 'pairs' },
  { name: 'Families', task: 'family' },
  { name: 'Fix the report', task: 'fix' },
  { name: 'Write it', task: 'write' },
];

export const CHEER = 'What a match report!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the words ───────────────────────────────────────────────────────── */

export type Family = 'i to a' | 'i to u' | 'no change' | 'ee to e' | 'i to o' | 'to ew' | 'own';

/** a doing word and what it becomes for yesterday, and the level both can be read at */
export interface Pair { present: string; past: string; level: number; family: Family | null }

export const BREAKERS: Pair[] = PAST_TENSES.flatMap((line) => {
  const m = /^([a-z ]+): (.+)$/.exec(line);
  if (!m) throw new Error(`Match Report: "${line}" should be like "i to a: sit sat @1 | …"`);
  const family = m[1] as Family;
  return m[2].split('|').map((raw) => {
    const w = /^\s*([a-z]+) ([a-z]+) @(\d+)\s*$/.exec(raw);
    if (!w) throw new Error(`Match Report: "${raw}" should be like "sit sat @1"`);
    return { present: w[1], past: w[2], level: Number(w[3]), family: family === 'own' ? null : family };
  });
});

/** the ones that follow the rule: Word Parts' doing words, with -ed on by its spelling rules */
export const FOLLOWERS: Pair[] = PART_WORDS.filter((w) => w.kind === 'doing')
  .map((w) => ({ present: w.base, past: withEnding(w.base, 'ed'), level: w.level, family: null }));

/** the -ed rule put on a word that breaks it: the mistake a child makes. A
    word ending in ee takes just d, as agree takes agreed (Word Parts has
    none, so its rules leave it out) */
export const ruled = (p: Pair): string => (p.present.endsWith('ee') ? `${p.present}d` : withEnding(p.present, 'ed'));

/** the ones the rule makes into a real word (seed, ringed): never offered as
    a mistake, since they are not one */
const REAL = new Set(PAST_TENSE_REAL_TRAPS);

/** the mistake for this word, or null where the rule makes a real word */
export function trapOf(p: Pair): string | null {
  const t = ruled(p);
  return REAL.has(t) || t === p.past ? null : t;
}

/** the families with enough in them to ask which changes the same way */
export const FAMILIES: Family[] = (['i to a', 'i to u', 'no change', 'ee to e', 'i to o', 'to ew'] as Family[])
  .filter((f) => BREAKERS.filter((p) => p.family === f).length >= 3);

/** the level at which a family has two he can read, an example and an answer */
const familyLevel = (f: Family): number =>
  BREAKERS.filter((p) => p.family === f).map((p) => p.level).sort((a, b) => a - b)[1];

/** the families for his level, or the easiest if none is yet */
export function familiesUpTo(level: number): Family[] {
  const mine = FAMILIES.filter((f) => familyLevel(f) <= level);
  const easiest = Math.min(...FAMILIES.map(familyLevel));
  return mine.length ? mine : FAMILIES.filter((f) => familyLevel(f) === easiest);
}

/** what each family does, for the reason */
export const FAMILY_SAYS: Record<Exclude<Family, 'own'>, string> = {
  'i to a': 'the i changes to a.',
  'i to u': 'the i changes to u.',
  'no change': 'it does not change at all.',
  'ee to e': 'the ee changes to e.',
  'i to o': 'the i changes to o.',
  'to ew': 'the end changes to ew.',
};

/** the letters that change, in each word: sing, sang marks the i and the a;
    go, went marks all of both; cut, cut marks nothing */
export function changed(p: Pair): [Span[], Span[]] {
  const [a, b] = [p.present, p.past];
  if (a === b) return [[], []];
  let front = 0;
  while (front < Math.min(a.length, b.length) && a[front] === b[front]) front += 1;
  let back = 0;
  while (back < Math.min(a.length, b.length) - front && a.at(-1 - back) === b.at(-1 - back)) back += 1;
  const span = (w: string): Span[] => (w.length - front - back > 0 ? [{ at: front, len: w.length - front - back }] : []);
  return [span(a), span(b)];
}

/** the words for his level: those he can read at it, or the easiest few if
    there are not enough yet (`fewest`) */
export function upTo<T extends { level: number }>(list: readonly T[], level: number, fewest = 6): T[] {
  const mine = list.filter((p) => p.level <= level);
  return mine.length >= fewest ? mine : [...list].sort((a, b) => a.level - b.level).slice(0, fewest);
}

/* ── the report's sentences ──────────────────────────────────────────── */

export interface Report {
  /** the words, the verb among them, written right */
  words: string[];
  /** which word is the verb */
  at: number;
  pair: Pair;
  end: string;
  level: number;
}

const byPast = new Map(BREAKERS.map((p) => [p.past, p]));

export const REPORTS: Report[] = MATCH_REPORT_SENTENCES.map((raw) => {
  const end = raw.at(-1)!;
  const words = raw.slice(0, -1).split(' ');
  const at = words.findIndex((w) => /^\{[a-z]+\}$/.test(w));
  if (at < 0) throw new Error(`Match Report: "${raw}" needs its verb in braces`);
  const past = words[at].slice(1, -1);
  const pair = byPast.get(past);
  if (!pair) throw new Error(`Match Report: "${past}" in "${raw}" is not in PAST_TENSES`);
  words[at] = past;
  /* read at the level of its hardest word; one he never meets fails the
     content test, rather than be offered at a level */
  const level = Math.max(pair.level, ...words.filter((_, i) => i !== at).map((w) => readableAt(w) ?? 99));
  return { words, at, pair, end, level };
});
export const sentence = (r: Report, word = r.words[r.at]): string =>
  `${r.words.map((w, i) => (i === r.at ? word : w)).join(' ')}${r.end}`;

/* ── what is said ────────────────────────────────────────────────────── */

export const ASK = {
  pick: (p: Pair): string => `Today I ${p.present}. Yesterday I…`,
  sort: 'Does it follow the rule, or break it?',
  pairs: 'Find the pairs: a word, and what it is for yesterday.',
  family: 'Which one changes the same way?',
  fix: 'One word in the match report is wrong. Tap it.',
  write: 'Spell it.',
};
/** a pair said: "Sing, sang." */
export const pairSaid = (p: Pair): string => `${cap(p.present)}, ${p.past}.`;
export const WHY = {
  breaks: (p: Pair): string => (p.present === p.past
    ? `${cap(p.present)} is a rule-breaker: it does not change. Yesterday I ${p.past}.`
    : `${cap(p.present)} is a rule-breaker: yesterday I ${p.past}.`),
  follows: (p: Pair): string => `${cap(p.present)} follows the rule: yesterday I ${p.past}.`,
  family: (p: Pair): string => `${cap(p.present)}, ${p.past}: ${FAMILY_SAYS[p.family as Exclude<Family, 'own'>]}`,
  fix: (r: Report): string => `It should be ${r.pair.past}. ${sentence(r)}`,
  pairs: 'Every pair found!',
  pairsSlow: 'Every pair found. Look again at the ones you missed.',
};
export const SAYS = { yes: 'Yes!', again: 'Not quite. Try again.' };

/* ── questions ───────────────────────────────────────────────────────── */

export interface VerbQuestion {
  task: Task;
  /** what is said, in recorded pieces */
  said: string[];
  /** what is shown as the question */
  ask: string;
  /** the word, or the pair, shown big */
  shown?: string;
  /** the pair it is about (the answer's, in Families), and in Families the
      one shown as the example */
  pair?: Pair;
  example?: Pair;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
  /** pairs: the pairs on the board */
  board?: Pair[];
  /** fix: the report, with the wrong word in it */
  report?: { words: string[]; wrongAt: number; end: string };
  /** write: the word to spell, and the letters to spell it from */
  spell?: { word: string; tiles: string[] };
}

/** the choices for yesterday: the right word, the rule put on it, and today's */
const choicesFor = (p: Pair): string[] => [...new Set([p.past, trapOf(p), p.present].filter((x): x is string => !!x))];

export function verbQuestion(task: Task, level: number, r: Rand = Math.random): VerbQuestion {
  if (task === 'pick') {
    const p = pickOf(upTo(BREAKERS.filter((x) => choicesFor(x).length >= 2), level), r);
    const options = shuffle(choicesFor(p), r);
    return {
      task, said: [ASK.pick(p)], ask: ASK.pick(p), shown: p.present, pair: p,
      options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: p.past, why: WHY.breaks(p),
    };
  }
  if (task === 'sort') {
    const breaks = r() < 0.5;
    const p = pickOf(upTo(breaks ? BREAKERS : FOLLOWERS, level), r);
    return {
      task, said: [p.present, ASK.sort], ask: ASK.sort, shown: p.present, pair: p,
      options: ['follows', 'breaks'], labels: { follows: '🟢 Adds -ed', breaks: '🔴 Rule-breaker' },
      answer: breaks ? 'breaks' : 'follows', why: breaks ? WHY.breaks(p) : WHY.follows(p),
    };
  }
  if (task === 'pairs') {
    /* three pairs whose six words are all different, none that stays the same */
    const pool = shuffle(upTo(BREAKERS.filter((x) => x.present !== x.past), level), r);
    const board: Pair[] = [];
    for (const p of pool) {
      if (board.length === 3) break;
      const seen = board.flatMap((b) => [b.present, b.past]);
      if (!seen.includes(p.present) && !seen.includes(p.past)) board.push(p);
    }
    return { task, said: [ASK.pairs], ask: ASK.pairs, options: [], labels: {}, answer: board.map((b) => `${b.present}-${b.past}`).join(' '), why: WHY.pairs, board };
  }
  if (task === 'family') {
    const family = pickOf(familiesUpTo(level), r);
    const members = shuffle(upTo(BREAKERS.filter((p) => p.family === family), level, 2), r);
    const [example, right] = members;
    /* one from another family, and one that follows the rule */
    const other = pickOf(upTo(BREAKERS.filter((p) => p.family && p.family !== family), level, 4), r);
    const follower = pickOf(upTo(FOLLOWERS, level), r);
    const opts = shuffle([right, other, follower], r);
    const key = (p: Pair): string => `${p.present} → ${p.past}`;
    return {
      task, said: [pairSaid(example), ASK.family], ask: ASK.family, shown: key(example), pair: right, example,
      options: opts.map(key), labels: Object.fromEntries(opts.map((p) => [key(p), key(p)])), answer: key(right), why: WHY.family(right),
    };
  }
  if (task === 'fix') {
    const rep = pickOf(upTo(REPORTS.filter((x) => trapOf(x.pair)), level, 4), r);
    const words = rep.words.map((w, i) => (i === rep.at ? trapOf(rep.pair)! : w));
    return {
      task, said: [ASK.fix], ask: ASK.fix, options: words.map((_, i) => String(i)), labels: Object.fromEntries(words.map((w, i) => [String(i), w])),
      answer: String(rep.at), why: WHY.fix(rep), report: { words, wrongAt: rep.at, end: rep.end }, pair: rep.pair,
    };
  }
  /* write: the word for yesterday from letters, with the letters of the
     mistake among them: runned's u, e and d for ran, and for fed, whose
     mistake feeded has no letter fed has not, a second e and d */
  const p = pickOf(upTo(BREAKERS.filter((x) => x.present !== x.past), level), r);
  const trap = trapOf(p) ?? `${p.present}ed`;
  const spare = [...trap];
  for (const ch of p.past) { const i = spare.indexOf(ch); if (i >= 0) spare.splice(i, 1); }
  const extra = [...new Set([...spare.filter((ch) => !p.past.includes(ch)), ...spare])].slice(0, 3);
  return {
    task, said: [ASK.pick(p), ASK.write], ask: `${ASK.pick(p)} ${ASK.write}`, shown: p.present, pair: p, options: [], labels: {},
    answer: p.past, why: WHY.breaks(p), spell: { word: p.past, tiles: shuffle([...p.past, ...extra], r) },
  };
}

/* ── the words, for recording ────────────────────────────────────────── */

export function verbLines(): string[] {
  const out: string[] = [CHEER, SAYS.yes, SAYS.again, ASK.sort, ASK.pairs, ASK.family, ASK.fix, ASK.write, WHY.pairs, WHY.pairsSlow];
  for (const p of BREAKERS) {
    out.push(ASK.pick(p), WHY.breaks(p), p.present, pairSaid(p));
    if (p.family) out.push(WHY.family(p));
  }
  for (const p of FOLLOWERS) out.push(WHY.follows(p), p.present);
  for (const rep of REPORTS) out.push(WHY.fix(rep));
  return [...new Set(out)];
}
