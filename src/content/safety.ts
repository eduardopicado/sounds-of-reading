/* Who Can Help?: asking for help and staying safe (NSW PDHPE K–10, Stage
 * 1: help-seeking, the trusted adults in a child's safety network, safe
 * and unsafe situations; and the services' own lessons for children).
 *
 * The answers follow what Australian services teach children:
 * - in an emergency a child tells a grown-up, who calls Triple Zero (000);
 *   only with no grown-up there does the child call 000 (the Triple Zero
 *   Kids' Challenge), and 000 asks "police, fire or ambulance?";
 * - smoke: get down low and go, go, go; clothes on fire: stop, drop, cover
 *   and roll (Fire and Rescue NSW, FireEd);
 * - roads: hold a grown-up's hand, and stop, look, listen and think
 *   (Transport for NSW, Safety Town);
 * - the beach: swim between the red and yellow flags (Surf Life Saving);
 *   the pool: only with a grown-up watching (Royal Life Saving, Keep Watch);
 * - worried or unsafe: say no, go, and tell a grown-up you trust, and keep
 *   telling until someone helps (NSW child protection education);
 * - lost at the shops: stay in the shop and tell a shop worker.
 *
 * Every question has one right answer, the others plainly not it, and the
 * reason said after. Spoken as well as shown, so the words need not be ones
 * he can read yet. */

import type { SciQuestion, SciStep } from './science';

export const SAFETY_STEPS: SciStep[] = [
  { name: 'Who can help?', task: 'who' },
  { name: 'Is it an emergency?', task: 'emergency' },
  { name: 'Calling 000', task: 'call' },
  { name: 'Staying safe', task: 'safe' },
];

export const CHEER = 'Good safe thinking!';

/** a picture, what is happening, the question, the right answer first, and why */
export interface Scene { picture: string; caption: string; ask: string; options: string[]; why: string }

export const WHO: Scene[] = [
  { picture: '🛒', caption: 'You can not find your grown-up at the shops.', ask: 'Who can help?',
    options: ['A shop worker at the counter', 'Nobody: go out to the car park to look', 'Someone who says to come to their car'],
    why: 'Stay in the shop, and tell a shop worker at the counter. They will help find your grown-up.' },
  { picture: '🩹', caption: 'You fall over at school and hurt your knee.', ask: 'Who can help?',
    options: ['The teacher on duty', 'Nobody: hide it and keep playing'],
    why: 'Tell the teacher on duty. They can clean it and look after you.' },
  { picture: '🏖️', caption: 'You get lost at the beach.', ask: 'Who can help?',
    options: ['A lifesaver in red and yellow', 'Nobody: walk home on your own', 'Someone who says to come to their car'],
    why: 'Go to the lifesavers in red and yellow, by the flags. They help lost children find their families.' },
  { picture: '😟', caption: 'Something someone did makes you feel worried or unsafe.', ask: 'Who can you tell?',
    options: ['A grown-up you trust', 'Nobody: keep it a secret'],
    why: 'Tell a grown-up you trust, like Mum, Dad or your teacher. If they do not help, keep telling until someone does.' },
  { picture: '🐶', caption: 'Someone you do not know, at the park, asks you to come and see their puppy.', ask: 'What do you do?',
    options: ['Say no, go away, and tell a grown-up you trust', 'Go with them to see the puppy'],
    why: 'Say no, go away, and tell a grown-up you trust. Never go anywhere with someone you do not know.' },
  { picture: '🤒', caption: 'You feel sick at school.', ask: 'Who can help?',
    options: ['Your teacher', 'Nobody: walk home by yourself'],
    why: 'Tell your teacher. They can take you to the office to call your grown-up.' },
];

/** is it an emergency: something happening, and whether 000 is for it */
export const EMERGENCIES: [string, string, boolean][] = [
  ['👴', 'Grandpa falls over and will not wake up.', true], ['💨', 'The kitchen is full of smoke.', true],
  ['🚗', 'Someone is hurt in a car crash.', true], ['😮‍💨', 'Someone can not breathe properly.', true],
  ['🔥', 'The house next door is on fire.', true],
  ['🧸', 'You can not find your favourite toy.', false], ['🩹', 'You scraped your knee, and it has a little blood on it.', false],
  ['🍦', 'Your ice cream fell on the ground.', false], ['📺', 'The TV will not turn on.', false],
  ['⚽', 'Your friend will not share the ball.', false],
];
export const EMERGENCY_ASK = 'Is it an emergency?';
export const EMERGENCY_LABELS: Record<string, string> = { yes: '🚨 Emergency', no: '🙂 Not an emergency' };
export const EMERGENCY_WHY = {
  yes: 'That is an emergency. Tell a grown-up, who calls Triple Zero, 000. If there is no grown-up, you can call 000 yourself.',
  no: 'That is not an emergency. 000 is for when someone is badly hurt, in danger, or there is a fire.',
};

export const CALL: Scene[] = [
  { picture: '☎️', caption: 'Someone is badly hurt, and there is no grown-up with you.', ask: 'What number do you call?',
    options: ['000', '123', '911'], why: 'In Australia, the emergency number is Triple Zero: 000.' },
  { picture: '🔥', caption: 'The shed is on fire, and nobody is in it.', ask: '000 asks: police, fire or ambulance?',
    options: ['Fire', 'Ambulance', 'Police'], why: 'Ask for fire: firefighters put out fires.' },
  { picture: '🤕', caption: 'Grandma has fallen, and she is badly hurt.', ask: '000 asks: police, fire or ambulance?',
    options: ['Ambulance', 'Fire', 'Police'], why: 'Ask for an ambulance: paramedics look after people who are badly hurt or very sick.' },
  { picture: '🏠', caption: 'Someone is breaking into the house next door.', ask: '000 asks: police, fire or ambulance?',
    options: ['Police', 'Fire', 'Ambulance'], why: 'Ask for the police: they stop people who are breaking the law.' },
  { picture: '📍', caption: 'You are talking to 000.', ask: 'What do they need to know?',
    options: ['Where you are', 'Your favourite food', 'What your pet is called'], why: 'Tell them where you are, so help can find you. Learn your address!' },
];

export const SAFE: Scene[] = [
  { picture: '💨', caption: 'The room is filling with smoke.', ask: 'What do you do?',
    options: ['Get down low and go, go, go', 'Hide under the bed', 'Stop to get your toys'],
    why: 'Smoke rises, so the air down low is cleaner. Get down low and go, go, go: out of the house.' },
  { picture: '🔥', caption: 'Your clothes catch fire.', ask: 'What do you do?',
    options: ['Stop, drop, cover your face and roll', 'Run outside', 'Jump up and down'],
    why: 'Running makes the fire bigger. Stop, drop to the ground, cover your face and roll.' },
  { picture: '🚦', caption: 'You need to cross a busy road.', ask: 'What do you do?',
    options: ['Hold a grown-up\'s hand, then stop, look, listen and think', 'Run across fast', 'Cross between the parked cars'],
    why: 'Hold a grown-up\'s hand every time you cross. Stop, look, listen and think before you step out.' },
  { picture: '🏖️', caption: 'You want a swim at the beach.', ask: 'Where do you swim?',
    options: ['Between the red and yellow flags', 'Where nobody else is swimming', 'Out past the waves'],
    why: 'Lifesavers watch the water between the red and yellow flags.' },
  { picture: '🏊', caption: 'Your friends are in the pool.', ask: 'When can you go in?',
    options: ['When a grown-up is watching', 'Any time, on your own'],
    why: 'Only swim when a grown-up is watching you.' },
  { picture: '🚲', caption: 'You are going for a bike ride.', ask: 'What do you wear on your head?',
    options: ['A helmet, done up', 'Just a cap', 'Nothing'],
    why: 'In Australia, everyone on a bike wears a helmet, done up under the chin.' },
  { picture: '💊', caption: 'You find some tablets that look like lollies.', ask: 'What do you do?',
    options: ['Leave them, and tell a grown-up', 'Eat one to see what it tastes like'],
    why: 'Medicine can make you very sick. Only take it when a grown-up you trust gives it to you.' },
];

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));

const scene = (task: string, s: Scene, r: Rand): SciQuestion => ({
  task, ask: s.ask, picture: s.picture, caption: s.caption, options: shuffle(s.options, r), labels: same(s.options), answer: s.options[0], why: s.why,
});

export function safetyQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'emergency') {
    const [pic, words, yes] = pickOf(EMERGENCIES, r);
    return {
      task, ask: EMERGENCY_ASK, picture: pic, caption: words, options: ['yes', 'no'], labels: EMERGENCY_LABELS,
      answer: yes ? 'yes' : 'no', why: yes ? EMERGENCY_WHY.yes : EMERGENCY_WHY.no,
    };
  }
  return scene(task, pickOf(task === 'who' ? WHO : task === 'call' ? CALL : SAFE, r), r);
}

/** the lines that are always the same, for the recordings */
export function safetyLines(): string[] {
  /* as the frame says them: what is happening, then the question; and the
     reason, after a right answer and after a wrong one */
  const out: string[] = [CHEER];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const s of [...WHO, ...CALL, ...SAFE]) { out.push(`${s.caption} ${s.ask}`); both(s.why); }
  for (const [, words] of EMERGENCIES) out.push(`${words} ${EMERGENCY_ASK}`);
  for (const why of Object.values(EMERGENCY_WHY)) both(why);
  return [...new Set(out)];
}
