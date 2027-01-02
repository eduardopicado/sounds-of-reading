/* Futebol de Botão: hitting the ball at an angle.
 *
 * It began as the table game, with a flick, a goleiro and three touches, and
 * the angles drawn on top. That was two lessons at once: a new layout every
 * time and lines all over the table, with the angles the smallest part of it.
 * Now the angle is the whole task. The ball is always in the same place, on
 * the line along the bottom of half a dial, and each question is one shot:
 * turn the arrow to the angle, and hit it.
 *
 * An angle is how far he has turned from the line on the right, as on a
 * protractor read from its inside numbers: 0° is along the line, 90° is
 * straight up the table, 180° is the line the other way.
 *
 * The arrow clicks round in steps, never by less than he can see, so a
 * steady finger is not what is being tested: on a dial it stops only at the
 * marks. Only the last step, which has no dial, forgives a near miss. */

import { pick, shuffle } from '../lib/random';
import type { Step } from './maths';

export type AngleTask = 'kind' | 'live' | 'dial' | 'read' | 'ticks' | 'wider' | 'guess';

export interface AngleStep extends Step {
  /**
   * kind: a right angle, one smaller (acute) or one wider (obtuse);
   * live: an angle in degrees, with the degrees shown as he turns;
   * dial: found on a dial with a number every 30°;
   * read: the ball has gone, and he says what angle it went at;
   * ticks: only 0, 90 and 180 have numbers, and he counts the marks in tens;
   * wider: so many degrees wider or narrower than a shot he can see;
   * guess: no dial at all.
   */
  task: AngleTask;
  /** a number on the dial every so many degrees, and a mark; 0 for none */
  numbers: number;
  marks: number;
  /** how far the arrow clicks round at a time */
  snap: number;
  /** how far out still counts */
  near: number;
}

export const ANGLE_STEPS: AngleStep[] = [
  { name: 'Square corners', task: 'kind', numbers: 0, marks: 0, snap: 15, near: 0 },
  { name: 'Watch the degrees', task: 'live', numbers: 90, marks: 45, snap: 5, near: 0 },
  { name: 'Find it on the dial', task: 'dial', numbers: 30, marks: 15, snap: 15, near: 0 },
  { name: 'What angle was it?', task: 'read', numbers: 30, marks: 15, snap: 15, near: 0 },
  { name: 'Count the marks', task: 'ticks', numbers: 90, marks: 10, snap: 10, near: 0 },
  { name: 'Wider and narrower', task: 'wider', numbers: 90, marks: 10, snap: 10, near: 0 },
  { name: 'No dial', task: 'guess', numbers: 0, marks: 0, snap: 5, near: 10 },
];

export type AngleKind = 'right' | 'acute' | 'obtuse';

export interface AngleQuestion {
  task: AngleTask;
  /** written above the table, and said, a sentence at a time so each can be
      a recording */
  ask: string[];
  /** the angle to make, or that the ball went at; for an acute or an obtuse
      one any will do, and this is the one he is shown after a miss */
  target: number;
  kind?: AngleKind;
  /** wider: the shot already on the table, and how much to change it by */
  first?: number;
  by?: number;
  /** read: the angles to choose from */
  options?: number[];
  near: number;
  /** the same question however it is asked, so none comes straight back */
  key: string;
}

/* the ones worth knowing by sight first, each a multiple of 15 */
const KNOWN = [90, 45, 135, 30, 60, 120, 150];
const every = (n: number): number[] => Array.from({ length: 180 / n - 1 }, (_, i) => (i + 1) * n);

/** the angles a step asks for */
export function targetsFor(task: AngleTask): number[] {
  switch (task) {
    case 'kind': case 'live': case 'guess': return KNOWN;
    case 'dial': case 'read': return every(15);
    /* counted in tens from 90 or from an end, so never the numbers themselves */
    case 'ticks': return every(10).filter((d) => d !== 90);
    case 'wider': return every(10);
  }
}

const KIND_ASKS: Record<AngleKind, string> = {
  right: 'Hit it at a right angle: a square corner.',
  acute: 'Hit it at an acute angle: smaller than a right angle.',
  obtuse: 'Hit it at an obtuse angle: wider than a right angle.',
};
const KIND_IS: Record<AngleKind, string> = {
  right: 'A right angle is 90°: a square corner.',
  acute: 'An acute angle is smaller than a right angle.',
  obtuse: 'An obtuse angle is wider than a right angle.',
};
const KIND_SHOWN: Record<AngleKind, number> = { right: 90, acute: 45, obtuse: 135 };
const KINDS: AngleKind[] = ['right', 'acute', 'obtuse'];

/** how much wider or narrower, in tens */
export const BY = [10, 20, 30, 40];

const wentAt = (angle: number): string => `That one went at ${angle}°.`;
const yours = (by: number): string => `Hit yours ${Math.abs(by)}° ${by > 0 ? 'wider' : 'narrower'}.`;

/** the other answers offered when he reads an angle: the one he gets reading
    from the wrong end of the dial, and its neighbours */
function readOptions(target: number): number[] {
  const near = shuffle([target - 15, target + 15, target - 30, target + 30].filter((d) => d > 0 && d < 180));
  const wrong = [...new Set([180 - target, ...near])].filter((d) => d !== target).slice(0, 3);
  return [target, ...wrong].sort((a, b) => a - b);
}

/** one question for a step; `recent` are the keys of the last few. A round
    of the first two steps begins with the right angle, which the rest are
    measured against */
export function angleQuestion(step: AngleStep, recent: readonly string[] = []): AngleQuestion {
  const { task, near } = step;
  const fresh = <T>(all: T[], key: (x: T) => string): T => {
    if (!recent.length && (task === 'kind' || task === 'live')) return all[0];
    const left = all.filter((x) => !recent.includes(key(x)));
    return pick(left.length ? left : all);
  };
  if (task === 'kind') {
    /* three kinds, so only the last one asked is kept from coming back */
    const last = recent.at(-1);
    const kind = recent.length ? pick(KINDS.filter((k) => k !== last)) : 'right';
    return { task, ask: [KIND_ASKS[kind]], target: KIND_SHOWN[kind], kind, near, key: kind };
  }
  const target = fresh(targetsFor(task), String);
  const key = String(target);
  if (task === 'read') return { task, ask: ['What angle did the ball go at?'], target, options: readOptions(target), near, key };
  if (task === 'wider') {
    const ways = BY.flatMap((by) => [by, -by]).filter((by) => target - by > 0 && target - by < 180);
    const by = pick(ways);
    return { task, ask: [wentAt(target - by), yours(by)], target, first: target - by, by, near, key };
  }
  return { task, ask: [`Hit the ball at ${target}°.`], target, near, key };
}

export const kindOf = (angle: number): AngleKind | null =>
  (angle <= 0 || angle >= 180 ? null : angle === 90 ? 'right' : angle < 90 ? 'acute' : 'obtuse');

/** was that the angle? */
export const rightAngle = (q: AngleQuestion, angle: number): boolean =>
  (q.kind ? kindOf(angle) === q.kind : Math.abs(angle - q.target) <= q.near);

/** an angle against the right angle, which is the one he knows */
export function beside90(angle: number): string {
  if (angle === 90) return 'a right angle, a square corner';
  if (angle === 45) return 'half of a right angle';
  return angle < 90 ? `${90 - angle}° less than a right angle` : `${angle - 90}° more than a right angle`;
}

/** which kind of angle a shot was, for the first step */
function kindSaid(angle: number): string {
  if (angle <= 0) return 'That is along the line: no angle yet.';
  if (angle >= 180) return 'That is a straight line.';
  if (angle === 90) return 'That was 90°: a right angle.';
  return angle < 90 ? `That was ${angle}°, less than 90°: an acute angle.` : `That was ${angle}°, more than 90°: an obtuse angle.`;
}

const youHit = (angle: number): string => `You hit it at ${angle}°.`;
const thisIs = (angle: number): string => `This is ${angle}°: ${beside90(angle)}.`;
const sumSaid = (first: number, by: number): string =>
  (by > 0 ? `${first}° and ${by}° more is ${first + by}°.` : `${first}° take away ${-by}° is ${first + by}°.`);

const answerIs = (angle: number): string => `The answer is ${angle}°.`;

/** what is written after a shot, or after reading one */
export function afterShot(q: AngleQuestion, angle: number): string[] {
  const ok = rightAngle(q, angle);
  if (q.kind) return ok ? [kindSaid(angle)] : [kindSaid(angle), KIND_IS[q.kind]];
  if (q.task === 'read') return ok ? [thisIs(q.target)] : ['Count from the 0.', thisIs(q.target)];
  if (q.first !== undefined && q.by !== undefined) return ok ? [sumSaid(q.first, q.by)] : [youHit(angle), sumSaid(q.first, q.by)];
  /* near enough, with no dial: what it really was, and what it was to be */
  return angle === q.target ? [thisIs(angle)] : [youHit(angle), thisIs(q.target)];
}

/** what is said after it: the same, but for the sum, which he can read.
    There are over a hundred of those and only 17 answers, so the voice says
    the answer, and each line can be a recording */
export function saidAfter(q: AngleQuestion, angle: number): string[] {
  if (q.first === undefined) return afterShot(q, angle);
  return rightAngle(q, angle) ? [youHit(angle)] : [youHit(angle), answerIs(q.target)];
}

/** the way it is said: "45 degrees" */
export const spokenAngle = (text: string): string => text.replace(/°/g, ' degrees');

/** every line the game says, for the recordings */
export function angleLines(): string[] {
  const out = new Set<string>([...Object.values(KIND_ASKS), ...Object.values(KIND_IS), 'What angle did the ball go at?', 'Count from the 0.']);
  for (const step of ANGLE_STEPS) {
    const shots = Array.from({ length: 180 / step.snap + 1 }, (_, i) => i * step.snap);
    for (const target of targetsFor(step.task)) {
      if (step.task === 'kind') continue;
      if (step.task === 'wider') {
        for (const by of BY.flatMap((b) => [b, -b])) {
          const first = target - by;
          if (first <= 0 || first >= 180) continue;
          out.add(wentAt(first));
          out.add(yours(by));
        }
        out.add(answerIs(target));
        continue;
      }
      if (step.task !== 'read') out.add(`Hit the ball at ${target}°.`);
      out.add(thisIs(target));
    }
    for (const a of shots) {
      if (step.task === 'kind') out.add(kindSaid(a));
      else if (step.task !== 'read') out.add(youHit(a));
    }
  }
  return [...out].map(spokenAngle);
}
