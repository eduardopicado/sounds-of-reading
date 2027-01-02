/* Formation Coach: who plays where in a football team, and the sums in a
 * formation.
 *
 * Football knowledge, with Year 1–2 maths in it: a team is 11, the
 * goalkeeper and 10 outfield players, and a formation is written as its
 * defenders, midfielders and forwards (4-4-2), the goalkeeper left out, so
 * its numbers always add to 10. Brazil won the 1958 World Cup playing
 * 4-2-4. */

import type { Step } from './maths';

export type Task = 'job' | 'zone' | 'count' | 'make';
export interface FormationStep extends Step { task: Task }

export const FORMATION_STEPS: FormationStep[] = [
  { name: 'Whose job is it?', task: 'job' },
  { name: 'Where do they play?', task: 'zone' },
  { name: 'Formation sums', task: 'count' },
  { name: 'Set up the formation', task: 'make' },
];

export const CHEER = 'Great coaching!';

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/* ── the positions ───────────────────────────────────────────────────── */

export type Position = 'goalkeeper' | 'defender' | 'midfielder' | 'forward';
export const POSITIONS: Position[] = ['goalkeeper', 'defender', 'midfielder', 'forward'];
export const POSITION: Record<Position, { label: string; zone: Zone; where: string }> = {
  goalkeeper: { label: '🧤 Goalkeeper', zone: 'goal', where: 'in goal' },
  defender: { label: '🛡️ Defender', zone: 'defence', where: 'near their own goal' },
  midfielder: { label: '🔁 Midfielder', zone: 'midfield', where: 'in the middle' },
  forward: { label: '⚽ Forward', zone: 'attack', where: "near the other team's goal" },
};

/** a job, and whose it is: each one plainly one position's */
export const JOBS: [string, Position][] = [
  ['Stops the ball going in the net, and may use their hands', 'goalkeeper'],
  ['Wears different colours from the rest of the team, and dives for the ball', 'goalkeeper'],
  ["Stops the other team's attackers getting near the goal", 'defender'],
  ['Tackles a forward, then clears the ball away from their own goal', 'defender'],
  ['Passes the ball from the defenders to the forwards', 'midfielder'],
  ['Runs up and down the middle of the pitch, helping everyone', 'midfielder'],
  ['Scores goals', 'forward'],
  ["Waits near the other team's goal for a pass to shoot", 'forward'],
];

/** where on the pitch, from his own goal to the other team's */
export type Zone = 'goal' | 'defence' | 'midfield' | 'attack';
export const ZONES: Zone[] = ['attack', 'midfield', 'defence', 'goal'];
export const ZONE_LABEL: Record<Zone, string> = { attack: 'Attack', midfield: 'Midfield', defence: 'Defence', goal: 'Goal' };

/* ── formations ──────────────────────────────────────────────────────── */

type Formation = [number, number, number];
/** defenders, midfielders, forwards: always 10 */
export const FORMATIONS: Formation[] = [[4, 4, 2], [4, 3, 3], [3, 5, 2], [4, 5, 1], [5, 3, 2], [3, 4, 3], [4, 2, 4]];
export const written = (f: readonly number[]): string => f.join('-');

/* ── the questions ───────────────────────────────────────────────────── */

export const ASK = {
  job: 'Whose job is it?',
  zone: (p: Position): string => `Where does a ${p} play? Tap it on the pitch.`,
  make: (f: readonly number[]): string => `Set up ${written(f)}: defenders, then midfielders, then forwards.`,
};
export const jobWhy = (job: string, p: Position): string => `${job}: that is the ${p}.`;
export const zoneWhy = (p: Position): string => `A ${p} plays ${POSITION[p].where}.`;
export const MAKE_SAYS = { fix: 'Not quite: count each line again.', ok: (f: readonly number[]): string => `That is ${written(f)}, with the goalkeeper in goal: 11 players.` };

export interface FormationQuestion {
  task: Task;
  ask: string;
  position?: Position;
  /** the formation asked about or to set up, and for a sum the line hidden */
  formation?: Formation;
  hidden?: number;
  caption?: string;
  options: string[];
  labels: Record<string, string>;
  answer: string;
  why: string;
}

const LINE = ['defenders', 'midfielders', 'forwards'];

/** what the sums ask, and how each is worked out */
const SUM_SAYS = {
  team: (f: Formation): string => `A team plays ${written(f)}. With the goalkeeper, how many players is that?`,
  teamWhy: (f: Formation): string => `${f.join(' + ')} is 10, and the goalkeeper makes 11.`,
  line: (f: Formation, line: number): string => `In ${written(f)}, how many ${LINE[line]} are there?`,
  lineWhy: (f: Formation): string => `${written(f)} is ${f[0]} defenders, ${f[1]} midfielders and ${f[2]} forwards.`,
  out: (f: Formation): string => `In ${written(f)}, how many outfield players are there, not counting the goalkeeper?`,
  outWhy: (f: Formation): string => `${f.join(' + ')} is 10.`,
  hidden: (f: Formation, line: number): string =>
    `There are 10 outfield players in ${f.map((n, i) => (i === line ? '?' : String(n))).join('-')}. How many ${LINE[line]}?`,
  hiddenWhy: (f: Formation, line: number): string => {
    const [a, b] = f.filter((_, i) => i !== line);
    return `${a} + ${b} is ${a + b}, and ${f[line]} more makes 10.`;
  },
};

/** as it is said: the line he has to work out, "4-?-3", is "4, blank, 3",
    and a sum has its plus */
export const asSaid = (text: string): string => text.replace(/ \+ /g, ' plus ')
  .replace(/[\d?](-[\d?]){2}/, (f) => (f.includes('?') ? f.replace('?', 'blank').replace(/-/g, ', ') : f));

/** the sum questions: how many altogether, in a line, or the line hidden */
function countQuestion(r: Rand): FormationQuestion {
  const f = pickOf(FORMATIONS, r);
  const kind = int(r, 4);
  let ask: string;
  let answer: number;
  let why: string;
  let hidden: number | undefined;
  if (kind === 0) {
    ask = SUM_SAYS.team(f);
    answer = 11;
    why = SUM_SAYS.teamWhy(f);
  } else if (kind === 1) {
    const line = int(r, 3);
    ask = SUM_SAYS.line(f, line);
    answer = f[line];
    why = SUM_SAYS.lineWhy(f);
  } else if (kind === 2) {
    ask = SUM_SAYS.out(f);
    answer = 10;
    why = SUM_SAYS.outWhy(f);
  } else {
    hidden = int(r, 3);
    ask = SUM_SAYS.hidden(f, hidden);
    answer = f[hidden];
    why = SUM_SAYS.hiddenWhy(f, hidden);
  }
  const near = [answer + 1, answer - 1, answer + 2, answer - 2].filter((n) => n >= 0 && n !== answer);
  const options = shuffle([answer, ...shuffle(near, r).slice(0, 2)], r).map(String);
  return { task: 'count', ask, formation: f, hidden, options, labels: Object.fromEntries(options.map((o) => [o, o])), answer: String(answer), why };
}

export function formationQuestion(task: Task, r: Rand = Math.random): FormationQuestion {
  if (task === 'job') {
    const [job, p] = pickOf(JOBS, r);
    const options = [...POSITIONS];
    return { task, ask: ASK.job, position: p, caption: job, options, labels: Object.fromEntries(options.map((o) => [o, POSITION[o].label])), answer: p, why: jobWhy(job, p) };
  }
  if (task === 'zone') {
    const p = pickOf(POSITIONS, r);
    return { task, ask: ASK.zone(p), position: p, options: ZONES, labels: ZONE_LABEL, answer: POSITION[p].zone, why: zoneWhy(p) };
  }
  if (task === 'count') return countQuestion(r);
  const f = pickOf(FORMATIONS, r);
  return { task, ask: ASK.make(f), formation: f, options: [], labels: {}, answer: written(f), why: MAKE_SAYS.ok(f) };
}

/** the lines that are always the same, for the recordings */
export function formationLines(): string[] {
  const out: string[] = [CHEER, ASK.job, MAKE_SAYS.fix];
  const both = (why: string): void => { out.push(why, `Yes! ${why}`); };
  for (const [job, p] of JOBS) { out.push(`${job}. ${ASK.job}`); both(jobWhy(job, p)); }
  for (const p of POSITIONS) { out.push(ASK.zone(p)); both(zoneWhy(p)); }
  for (const f of FORMATIONS) {
    out.push(ASK.make(f), SUM_SAYS.team(f), SUM_SAYS.out(f));
    both(MAKE_SAYS.ok(f));
    for (const why of [SUM_SAYS.teamWhy(f), SUM_SAYS.lineWhy(f), SUM_SAYS.outWhy(f)]) both(asSaid(why));
    LINE.forEach((_, i) => { out.push(SUM_SAYS.line(f, i), asSaid(SUM_SAYS.hidden(f, i))); both(asSaid(SUM_SAYS.hiddenWhy(f, i))); });
  }
  return [...new Set(out)];
}
