/* The coach: a quiet record of how each sound is going.
 *
 * Every answer in a game that has a right answer is noted against the sound
 * the word practises and the level it belongs to. Nothing else is kept — no
 * words, no times, no names — and none of it leaves the device.
 *
 * The record is used three ways:
 *
 *   - the games draw more words from the sounds he is missing, so practice
 *     goes where it is needed instead of where it is easy (coachPick);
 *   - once the top level he is on is mastered, the coach moves the week up a
 *     level on its own, and says so on the home screen with an undo, because
 *     the parent may be keeping in step with school (maybeLevelUp);
 *   - the home screen tells the parent which sounds are going well and which
 *     need practice (report).
 *
 * The thresholds are deliberately plain. "Mastered" is 23 right out of the
 * last 25 at that level: high enough that a lucky run does not count, low
 * enough that one slip of the finger does not hold him back. */

import { TOP_LEVEL, uniqueWords, type Level } from '../content/index';
import { read, write } from './storage';
import { settings, updateSettings } from './settings';
import { shuffle } from './random';

/** answers remembered for each sound */
const PER_SOUND = 12;
/** a sound is judged only after this many answers */
const JUDGE_AFTER = 6;
/** below this share right, a sound needs practice */
const WEAK_BELOW = 0.75;
/** at or above this share right, a sound is going well */
const STRONG_FROM = 0.9;
/** answers at a level that decide a move up, and how many of them must be right */
const LEVEL_RUN = 25;
const LEVEL_UP_AT = 23;

/** after the parent puts a move back, the coach waits at least this long
    before moving the same level up again, however well it goes */
export const WAIT_AFTER_UNDO = 7 * 24 * 60 * 60 * 1000;

/** the week moved up a level: where it was, where it went, and when */
interface MoveMade {
  from: Level[];
  fromSounds: string[];
  to: Level[];
  at: number;
}

/** and what became of it */
export type Move = MoveMade & (
  /** just made: the note is up on the home screen */
  | { status: 'new' }
  /** the parent tapped Great, keep it */
  | { status: 'kept' }
  /** the parent tapped Undo, and the week went back */
  | { status: 'undone'; undoneAt: number });

interface CoachRecord {
  /** per sound id, the last answers as a string of 1s and 0s, oldest first */
  sounds: Record<string, string>;
  /** the same, per level */
  levels: Record<string, string>;
  moved?: Move;
}

/** answers saved as runs of 1s and 0s; anything else in there is dropped */
function runs(x: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!x || typeof x !== 'object' || Array.isArray(x)) return out;
  for (const [id, run] of Object.entries(x)) if (typeof run === 'string' && /^[01]*$/.test(run)) out[id] = run;
  return out;
}

const levelList = (x: unknown): x is Level[] =>
  Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= 1 && n <= TOP_LEVEL);

/** the last move, if what was saved still describes one */
function move(x: unknown): Move | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const m = x as Record<string, unknown>;
  if (!levelList(m.from) || !m.from.length || !levelList(m.to) || !Array.isArray(m.fromSounds)) return undefined;
  const made: MoveMade = {
    from: m.from, to: m.to,
    fromSounds: m.fromSounds.filter((id): id is string => typeof id === 'string'),
    at: typeof m.at === 'number' ? m.at : 0,
  };
  if (m.status === 'undone') return { ...made, status: 'undone', undoneAt: typeof m.undoneAt === 'number' ? m.undoneAt : made.at };
  if (m.status === 'kept' || m.status === 'new') return { ...made, status: m.status };
  /* saved before the status, as seen: closed or undone, which it cannot tell apart */
  return { ...made, status: m.seen === true ? 'kept' : 'new' };
}

function load(): CoachRecord {
  const r = read<Record<string, unknown>>('coach', {});
  return { sounds: runs(r.sounds), levels: runs(r.levels), moved: move(r.moved) };
}

const rights = (run: string): number => [...run].filter((c) => c === '1').length;

/** note one answer against the word's sound and level */
export function mark(word: { sound: string; level: Level }, ok: boolean): void {
  const rec = load();
  const bit = ok ? '1' : '0';
  rec.sounds[word.sound] = ((rec.sounds[word.sound] ?? '') + bit).slice(-PER_SOUND);
  rec.levels[word.level] = ((rec.levels[word.level] ?? '') + bit).slice(-LEVEL_RUN);
  write('coach', rec);
}

export interface SoundReport { id: string; tries: number; right: number }

/** every sound with enough answers to judge */
export function report(): SoundReport[] {
  return Object.entries(load().sounds)
    .map(([id, run]) => ({ id, tries: run.length, right: rights(run) }))
    .filter((r) => r.tries >= JUDGE_AFTER);
}

export const weakSounds = (): string[] =>
  report().filter((r) => r.right / r.tries < WEAK_BELOW).map((r) => r.id);

export const strongSounds = (): string[] =>
  report().filter((r) => r.right / r.tries >= STRONG_FROM).map((r) => r.id);

/**
 * `n` items from the pool, shuffled, with up to half of them from the sounds
 * he is finding hard. Never more than half: a round made only of the things
 * he gets wrong is no fun, and fun is what keeps him playing.
 */
export function coachPick<T extends { sound: string; text: string }>(pool: readonly T[], n: number): T[] {
  /* one of each word: snap is listed under s, a, n and p, and a round that
     asks for it twice looks broken */
  const mixed = uniqueWords(shuffle(pool));
  const weak = new Set(settings().coach ? weakSounds() : []);
  if (!weak.size) return mixed.slice(0, n);
  const hard = mixed.filter((w) => weak.has(w.sound));
  const rest = mixed.filter((w) => !weak.has(w.sound));
  const first = hard.slice(0, Math.ceil(n / 2));
  const fill = [...rest, ...hard.slice(first.length)].slice(0, n - first.length);
  return shuffle([...first, ...fill]);
}

/**
 * Called when the home screen opens. If the top level of the week is
 * mastered, move the week up one: the level just mastered and the next.
 * The sound picks are cleared, since the ones chosen belonged to the old
 * levels, and everything is kept so the parent can undo it.
 */
export function maybeLevelUp(): Move | null {
  const s = settings();
  if (!s.coach || !s.levels.length) return null;
  const top = Math.max(...s.levels);
  if (top >= TOP_LEVEL) return null;
  const rec = load();
  const run = rec.levels[top] ?? '';
  if (run.length < LEVEL_RUN || rights(run) < LEVEL_UP_AT) return null;
  /* put back by the parent: not again for a while, however well it goes */
  const last = rec.moved;
  if (last?.status === 'undone' && Math.max(...last.from) === top && Date.now() - last.undoneAt < WAIT_AFTER_UNDO) return null;

  const to = [top, top + 1] as Level[];
  const move: Move = { from: [...s.levels], fromSounds: [...s.sounds], to, at: Date.now(), status: 'new' };
  rec.moved = move;
  write('coach', rec);
  updateSettings({ levels: to, sounds: [] });
  return move;
}

/** the last move, whatever became of it */
export const lastMove = (): Move | null => load().moved ?? null;

/** the last move, while its note is up on the home screen */
export function newMove(): Move | null {
  const m = load().moved;
  return m?.status === 'new' ? m : null;
}

/** Great, keep it: the note goes */
export function keepMove(): void {
  const rec = load();
  const m = rec.moved;
  if (m?.status !== 'new') return;
  rec.moved = { ...m, status: 'kept' };
  write('coach', rec);
}

/** Undo: the week back where it was, and the coach to earn the move again,
    after a while (WAIT_AFTER_UNDO) */
export function undoMove(): void {
  const rec = load();
  const m = rec.moved;
  if (m?.status !== 'new') return;
  updateSettings({ levels: m.from, sounds: m.fromSounds });
  const top = Math.max(...m.from);
  rec.levels[top] = '';
  rec.moved = { ...m, status: 'undone', undoneAt: Date.now() };
  write('coach', rec);
}

/** what Grown-ups says of the last move */
export function moveLine(m: Move): string {
  const levels = `levels ${m.to.join(' and ')}`;
  const on = m.at ? ` on ${new Date(m.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}` : '';
  switch (m.status) {
    case 'new': return `The coach has just moved the week up to ${levels}.`;
    case 'kept': return `The coach moved the week up to ${levels}${on}.`;
    case 'undone': return `The coach moved the week up to ${levels}${on}, and it was put back. It will wait at least a week, and ${LEVEL_RUN} more answers, before trying again.`;
  }
}
