/* Fuel for the Match: eating and drinking for a footballer.
 *
 * NSW PDHPE, Stage 1: healthy eating and drinking water, through the
 * Australian Guide to Healthy Eating. Its five food groups (vegetables,
 * fruit, grain foods, the protein foods — meat, fish, eggs — and dairy),
 * everyday foods, and the "sometimes foods" the guide calls discretionary.
 *
 * Kept kind and simple, as a six-year-old's should be: a food is everyday or
 * sometimes, never good or bad, and nothing is said about bodies but that
 * food helps them grow, run and play. Only foods whose group is plain are
 * here: no beans (the guide puts them in two groups), no tomatoes (a fruit
 * or a vegetable, depending who you ask), no butter or cream (in neither),
 * and no nuts, which many schools keep out of lunchboxes. */

import type { Step } from './maths';

export type Task = 'everyday' | 'group' | 'match' | 'missing' | 'odd' | 'lunchbox';
export interface FoodStep extends Step { task: Task }

export const FOOD_STEPS: FoodStep[] = [
  { name: 'Everyday or sometimes', task: 'everyday' },
  { name: 'Which food group', task: 'group' },
  { name: 'Match day', task: 'match' },
  { name: 'What is missing', task: 'missing' },
  { name: 'Odd one out', task: 'odd' },
  { name: 'Pack the lunchbox', task: 'lunchbox' },
];

export const CHEER = 'Ready for the match!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the foods ───────────────────────────────────────────────────────── */

export type Group = 'veg' | 'fruit' | 'grain' | 'protein' | 'dairy';
export const GROUPS: Group[] = ['veg', 'fruit', 'grain', 'protein', 'dairy'];

/** each group: its button, the word for one of its foods, what it does, and
    a food to fill a gap with. The buttons' pictures are never a food that
    is asked about, so the button does not give the answer away */
export const GROUP: Record<Group, { label: string; word: string; does: string; fill: string }> = {
  veg: { label: '🥬 Vegetables', word: 'vegetable', does: 'Vegetables keep you well and help you grow.', fill: 'some carrot sticks' },
  fruit: { label: '🍐 Fruit', word: 'fruit', does: 'Fruit is sweet and full of goodness.', fill: 'an apple' },
  grain: { label: '🌾 Grains', word: 'grain', does: 'Grains give you energy to run.', fill: 'some bread' },
  protein: { label: '🍳 Protein', word: 'protein', does: 'Protein helps your muscles grow strong.', fill: 'an egg' },
  dairy: { label: '🐄 Dairy', word: 'dairy', does: 'Dairy makes your bones and teeth strong.', fill: 'some cheese' },
};

/** a food: its picture, its name as said in a sentence ("an apple"), its
    group, or none for a sometimes food */
export interface Food { pic: string; name: string; group: Group | null; plural?: true; drink?: true }

export const FOODS: Food[] = [
  { pic: '🥕', name: 'a carrot', group: 'veg' },
  { pic: '🥦', name: 'broccoli', group: 'veg' },
  { pic: '🌽', name: 'corn', group: 'veg' },
  { pic: '🥔', name: 'a potato', group: 'veg' },
  { pic: '🥒', name: 'a cucumber', group: 'veg' },
  { pic: '🫑', name: 'a capsicum', group: 'veg' },
  { pic: '🫛', name: 'peas', group: 'veg', plural: true },
  { pic: '🍎', name: 'an apple', group: 'fruit' },
  { pic: '🍌', name: 'a banana', group: 'fruit' },
  { pic: '🍇', name: 'grapes', group: 'fruit', plural: true },
  { pic: '🍓', name: 'strawberries', group: 'fruit', plural: true },
  { pic: '🍊', name: 'an orange', group: 'fruit' },
  { pic: '🍉', name: 'watermelon', group: 'fruit' },
  { pic: '🥝', name: 'a kiwi fruit', group: 'fruit' },
  { pic: '🍍', name: 'a pineapple', group: 'fruit' },
  { pic: '🥭', name: 'a mango', group: 'fruit' },
  { pic: '🫐', name: 'blueberries', group: 'fruit', plural: true },
  { pic: '🍞', name: 'bread', group: 'grain' },
  { pic: '🍚', name: 'rice', group: 'grain' },
  { pic: '🍝', name: 'pasta', group: 'grain' },
  { pic: '🥣', name: 'porridge', group: 'grain' },
  { pic: '🫓', name: 'a wrap', group: 'grain' },
  { pic: '🥚', name: 'an egg', group: 'protein' },
  { pic: '🐟', name: 'fish', group: 'protein' },
  { pic: '🍗', name: 'chicken', group: 'protein' },
  { pic: '🥩', name: 'meat', group: 'protein' },
  { pic: '🥛', name: 'milk', group: 'dairy', drink: true },
  { pic: '🧀', name: 'cheese', group: 'dairy' },
  { pic: '🍩', name: 'a doughnut', group: null },
  { pic: '🍭', name: 'a lollipop', group: null },
  { pic: '🍬', name: 'lollies', group: null, plural: true },
  { pic: '🍫', name: 'chocolate', group: null },
  { pic: '🍟', name: 'hot chips', group: null, plural: true },
  { pic: '🧁', name: 'a cupcake', group: null },
  { pic: '🍰', name: 'cake', group: null },
  { pic: '🍪', name: 'biscuits', group: null, plural: true },
  { pic: '🍦', name: 'ice cream', group: null },
  { pic: '🥤', name: 'soft drink', group: null, drink: true },
];

export const food = (pic: string): Food => {
  const f = FOODS.find((x) => x.pic === pic);
  if (!f) throw new Error(`no food ${pic}`);
  return f;
};
const is = (f: Food): string => (f.plural ? 'are' : 'is');
const kind = (f: Food): string => (f.drink ? 'drink' : 'food');
const everyday = FOODS.filter((f) => f.group);
const sometimes = FOODS.filter((f) => !f.group);
const inGroup = (g: Group): Food[] => FOODS.filter((f) => f.group === g);

/* ── questions ───────────────────────────────────────────────────────── */

export interface FoodQuestion {
  task: Task;
  ask: string;
  /** a big picture over the question (one food, or a lunch of several), and its words */
  picture?: string;
  caption?: string;
  /** a lunch on a plate: the foods on it */
  plate?: string[];
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
  /** the lunchbox: the foods to pack from */
  tray?: string[];
}

export const EVERYDAY_WHY = (f: Food): string => (f.group
  ? `${cap(f.name)} ${is(f)} an everyday ${kind(f)}: it helps you grow, run and play.`
  : `${cap(f.name)} ${is(f)} a sometimes ${kind(f)}: a treat for a party, not for every day.`);
export const GROUP_WHY = (f: Food): string => `${cap(f.name)} ${is(f)} in the ${GROUP[f.group!].word} group. ${GROUP[f.group!].does}`;
export const MISSING_WHY = (g: Group): string => `There is no ${GROUP[g].word} food. ${cap(GROUP[g].fill)} would fill the gap.`;

/** the questions about one food name it, so he hears what it is */
export const EVERYDAY_ASK = (f: Food): string => `${cap(is(f))} ${f.name} an everyday ${kind(f)} or a sometimes ${kind(f)}?`;
export const GROUP_ASK = (f: Food): string => `Which food group ${is(f)} ${f.name} in?`;

const ASK = {
  missing: 'Here is a lunch. Which food group is missing?',
  odd: 'Which one is in a different food group?',
  lunchbox: 'Pack a lunchbox for training: one food from each group.',
};

/** match day: before, at half time, and after, with one answer each */
interface MatchDay { ask: string; options: [string, string][]; why: string }
export const MATCH_DAY: MatchDay[] = [
  {
    ask: 'Match day breakfast. Which one gives you energy all morning?',
    options: [['porridge', '🥣 Porridge and fruit'], ['doughnut', '🍩 A doughnut'], ['chocolate', '🍫 Chocolate']],
    why: 'Porridge with fruit gives you energy that lasts all morning.',
  },
  {
    ask: 'The match is after lunch. Which lunch helps you run the whole game?',
    options: [['pasta', '🍝 Pasta and vegetables'], ['chips', '🍟 Hot chips'], ['cake', '🍰 Cake']],
    why: 'Pasta is a grain food: it gives you energy to run, and the vegetables keep you well.',
  },
  {
    ask: 'A snack an hour before kick-off. Which one?',
    options: [['banana', '🍌 A banana'], ['lollies', '🍬 Lollies'], ['ice cream', '🍦 Ice cream']],
    why: 'A banana gives you quick energy, and it is easy on your tummy before you run.',
  },
  {
    ask: 'Half time! What is the best drink?',
    options: [['water', '💧 Water'], ['soft drink', '🥤 Soft drink'], ['coffee', '☕ Coffee']],
    why: 'Water is the best drink when you are thirsty from running.',
  },
  {
    ask: 'Half time! Which snack does the team share?',
    options: [['orange', '🍊 Orange quarters'], ['lollipop', '🍭 Lollipops'], ['cupcake', '🧁 Cupcakes']],
    why: 'Orange quarters at half time: sweet, juicy, and full of water.',
  },
  {
    ask: 'It is a hot day. When should you drink water?',
    options: [['always', 'Before, during and after'], ['after', 'Only after the game'], ['never', 'Only if you feel sick']],
    why: 'Drink water before, during and after the game: you lose water when you sweat.',
  },
  {
    ask: 'After the match, which helps your muscles get strong again?',
    options: [['sandwich', '🥪 A chicken sandwich'], ['lollies', '🍬 Lollies'], ['soft drink', '🥤 Soft drink']],
    why: 'A chicken sandwich has protein for your muscles, and bread for energy.',
  },
  {
    ask: 'After training, which drink also helps your bones?',
    options: [['milk', '🥛 Milk'], ['soft drink', '🥤 Soft drink'], ['coffee', '☕ Coffee']],
    why: 'Milk is a drink and a dairy food: it makes your bones strong.',
  },
];

/** a choice of foods as buttons: each its picture and its name */
const foodLabels = (foods: Food[]): Record<string, string> => Object.fromEntries(foods.map((f) => [f.pic, `${f.pic} ${cap(f.name)}`]));
const groupLabels = Object.fromEntries(GROUPS.map((g) => [g, GROUP[g].label]));

export function foodQuestion(task: Task, r: Rand = Math.random): FoodQuestion {
  if (task === 'everyday') {
    /* everyday and sometimes asked as often as each other */
    const f = pickOf(r() < 0.5 ? everyday : sometimes, r);
    return {
      task, ask: EVERYDAY_ASK(f), picture: f.pic, caption: cap(f.name),
      options: ['everyday', 'sometimes'], labels: { everyday: '🟢 Everyday', sometimes: '🟡 Sometimes' },
      answer: f.group ? 'everyday' : 'sometimes', why: EVERYDAY_WHY(f),
    };
  }
  if (task === 'group') {
    const f = pickOf(everyday, r);
    return { task, ask: GROUP_ASK(f), picture: f.pic, caption: cap(f.name), options: [...GROUPS], labels: groupLabels, answer: f.group!, why: GROUP_WHY(f) };
  }
  if (task === 'match') {
    const m = pickOf(MATCH_DAY, r);
    const opts = shuffle(m.options, r);
    return {
      task, ask: m.ask, options: opts.map(([k]) => k), labels: Object.fromEntries(opts), answer: m.options[0][0], why: m.why,
    };
  }
  if (task === 'missing') {
    const gap = pickOf(GROUPS, r);
    const plate = shuffle(GROUPS.filter((g) => g !== gap).map((g) => pickOf(inGroup(g), r).pic), r);
    return { task, ask: ASK.missing, plate, options: [...GROUPS], labels: groupLabels, answer: gap, why: MISSING_WHY(gap) };
  }
  if (task === 'odd') {
    /* three from one group, one from another: the groups with three or more */
    const big = GROUPS.filter((g) => inGroup(g).length >= 3);
    const same = pickOf(big, r);
    const three = shuffle(inGroup(same), r).slice(0, 3);
    const odd = pickOf(everyday.filter((f) => f.group !== same), r);
    const four = shuffle([...three, odd], r);
    /* the odd one's group said, as when asked which group it is in: the
       others are on the screen, and it is a line already recorded */
    return { task, ask: ASK.odd, options: four.map((f) => f.pic), labels: foodLabels(four), answer: odd.pic, why: GROUP_WHY(odd) };
  }
  /* the lunchbox: two foods from every group, and two sometimes foods, to pack from */
  const tray = shuffle([...GROUPS.flatMap((g) => shuffle(inGroup(g), r).slice(0, 2)), ...shuffle(sometimes, r).slice(0, 2)], r).map((f) => f.pic);
  return { task, ask: ASK.lunchbox, options: [], labels: {}, answer: GROUPS.join(' '), why: LUNCHBOX.ok, tray };
}

/* ── the lunchbox ────────────────────────────────────────────────────── */

export const LUNCHBOX = {
  ok: 'Your lunchbox has a food from every group!',
  how: 'Tap a food to pack it. Tap it again to take it out.',
  full: 'The lunchbox is full. Tap a food in it to take it out.',
  treat: (f: Food): string => `${cap(f.name)} ${is(f)} a sometimes ${kind(f)}. Swap ${f.plural ? 'them' : 'it'} for an everyday one.`,
  gap: (g: Group): string => `There is no ${GROUP[g].word} food yet. Swap one for a ${GROUP[g].word} food.`,
};

/** what is wrong with a packed lunchbox, first a sometimes food, then a
    group with nothing in it; nothing if it is right */
export function checkLunchbox(pics: readonly string[]): string | null {
  const foods = pics.map(food);
  const treat = foods.find((f) => !f.group);
  if (treat) return LUNCHBOX.treat(treat);
  const gap = GROUPS.find((g) => !foods.some((f) => f.group === g));
  return gap ? LUNCHBOX.gap(gap) : null;
}

/* ── the words, for recording ────────────────────────────────────────── */

export function foodLines(): string[] {
  const out: string[] = [CHEER, ...Object.values(ASK)];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const f of FOODS) {
    out.push(EVERYDAY_ASK(f));
    both(EVERYDAY_WHY(f));
    if (f.group) { out.push(GROUP_ASK(f)); both(GROUP_WHY(f)); }
    else out.push(LUNCHBOX.treat(f));
  }
  for (const g of GROUPS) {
    both(MISSING_WHY(g));
    out.push(LUNCHBOX.gap(g));
  }
  for (const m of MATCH_DAY) { out.push(m.ask); both(m.why); }
  out.push(`Yes! ${LUNCHBOX.ok}`);
  return [...new Set(out)];
}
