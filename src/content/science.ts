/* The science games: Push or Pull, Life Cycles, Made for the Job, and
 * Dress for the Weather (NSW Science and Technology K–6, Stage 1: Physical
 * World, Living World, Material World, Earth and Space; sun safety is
 * PDHPE's). Each step is a bank of questions with one right answer each,
 * and the reason said after.
 *
 * Pictures are emoji where there is one; a thing with no emoji (a tadpole,
 * a chrysalis) is shown by its name. Spoken as well as shown, so these
 * words need not be ones he can read yet. */

import type { Step } from './maths';

export interface SciQuestion {
  task: string;
  ask: string;
  /** a big picture over the question, and its words */
  picture?: string;
  caption?: string;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
  /** things to tap in order, first to last */
  order?: { pic: string; name: string }[];
  /** the push-or-pull picture: a thing pushed or pulled from one side */
  force?: { thing: string; from: 'left' | 'right'; kind: 'push' | 'pull' };
}

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
export const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const capital = (t: string): string => t[0].toUpperCase() + t.slice(1);
const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));

/** a fixed question: the answer first among its options */
interface Fixed { ask: string; picture?: string; caption?: string; options: string[]; why: string }
const fixed = (task: string, f: Fixed, r: Rand): SciQuestion => ({
  task, ask: f.ask, picture: f.picture, caption: f.caption, options: shuffle(f.options, r), labels: same(f.options), answer: f.options[0], why: f.why,
});

/* ── Push or Pull ─────────────────────────────────────────────────── */

export interface SciStep extends Step { task: string }

export const FORCE_STEPS: SciStep[] = [
  { name: 'Push or pull?', task: 'push-pull' },
  { name: 'Which way will it go?', task: 'which-way' },
  { name: 'A bigger push', task: 'harder' },
  { name: 'Start, stop, turn or squash', task: 'what-it-does' },
  /* after the others, so a saved step keeps its place */
  { name: 'Smooth or rough?', task: 'surface' },
];

/** things done, and whether each is a push or a pull; none says "push" or "pull" */
export const ACTIONS: [string, string, 'push' | 'pull'][] = [
  ['⚽', 'Kick a ball', 'push'], ['🏏', 'Hit a ball with a bat', 'push'], ['🤾', 'Throw a ball', 'push'],
  ['🔘', 'Press a button', 'push'], ['🛝', 'Help a friend go higher on the swing', 'push'], ['🛴', 'Ride a scooter, one foot on the ground', 'push'],
  ['🏀', 'Bounce a basketball', 'push'], ['🪥', 'Squeeze the toothpaste', 'push'],
  ['🪢', 'Tug of war', 'pull'], ['🥋', 'Grip the gi in jiu-jitsu', 'pull'], ['🥕', 'Take a carrot out of the ground', 'pull'],
  ['🧦', 'Take off a sock', 'pull'], ['🎣', 'Reel in a fish', 'pull'], ['🛷', 'Drag a sled up a hill', 'pull'],
  ['🗄️', 'Open a drawer by its handle', 'pull'], ['🎁', 'Open a Christmas cracker with a friend', 'pull'],
];
/** which way a push or a pull sends a thing, and why */
const WAY_SAYS = {
  ask: (name: string, kind: 'push' | 'pull', from: string): string => `The ${name} is ${kind === 'push' ? 'pushed' : 'pulled'} from the ${from}. Which way will it move?`,
  why: (kind: 'push' | 'pull', goes: string): string =>
    (kind === 'push' ? `A push sends it away from the hand: to the ${goes}.` : `A pull brings it towards the hand: to the ${goes}.`),
};
const PUSH_WHY = { push: 'It moves away from you: that is a push.', pull: 'It comes towards you: that is a pull.' };

const PUSH_ASK = 'Is it a push or a pull?';
const DOES_ASK = 'What does the push or pull do?';

export const FORCE_THINGS = [{ id: 'ball', pic: '⚽', name: 'ball' }, { id: 'box', pic: '📦', name: 'box' }, { id: 'cart', pic: '🛒', name: 'trolley' }];

export const HARDER: Fixed[] = [
  { ask: 'Which kick sends the ball further?', picture: '🦶⚽', options: ['A hard kick', 'A soft kick'], why: 'A bigger push makes the ball go further.' },
  { ask: 'Which push makes the swing go higher?', picture: '🛝', options: ['A big push', 'A small push'], why: 'A bigger push makes the swing go higher.' },
  { ask: 'Which throw goes further?', picture: '🤾', options: ['A strong throw', 'A gentle throw'], why: 'A stronger push goes further.' },
  { ask: 'Which kick makes the ball go just a little way?', picture: '🦶⚽', options: ['A soft kick', 'A hard kick'], why: 'A small push only moves it a little way.' },
  { ask: 'Which push makes the trolley go faster?', picture: '🛒', options: ['A big push', 'A small push'], why: 'A bigger push makes it go faster.' },
];

/** the same push on different ground: a smooth one lets a thing go further,
    a rough or soft one rubs on it and slows it down (friction, in his words) */
export const SURFACE: Fixed[] = [
  { ask: 'The same push on ice and on carpet. Where does the ball go further?', picture: '🧊⚽', options: ['On ice', 'On carpet'],
    why: 'Ice is smooth, so the ball slides further. Carpet is rough: it rubs on the ball and slows it down.' },
  { ask: 'The same kick on short grass and on long grass. Where does the ball roll further?', picture: '⚽🌱', options: ['On short grass', 'On long grass'],
    why: 'Long grass rubs on the ball and slows it down, so it rolls further on short grass.' },
  { ask: 'The same push on sand and on a smooth floor. Where does the ball stop sooner?', picture: '🏖️⚽', options: ['On sand', 'On a smooth floor'],
    why: 'Sand is soft and rough, so it slows the ball down and stops it sooner.' },
  { ask: 'Where does a ball roll furthest with the same push?', picture: '⚽', options: ['On a smooth floor', 'On carpet', 'On sand'],
    why: 'The smoother the ground, the further the ball rolls.' },
  { ask: 'Where is a trolley hardest to push?', picture: '🛒', options: ['On sand', 'On a smooth floor'],
    why: 'The wheels sink into the sand, and it rubs on them, so it is hard to push.' },
  { ask: 'Why do football boots have studs?', picture: '👟', options: ['To grip the grass', 'To slide on the grass'],
    why: 'Studs grip the ground, so you do not slip over.' },
  { ask: 'Which slide is faster?', picture: '🛝', options: ['A smooth, shiny slide', 'A slide covered in sand'],
    why: 'Sand rubs on you and slows you down. A smooth slide lets you go fast.' },
  { ask: 'You slide in your socks. Where do you slide further?', picture: '🧦', options: ['On a shiny wooden floor', 'On a rug'],
    why: 'A shiny floor is smooth, so you slide further. A rug is rough and stops you.' },
];

export const DOES = { start: 'Starts it moving', stop: 'Stops it', turn: 'Turns it', shape: 'Changes its shape' };
const doesWhy = (does: keyof typeof DOES): string =>
  `It ${DOES[does].toLowerCase()}. A push or a pull can start something, stop it, turn it, or change its shape.`;
export const WHAT_IT_DOES: [string, string, keyof typeof DOES][] = [
  ['🧤', 'The goalie catches the ball.', 'stop'], ['⚽', 'Kick-off: the ball sits still, then it is kicked.', 'start'],
  ['🗣️', 'A header sends the ball off the other way.', 'turn'], ['🟫', 'You squash a ball of play-dough flat.', 'shape'],
  ['🎯', 'You stretch a rubber band.', 'shape'], ['🛝', 'You push a swing that was still.', 'start'],
  ['🏏', 'The batter hits the ball back the way it came.', 'turn'], ['🧺', 'You catch a ball in your hands.', 'stop'],
  ['🥫', 'You stand on an empty can and it goes flat.', 'shape'],
];

export function forceQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'push-pull') {
    const [pic, words, kind] = pickOf(ACTIONS, r);
    return { task, ask: PUSH_ASK, picture: pic, caption: words, options: ['push', 'pull'], labels: { push: '🫸 Push', pull: '🫷 Pull' }, answer: kind, why: `${words}: ${PUSH_WHY[kind]}` };
  }
  if (task === 'which-way') {
    const thing = pickOf(FORCE_THINGS, r);
    const from = r() < 0.5 ? 'left' : 'right';
    const kind = r() < 0.5 ? 'push' : 'pull';
    /* a push sends it away from the hand; a pull brings it towards the hand */
    const goes = (kind === 'push') === (from === 'left') ? 'right' : 'left';
    return {
      task, ask: WAY_SAYS.ask(thing.name, kind, from),
      options: ['left', 'right'], labels: { left: '⬅️ Left', right: '➡️ Right' }, answer: goes, force: { thing: thing.pic, from, kind },
      why: WAY_SAYS.why(kind, goes),
    };
  }
  if (task === 'harder') return fixed(task, pickOf(HARDER, r), r);
  if (task === 'surface') return fixed(task, pickOf(SURFACE, r), r);
  const [pic, words, does] = pickOf(WHAT_IT_DOES, r);
  const keys = Object.keys(DOES) as (keyof typeof DOES)[];
  return {
    task, ask: DOES_ASK, picture: pic, caption: words, options: shuffle(keys, r), labels: DOES, answer: does,
    why: doesWhy(does),
  };
}

/* ── Life Cycles ──────────────────────────────────────────────────── */

export const LIFE_STEPS: SciStep[] = [
  { name: 'Living or not living?', task: 'living' },
  { name: 'What does it grow into?', task: 'grows' },
  { name: 'A life cycle in order', task: 'cycle' },
  { name: 'What do living things need?', task: 'needs' },
];

/** things, and whether they are alive; the tricky ones move or grow but are not */
export const THINGS: [string, string, boolean, string?][] = [
  ['🐶', 'a dog', true], ['🌳', 'a tree', true], ['🪨', 'a rock', false], ['⚽', 'a ball', false], ['🐟', 'a fish', true],
  ['🚗', 'a car', false, 'It moves, but it does not grow, eat or have young.'], ['🌻', 'a sunflower', true], ['🐦', 'a bird', true],
  ['🪑', 'a chair', false], ['🪱', 'a worm', true], ['👟', 'a shoe', false], ['🍄', 'a mushroom', true], ['🧸', 'a teddy', false],
  ['🐜', 'an ant', true], ['🌵', 'a cactus', true], ['🔥', 'a fire', false, 'It grows and moves, but it does not eat, breathe or have young.'],
  ['🤖', 'a robot', false, 'It moves, but it does not grow, eat or have young.'], ['☁️', 'a cloud', false, 'It moves and changes, but it is not alive.'],
];

const LIVING_SAYS = {
  ask: (name: string): string => `Is ${name} living or not living?`,
  living: (name: string): string => `${capital(name)} is living: it grows, needs food and water, and has young.`,
  not: 'It does not grow, eat or breathe: it is not living.',
};

export const GROWS: [string, string, string, string][] = [
  ['🐣', 'a chick', '🐔', 'a hen'], ['🐛', 'a caterpillar', '🦋', 'a butterfly'], ['🐶', 'a puppy', '🐕', 'a dog'],
  ['🐱', 'a kitten', '🐈', 'a cat'], ['🌱', 'a seedling', '🌻', 'a sunflower'], ['👶', 'a baby', '🧑', 'a grown-up'],
  ['', 'a tadpole', '🐸', 'a frog'], ['', 'a joey', '🦘', 'a kangaroo'], ['', 'a lamb', '🐑', 'a sheep'], ['', 'a calf', '🐄', 'a cow'],
];

export const CYCLES: { name: string; stages: { pic: string; name: string }[] }[] = [
  { name: 'a butterfly', stages: [{ pic: '🥚', name: 'egg' }, { pic: '🐛', name: 'caterpillar' }, { pic: '', name: 'chrysalis' }, { pic: '🦋', name: 'butterfly' }] },
  { name: 'a frog', stages: [{ pic: '🫧', name: 'frogspawn' }, { pic: '', name: 'tadpole' }, { pic: '', name: 'froglet' }, { pic: '🐸', name: 'frog' }] },
  { name: 'a chicken', stages: [{ pic: '🥚', name: 'egg' }, { pic: '🐣', name: 'chick' }, { pic: '🐔', name: 'hen' }] },
  { name: 'a sunflower', stages: [{ pic: '🌰', name: 'seed' }, { pic: '🌱', name: 'seedling' }, { pic: '🌿', name: 'plant' }, { pic: '🌻', name: 'flower' }] },
  { name: 'a person', stages: [{ pic: '👶', name: 'baby' }, { pic: '🧒', name: 'child' }, { pic: '🧑', name: 'grown-up' }, { pic: '🧓', name: 'older person' }] },
];

/** a life cycle in order, said: "Egg, then chick, then hen." */
const stagesSaid = (c: (typeof CYCLES)[number]): string => `${capital(c.stages.map((s) => s.name).join(', then '))}.`;

export const NEEDS: Fixed[] = [
  { ask: 'What does a plant need to grow?', picture: '🌱', options: ['Water', 'Paint', 'A blanket'], why: 'Plants need water, light and air to grow.' },
  { ask: 'What does a plant need from the sky?', picture: '🌱', options: ['Sunlight', 'Snow', 'Rocks'], why: 'Plants need light from the Sun to make their food.' },
  { ask: 'What do all animals need?', picture: '🐾', options: ['Food', 'Shoes', 'A television'], why: 'Every animal needs food, water and air.' },
  { ask: 'What does a fish need to live in?', picture: '🐟', options: ['Water', 'Sand', 'A box'], why: 'A fish lives in water, and breathes there with its gills.' },
  { ask: 'Where does a bird keep its eggs safe?', picture: '🐦', options: ['In a nest', 'In a puddle', 'On a road'], why: 'A nest is a bird\'s shelter: living things need somewhere safe.' },
  { ask: 'What do people need every day?', picture: '🧒', options: ['Water to drink', 'A football', 'A phone'], why: 'People need water, food, air and shelter. A football is just fun!' },
];

export function lifeQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'living') {
    const [pic, name, alive, tricky] = pickOf(THINGS, r);
    return {
      task, ask: LIVING_SAYS.ask(name), picture: pic, caption: name, options: ['living', 'not'], labels: { living: '🌱 Living', not: '🪨 Not living' },
      answer: alive ? 'living' : 'not', why: alive ? LIVING_SAYS.living(name) : tricky ?? LIVING_SAYS.not,
    };
  }
  if (task === 'grows') {
    const [pic, young, , adult] = pickOf(GROWS, r);
    const others = shuffle(GROWS.filter((g) => g[3] !== adult), r).slice(0, 2);
    const options = shuffle([adult, ...others.map((g) => g[3])], r);
    const pics = Object.fromEntries([...GROWS.map((g) => [g[3], g[2]])]);
    return {
      task, ask: `What does ${young} grow into?`, picture: pic || undefined, caption: young, options,
      labels: Object.fromEntries(options.map((o) => [o, `${pics[o]} ${capital(o)}`])), answer: adult,
      why: `${capital(young)} grows into ${adult}.`,
    };
  }
  if (task === 'cycle') {
    const c = pickOf(CYCLES, r);
    return {
      task, ask: `Put the life cycle of ${c.name} in order.`, options: [], labels: {}, answer: c.stages.map((s) => s.name).join(', '), order: c.stages,
      why: stagesSaid(c),
    };
  }
  return fixed(task, pickOf(NEEDS, r), r);
}

/* ── Made for the Job ─────────────────────────────────────────────── */

export const MATERIAL_STEPS: SciStep[] = [
  { name: 'What is it made of?', task: 'made-of' },
  { name: 'What is it like?', task: 'property' },
  { name: 'Best for the job', task: 'best' },
  { name: 'Bend, twist, stretch and mix', task: 'change' },
];

export const MATERIALS = ['glass', 'metal', 'wood', 'plastic', 'paper', 'fabric', 'rubber'] as const;
export const MADE_OF: [string, string, (typeof MATERIALS)[number]][] = [
  ['🪟', 'a window', 'glass'], ['🥄', 'a spoon', 'metal'], ['🪑', 'a wooden chair', 'wood'], ['🧴', 'a shampoo bottle', 'plastic'],
  ['📖', 'a book', 'paper'], ['👕', 'a T-shirt', 'fabric'], ['🛞', 'a tyre', 'rubber'], ['🪙', 'a coin', 'metal'], ['✏️', 'a pencil', 'wood'],
  ['🥢', 'chopsticks', 'wood'], ['🧦', 'a sock', 'fabric'], ['🔑', 'a key', 'metal'],
];
export const PROPERTY: Record<(typeof MATERIALS)[number], [string, string, string]> = {
  /* what it is like, and two things it is not */
  glass: ['see-through', 'soft', 'bendy'], metal: ['strong and hard', 'soft', 'see-through'], wood: ['hard', 'see-through', 'stretchy'],
  plastic: ['waterproof', 'see-through always', 'soft as wool'], paper: ['easy to tear', 'waterproof', 'see-through'],
  fabric: ['soft and bendy', 'hard', 'see-through'], rubber: ['bendy and stretchy', 'see-through', 'easy to tear'],
};
export const BEST: Fixed[] = [
  { ask: 'Which is best for a raincoat?', picture: '🌧️', options: ['Plastic', 'Paper', 'Wool'], why: 'Plastic is waterproof: the rain runs off it.' },
  { ask: 'Which is best for a window?', picture: '🪟', options: ['Glass', 'Wood', 'Metal'], why: 'Glass is see-through, so the light comes in.' },
  { ask: 'Which is best for a goal net?', picture: '🥅', options: ['String', 'Glass', 'Paper'], why: 'String is strong and bendy, and the net has holes so it is light.' },
  { ask: 'Which is best for a pillow?', picture: '🛏️', options: ['Soft fabric', 'Wood', 'Metal'], why: 'Soft fabric is comfortable to sleep on.' },
  { ask: 'Which is best for a cooking pot?', picture: '🍲', options: ['Metal', 'Plastic', 'Paper'], why: 'Metal is strong and does not melt on the stove.' },
  { ask: 'Which is best for a bike tyre?', picture: '🚲', options: ['Rubber', 'Glass', 'Paper'], why: 'Rubber is bendy and grips the road.' },
  { ask: 'Which is best for shin pads?', picture: '⚽', options: ['Hard plastic', 'Paper', 'Wool'], why: 'Hard plastic is strong, and stops a kick from hurting.' },
  { ask: 'Which is best for a jiu-jitsu gi?', picture: '🥋', options: ['Thick cotton', 'Paper', 'Glass'], why: 'Thick cotton is strong for gripping, and soft on your skin.' },
  { ask: 'Which is best for gumboots?', picture: '🥾', options: ['Rubber', 'Wool', 'Paper'], why: 'Rubber is waterproof and bendy.' },
];
/* Stage 1: materials changed by bending, twisting and stretching, and combined */
export const CHANGE: Fixed[] = [
  { ask: 'You squash play-dough flat. What changed?', picture: '🟫', options: ['Its shape', 'What it is made of', 'Its colour'], why: 'Squashing changes its shape; it is still play-dough.' },
  { ask: 'You stretch a rubber band, then let go. What happens?', picture: '🎯', options: ['It goes back', 'It stays long', 'It turns to water'], why: 'Rubber is stretchy: it goes back to its shape.' },
  { ask: 'You twist a pipe cleaner. What happens when you let go?', picture: '〰️', options: ['It stays twisted', 'It goes back straight', 'It melts'], why: 'The wire inside bends and stays bent.' },
  { ask: 'You fold a sheet of paper. What changed?', picture: '📄', options: ['Its shape', 'What it is made of', 'How heavy it is'], why: 'Folding bends the paper into a new shape; it is still paper.' },
  { ask: 'You mix flour and water. What do you get?', picture: '🥣', options: ['Dough', 'Ice', 'Sand'], why: 'Flour and water combine to make dough.' },
  { ask: 'You mix sand and water. What do you get?', picture: '🏖️', options: ['Wet sand for building', 'Glass', 'Paper'], why: 'Sand and water combine into wet sand that holds a shape.' },
  { ask: 'You bend a wooden stick too far. What happens?', picture: '🪵', options: ['It snaps', 'It stretches', 'It goes soft'], why: 'Wood is hard and not bendy: bent too far, it breaks.' },
  { ask: 'What happens to ice in the sun?', picture: '🧊☀️', options: ['It melts into water', 'It gets bigger', 'It turns to stone'], why: 'Heat melts ice into water.' },
  { ask: 'What happens to chocolate in a hot car?', picture: '🍫🚗', options: ['It melts', 'It freezes', 'It gets harder'], why: 'Heat melts chocolate. It goes hard again when it cools.' },
];

export function materialQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'made-of') {
    const [pic, name, m] = pickOf(MADE_OF, r);
    const options = shuffle([m, ...shuffle(MATERIALS.filter((x) => x !== m), r).slice(0, 2)], r);
    return {
      task, ask: `What is ${name} made of?`, picture: pic, caption: name, options, labels: Object.fromEntries(options.map((o) => [o, o[0].toUpperCase() + o.slice(1)])),
      answer: m, why: `${capital(name)} is made of ${m}.`,
    };
  }
  if (task === 'property') {
    const m = pickOf(MATERIALS, r);
    const [yes, ...no] = PROPERTY[m];
    return fixed(task, { ask: `What is ${m} like?`, caption: m, options: [yes, ...no], why: `${capital(m)} is ${yes}.` }, r);
  }
  if (task === 'best') return fixed(task, pickOf(BEST, r), r);
  return fixed(task, pickOf(CHANGE, r), r);
}

/* ── Dress for the Weather ────────────────────────────────────────── */

export const WEATHER_STEPS: SciStep[] = [
  { name: 'What is the weather?', task: 'weather' },
  { name: 'What to wear', task: 'wear' },
  { name: 'Slip, Slop, Slap, Seek, Slide', task: 'sun' },
  { name: 'The seasons', task: 'seasons' },
];

export const WEATHER: [string, string][] = [
  ['☀️', 'Sunny'], ['🌧️', 'Rainy'], ['❄️', 'Snowy'], ['💨', 'Windy'], ['⛈️', 'Stormy'], ['☁️', 'Cloudy'], ['🌫️', 'Foggy'],
];
export const WEAR: Fixed[] = [
  { ask: 'It is raining at training. What do you need?', picture: '🌧️', options: ['🧥 A raincoat', '🕶️ Sunglasses', '🩳 Swimmers'], why: 'A raincoat keeps the rain off.' },
  { ask: 'It is hot and sunny. What do you need?', picture: '☀️', options: ['👒 A sun hat', '🧣 A scarf', '🧤 Gloves'], why: 'A sun hat keeps the sun off your face and neck.' },
  { ask: 'It is cold and windy. What do you need?', picture: '💨', options: ['🧥 A warm jacket', '🩳 Shorts only', '🕶️ Sunglasses'], why: 'A warm jacket keeps the cold wind out.' },
  { ask: 'It is snowing. What do you need for your hands?', picture: '❄️', options: ['🧤 Gloves', '🩴 Thongs', '🕶️ Sunglasses'], why: 'Gloves keep your hands warm in the snow.' },
  { ask: 'There is lightning. Where should you go?', picture: '⛈️', options: ['🏠 Inside', '🌳 Under a tree', '⚽ Onto the pitch'], why: 'In a storm, go inside: never under a tree.' },
];
export const SUN: Fixed[] = [
  { ask: 'Slip on a what?', picture: '☀️', options: ['👕 A shirt', '🧤 Gloves', '🧣 A scarf'], why: 'Slip on a shirt that covers your shoulders.' },
  { ask: 'Slop on some what?', picture: '☀️', options: ['🧴 Sunscreen', '🍦 Ice cream', '💧 Water'], why: 'Slop on sunscreen, and put more on after a swim.' },
  { ask: 'Slap on a what?', picture: '☀️', options: ['👒 A hat', '🥾 Boots', '🎒 A bag'], why: 'Slap on a hat that shades your face, ears and neck.' },
  { ask: 'Seek some what?', picture: '☀️', options: ['🌳 Shade', '🌊 Waves', '☀️ More sun'], why: 'Seek shade, out of the sun.' },
  { ask: 'Slide on some what?', picture: '☀️', options: ['🕶️ Sunglasses', '🧦 Socks', '🧤 Gloves'], why: 'Slide on sunglasses to keep your eyes safe.' },
  { ask: 'When is the sun strongest?', picture: '☀️', options: ['🕛 The middle of the day', '🌙 At night', '🌅 Very early morning'], why: 'The sun is strongest in the middle of the day.' },
];
export const SEASONS: Fixed[] = [
  { ask: 'Which season is the hottest?', picture: '☀️', options: ['Summer', 'Winter', 'Autumn', 'Spring'], why: 'Summer is the hottest season.' },
  { ask: 'Which season is the coldest?', picture: '❄️', options: ['Winter', 'Summer', 'Spring', 'Autumn'], why: 'Winter is the coldest season.' },
  { ask: 'In which season do leaves fall off many trees?', picture: '🍂', options: ['Autumn', 'Spring', 'Summer', 'Winter'], why: 'In autumn many trees drop their leaves.' },
  { ask: 'In which season do lots of flowers come out?', picture: '🌸', options: ['Spring', 'Autumn', 'Winter', 'Summer'], why: 'In spring the flowers come out.' },
  { ask: 'In Australia, which season is Christmas in?', picture: '🎄', options: ['Summer', 'Winter', 'Autumn', 'Spring'], why: 'In Australia, and in Brazil, Christmas is in summer.' },
  { ask: 'In Australia, which season is July in?', picture: '🗓️', options: ['Winter', 'Summer', 'Spring', 'Autumn'], why: 'In Australia, July is in winter.' },
];

const weatherSaid = (name: string): string => `It is ${name.toLowerCase()}.`;

export function weatherQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'weather') {
    const [pic, name] = pickOf(WEATHER, r);
    const options = shuffle([name, ...shuffle(WEATHER.filter((w) => w[1] !== name), r).slice(0, 2).map((w) => w[1])], r);
    return { task, ask: 'What is the weather?', picture: pic, options, labels: same(options), answer: name, why: weatherSaid(name) };
  }
  if (task === 'wear') return fixed(task, pickOf(WEAR, r), r);
  if (task === 'sun') return fixed(task, pickOf(SUN, r), r);
  return fixed(task, pickOf(SEASONS, r), r);
}

export const CHEERS = { force: 'Good pushing and pulling!', life: 'Good science!', material: 'Good choosing!', weather: 'Good weather watching!' };

/** a question as it is said: what the picture shows first, unless the
    question names it already */
export const questionSaid = (q: Pick<SciQuestion, 'task' | 'ask' | 'caption'>): string =>
  (q.caption && !['living', 'made-of', 'grows', 'property'].includes(q.task)
    ? `${q.caption}${/[.!?]$/.test(q.caption) ? '' : '.'} ${q.ask}` : q.ask);

/** the lines that are always the same, for the recordings */
export function scienceLines(): string[] {
  const out: string[] = [...Object.values(CHEERS), PUSH_ASK, DOES_ASK, 'What is the weather?'];
  for (const [, w, k] of ACTIONS) out.push(questionSaid({ task: 'push-pull', caption: w, ask: PUSH_ASK }), `${w}: ${PUSH_WHY[k]}`);
  for (const kind of ['push', 'pull'] as const) {
    for (const side of ['left', 'right']) {
      out.push(WAY_SAYS.why(kind, side), `Yes! ${WAY_SAYS.why(kind, side)}`);
      for (const thing of FORCE_THINGS) out.push(WAY_SAYS.ask(thing.name, kind, side));
    }
  }
  for (const [, w, does] of WHAT_IT_DOES) out.push(questionSaid({ task: 'what-it-does', caption: w, ask: DOES_ASK }), doesWhy(does));
  for (const [, name, alive] of THINGS) out.push(LIVING_SAYS.ask(name), alive ? LIVING_SAYS.living(name) : LIVING_SAYS.not);
  for (const c of CYCLES) out.push(stagesSaid(c));
  for (const [, name] of WEATHER) out.push(weatherSaid(name));
  for (const f of [...HARDER, ...SURFACE, ...NEEDS, ...BEST, ...CHANGE, ...WEAR, ...SUN, ...SEASONS]) out.push(f.ask, f.why);
  for (const [, , , tricky] of THINGS) if (tricky) out.push(tricky);
  for (const [, young, , adult] of GROWS) out.push(`What does ${young} grow into?`, `${capital(young)} grows into ${adult}.`);
  for (const c of CYCLES) out.push(`Put the life cycle of ${c.name} in order.`);
  for (const [, name, m] of MADE_OF) out.push(`What is ${name} made of?`, `${capital(name)} is made of ${m}.`);
  for (const m of MATERIALS) out.push(`What is ${m} like?`, `${capital(m)} is ${PROPERTY[m][0]}.`);
  return [...new Set(out)];
}
