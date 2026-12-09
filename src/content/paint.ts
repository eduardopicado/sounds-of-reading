/* Mix the Kit: mixing paint to make a team's colours.
 *
 * NSW Creative Arts K–6, Visual Arts, Stage 1: making art with paint, and
 * the colours it can make. Paint, not light: red, yellow and blue are the
 * colours a classroom starts with (the primary colours, which no other
 * paints mix to make), two of them make orange, green or purple, white
 * makes a colour lighter and black makes it darker, and all three
 * together go brown.
 *
 * Every colour is named in words beside its blob of paint, and said, so a
 * child who cannot tell red from green can still play. */

import type { Step } from './maths';

export type Task = 'mix' | 'which' | 'light' | 'primary' | 'kit';
export interface PaintStep extends Step { task: Task }

export const PAINT_STEPS: PaintStep[] = [
  { name: 'What do they make?', task: 'mix' },
  { name: 'Which two make it?', task: 'which' },
  { name: 'Lighter and darker', task: 'light' },
  { name: 'Colours you can\'t make', task: 'primary' },
  { name: 'Mix the kit', task: 'kit' },
];

export const CHEER = 'What a painter!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the paints, and what they make ──────────────────────────────────── */

/** the pots on the table */
export type Pot = 'red' | 'yellow' | 'blue' | 'white' | 'black';
export const POTS: Pot[] = ['red', 'yellow', 'blue', 'white', 'black'];
export const PRIMARY: Pot[] = ['red', 'yellow', 'blue'];

/** every colour, as it is painted */
export const COLOUR: Record<string, string> = {
  red: '#D7332B', yellow: '#F5C518', blue: '#1F5FBF', white: '#FFFFFF', black: '#1C1C1C',
  orange: '#F08A24', green: '#2E9E4A', purple: '#7B3FA0', brown: '#7A4E2A',
  pink: '#F4A3C0', 'light blue': '#8EC5F0', grey: '#9A9A9A', 'dark red': '#7E1A16', 'dark blue': '#142A66',
};

/** what mixing makes: the paints, sorted, and the colour */
export const MIXES: { pots: Pot[]; makes: string }[] = [
  { pots: ['red', 'yellow'], makes: 'orange' },
  { pots: ['blue', 'yellow'], makes: 'green' },
  { pots: ['blue', 'red'], makes: 'purple' },
  { pots: ['blue', 'red', 'yellow'], makes: 'brown' },
  { pots: ['red', 'white'], makes: 'pink' },
  { pots: ['blue', 'white'], makes: 'light blue' },
  { pots: ['black', 'white'], makes: 'grey' },
  { pots: ['black', 'red'], makes: 'dark red' },
  { pots: ['black', 'blue'], makes: 'dark blue' },
];
const key = (pots: readonly Pot[]): string => [...new Set(pots)].sort().join('+');
/** what these paints make together, if it is one of the mixes */
export const mixOf = (pots: readonly Pot[]): string | undefined => MIXES.find((m) => key(m.pots) === key(pots))?.makes;
export const recipe = (colour: string): Pot[] => MIXES.find((m) => m.makes === colour)!.pots;

/** paints said as a list: "red and yellow", "red, yellow and blue" */
export const and = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

/** how a mix is said, the paints in the order a child says them */
const ORDER: Pot[] = ['red', 'yellow', 'blue', 'white', 'black'];
export const inOrder = (pots: readonly Pot[]): Pot[] => [...pots].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
export const mixWhy = (colour: string): string => `${cap(and(inOrder(recipe(colour))))} make ${colour}.`;

/** the colour the bowl shows for any paints in it: the mix where there is
    one, or an even blend of them all, which is muddy, as paint is */
export function bowlColour(pots: readonly Pot[]): string {
  if (!pots.length) return '#FFF6E7';
  const made = mixOf(pots);
  if (made) return COLOUR[made];
  if (new Set(pots).size === 1) return COLOUR[pots[0]];
  const rgb = [...new Set(pots)].map((p) => [1, 3, 5].map((i) => parseInt(COLOUR[p].slice(i, i + 2), 16)));
  const avg = [0, 1, 2].map((c) => Math.round(rgb.reduce((n, x) => n + x[c], 0) / rgb.length));
  return `#${avg.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/* ── the kits to paint ───────────────────────────────────────────────── */

/** a team's kit in a colour that has to be mixed, and how it is asked */
export interface KitJob { colour: string; team: string; pic: string; ask: string }
export const KITS: KitJob[] = [
  { colour: 'orange', team: 'the Netherlands', pic: '🇳🇱', ask: 'The Netherlands play in orange. Mix orange paint for their kit.' },
  { colour: 'green', team: 'Mexico', pic: '🇲🇽', ask: 'Mexico play in green. Mix green paint for their kit.' },
  { colour: 'purple', team: 'the Rivals', pic: '🛡️', ask: 'The Rivals play in purple. Mix purple paint for their kit.' },
  { colour: 'light blue', team: 'Uruguay', pic: '🇺🇾', ask: 'Uruguay play in light blue. Mix light blue paint for their kit.' },
  { colour: 'pink', team: 'the goalkeeper', pic: '🧤', ask: 'The goalkeeper wants a pink shirt. Mix pink paint for it.' },
];

/* ── the questions ───────────────────────────────────────────────────── */

export interface PaintQuestion {
  task: Task;
  ask: string;
  /** the pots shown going into the bowl */
  pots?: Pot[];
  /** the colour shown, for "which two make it" */
  colour?: string;
  /** the kit to paint */
  kit?: KitJob;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const TWO = MIXES.filter((m) => m.pots.length === 2 && m.pots.every((p) => PRIMARY.includes(p)));
const LIGHT = MIXES.filter((m) => m.pots.includes('white') && m.pots.length === 2 && !m.pots.includes('black'));
const DARK = MIXES.filter((m) => m.pots.includes('black') && !m.pots.includes('white'));

export const ASK = {
  make: (pots: readonly Pot[]): string => `What do ${and(inOrder(pots))} make?`,
  which: (colour: string): string => `Which two make ${colour}?`,
  lighter: (pot: Pot): string => `What do you add to make ${pot} lighter?`,
  darker: (pot: Pot): string => `What do you add to make ${pot} darker?`,
  cannot: 'Which colour can\'t you make by mixing other paints?',
};
export const LIGHT_WHY = { white: 'White makes a colour lighter.', black: 'Black makes a colour darker.' };
export const PRIMARY_WHY = 'Red, yellow and blue are the primary colours: no other paints mix to make them.';
export const KIT_SAYS = {
  how: 'Tap the pots to put paint in the bowl, then tap Paint it.',
  notYet: (made: string, want: string): string => `That makes ${made}. We need ${want}. Try again.`,
  muddy: (want: string): string => `That makes a muddy colour. We need ${want}. Try again.`,
  shown: (want: string): string => `${mixWhy(want)} Let's mix it together.`,
};

const swatchLabels = (names: readonly string[]): Record<string, string> => Object.fromEntries(names.map((n) => [n, cap(n)]));

export function paintQuestion(task: Task, r: Rand = Math.random): PaintQuestion {
  if (task === 'mix') {
    /* the three made from two primaries, and now and then all three for brown */
    const m = r() < 0.2 ? MIXES.find((x) => x.makes === 'brown')! : pickOf(TWO, r);
    const others = shuffle([...TWO, MIXES.find((x) => x.makes === 'brown')!].filter((x) => x !== m), r).slice(0, 2).map((x) => x.makes);
    const options = shuffle([m.makes, ...others], r);
    return { task, ask: ASK.make(m.pots), pots: inOrder(m.pots), options, labels: swatchLabels(options), answer: m.makes, why: mixWhy(m.makes) };
  }
  if (task === 'which') {
    const m = pickOf(TWO, r);
    const options = shuffle(TWO.map((x) => key(x.pots)), r);
    return {
      task, ask: ASK.which(m.makes), colour: m.makes, options,
      labels: Object.fromEntries(TWO.map((x) => [key(x.pots), cap(and(inOrder(x.pots)))])), answer: key(m.pots), why: mixWhy(m.makes),
    };
  }
  if (task === 'light') {
    const roll = r();
    if (roll < 0.25 || roll >= 0.75) {
      /* which way: white or black */
      const lighter = roll < 0.25;
      const pot = pickOf(PRIMARY, r);
      const options = shuffle(['white', 'black'], r);
      return {
        task, ask: lighter ? ASK.lighter(pot) : ASK.darker(pot), pots: [pot], options, labels: swatchLabels(options),
        answer: lighter ? 'white' : 'black', why: lighter ? LIGHT_WHY.white : LIGHT_WHY.black,
      };
    }
    /* what a colour and white, or black, make */
    const m = pickOf(roll < 0.5 ? LIGHT : DARK, r);
    const pool = [...LIGHT, ...DARK, ...TWO].map((x) => x.makes).filter((c) => c !== m.makes);
    const options = shuffle([m.makes, ...shuffle(pool, r).slice(0, 2)], r);
    return { task, ask: ASK.make(m.pots), pots: inOrder(m.pots), options, labels: swatchLabels(options), answer: m.makes, why: mixWhy(m.makes) };
  }
  if (task === 'primary') {
    const answer = pickOf(PRIMARY, r);
    const options = shuffle([answer, ...shuffle(TWO.map((m) => m.makes), r).slice(0, 2)], r);
    return { task, ask: ASK.cannot, options, labels: swatchLabels(options), answer, why: PRIMARY_WHY };
  }
  const kit = pickOf(KITS, r);
  return { task, ask: kit.ask, kit, options: [], labels: {}, answer: key(recipe(kit.colour)), why: mixWhy(kit.colour) };
}

/** the lines that are always the same, for the recordings */
export function paintLines(): string[] {
  const out: string[] = [CHEER, ASK.cannot, PRIMARY_WHY, `Yes! ${PRIMARY_WHY}`, KIT_SAYS.how, ...Object.values(LIGHT_WHY), ...Object.values(LIGHT_WHY).map((w) => `Yes! ${w}`)];
  for (const m of MIXES) {
    out.push(ASK.make(m.pots), mixWhy(m.makes), `Yes! ${mixWhy(m.makes)}`, KIT_SAYS.shown(m.makes), KIT_SAYS.muddy(m.makes));
    if (m.pots.length === 2 && m.pots.every((p) => PRIMARY.includes(p))) out.push(ASK.which(m.makes));
  }
  for (const p of PRIMARY) out.push(ASK.lighter(p), ASK.darker(p));
  for (const k of KITS) {
    out.push(k.ask);
    for (const m of MIXES) if (m.makes !== k.colour) out.push(KIT_SAYS.notYet(m.makes, k.colour));
    for (const p of POTS) out.push(KIT_SAYS.notYet(p, k.colour));
  }
  return [...new Set(out)];
}
