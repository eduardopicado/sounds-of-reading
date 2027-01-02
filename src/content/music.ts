/* Copy the Chant: music from the stands.
 *
 * The Stage 1 music concepts, with the crowd at a match: loud and soft
 * (dynamics), fast and slow (tempo), high and low (pitch), keeping a beat,
 * and rhythm, copied back, read in the ta and ti-ti stick notation
 * Australian classrooms use, and made up. Every sound is made from tones
 * (src/lib/sfx.ts), so nothing needs recording but the words.
 *
 * What is here is the part with a right answer: the chants, the questions,
 * and the judging of his taps, which has to forgive a little. A tap on an
 * iPad arrives a few hundredths of a second after the finger, and a child
 * keeping a beat is steadily early or late rather than exactly on it, so
 * the beat is judged against where he settles, within limits. */

import type { Step } from './maths';

export type Task = 'loud' | 'fast' | 'high' | 'beat' | 'copy' | 'read' | 'tune' | 'ear' | 'make';
export interface MusicStep extends Step { task: Task }

export const MUSIC_STEPS: MusicStep[] = [
  { name: 'Loud or soft', task: 'loud' },
  { name: 'Fast or slow', task: 'fast' },
  { name: 'High or low', task: 'high' },
  { name: 'Keep the beat', task: 'beat' },
  { name: 'Copy the chant', task: 'copy' },
  { name: 'Read the chant', task: 'read' },
  { name: 'Up or down', task: 'tune' },
  { name: 'Copy by ear', task: 'ear' },
  { name: 'Make a chant', task: 'make' },
];

export const CHEER = 'Great listening!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];

/* ── chants ──────────────────────────────────────────────────────────── */

/** one beat of a chant: a clap (ta), two quick claps (ti-ti), or a rest (sh) */
export type Cell = 'ta' | 'titi' | 'rest';
/** what each is called, written under it */
export const CELL_WORD: Record<Cell, string> = { ta: 'ta', titi: 'ti-ti', rest: 'sh' };

/** when each clap comes, in beats from the start of the chant */
export function onsets(cells: readonly Cell[]): number[] {
  const out: number[] = [];
  cells.forEach((c, i) => {
    if (c === 'ta') out.push(i);
    if (c === 'titi') out.push(i, i + 0.5);
  });
  return out;
}

/** the chant as it is said: "ta ti-ti ta sh" */
export const chantWords = (cells: readonly Cell[]): string => cells.map((c) => CELL_WORD[c]).join(' ');

/**
 * A chant of four beats for a step. Copying starts with claps only, ta and
 * ti-ti mixed so it is a rhythm and not a beat: quick gaps and long ones; by ear, and when reading,
 * one beat may be a rest, never the first or last (a chant starts on a clap,
 * and a rest at the end could not be heard).
 */
export function chantFor(task: Task, r: Rand = Math.random): Cell[] {
  for (;;) {
    const rests = task === 'ear' || task === 'read';
    const cells: Cell[] = Array.from({ length: 4 }, (_, i) => {
      const inside = i > 0 && i < 3;
      const roll = r();
      if (rests && inside && roll < 0.22) return 'rest';
      return roll < 0.6 ? 'ta' : 'titi';
    });
    if (cells.filter((c) => c === 'rest').length > 1) continue;
    if (!cells.includes('titi')) continue;
    /* the gaps between the claps are what is heard (a last ta's length is
       not), and all the same, as ti-ti ti-ti ti-ti ta is, is a beat and not
       a rhythm */
    const at = onsets(cells);
    if (new Set(at.slice(1).map((t, i) => t - at[i])).size < 2) continue;
    return cells;
  }
}

/* ── notes ───────────────────────────────────────────────────────────── */

/** the whistle's notes, low to high: a pentatonic scale, so any two sound
    well together (C, D, E, G, A, C, D) */
export const NOTES = [523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.66];

/* ── questions ───────────────────────────────────────────────────────── */

/** something played: a chant (how fast and how loud) or notes on the whistle */
export interface Part { cells?: Cell[]; bpm?: number; loud?: number; notes?: number[] }

export type MakeRule =
  | { kind: 'count'; n: number }
  | { kind: 'slow'; n: number }
  | { kind: 'fast'; n: number }
  | { kind: 'speed-up' };

export interface MusicQuestion {
  task: Task;
  ask: string;
  /** the answers to choose from, with what each button says; none for a
      question answered by tapping */
  options: string[];
  labels: Record<string, string>;
  answer: string;
  /** said after the answer: why it was that one */
  why: string;
  /** what is played, one after another */
  parts: Part[];
  /** read: the chant on each card */
  cards?: Record<string, Cell[]>;
  /** make: what his chant has to be */
  rule?: MakeRule;
}

/** a chant's usual speed, beats a minute */
export const BPM = 92;
/** the drum's speeds for keeping the beat */
export const BEAT_BPM = [76, 92];
/** the fast and the slow chant */
export const FAST_BPM = 150;
export const SLOW_BPM = 72;
/** the loud chant and the soft one */
export const LOUD = 1;
export const SOFT = 0.18;

const ORDER = ['first', 'second'] as const;
const TWO = { first: '1️⃣ First', second: '2️⃣ Second' };

const ASK = {
  louder: 'Listen to the two chants. Which one was louder?',
  softer: 'Listen to the two chants. Which one was softer?',
  faster: 'Listen to the two chants. Which one was faster?',
  slower: 'Listen to the two chants. Which one was slower?',
  higher: 'Listen to the two whistles. Which one was higher?',
  lower: 'Listen to the two whistles. Which one was lower?',
  tune: 'Listen to the tune. Did it go up, go down, or stay the same?',
  beat: 'Clap along with the drum, on every beat.',
  copy: 'Listen to the crowd, then copy the chant.',
  ear: 'No notes this time. Listen, then copy the chant.',
  read: 'Listen to the chant. Which one did the crowd clap?',
};

const WHY = {
  louder: (o: string) => `The ${o} chant was louder: the crowd clapped hard.`,
  softer: (o: string) => `The ${o} chant was softer: the crowd clapped gently.`,
  faster: (o: string) => `The ${o} chant was faster: the claps came quickly.`,
  slower: (o: string) => `The ${o} chant was slower: the claps took their time.`,
  higher: (o: string) => `The ${o} whistle was higher, like a little bird.`,
  lower: (o: string) => `The ${o} whistle was lower, like a big drum.`,
  up: 'It went up: each note was higher than the one before.',
  down: 'It went down: each note was lower than the one before.',
  same: 'It stayed the same: all three notes were the same.',
  read: 'The crowd clapped this one.',
};

const MAKE_ASK = (rule: MakeRule): string => {
  if (rule.kind === 'count') return `Make your own chant with ${rule.n} claps.`;
  if (rule.kind === 'slow') return `Make a slow chant with ${rule.n} claps.`;
  if (rule.kind === 'fast') return `Make a fast chant with ${rule.n} claps.`;
  return 'Make a chant that starts slow and gets faster.';
};

/** two chants that differ in one cell, or more */
const differs = (a: readonly Cell[], b: readonly Cell[]): number => a.filter((c, i) => c !== b[i]).length;

export function musicQuestion(task: Task, r: Rand = Math.random): MusicQuestion {
  const base = { task, options: [] as string[], labels: {} as Record<string, string>, parts: [] as Part[] };
  if (task === 'loud' || task === 'fast') {
    const cells = chantFor('copy', r);
    const which = pickOf(ORDER, r);
    /* "louder" or "softer", "faster" or "slower", asked as often as each other */
    const more = r() < 0.5;
    const word = task === 'loud' ? (more ? 'louder' : 'softer') : (more ? 'faster' : 'slower');
    /* the chant the question is about is loud for "louder", soft for "softer" */
    const it: Part = task === 'loud' ? { cells, bpm: BPM, loud: more ? LOUD : SOFT } : { cells, bpm: more ? FAST_BPM : SLOW_BPM, loud: LOUD };
    const other: Part = task === 'loud' ? { cells, bpm: BPM, loud: more ? SOFT : LOUD } : { cells, bpm: more ? SLOW_BPM : FAST_BPM, loud: LOUD };
    return {
      ...base, ask: ASK[word], options: [...ORDER], labels: TWO, answer: which,
      why: WHY[word](which), parts: which === 'first' ? [it, other] : [other, it],
    };
  }
  if (task === 'high') {
    /* two notes at least two steps of the scale apart, so it is clear */
    let a = 0;
    let b = 0;
    while (Math.abs(a - b) < 2) { a = int(r, NOTES.length); b = int(r, NOTES.length); }
    const higher = r() < 0.5;
    const word = higher ? 'higher' : 'lower';
    const answer = (higher ? a > b : a < b) ? 'first' : 'second';
    return {
      ...base, ask: ASK[word], options: [...ORDER], labels: TWO, answer,
      why: WHY[word](answer), parts: [{ notes: [NOTES[a]] }, { notes: [NOTES[b]] }],
    };
  }
  if (task === 'tune') {
    const way = pickOf(['up', 'down', 'same'] as const, r);
    let steps: number[];
    if (way === 'same') {
      const n = int(r, NOTES.length);
      steps = [n, n, n];
    } else {
      /* three notes, each one or two steps on from the last */
      const a = int(r, NOTES.length - 4);
      const b = a + 1 + int(r, 2);
      const c = b + 1 + int(r, 2);
      steps = way === 'up' ? [a, b, c] : [c, b, a];
    }
    return {
      ...base, ask: ASK.tune, options: ['up', 'down', 'same'], labels: { up: '⬆️ Up', down: '⬇️ Down', same: '➡️ Same' },
      answer: way, why: WHY[way], parts: [{ notes: steps.map((s) => NOTES[s]) }],
    };
  }
  if (task === 'beat') {
    const bpm = pickOf(BEAT_BPM, r);
    return { ...base, ask: ASK.beat, answer: String(bpm), why: '', parts: [{ bpm }] };
  }
  if (task === 'read') {
    const cells = chantFor('read', r);
    /* two others, each one or two beats different from it and from each other */
    const others: Cell[][] = [];
    while (others.length < 2) {
      const o = chantFor('read', r);
      const d = differs(o, cells);
      if (d < 1 || d > 2) continue;
      if (others.some((x) => differs(x, o) === 0)) continue;
      others.push(o);
    }
    const keys = ['a', 'b', 'c'];
    const at = int(r, 3);
    const cards: Record<string, Cell[]> = {};
    const all = [...others];
    all.splice(at, 0, cells);
    keys.forEach((k, i) => { cards[k] = all[i]; });
    return {
      ...base, ask: ASK.read, options: keys, labels: Object.fromEntries(keys.map((k) => [k, chantWords(cards[k])])),
      answer: keys[at], why: WHY.read, parts: [{ cells, bpm: BPM, loud: LOUD }], cards,
    };
  }
  if (task === 'copy' || task === 'ear') {
    const cells = chantFor(task, r);
    return { ...base, ask: ASK[task], answer: chantWords(cells), why: '', parts: [{ cells, bpm: BPM, loud: LOUD }] };
  }
  const rule: MakeRule = pickOf<MakeRule>([
    { kind: 'count', n: 3 + int(r, 4) },
    { kind: 'count', n: 3 + int(r, 4) },
    { kind: 'slow', n: 3 + int(r, 2) },
    { kind: 'fast', n: 4 + int(r, 3) },
    { kind: 'speed-up' },
  ], r);
  return { ...base, ask: MAKE_ASK(rule), answer: rule.kind, why: '', rule };
}

/* ── judging his taps ────────────────────────────────────────────────── */

/** how far off a beat a tap may be and still be on it, in seconds */
export const ON_BEAT = 0.12;
/** how steadily early or late he may settle: a touch screen is a little
    late, and a child keeping a beat is usually a little early */
export const SETTLE = { early: -0.06, late: 0.12 };

export type Mark = 'early' | 'on' | 'late';
export interface BeatResult {
  ok: boolean;
  /** beats with a tap on them */
  hits: number;
  /** each tap, and where it was against the beat */
  marks: { mark: Mark; off: number }[];
  why: string;
}

export const BEAT_SAYS = {
  ok: 'You kept the beat!',
  few: 'Keep clapping with every drum, all the way to the end.',
  many: 'Just one clap for each drum.',
  early: 'A little early. Wait for each drum, then clap.',
  late: 'A little late. Clap right as the drum goes.',
  near: 'Nearly! Listen for the drum and clap along with it.',
};

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};

/**
 * His taps against the drum's beats, both in seconds on one clock. Each tap
 * is matched to the nearest beat; where he settles is the middle of how far
 * off they are, kept within SETTLE; a beat counts once, with a tap within
 * ON_BEAT of it after settling. Three in four beats is keeping it.
 */
export function judgeBeat(beats: readonly number[], taps: readonly number[]): BeatResult {
  const gap = beats.length > 1 ? beats[1] - beats[0] : 1;
  /* taps from just before the first beat to just after the last */
  const near = taps.filter((t) => t >= beats[0] - gap / 2 && t <= beats[beats.length - 1] + gap / 2);
  const offs = near.map((t) => {
    let best = 0;
    for (let i = 1; i < beats.length; i += 1) if (Math.abs(t - beats[i]) < Math.abs(t - beats[best])) best = i;
    return { beat: best, off: t - beats[best] };
  });
  const lag = Math.min(SETTLE.late, Math.max(SETTLE.early, median(offs.map((o) => o.off))));
  const hit = new Set<number>();
  const marks = offs.map(({ beat, off }) => {
    const d = off - lag;
    const mark: Mark = d < -ON_BEAT ? 'early' : d > ON_BEAT ? 'late' : 'on';
    if (mark === 'on') hit.add(beat);
    return { mark, off: d };
  });
  const hits = hit.size;
  const extra = marks.length - hits;
  const ok = hits >= Math.ceil(beats.length * 0.75) && extra <= 2;
  let why = BEAT_SAYS.ok;
  if (!ok) {
    const early = marks.filter((m) => m.mark === 'early').length;
    const late = marks.filter((m) => m.mark === 'late').length;
    if (near.length < beats.length * 0.6) why = BEAT_SAYS.few;
    else if (near.length > beats.length + 2) why = BEAT_SAYS.many;
    else if (early > late * 2 && early >= 2) why = BEAT_SAYS.early;
    else if (late > early * 2 && late >= 2) why = BEAT_SAYS.late;
    else why = BEAT_SAYS.near;
  }
  return { ok, hits, marks, why };
}

export const COPY_SAYS = {
  ok: 'You copied the chant!',
  few: 'Not enough claps. Listen again and count them.',
  rhythm: 'Not quite. Listen for the quick claps and the long ones.',
  slow: 'Nearly! The crowd was faster than that.',
  fast: 'Nearly! The crowd was slower than that.',
  again: 'Listen again.',
  then: 'That was the chant. Watch the notes as the crowd claps it.',
};

/**
 * His copy of a chant. His claps can be at his own speed, within reason
 * (half the crowd's to twice it), but the gaps between them have to be the
 * chant's: a quick clap quick and a long one long, each within about 30%
 * of where it should be.
 */
export function judgeCopy(cells: readonly Cell[], beatSeconds: number, taps: readonly number[]): { ok: boolean; why: string } {
  const want = onsets(cells);
  if (taps.length < want.length) return { ok: false, why: COPY_SAYS.few };
  const his = taps.slice(0, want.length);
  const gaps = his.slice(1).map((t, i) => t - his[i]);
  const should = want.slice(1).map((t, i) => t - want[i]);
  const total = should.reduce((a, b) => a + b, 0);
  const beat = gaps.reduce((a, b) => a + b, 0) / total;
  if (beat > beatSeconds * 2) return { ok: false, why: COPY_SAYS.slow };
  if (beat < beatSeconds / 2) return { ok: false, why: COPY_SAYS.fast };
  /* within 30%, and a little: a quick gap (half a beat) may be a third to
     two thirds of his beat and a long one (a beat) from 0.68 of it, so the
     two never overlap, and steady claps can never pass for a chant with
     both in it, which every chant has */
  const fits = gaps.every((g, i) => Math.abs(g / beat - should[i]) <= 0.3 * should[i] + 0.02);
  return fits ? { ok: true, why: COPY_SAYS.ok } : { ok: false, why: COPY_SAYS.rhythm };
}

/** a chant he made: slow claps are half a second apart or more, fast ones
    no more than about a third of a second */
export const SLOW_GAP = 0.5;
export const FAST_GAP = 0.36;

export const MAKE_SAYS = {
  slow: 'Lovely slow claps.',
  fast: 'Super fast claps!',
  speedUp: 'It started slow and got faster!',
  tooQuick: 'That was quick! Slow claps take their time.',
  tooSlow: 'Faster! Fast claps come quickly, one after another.',
  steady: 'Keep the claps steady, all the same speed.',
  speedUpFew: 'Clap at least four times: slow at first, then quicker.',
  speedUpNot: 'Start with slow claps, then make them quicker.',
};

/** the longest chant he can make */
export const MAX_CLAPS = 16;
export const clapsWord = (n: number): string => `${n} clap${n === 1 ? '' : 's'}`;

/** whether the chant he made keeps the rule, and what to say */
export function judgeMake(rule: MakeRule, taps: readonly number[]): { ok: boolean; why: string } {
  const n = taps.length;
  const gaps = taps.slice(1).map((t, i) => t - taps[i]);
  const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
  if (rule.kind === 'speed-up') {
    if (n < 4) return { ok: false, why: MAKE_SAYS.speedUpFew };
    const half = Math.floor(gaps.length / 2);
    const start = gaps.slice(0, half).reduce((a, b) => a + b, 0) / half;
    const end = gaps.slice(gaps.length - half).reduce((a, b) => a + b, 0) / half;
    return start >= end * 1.4 ? { ok: true, why: MAKE_SAYS.speedUp } : { ok: false, why: MAKE_SAYS.speedUpNot };
  }
  if (n !== rule.n) return { ok: false, why: `That was ${clapsWord(n)}. The chant needed ${rule.n}.` };
  if (rule.kind === 'count') return { ok: true, why: `That was ${clapsWord(n)}.` };
  const steady = Math.max(...gaps) <= Math.min(...gaps) * 2;
  if (rule.kind === 'slow') {
    if (mean < SLOW_GAP) return { ok: false, why: MAKE_SAYS.tooQuick };
    return steady ? { ok: true, why: MAKE_SAYS.slow } : { ok: false, why: MAKE_SAYS.steady };
  }
  if (mean > FAST_GAP) return { ok: false, why: MAKE_SAYS.tooSlow };
  return steady ? { ok: true, why: MAKE_SAYS.fast } : { ok: false, why: MAKE_SAYS.steady };
}

/* ── the words, for recording ────────────────────────────────────────── */

/** what the game says and shows around the questions; the watch and ready
    lines are only shown */
export const SAYS = {
  yes: 'Yes!',
  turn: 'Your turn!',
  watch: 'Watch the drum, and clap with it.',
  ready: 'Clap when you are ready. Stop when your chant is done.',
};

/** everything the game says, for recording */
export function musicLines(): string[] {
  const { ok: beatOk, ...beatWrong } = BEAT_SAYS;
  const { ok: copyOk, again, then, ...copyWrong } = COPY_SAYS;
  const { slow, fast, speedUp, ...makeWrong } = MAKE_SAYS;
  const out: string[] = [CHEER, SAYS.turn, then, ...Object.values(ASK), ...Object.values(beatWrong), ...Object.values(makeWrong)];
  for (const w of Object.values(copyWrong)) out.push(`${w} ${again}`);
  for (const o of ORDER) {
    for (const w of ['louder', 'softer', 'faster', 'slower', 'higher', 'lower'] as const) out.push(WHY[w](o), `Yes! ${WHY[w](o)}`);
  }
  for (const w of ['up', 'down', 'same', 'read'] as const) out.push(WHY[w], `Yes! ${WHY[w]}`);
  for (const ok of [beatOk, copyOk, slow, fast, speedUp]) out.push(`Yes! ${ok}`);
  for (let n = 3; n <= 6; n += 1) {
    for (const rule of [{ kind: 'count', n }, { kind: 'slow', n }, { kind: 'fast', n }] as MakeRule[]) out.push(MAKE_ASK(rule));
    out.push(`Yes! That was ${clapsWord(n)}.`);
    /* he can make a chant of up to 16 claps */
    for (let k = 1; k <= MAX_CLAPS; k += 1) if (k !== n) out.push(`That was ${clapsWord(k)}. The chant needed ${n}.`);
  }
  out.push(MAKE_ASK({ kind: 'speed-up' }));
  return [...new Set(out)];
}
