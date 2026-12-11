/* The warm-up: about three minutes of what he has found hardest lately.
 *
 * Three short stops in the games themselves, rather than copies of their
 * questions: the steps he has missed most in the maths frame's games lately
 * (src/lib/practice.ts), four questions each, and in between Real or Silly?
 * with its shortest round, whose words come more from the sounds the coach
 * says he is missing (coachPick, src/lib/coach.ts). With no misses to go on
 * yet, the games he has played lately keep him sharp, or two maths staples.
 *
 * The warm-up is planned when he taps it on the home screen and kept for the
 * day. While it is under way each stop's topbar says "Warm-up 1 of 3" and its
 * results offer Next. Left alone for half an hour it stops being under way,
 * so a game opened later is just the game again. */

import { read, write } from './storage';
import { recentGames, weakest } from './practice';
import { go } from './router';
import { GAMES } from '../games/catalog';

export interface Stop {
  /** the game */
  path: string;
  /** the step to start at; none, where he got to */
  step?: number;
  /** a short round: questions, or words */
  questions: number;
}

interface Session {
  /** the day it was planned, so tomorrow's is planned afresh */
  day: string;
  stops: Stop[];
  /** the stop he is on */
  at: number;
  done: boolean;
  /** when he last started or moved on */
  touched: number;
}

const KEY = 'warm-up';
/** questions at each maths stop */
export const QUESTIONS = 4;
/** the reading stop, and its shortest round */
export const READING = { path: 'real-or-silly', questions: 8 };
/** for a profile with nothing played yet */
const STAPLES = ['scoreboard-sums', 'number-line-penalty'];
/** idle this long and it is no longer under way */
export const IDLE_MS = 30 * 60 * 1000;

const dayOf = (now: number): string => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

const known = (path: string): boolean => GAMES.some((g) => g.path === path);
export const nameOf = (path: string): string => GAMES.find((g) => g.path === path)?.name ?? path;

/** today's warm-up as it would be planned now */
export function plan(now = Date.now()): Stop[] {
  const picked: Stop[] = [];
  const add = (path: string, step?: number): void => {
    if (picked.length < 2 && known(path) && !picked.some((s) => s.path === path)) picked.push({ path, step, questions: QUESTIONS });
  };
  for (const w of weakest(now)) add(w.game, w.step);
  for (const path of recentGames(now)) add(path);
  for (const path of STAPLES) add(path);
  return [picked[0], { ...READING }, picked[1]].filter((s): s is Stop => !!s);
}

function load(): Session | null {
  const s = read<Session | null>(KEY, null);
  if (!s || typeof s !== 'object' || !Array.isArray(s.stops) || typeof s.at !== 'number' || typeof s.day !== 'string') return null;
  const stops = s.stops.filter((x): x is Stop => !!x && typeof x.path === 'string' && known(x.path) && typeof x.questions === 'number');
  if (!stops.length) return null;
  return {
    day: s.day, stops, at: Math.max(0, Math.min(stops.length, s.at)),
    done: s.done === true, touched: typeof s.touched === 'number' ? s.touched : 0,
  };
}

const save = (s: Session): void => write(KEY, s);

export type WarmUpState =
  | { kind: 'fresh'; stops: Stop[] }
  | { kind: 'going'; stops: Stop[]; at: number }
  | { kind: 'done'; stops: Stop[] };

/** what the home screen offers: a fresh warm-up, carrying on, or done today */
export function state(now = Date.now()): WarmUpState {
  const s = load();
  if (s && s.day === dayOf(now)) {
    if (s.done) return { kind: 'done', stops: s.stops };
    if (now - s.touched <= IDLE_MS) return { kind: 'going', stops: s.stops, at: s.at };
  }
  return { kind: 'fresh', stops: plan(now) };
}

/** starts today's warm-up, or carries on with it, and opens the stop */
export function begin(now = Date.now()): void {
  const st = state(now);
  const s: Session = st.kind === 'going'
    ? { ...(load() as Session), touched: now }
    : { day: dayOf(now), stops: st.kind === 'done' ? plan(now) : st.stops, at: 0, done: false, touched: now };
  save(s);
  go(s.stops[s.at].path);
}

export interface Here {
  stop: Stop;
  /** 0 for the first stop */
  index: number;
  total: number;
  /** the next game's name, or null at the last stop */
  next: string | null;
}

/** the warm-up stop this game is, if a warm-up is under way and this is its stop */
export function here(path: string, now = Date.now()): Here | null {
  const s = load();
  if (!s || s.done || s.day !== dayOf(now) || now - s.touched > IDLE_MS) return null;
  const stop = s.stops[s.at];
  if (!stop || stop.path !== path) return null;
  const following = s.stops[s.at + 1];
  return { stop, index: s.at, total: s.stops.length, next: following ? nameOf(following.path) : null };
}

/** on to the next stop, or home when that was the last */
export function moveOn(now = Date.now()): void {
  const s = load();
  if (!s) { go('home'); return; }
  s.at += 1;
  s.touched = now;
  s.done = s.at >= s.stops.length;
  save(s);
  go(s.done ? 'home' : s.stops[s.at].path);
}
