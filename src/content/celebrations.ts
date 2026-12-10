/* Special Days: celebrations and days of remembering.
 *
 * NSW HSIE K–6, History, Stage 1, the past in the present: celebrations and
 * commemorations in Australia and other places, what people do on them and
 * why, and when in the year they come. Brazil's Festa Junina is here for his
 * family's side of the world.
 *
 * Kept to what is plainly so and said with care: what people do or
 * remember, never who should. A day whose date moves through the year
 * (Eid) is never asked "when"; days that can fall in the same month
 * (Diwali and Remembrance Day, Hanukkah and Christmas) are never put in
 * order against each other. */

import type { SciQuestion, SciStep } from './science';

export const DAY_STEPS: SciStep[] = [
  { name: 'Which special day?', task: 'which' },
  { name: 'What do people do?', task: 'what' },
  { name: 'When is it?', task: 'when' },
  { name: 'Through the year', task: 'order' },
];

export const CHEER = 'Happy special days!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));

/** a special day: its picture, name, the clues to it, what people do, and
    when, as a month and as its place in the year (left out where it moves,
    or shares its month with another, so it is never asked or put in order) */
export interface Day { pic: string; name: string; clues: string; does: string; when?: string; month?: number }
export const DAYS: Day[] = [
  { pic: '🧧', name: 'Lunar New Year', clues: 'Red envelopes, lion dances and fireworks', does: 'give red envelopes and watch lion dances', when: 'January or February', month: 1 },
  { pic: '🎖️', name: 'Anzac Day', clues: 'A dawn service, and a sprig of rosemary', does: 'remember the people who served in wars', when: 'April', month: 4 },
  { pic: '💐', name: "Mother's Day", clues: 'Breakfast in bed and flowers for Mum', does: 'thank their mums', when: 'May', month: 5 },
  { pic: '🌽', name: 'Festa Junina', clues: 'Bonfires, corn and dancing, in Brazil', does: 'dance round a bonfire and eat corn', when: 'June', month: 6 },
  { pic: '🖤❤️💛', name: 'NAIDOC Week', clues: 'A week of Aboriginal and Torres Strait Islander culture', does: 'celebrate Aboriginal and Torres Strait Islander culture', when: 'July', month: 7 },
  { pic: '👔', name: "Father's Day", clues: 'A card and a hug for Dad', does: 'thank their dads', when: 'September', month: 9 },
  { pic: '🪔', name: 'Diwali', clues: 'A festival of lights, with little oil lamps', does: 'light little oil lamps', when: 'October or November' },
  { pic: '🕚', name: 'Remembrance Day', clues: "A minute's silence at eleven o'clock, and red poppies", does: "keep a minute's silence at eleven o'clock", when: 'November', month: 11 },
  { pic: '🕎', name: 'Hanukkah', clues: 'Eight nights, a candle more each night', does: 'light a candle more each night for eight nights' },
  { pic: '🎄', name: 'Christmas', clues: 'A tree, presents, and in Australia, summer', does: 'give presents and eat a big lunch', when: 'December', month: 12 },
  { pic: '🌙', name: 'Eid al-Fitr', clues: 'The end of Ramadan, a month of fasting', does: 'share a feast after a month of fasting' },
];

export const day = (name: string): Day => {
  const d = DAYS.find((x) => x.name === name);
  if (!d) throw new Error(`no such day: ${name}`);
  return d;
};

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  which: 'Which special day is it?',
  what: (d: Day): string => `On ${d.name}, what do people do?`,
  when: (d: Day): string => `When is ${d.name}?`,
  order: 'Put them in order through the year, from January.',
};
export const doesWhy = (d: Day): string => `On ${d.name}, people ${d.does}.`;
export const whenWhy = (d: Day): string => `${d.name} is in ${d.when}.`;
export const ORDER_WHY = 'That is their order through the year.';

/** the doing, as an answer: "Give red envelopes and watch lion dances" */
const doing = (d: Day): string => d.does.charAt(0).toUpperCase() + d.does.slice(1);

export function dayQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'which') {
    const d = pickOf(DAYS, r);
    const options = shuffle([d.name, ...shuffle(DAYS.filter((x) => x !== d), r).slice(0, 2).map((x) => x.name)], r);
    return { task, ask: ASK.which, picture: d.pic, caption: d.clues, options, labels: same(options), answer: d.name, why: `${d.clues}: ${d.name}.` };
  }
  if (task === 'what') {
    const d = pickOf(DAYS, r);
    const options = shuffle([doing(d), ...shuffle(DAYS.filter((x) => x !== d), r).slice(0, 2).map(doing)], r);
    return { task, ask: ASK.what(d), picture: d.pic, options, labels: same(options), answer: doing(d), why: doesWhy(d) };
  }
  if (task === 'when') {
    const fixed = DAYS.filter((x) => x.when);
    const d = pickOf(fixed, r);
    const others = shuffle([...new Set(fixed.map((x) => x.when!))].filter((w) => w !== d.when && !w.includes(d.when!) && !d.when!.includes(w)), r).slice(0, 2);
    const options = shuffle([d.when!, ...others], r);
    return { task, ask: ASK.when(d), picture: d.pic, options, labels: same(options), answer: d.when!, why: whenWhy(d) };
  }
  /* through the year: three or four with a month of their own, never two in one month */
  const placed = DAYS.filter((x) => x.month);
  const picked = shuffle(placed, r).slice(0, 3 + int(r, 2)).sort((a, b) => a.month! - b.month!);
  return {
    task, ask: ASK.order, options: [], labels: {}, answer: picked.map((x) => x.name).join(', '), why: ORDER_WHY,
    order: picked.map((x) => ({ pic: x.pic, name: x.name })),
  };
}

/** the lines that are always the same, for the recordings */
export function dayLines(): string[] {
  const out: string[] = [CHEER, ASK.which, ASK.order, ORDER_WHY, `Yes! ${ORDER_WHY}`];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const d of DAYS) {
    out.push(`${d.clues}. ${ASK.which}`, ASK.what(d));
    both(`${d.clues}: ${d.name}.`);
    both(doesWhy(d));
    if (d.when) { out.push(ASK.when(d)); both(whenWhy(d)); }
  }
  return [...new Set(out)];
}
