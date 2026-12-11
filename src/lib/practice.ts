/* How each game's steps are going lately, for the warm-up (src/lib/warm-up.ts).
 *
 * The coach (src/lib/coach.ts) keeps how each phonics sound is going. This is
 * the same for the games in the maths frame (src/games/maths-kit.ts): every
 * question answered there is noted against the game and the step it was
 * asked at, right first time or not, with when the game was last played.
 * Only the last few answers of each step are kept, so a step he has got the
 * hang of stops counting against him; and nothing else is kept, no questions,
 * no times, nothing that leaves the device. */

import { read, write } from './storage';

const KEY = 'practice';
/** answers remembered for each step */
const PER_STEP = 8;
/** a step is judged only after this many answers */
const JUDGE_AFTER = 4;
/** missing this share or more of them makes a step one to practise: right
    first time under three in four, as the coach judges a sound */
const WEAK_FROM = 0.25;
/** "lately": a game not played for two weeks is left out */
export const LATELY_MS = 14 * 24 * 60 * 60 * 1000;

interface GameRecord {
  /** when an answer was last noted, in ms */
  at: number;
  /** per step, the last answers as 1s and 0s, oldest first */
  steps: Record<string, string>;
}

/** what was saved, with anything that is not a record dropped */
function load(): Record<string, GameRecord> {
  const raw = read<Record<string, unknown>>(KEY, {});
  const out: Record<string, GameRecord> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [game, rec] of Object.entries(raw)) {
    if (!rec || typeof rec !== 'object') continue;
    const { at, steps } = rec as Record<string, unknown>;
    if (typeof at !== 'number' || !steps || typeof steps !== 'object' || Array.isArray(steps)) continue;
    const kept: Record<string, string> = {};
    for (const [step, run] of Object.entries(steps)) if (/^\d+$/.test(step) && typeof run === 'string' && /^[01]*$/.test(run)) kept[step] = run;
    out[game] = { at, steps: kept };
  }
  return out;
}

/** notes one answer: the game, the step it was asked at, and whether it was right first time */
export function markAnswer(game: string, step: number, ok: boolean, now = Date.now()): void {
  const all = load();
  const rec = all[game] ?? { at: now, steps: {} };
  rec.steps[step] = ((rec.steps[step] ?? '') + (ok ? '1' : '0')).slice(-PER_STEP);
  rec.at = now;
  all[game] = rec;
  write(KEY, all);
}

export interface Weak {
  game: string;
  step: number;
  tries: number;
  misses: number;
  /** when the game was last played */
  at: number;
}

/** each game played lately whose worst step needs practice, the worst first */
export function weakest(now = Date.now()): Weak[] {
  const out: Weak[] = [];
  for (const [game, rec] of Object.entries(load())) {
    if (now - rec.at > LATELY_MS) continue;
    let worst: Weak | null = null;
    for (const [step, run] of Object.entries(rec.steps)) {
      const tries = run.length;
      const misses = [...run].filter((c) => c === '0').length;
      if (tries < JUDGE_AFTER || misses / tries < WEAK_FROM) continue;
      const w = { game, step: Number(step), tries, misses, at: rec.at };
      if (!worst || misses / tries > worst.misses / worst.tries) worst = w;
    }
    if (worst) out.push(worst);
  }
  return out.sort((a, b) => b.misses / b.tries - a.misses / a.tries || b.misses - a.misses || b.at - a.at);
}

/** the games played lately, the latest first */
export function recentGames(now = Date.now()): string[] {
  return Object.entries(load())
    .filter(([, rec]) => now - rec.at <= LATELY_MS)
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([game]) => game);
}
