/* Bin Sort: what goes in which bin, and what happens to it after.
 *
 * NSW Science and Technology K–6, Stage 1, Earth and Space: Earth's
 * resources, and how they can be looked after by using less, using things
 * again and recycling. Australia's kerbside bins go by the colour of the lid
 * (AS 4123.7): yellow for recycling, green for the garden, red for the rest.
 *
 * A council decides what its bins take, and they do not all agree, so only
 * the things whose bin is the same everywhere are here, as Fuel for the
 * Match keeps only the foods whose group is plain. Not here:
 *   - food scraps, which go in the green bin where a council collects food
 *     and garden waste together (FOGO), and in the red bin where it doesn't;
 *   - plastic bags, wrappers and other soft plastics, which some councils
 *     now take in the yellow bin in a bag of their own;
 *   - pizza boxes, drink cartons, takeaway cups, lids, tissues, foil and
 *     spray cans, which some take and some don't.
 * What is here: paper, cardboard, glass jars, food tins and plastic bottles
 * in the yellow bin; leaves, grass, flowers, weeds and sticks in the green;
 * things that cannot be made into something new in the red; and batteries,
 * phones, laptops and paint in no bin at all, but a drop-off. */

import type { Step } from './maths';

export type Task = 'bin' | 'becomes' | 'reuse' | 'tricky' | 'night';
export interface BinStep extends Step { task: Task }

export const BIN_STEPS: BinStep[] = [
  { name: 'Which bin?', task: 'bin' },
  { name: 'What happens next?', task: 'becomes' },
  { name: 'Use it again', task: 'reuse' },
  { name: 'Careful!', task: 'tricky' },
  { name: 'Bin night', task: 'night' },
];

export const CHEER = 'Bins all sorted!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
export const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* ── the bins ────────────────────────────────────────────────────────── */

/** the three kerbside bins, and no bin at all: a drop-off */
export type Bin = 'yellow' | 'green' | 'red' | 'drop';
export const KERBSIDE: Bin[] = ['yellow', 'green', 'red'];
export const ALL_BINS: Bin[] = ['yellow', 'green', 'red', 'drop'];

/** each bin: its name, what it is for, the colour of its lid, and what
    happens to what is in it */
export const BIN: Record<Bin, { name: string; for: string; lid: string; fate?: Fate }> = {
  yellow: { name: 'Yellow bin', for: 'Recycling', lid: '#F2C12E', fate: 'new' },
  green: { name: 'Green bin', for: 'Garden', lid: '#6CB33E', fate: 'compost' },
  red: { name: 'Red bin', for: 'Rubbish', lid: '#D8362B', fate: 'tip' },
  drop: { name: 'Not in a bin', for: 'Drop-off', lid: '#8C8C8C' },
};

/** what happens to a bin's things once the truck has taken them */
export type Fate = 'new' | 'compost' | 'tip';
export const FATE: Record<Fate, string> = { new: '♻️ Made into new things', compost: '🌱 Made into compost', tip: '🕳️ Buried at the tip' };
export const FATE_WHY: Record<Fate, string> = {
  new: 'The yellow bin goes to the recycling centre, where its things are made into new things.',
  compost: 'The green bin is made into compost, food for the soil in gardens and on farms.',
  tip: 'Most of the red bin is buried at the tip, and never used again. That is why the red bin should be the emptiest!',
};

/* ── the things ──────────────────────────────────────────────────────── */

/** what a recycled thing is made of, and so what it can be made into */
export type Made = 'paper' | 'glass' | 'metal' | 'plastic' | 'garden';
export const MADE: Record<Made, string> = {
  paper: '📄 New paper and boxes', glass: '🫙 New jars and bottles', metal: '🥫 New tins and cans', plastic: '🧴 New plastic things', garden: '🌱 Compost for gardens',
};
export const MADE_WHY: Record<Made, string> = {
  paper: 'Paper and cardboard are made into new paper and boxes.',
  glass: 'Glass is melted and made into new jars and bottles.',
  metal: 'Tins are melted and made into new tins and cans.',
  plastic: 'Plastic bottles are made into new plastic things.',
  garden: 'Leaves, grass and sticks rot down into compost, food for the soil.',
};

/** a thing to throw away: its picture, its name ("a glass jar"), its bin,
    what it is made of if it is recycled, and the reason, where the bin's own
    reason is not enough. `tricky`: a thing that looks as if it goes in
    another bin, kept for the Careful! step */
export interface Thing { pic: string; name: string; bin: Bin; made?: Made; plural?: true; why?: string; tricky?: true }

export const THINGS: Thing[] = [
  { pic: '📰', name: 'a newspaper', bin: 'yellow', made: 'paper' },
  { pic: '📦', name: 'a cardboard box', bin: 'yellow', made: 'paper' },
  { pic: '📄', name: 'a sheet of paper', bin: 'yellow', made: 'paper' },
  { pic: '✉️', name: 'a paper envelope', bin: 'yellow', made: 'paper' },
  { pic: '🫙', name: 'a glass jar', bin: 'yellow', made: 'glass' },
  { pic: '🍯', name: 'an empty honey jar', bin: 'yellow', made: 'glass' },
  { pic: '🥫', name: 'an empty food tin', bin: 'yellow', made: 'metal' },
  { pic: '🧴', name: 'an empty shampoo bottle', bin: 'yellow', made: 'plastic' },
  { pic: '🍂', name: 'fallen leaves', bin: 'green', made: 'garden', plural: true },
  { pic: '🥀', name: 'dead flowers', bin: 'green', made: 'garden', plural: true },
  { pic: '🌿', name: 'grass clippings', bin: 'green', made: 'garden', plural: true },
  { pic: '🌱', name: 'weeds from the garden', bin: 'green', made: 'garden', plural: true },
  { pic: '🪵', name: 'small sticks', bin: 'green', made: 'garden', plural: true },
  { pic: '🧽', name: 'an old sponge', bin: 'red' },
  { pic: '🪥', name: 'an old toothbrush', bin: 'red' },
  { pic: '🎈', name: 'a popped balloon', bin: 'red' },
  { pic: '🖊️', name: 'an empty pen', bin: 'red' },
  { pic: '🖍️', name: 'a worn-down crayon', bin: 'red' },
  { pic: '🪀', name: 'a broken plastic toy', bin: 'red', why: 'A broken plastic toy goes in the red bin. Only plastic bottles and containers go in the yellow bin.', tricky: true },
  { pic: '☕', name: 'a broken mug', bin: 'red', why: 'A mug is not like a glass jar: it cannot be made into a new one. A grown-up wraps it up and puts it in the red bin.', tricky: true },
  { pic: '🔋', name: 'an old battery', bin: 'drop', why: 'Batteries never go in a bin: they can start a fire in the truck. Take them to a battery drop-off.', tricky: true },
  { pic: '📱', name: 'an old phone', bin: 'drop', why: 'An old phone never goes in a bin. Take it to a drop-off, so the metal inside can be used again.', tricky: true },
  { pic: '💻', name: 'an old laptop', bin: 'drop', why: 'An old laptop never goes in a bin. Take it to a drop-off, so what is inside can be used again.', tricky: true },
  { pic: '🪣', name: 'a tin of old paint', bin: 'drop', why: 'Old paint never goes in a bin, or down the drain. Take it to a drop-off.', tricky: true },
];

export const thing = (pic: string): Thing => {
  const t = THINGS.find((x) => x.pic === pic);
  if (!t) throw new Error(`no such thing: ${pic}`);
  return t;
};
/** the things for the first step and bin night: one bin, plainly */
export const PLAIN = THINGS.filter((t) => !t.tricky);

/** why it goes where it goes */
export function whyOf(t: Thing): string {
  if (t.why) return t.why;
  const goes = t.plural ? 'go' : 'goes';
  if (t.bin === 'yellow') return `${cap(t.name)} ${goes} in the yellow bin, to be made into something new.`;
  if (t.bin === 'green') return `${cap(t.name)} ${goes} in the green bin, to be made into compost.`;
  return `${cap(t.name)} ${goes} in the red bin. ${t.plural ? 'They' : 'It'} can't be made into something new.`;
}

/* ── using things again, and the tricky ones ────────────────────────── */

/** a question with its answer first among its options */
export interface Fixed { ask: string; picture: string; options: string[]; why: string }

/** better than any bin: use it again, give it away, fix it. The other
    choice is never also right */
export const REUSE: Fixed[] = [
  { ask: 'Which one can you use again and again?', picture: '🥪', options: ['🍱 A lunchbox', 'Plastic wrap'], why: 'A lunchbox can be washed and used every day. Plastic wrap is used once.' },
  { ask: 'Which one can you use again and again?', picture: '🧼', options: ['🧽 A sponge', '🧻 A paper towel'], why: 'A sponge can be rinsed and used again. A paper towel is used once.' },
  { ask: 'Which one can you use again and again?', picture: '💧', options: ['🚰 A drink bottle you fill up', '🧃 A juice box'], why: 'Fill your drink bottle at the tap, again and again.' },
  { ask: 'Which one can you use again and again?', picture: '🍽️', options: ['🥄 A metal spoon', 'A plastic spoon you throw away'], why: 'A metal spoon can be washed and used again.' },
  { ask: 'Your football boots are too small, but still good. What is best?', picture: '👟', options: ['🎁 Give them to a younger player', '🗑️ Put them in the red bin'], why: 'Someone else can use them again.' },
  { ask: 'Your T-shirt is too small now. What is best?', picture: '👕', options: ['🎁 Give it to someone smaller', '🗑️ Put it in the red bin'], why: 'Someone smaller can wear it again.' },
  { ask: 'You drew on one side of the paper. What is best?', picture: '📄', options: ['✏️ Draw on the other side too', '♻️ Put it in the yellow bin now'], why: 'Use both sides first. Then it can go in the yellow bin.' },
  { ask: 'A wheel came off your toy car. What can you try first?', picture: '🚗', options: ['🔧 Fix it', '🗑️ Put it in the red bin'], why: 'If you can fix it, you can play with it again.' },
  { ask: 'You have a big empty jar. What could you do with it?', picture: '🫙', options: ['✏️ Keep your pencils in it', '🗑️ Put it in the red bin'], why: 'A jar can be used again. When you are done with it, it goes in the yellow bin.' },
];

/** how to put things in the bins, and things that never go in one */
export const TIPS: Fixed[] = [
  { ask: 'Do you put recycling in the yellow bin in a plastic bag?', picture: '🛍️', options: ['No, put it in loose', 'Yes, tie it up in a bag'], why: 'Put recycling in loose. The machines cannot open bags, so bagged recycling goes to the tip.' },
  { ask: 'A jar still has jam in it. What do you do?', picture: '🫙', options: ['🥄 Empty it, then the yellow bin', '🫙 Put it in the yellow bin full'], why: 'Empty it first: jam left in a jar can spoil the paper in the yellow bin.' },
  { ask: 'A cardboard box is too big for the bin. What do you do?', picture: '📦', options: ['✂️ Flatten it so it fits', '📦 Leave it next to the bin'], why: 'Flatten it so it fits in the yellow bin, with the lid shut.' },
  { ask: 'Which one goes in the green bin?', picture: '🌳', options: ['🍂 Fallen leaves', '🔋 An old battery', '🧽 An old sponge'], why: 'Only garden things go in the green bin: leaves, grass, flowers, weeds and sticks.' },
  { ask: 'Which one never goes in any bin?', picture: '🗑️', options: ['🔋 An old battery', '📰 A newspaper', '🍂 Fallen leaves'], why: 'Batteries can start a fire in the truck. Take them to a battery drop-off.' },
];

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  bin: 'Which bin does it go in?',
  where: 'Where does it go?',
  night: 'Bin night! Put each thing in its bin.',
  made: 'What can it be made into?',
  madePlural: 'What can they be made into?',
};
export const fateAsk = (bin: Bin): string => `What happens to the things in the ${bin} bin?`;
export const NIGHT = { ok: 'All sorted for bin night!', wrong: 'Not that bin. Try another one.', how: 'Drag each thing to its bin, or tap it, then tap a bin.' };

export interface BinQuestion {
  task: Task;
  ask: string;
  /** a thing to put in a bin, and the bins it could go in */
  thing?: Thing;
  bins?: Bin[];
  /** bin night: the things to sort, and the bins */
  pile?: Thing[];
  /** a bin to show, for what happens to its things */
  bin?: Bin;
  /** a big picture, for a question with choices */
  picture?: string;
  caption?: string;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));
const fixed = (task: Task, f: Fixed, r: Rand): BinQuestion => ({
  task, ask: f.ask, picture: f.picture, options: shuffle(f.options, r), labels: same(f.options), answer: f.options[0], why: f.why,
});
const binLabels = (bins: Bin[]): Record<string, string> => Object.fromEntries(bins.map((b) => [b, BIN[b].name]));
const toBin = (task: Task, t: Thing, bins: Bin[]): BinQuestion => ({
  task, ask: bins.length > 3 ? ASK.where : ASK.bin, thing: t, bins, caption: cap(t.name), options: bins, labels: binLabels(bins), answer: t.bin, why: whyOf(t),
});

/** bin night's pile: `size` things, every kerbside bin among them, none twice */
export function pileOf(size: number, r: Rand): Thing[] {
  const first = KERBSIDE.map((b) => pickOf(PLAIN.filter((t) => t.bin === b), r));
  const rest = shuffle(PLAIN.filter((t) => !first.includes(t)), r).slice(0, size - first.length);
  return shuffle([...first, ...rest], r);
}

export function binQuestion(task: Task, r: Rand = Math.random): BinQuestion {
  if (task === 'bin') return toBin(task, pickOf(PLAIN, r), KERBSIDE);
  if (task === 'becomes') {
    if (r() < 0.35) {
      const bin = pickOf(KERBSIDE, r);
      const fate = BIN[bin].fate!;
      const options = shuffle(Object.keys(FATE), r);
      return { task, ask: fateAsk(bin), bin, options, labels: FATE, answer: fate, why: FATE_WHY[fate] };
    }
    const t = pickOf(THINGS.filter((x) => x.made), r);
    const made = t.made!;
    const others = shuffle((Object.keys(MADE) as Made[]).filter((m) => m !== made), r).slice(0, 2);
    return {
      task, ask: t.plural ? ASK.madePlural : ASK.made, picture: t.pic, caption: cap(t.name), options: shuffle([made, ...others], r), labels: MADE, answer: made, why: MADE_WHY[made],
    };
  }
  if (task === 'reuse') return fixed(task, pickOf(REUSE, r), r);
  if (task === 'tricky') {
    const roll = r();
    if (roll < 0.3) return fixed(task, pickOf(TIPS, r), r);
    if (roll < 0.85) return toBin(task, pickOf(THINGS.filter((t) => t.tricky), r), ALL_BINS);
    return toBin(task, pickOf(PLAIN, r), ALL_BINS);
  }
  const pile = pileOf(6, r);
  return { task, ask: ASK.night, pile, bins: KERBSIDE, options: [], labels: {}, answer: '', why: NIGHT.ok };
}

/** the lines that are always the same, for the recordings */
export function binLines(): string[] {
  const out: string[] = [CHEER, ASK.bin, ASK.where, ASK.night, ASK.made, ASK.madePlural, NIGHT.wrong, NIGHT.how];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const t of THINGS) {
    out.push(cap(t.name), `${cap(t.name)}. ${ASK.where}`);
    if (!t.tricky) out.push(`${cap(t.name)}. ${ASK.bin}`);
    if (t.made) out.push(`${cap(t.name)}. ${t.plural ? ASK.madePlural : ASK.made}`);
    both(whyOf(t));
  }
  for (const b of KERBSIDE) out.push(fateAsk(b));
  for (const w of [...Object.values(FATE_WHY), ...Object.values(MADE_WHY), NIGHT.ok]) both(w);
  for (const f of [...REUSE, ...TIPS]) { out.push(f.ask); both(f.why); }
  return [...new Set(out)];
}
