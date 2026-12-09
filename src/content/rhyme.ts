/* Rhyme Time: hearing that two words end the same.
 *
 * The rhyming sets are the word families in words.ts (cat, hat, mat), the
 * words he has in his reading lists; families that rhyme though spelt
 * differently (tail, whale; saw, more) are joined by RHYMES_ALIKE into one
 * group, so two words rhyme exactly when they are in one group. A word that
 * does not rhyme is always from another group, and where one shares its
 * first letter or its vowel with the word asked about, it is that one, so
 * he has to listen to the end and not the start. The content test checks
 * every group against the pronouncing dictionary with an Australian accent.
 *
 * NSW English K–10, Early Stage 1 and Stage 1: phonological awareness,
 * rhyme (recognise, produce, and the same rhyme spelt different ways). */

import { ALL_FAMILIES, buildWord, type FamilySpec } from './index';
import { RHYMES_ALIKE, RHYME_CHANTS, RHYME_LEFT_OUT, RHYME_TWINS } from './words';
import { levelOf, readableAt } from './word-parts';
import type { Step } from './maths';

export type Task = 'same' | 'pick' | 'odd' | 'chant' | 'make' | 'twins';
export interface RhymeStep extends Step { task: Task }

export const RHYME_STEPS: RhymeStep[] = [
  { name: 'Do they rhyme?', task: 'same' },
  { name: 'Which one rhymes?', task: 'pick' },
  { name: 'The odd one out', task: 'odd' },
  { name: 'Finish the chant', task: 'chant' },
  { name: 'Make a rhyme', task: 'make' },
  { name: 'Rhymes spelt differently', task: 'twins' },
];

export const CHEER = 'What a lot of rhymes!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the rhyming sets ────────────────────────────────────────────────── */

export interface RhymeWord {
  text: string;
  level: number;
  /** its family's spelling of the rhyme: at, ight */
  rime: string;
  /** the rhyming group: families that rhyme are one group */
  group: string;
}

const rimeFamilies = ALL_FAMILIES.filter((f) => f.kind === 'rime');

/** a family's group: its own spelling, or the families it rhymes with */
const groupOf = (f: FamilySpec): string => {
  const alike = RHYMES_ALIKE.map((line) => line.split(' ')).find((ids) => ids.includes(f.id));
  return alike ? [...alike].sort().join('+') : f.fixed;
};

/** every family word he has in his reading lists, once */
export const RHYME_WORDS: RhymeWord[] = (() => {
  const seen = new Map<string, RhymeWord>();
  for (const f of rimeFamilies) {
    for (const onset of f.real) {
      const text = buildWord(f, onset);
      const level = levelOf(text);
      if (level === undefined || seen.has(text) || RHYME_LEFT_OUT.includes(text)) continue;
      seen.set(text, { text, level, rime: f.fixed, group: groupOf(f) });
    }
  }
  return [...seen.values()];
})();

const byText = new Map(RHYME_WORDS.map((w) => [w.text, w]));
export const rhymeWord = (text: string): RhymeWord | undefined => byText.get(text);
export const rhymes = (a: string, b: string): boolean => {
  const x = byText.get(a);
  const y = byText.get(b);
  return !!x && !!y && x.group === y.group && a !== b;
};

/** the words for his level, or the easiest few if there are not enough yet */
export function upTo<T extends { level: number }>(list: readonly T[], level: number, fewest = 6): T[] {
  const mine = list.filter((p) => p.level <= level);
  return mine.length >= fewest ? mine : [...list].sort((a, b) => a.level - b.level).slice(0, fewest);
}

/** the groups with at least `n` words he can read at this level */
function groupsWith(n: number, level: number): string[] {
  const counts = new Map<string, number>();
  for (const w of RHYME_WORDS) if (w.level <= level) counts.set(w.group, (counts.get(w.group) ?? 0) + 1);
  const mine = [...counts].filter(([, c]) => c >= n).map(([g]) => g);
  if (mine.length >= 2) return mine;
  /* the easiest groups with enough words in them */
  const all = new Map<string, RhymeWord[]>();
  for (const w of RHYME_WORDS) all.set(w.group, [...(all.get(w.group) ?? []), w]);
  return [...all].filter(([, ws]) => ws.length >= n)
    .sort(([, a], [, b]) => Math.max(...a.map((w) => w.level)) - Math.max(...b.map((w) => w.level)))
    .slice(0, 4).map(([g]) => g);
}

const firstVowel = (w: string): string => (/[aeiou]/.exec(w.slice(1)) ?? /[aeiou]/.exec(w) ?? [''])[0];

/** words that do not rhyme with `w`, those that start like it or share its
    vowel first, so the start can't give it away */
function notRhyming(w: RhymeWord, level: number, n: number, r: Rand): RhymeWord[] {
  const others = upTo(RHYME_WORDS.filter((x) => x.group !== w.group), level, 12);
  const near = shuffle(others.filter((x) => x.text[0] === w.text[0] || firstVowel(x.text) === firstVowel(w.text)), r);
  const rest = shuffle(others.filter((x) => !near.includes(x)), r);
  const out: RhymeWord[] = [];
  for (const x of [...near, ...rest]) {
    if (out.length === n) break;
    if (!out.some((o) => o.group === x.group)) out.push(x);
  }
  return out;
}

/* ── chants and twins ────────────────────────────────────────────────── */

export interface Chant {
  /** the line before the missing word: "The cat sat on the" */
  before: string;
  answer: string;
  /** the word it rhymes with, earlier in the line, and which word of the
      line it is (Run, run, in the sun: the first) */
  partner: string;
  partnerAt: number;
  end: string;
  /** two that fit and don't rhyme */
  others: [string, string];
  level: number;
}

const wordsOf = (s: string): string[] => s.toLowerCase().match(/[a-z]+/g) ?? [];

export const CHANTS: Chant[] = RHYME_CHANTS.map((raw) => {
  const m = /^(.*)\{([a-z]+)\}([.!?]) \| ([a-z]+) ([a-z]+)$/.exec(raw);
  const partner = /\[([A-Za-z]+)\]/.exec(raw);
  if (!m || !partner) throw new Error(`Rhyme Time: "${raw}" should be like "The [cat] sat on the {mat}. | rug bed"`);
  const before = m[1].replace(/[[\]]/g, '').trimEnd();
  const partnerAt = m[1].trimEnd().split(' ').findIndex((w) => w.includes('['));
  const answer = m[2];
  const others: [string, string] = [m[4], m[5]];
  const level = Math.max(...[...wordsOf(before), answer, ...others].map((w) => readableAt(w) ?? 99));
  return { before, answer, partner: partner[1].toLowerCase(), partnerAt, end: m[3], others, level };
});
export const chantLine = (c: Chant, word = c.answer): string => `${c.before} ${word}${c.end}`;
export const chantAsk = (c: Chant): string => `${c.before}…`;

export interface Twin { a: string; b: string; decoy: string; level: number }

/** rhymes spelt differently: the families that rhyme with each other, and
    RHYME_TWINS */
export const TWINS: Twin[] = (() => {
  const out: Twin[] = RHYME_TWINS.map((raw) => {
    const m = /^([a-z]+) ([a-z]+) \| ([a-z]+)$/.exec(raw);
    if (!m) throw new Error(`Rhyme Time: "${raw}" should be like "kite night | kit"`);
    return { a: m[1], b: m[2], decoy: m[3], level: Math.max(...[m[1], m[2], m[3]].map((w) => readableAt(w) ?? 99)) };
  });
  for (const line of RHYMES_ALIKE) {
    const [f, g] = line.split(' ').map((id) => rimeFamilies.find((x) => x.id === id)!);
    const left = RHYME_WORDS.filter((w) => w.rime === f.fixed);
    const right = RHYME_WORDS.filter((w) => w.rime === g.fixed);
    for (const a of left) {
      for (const b of right) {
        /* a decoy that starts like one of them, from another group */
        const decoy = RHYME_WORDS.find((x) => x.group !== a.group && (x.text[0] === a.text[0] || x.text[0] === b.text[0]) && x.level <= Math.max(a.level, b.level));
        if (decoy && a.text !== b.text) out.push({ a: a.text, b: b.text, decoy: decoy.text, level: Math.max(a.level, b.level, decoy.level) });
      }
    }
  }
  return out;
})();

/* ── what is said ────────────────────────────────────────────────────── */

export const SAYS = {
  yes: 'Yes!',
  same: 'Do they rhyme?',
  pick: 'Which one rhymes with',
  odd: 'Which one does not rhyme?',
  chant: 'Which word finishes it?',
  make: 'Make a word that rhymes with',
  twins: 'Which two rhyme?',
  rhyme: 'They rhyme.',
  notRhyme: 'They don’t rhyme.',
  oddOut: 'is the odd one out.',
  madeUp: 'That is a made-up word. A real one is',
  spelt: 'They sound the same at the end, but they’re spelt differently.',
};

/* ── questions ───────────────────────────────────────────────────────── */

export interface RhymeQuestion {
  task: Task;
  /** what is said to ask it, in recorded pieces */
  said: string[];
  /** what is written to ask it */
  ask: string;
  /** the words shown big */
  shown: string[];
  options: string[];
  labels: Record<string, string>;
  answer: string;
  /** what is said after, in recorded pieces, and what is written */
  why: string[];
  note: string;
  /** chant: the line; make: the family's rhyme, onset tiles to it */
  chant?: Chant;
  rime?: string;
  /** the two that rhyme, for marking their endings */
  pair?: [string, string];
}

const yesNo = { yes: '👍 They rhyme', no: '👎 They don’t rhyme' };

export function rhymeQuestion(task: Task, level: number, r: Rand = Math.random): RhymeQuestion {
  if (task === 'same' || task === 'pick' || task === 'odd') {
    const need = task === 'odd' ? 3 : 2;
    const group = pickOf(groupsWith(need, level), r);
    const inGroup = shuffle(upTo(RHYME_WORDS.filter((w) => w.group === group), level, need), r);
    const target = inGroup[0];
    if (task === 'same') {
      const yes = r() < 0.5;
      const other = yes ? inGroup[1] : notRhyming(target, level, 1, r)[0];
      return {
        task, said: [SAYS.same, target.text, other.text], ask: SAYS.same, shown: [target.text, other.text],
        options: ['yes', 'no'], labels: yesNo, answer: yes ? 'yes' : 'no',
        why: [target.text, other.text, yes ? SAYS.rhyme : SAYS.notRhyme],
        note: yes ? `${cap(target.text)} and ${other.text} rhyme.` : `${cap(target.text)} and ${other.text} don’t rhyme.`,
        pair: yes ? [target.text, other.text] : undefined,
      };
    }
    if (task === 'pick') {
      const right = inGroup[1];
      const options = shuffle([right.text, ...notRhyming(target, level, 2, r).map((w) => w.text)], r);
      return {
        task, said: [SAYS.pick, target.text], ask: `${SAYS.pick} ${target.text}?`, shown: [target.text],
        options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: right.text,
        why: [target.text, right.text, SAYS.rhyme], note: `${cap(target.text)} and ${right.text} rhyme.`, pair: [target.text, right.text],
      };
    }
    const odd = notRhyming(target, level, 1, r)[0];
    const options = shuffle([...inGroup.slice(0, 3).map((w) => w.text), odd.text], r);
    return {
      task, said: [SAYS.odd], ask: SAYS.odd, shown: [],
      options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: odd.text,
      why: [odd.text, SAYS.oddOut], note: `${cap(odd.text)} is the odd one out: ${inGroup.slice(0, 3).map((w) => w.text).join(', ')} rhyme.`,
      pair: [inGroup[0].text, inGroup[1].text],
    };
  }
  if (task === 'chant') {
    const c = pickOf(upTo(CHANTS, level, 4), r);
    const options = shuffle([c.answer, ...c.others], r);
    return {
      task, said: [chantAsk(c)], ask: SAYS.chant, shown: [],
      options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: c.answer,
      why: [chantLine(c)], note: `${chantLine(c)} ${cap(c.answer)} rhymes with ${c.partner}.`, chant: c, pair: [c.partner, c.answer],
    };
  }
  if (task === 'make') {
    /* a family with two words he can read: one asked about, one to make;
       the other tiles make made-up words, which rhyme but are not words */
    const families = rimeFamilies.filter((f) => f.silly.length >= 3
      && RHYME_WORDS.filter((w) => w.rime === f.fixed && w.level <= Math.max(level, 3)).length >= 2);
    const f = pickOf(families.length ? families : rimeFamilies.filter((x) => x.silly.length >= 3), r);
    const known = shuffle(RHYME_WORDS.filter((w) => w.rime === f.fixed), r).sort((a, b) => a.level - b.level);
    const [target, made] = known.length >= 2 ? shuffle(known.slice(0, Math.max(2, known.filter((w) => w.level <= level).length)), r) : known;
    const onsetOf = (w: string): string => w.slice(0, w.length - f.fixed.length);
    const right = onsetOf(made.text);
    const silly = shuffle(f.silly, r).slice(0, 3);
    const options = shuffle([right, ...silly], r);
    return {
      task, said: [SAYS.make, target.text], ask: `${SAYS.make} ${target.text}.`, shown: [target.text],
      options, labels: Object.fromEntries(options.map((o) => [o, `${o}${f.fixed}`])), answer: right,
      why: [target.text, made.text, SAYS.rhyme], note: `${cap(made.text)} rhymes with ${target.text}.`, rime: f.fixed, pair: [target.text, made.text],
    };
  }
  /* twins: which two rhyme, spelt differently */
  const t = pickOf(upTo(TWINS, level, 4), r);
  const key = (x: string, y: string): string => `${x} · ${y}`;
  const options = shuffle([key(t.a, t.b), key(t.a, t.decoy), key(t.b, t.decoy)], r);
  return {
    task, said: [SAYS.twins, t.a, t.b, t.decoy], ask: SAYS.twins, shown: shuffle([t.a, t.b, t.decoy], r),
    options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: key(t.a, t.b),
    why: [t.a, t.b, SAYS.rhyme, SAYS.spelt], note: `${cap(t.a)} and ${t.b} rhyme. ${SAYS.spelt}`, pair: [t.a, t.b],
  };
}

/** the letters of a word that make its rhyme, from its vowel: c|at, n|ight, sk|y */
export function rimeSpan(word: string): { at: number; len: number } {
  const w = rhymeWord(word);
  if (w && word.endsWith(w.rime)) return { at: word.length - w.rime.length, len: w.rime.length };
  const m = /[aeiou]|(?<=.)y/.exec(word);
  const at = m ? m.index : 0;
  return { at, len: word.length - at };
}

/* ── for recording ───────────────────────────────────────────────────── */

export function rhymeLines(): string[] {
  const out = new Set<string>([CHEER, ...Object.values(SAYS)]);
  for (const w of RHYME_WORDS) out.add(w.text);
  for (const c of CHANTS) { out.add(chantAsk(c)); out.add(chantLine(c)); for (const o of c.others) out.add(o); }
  for (const t of TWINS) { out.add(t.a); out.add(t.b); out.add(t.decoy); }
  return [...out];
}
