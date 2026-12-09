/* Good Sport: feelings, being a good teammate, and fair play.
 *
 * NSW PDHPE K–10, Stage 1: recognising and naming feelings in themselves
 * and others, what to do with a big feeling, including others and being
 * kind, and fair play. Told through football moments, with made-up children
 * called by their names (never "he" or "she": a name says it all).
 *
 * Every question has one answer that is plainly right. A feeling to name
 * is offered only beside feelings of the other kind (a goal is never asked
 * as proud or happy, only as proud or sad), since two good feelings can
 * both be true at once; a face is never offered as scared beside surprised,
 * which look alike; and what to do always has one kind choice among
 * choices that are not. */

import type { SciQuestion, SciStep } from './science';

export const SPORT_STEPS: SciStep[] = [
  { name: 'Faces and feelings', task: 'face' },
  { name: 'Big moments', task: 'moment' },
  { name: 'A good teammate', task: 'teammate' },
  { name: 'Fair play', task: 'fair' },
  { name: 'Big feelings', task: 'calm' },
  { name: 'Win or lose', task: 'win-lose' },
];

export const CHEER = 'What a good sport!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const same = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((k) => [k, k]));

/* ── faces ───────────────────────────────────────────────────────────── */

/** a face, the feeling it shows, and how you can tell */
export const FACES: { pic: string; feeling: string; clue: string }[] = [
  { pic: '😄', feeling: 'happy', clue: 'a big smile' },
  { pic: '😢', feeling: 'sad', clue: 'a tear and a frown' },
  { pic: '😠', feeling: 'angry', clue: 'a frown, with eyebrows pulled down' },
  { pic: '😨', feeling: 'scared', clue: 'wide eyes and a worried mouth' },
  { pic: '😲', feeling: 'surprised', clue: 'eyes wide open and a mouth like an O' },
  { pic: '🥱', feeling: 'tired', clue: 'a big yawn' },
];
/** faces too alike to offer side by side */
export const LOOK_ALIKE: [string, string][] = [['scared', 'surprised']];
const alike = (a: string, b: string): boolean => LOOK_ALIKE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export const faceWhy = (f: (typeof FACES)[number]): string => `This face looks ${f.feeling}: ${f.clue}.`;

/* ── feelings in a moment ────────────────────────────────────────────── */

/** the feelings to name, each with its face, good or hard */
export const FEELINGS: Record<string, { label: string; good: boolean }> = {
  happy: { label: '😄 Happy', good: true },
  proud: { label: '😊 Proud', good: true },
  excited: { label: '🤩 Excited', good: true },
  sad: { label: '😢 Sad', good: false },
  angry: { label: '😠 Angry', good: false },
  scared: { label: '😨 Scared', good: false },
  worried: { label: '😟 Worried', good: false },
  disappointed: { label: '😞 Disappointed', good: false },
};

/** a moment: what happens, to whom, the picture, the feeling, and why */
export interface Moment { pic: string; what: string; who: string; feeling: string; why: string }
export const MOMENTS: Moment[] = [
  { pic: '⚽', what: 'Mia scores a goal.', who: 'Mia', feeling: 'proud', why: 'Scoring a goal can make you feel proud.' },
  { pic: '🏆', what: "Leo's team wins the cup.", who: 'Leo', feeling: 'happy', why: 'Winning the cup with your team feels happy.' },
  { pic: '⭐', what: 'Ava is picked to be captain.', who: 'Ava', feeling: 'proud', why: 'Being picked as captain can make you feel proud.' },
  { pic: '👵', what: "Noah's grandma comes to watch the match.", who: 'Noah', feeling: 'happy', why: 'Someone you love coming to watch feels happy.' },
  { pic: '👏', what: 'The coach says Zara played really well.', who: 'Zara', feeling: 'proud', why: 'Hearing you played well can make you feel proud.' },
  { pic: '🎟️', what: 'Tomorrow, Kai is going to a real World Cup match!', who: 'Kai', feeling: 'excited', why: 'Something big to look forward to feels exciting.' },
  { pic: '🙌', what: 'Ruby gets a high five after a great pass.', who: 'Ruby', feeling: 'happy', why: 'A high five from a teammate feels happy.' },
  { pic: '🥅', what: 'Sam misses a penalty in the shoot-out.', who: 'Sam', feeling: 'disappointed', why: 'Missing when you wanted to score feels disappointing.' },
  { pic: '🏟️', what: "Zara's team loses 5 to 0.", who: 'Zara', feeling: 'sad', why: 'Losing a game can make you feel sad.' },
  { pic: '💥', what: 'A player pushes Leo over on purpose.', who: 'Leo', feeling: 'angry', why: 'Being pushed on purpose can make you feel angry.' },
  { pic: '🪟', what: 'The ball breaks a window, and Mia has to tell a grown-up.', who: 'Mia', feeling: 'worried', why: 'Having to own up can make you feel worried. Telling the truth is still the right thing.' },
  { pic: '🐕', what: 'A big dog runs onto the pitch, barking at Noah.', who: 'Noah', feeling: 'scared', why: 'A big barking dog can make you feel scared.' },
  { pic: '🧍', what: 'Kai is left out of the game at lunch.', who: 'Kai', feeling: 'sad', why: 'Being left out can make you feel sad.' },
  { pic: '📋', what: 'Ruby tries really hard, but is not picked for the team.', who: 'Ruby', feeling: 'disappointed', why: 'Not being picked after trying hard feels disappointing.' },
];
export const momentAsk = (m: Moment): string => `How might ${m.who} feel?`;

/* ── what to do ──────────────────────────────────────────────────────── */

/** a question with its one kind answer first */
export interface Fixed { ask: string; picture: string; options: string[]; why: string }

export const TEAMMATE: Fixed[] = [
  { ask: 'A player on your team misses a penalty. What would a good teammate say?', picture: '🥅', options: ['"Good try! Next time."', '"You\'re useless!"', '"Ha ha, you missed!"'], why: 'A good teammate cheers you up when things go wrong.' },
  { ask: 'A new kid wants to join the game at lunch. What do you do?', picture: '🧒', options: ['Ask them to play', 'Say "No, go away"', 'Pretend not to see them'], why: 'Asking someone to join in helps them feel they belong.' },
  { ask: 'Someone on the other team falls over and is hurt. What do you do?', picture: '🤕', options: ['Stop and help them up', 'Keep playing and score', 'Laugh at them'], why: 'Helping someone who is hurt matters more than the game.' },
  { ask: 'Your friend is sad after losing. What could you say?', picture: '😢', options: ['"You played well. Let\'s play again!"', '"Your team is bad."'], why: 'Kind words help a friend feel better.' },
  { ask: 'Two teammates both want to be the goalie. What is fair?', picture: '🧤', options: ['Take turns', 'Grab the gloves and run'], why: 'Taking turns is fair, so everyone gets a go.' },
  { ask: 'A teammate scores a great goal. What do you do?', picture: '🎉', options: ['High five and say "Great goal!"', 'Say "I could have scored that."'], why: 'Cheering for a teammate makes the whole team stronger.' },
];

export const FAIR_OPTIONS = ['fair', 'not'];
export const FAIR_LABELS: Record<string, string> = { fair: '✅ Fair play', not: '❌ Not fair play' };
/** something done in a game, whether it is fair play, and why */
export const FAIR: { pic: string; what: string; fair: boolean; why: string }[] = [
  { pic: '✋', what: 'You touch the ball with your hand, and you tell the referee.', fair: true, why: 'Owning up is fair play, even when nobody saw.' },
  { pic: '🦶', what: 'You trip someone on purpose to get the ball.', fair: false, why: 'Tripping someone on purpose is not fair play: it can hurt them.' },
  { pic: '🧤', what: 'Everyone gets a turn in goal.', fair: true, why: 'Everyone getting a turn is fair play.' },
  { pic: '🤝', what: 'You shake hands with the other team after the game.', fair: true, why: 'Shaking hands after a game is fair play, win or lose.' },
  { pic: '🤕', what: 'You pretend to be hurt, so the referee gives you a free kick.', fair: false, why: 'Pretending to be hurt is cheating. It is not fair play.' },
  { pic: '🔶', what: 'You move the cones to make your goal smaller.', fair: false, why: 'Changing the goal to suit you is cheating. It is not fair play.' },
  { pic: '🧒', what: 'You let the younger kids have a kick too.', fair: true, why: 'Letting everyone join in is fair play.' },
  { pic: '📣', what: 'You shout at the referee when you do not like a call.', fair: false, why: 'Shouting at the referee is not fair play. The referee is doing their best.' },
];
export const FAIR_ASK = 'Is it fair play?';

export const CALM: Fixed[] = [
  { ask: 'You are angry because the referee says it is not a goal. What can you do?', picture: '😠', options: ['Take three slow, deep breaths', 'Kick the ball at someone', 'Shout at the referee'], why: 'Slow, deep breaths help an angry body calm down.' },
  { ask: 'You feel worried before the big game. What can you do?', picture: '😟', options: ['Tell a grown-up how you feel', 'Keep it all inside'], why: 'Talking about a worry can make it feel smaller.' },
  { ask: 'You are sad because your team lost. What can you do?', picture: '😢', options: ['Talk to a friend or a grown-up', 'Throw your boots in the bin'], why: 'Sharing a sad feeling with someone helps.' },
  { ask: 'You are so cross you want to hit someone. What can you do?', picture: '😡', options: ['Walk away and count to ten', 'Hit them'], why: 'Walking away and counting gives a big feeling time to settle. Hitting hurts.' },
  { ask: 'You are scared to be the goalie. What can you do?', picture: '🧤', options: ['Have a go, and ask the coach for help', 'Never play again'], why: 'Trying, with help, is brave.' },
];

export const WIN_LOSE: Fixed[] = [
  { ask: 'Your team won! What does a good sport do?', picture: '🏆', options: ['Shake hands and say "Good game"', 'Tease the other team', 'Say "You are all bad"'], why: 'A good winner is kind to the team that lost.' },
  { ask: 'Your team lost. What does a good sport do?', picture: '🥈', options: ['Say "Well played" to the winners', 'Throw your medal', 'Say the referee cheated'], why: 'A good loser says "well played", and tries again next time.' },
  { ask: 'The other team scores a great goal against you. What does a good sport say?', picture: '⚽', options: ['"Nice goal."', '"That was lucky. You\'re rubbish."'], why: 'A good sport can say well done, even to the other team.' },
  { ask: 'You lose a game of chess to a friend. What does a good sport do?', picture: '♟️', options: ['Say "Good game! Can we play again?"', 'Knock all the pieces over'], why: 'Losing is part of playing. Good sports keep trying.' },
  { ask: 'You win a race at the school carnival. What does a good sport do?', picture: '🏃', options: ['Say "Well done" to the others', 'Laugh at the slowest runner'], why: 'Winning feels good, and being kind feels good too.' },
];

export const FACE_ASK = 'How does this face feel?';

/* ── the questions ───────────────────────────────────────────────────── */

const fixed = (task: string, f: Fixed, r: Rand): SciQuestion => ({
  task, ask: f.ask, picture: f.picture, options: shuffle(f.options, r), labels: same(f.options), answer: f.options[0], why: f.why,
});

export function sportQuestion(task: string, r: Rand = Math.random): SciQuestion {
  if (task === 'face') {
    const f = pickOf(FACES, r);
    /* one at a time, never one that looks like a face already chosen */
    const chosen = [f];
    for (const x of shuffle(FACES, r)) {
      if (chosen.length < 3 && !chosen.some((c) => c === x || alike(c.feeling, x.feeling))) chosen.push(x);
    }
    const options = shuffle(chosen.map((x) => x.feeling), r);
    return { task, ask: FACE_ASK, picture: f.pic, options, labels: Object.fromEntries(options.map((o) => [o, cap(o)])), answer: f.feeling, why: faceWhy(f) };
  }
  if (task === 'moment') {
    const m = pickOf(MOMENTS, r);
    const good = FEELINGS[m.feeling].good;
    /* only feelings of the other kind beside it: never two that could both be true */
    const others = shuffle(Object.keys(FEELINGS).filter((k) => FEELINGS[k].good !== good), r).slice(0, 2);
    const options = shuffle([m.feeling, ...others], r);
    return {
      task, ask: momentAsk(m), picture: m.pic, caption: m.what, options,
      labels: Object.fromEntries(options.map((o) => [o, FEELINGS[o].label])), answer: m.feeling, why: m.why,
    };
  }
  if (task === 'teammate') return fixed(task, pickOf(TEAMMATE, r), r);
  if (task === 'fair') {
    const f = pickOf(FAIR, r);
    return { task, ask: FAIR_ASK, picture: f.pic, caption: f.what, options: FAIR_OPTIONS, labels: FAIR_LABELS, answer: f.fair ? 'fair' : 'not', why: f.why };
  }
  if (task === 'calm') return fixed(task, pickOf(CALM, r), r);
  return fixed(task, pickOf(WIN_LOSE, r), r);
}

/** the lines that are always the same, for the recordings: what is said
    as a question comes up (the moment, then the question), and after */
export function sportLines(): string[] {
  const out: string[] = [CHEER, FACE_ASK];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const f of FACES) both(faceWhy(f));
  for (const m of MOMENTS) { out.push(`${m.what} ${momentAsk(m)}`); both(m.why); }
  for (const f of FAIR) { out.push(`${f.what} ${FAIR_ASK}`); both(f.why); }
  for (const f of [...TEAMMATE, ...CALM, ...WIN_LOSE]) { out.push(f.ask); both(f.why); }
  return [...new Set(out)];
}
