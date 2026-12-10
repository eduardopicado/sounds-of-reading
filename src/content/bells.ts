/* Echo Bells: tunes on a xylophone of five bars, to play back.
 *
 * NSW Creative Arts K–6, Music, Stage 1: listening to and copying short
 * tunes, high and low, the same or different, and a tune's shape. The bars
 * are do re mi so la, the five notes a classroom sings first: any of them
 * together sounds right. So and mi come first, as children learn them
 * (the "cuck-oo" of a playground call), then la, then all five.
 *
 * Each bar has its own colour, its own length (shorter as it gets higher,
 * like a real xylophone) and its name on it, so a child who cannot tell
 * red from green can still find it. */

import type { Step } from './maths';

export type Task = 'echo-sm' | 'echo-sml' | 'echo-all' | 'same' | 'which';
export interface BellStep extends Step { task: Task }

export const BELL_STEPS: BellStep[] = [
  { name: 'Echo: so and mi', task: 'echo-sm' },
  { name: 'Echo: so, mi and la', task: 'echo-sml' },
  { name: 'Echo: five bells', task: 'echo-all' },
  { name: 'Same or different?', task: 'same' },
  { name: 'Which tune?', task: 'which' },
];

export const CHEER = 'What an echo!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/* ── the bars ────────────────────────────────────────────────────────── */

export type Bell = 'do' | 're' | 'mi' | 'so' | 'la';
/** low to high, as they lie on the xylophone */
export const BELLS: Bell[] = ['do', 're', 'mi', 'so', 'la'];
export const HZ: Record<Bell, number> = { do: 523.25, re: 587.33, mi: 659.26, so: 783.99, la: 880 };
export const BAR: Record<Bell, string> = { do: '#D7332B', re: '#F08A24', mi: '#F2C12E', so: '#2E9E4A', la: '#1F5FBF' };
/** how high a bell is, 0 the lowest */
export const height = (b: Bell): number => BELLS.indexOf(b);

/** the bars out for each step */
export const SET: Record<Task, Bell[]> = {
  'echo-sm': ['mi', 'so'], 'echo-sml': ['mi', 'so', 'la'], 'echo-all': BELLS, same: ['mi', 'so', 'la'], which: BELLS,
};
/** how many notes a tune has at each step */
const LENGTH: Record<Task, [number, number]> = { 'echo-sm': [3, 3], 'echo-sml': [3, 4], 'echo-all': [4, 4], same: [4, 4], which: [4, 4] };

/** a tune on these bars: never one note all through, never three alike in a row */
export function tune(bells: readonly Bell[], length: number, r: Rand): Bell[] {
  for (;;) {
    const out: Bell[] = [];
    while (out.length < length) {
      const b = pickOf(bells, r);
      if (out.length >= 2 && out[out.length - 1] === b && out[out.length - 2] === b) continue;
      out.push(b);
    }
    if (new Set(out).size > 1) return out;
  }
}

/** a tune's shape: up, down or the same between each note and the next */
export const shapeOf = (t: readonly Bell[]): string =>
  t.slice(1).map((b, i) => (height(b) > height(t[i]) ? 'u' : height(b) < height(t[i]) ? 'd' : 's')).join('');

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  echo: 'Listen, then play it back.',
  turn: 'Your turn.',
  again: 'Listen again.',
  same: 'Are the two tunes the same or different?',
  which: 'Which tune did you hear?',
};
export const SAYS = {
  echoed: 'You played it back!',
  shown: 'Here it is. Listen, and watch the bars.',
  same: 'They were the same.',
  different: 'They were different: one note changed.',
  which: 'That tune went up and down like this.',
};

export interface BellQuestion {
  task: Task;
  ask: string;
  bells: Bell[];
  /** the tune to play back, or to listen to */
  tune: Bell[];
  /** "same or different": the second tune */
  second?: Bell[];
  /** "which tune": the tunes to choose from, by their keys */
  tunes?: Record<string, Bell[]>;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const range = (r: Rand, [lo, hi]: [number, number]): number => lo + int(r, hi - lo + 1);

export function bellQuestion(task: Task, r: Rand = Math.random): BellQuestion {
  const bells = SET[task];
  const first = tune(bells, range(r, LENGTH[task]), r);
  if (task === 'same') {
    const same = r() < 0.5;
    const second = [...first];
    if (!same) {
      /* one note changed, to another bar */
      const at = int(r, second.length);
      second[at] = pickOf(bells.filter((b) => b !== second[at]), r);
    }
    const options = ['same', 'different'];
    return {
      task, ask: ASK.same, bells, tune: first, second, options, labels: { same: '🟰 Same', different: '↕️ Different' },
      answer: same ? 'same' : 'different', why: same ? SAYS.same : SAYS.different,
    };
  }
  if (task === 'which') {
    /* three tunes, each a shape of its own, so the one heard is the only one that fits */
    const tunes: Bell[][] = [first];
    while (tunes.length < 3) {
      const t = tune(bells, first.length, r);
      if (!tunes.some((x) => shapeOf(x) === shapeOf(t))) tunes.push(t);
    }
    const keyed = shuffle(tunes, r).map((t, i): [string, Bell[]] => [String.fromCharCode(97 + i), t]);
    const answer = keyed.find(([, t]) => t === first)![0];
    return {
      task, ask: ASK.which, bells, tune: first, tunes: Object.fromEntries(keyed), options: keyed.map(([k]) => k),
      labels: Object.fromEntries(keyed.map(([k, t]) => [k, `A tune: ${t.join(', ')}`])), answer, why: SAYS.which,
    };
  }
  return { task, ask: ASK.echo, bells, tune: first, options: [], labels: {}, answer: first.join(' '), why: SAYS.echoed };
}

/** the lines that are always the same, for the recordings */
export function bellLines(): string[] {
  const out: string[] = [CHEER, ...Object.values(ASK), ...Object.values(SAYS)];
  for (const w of Object.values(SAYS)) out.push(`Yes! ${w}`);
  return [...new Set(out)];
}
