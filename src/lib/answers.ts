/* After an answer, and before the next word.
 *
 * The older word games each kept a `busy` flag and moved on after a fixed
 * pause: 780 ms in Sound Sort, 1.1 s in Same Sound, 1.3 s in Tall, Small or
 * Tail. That was long enough to hear a word, but the written word, or the
 * sentence saying why, was gone before a six-year-old could read it, and a
 * longer commentary in Pass and Shoot could outlast its pause.
 *
 * So the turn is a small state machine: asking, while an answer counts;
 * feedback, once one has been taken, when nothing more counts; and done, at
 * the end of the round. Feedback moves on when what was said has finished,
 * and what is on the screen has had time to be read, and the game's own
 * shortest pause has passed, whichever is last; a voice that never says it
 * has finished is waited for only so long. */

import type { Life } from './life';
import { say, speakingMs } from './speech';

export type Turn = 'asking' | 'feedback' | 'done';

/** a breath after the last word before the next thing */
const SAID_GAP_MS = 400;
/** how long a sentence on the screen stays up at least: a moment to look,
    and a quarter of a second a word, for a reader just starting out */
export const readMs = (text: string): number => (text.trim() ? 700 + 250 * text.trim().split(/\s+/).length : 0);

export interface Feedback {
  /** said, and waited for */
  say?: string;
  /** or something said some other way, which calls `end` when it is done
      (the commentator, then the word); waited for at most `max` ms */
  speak?: (end: () => void) => void;
  /** on the screen, and given time to be read */
  read?: string;
  /** the game's own shortest pause */
  min?: number;
  /** the longest to wait for a voice that never says it has finished */
  max?: number;
}

export interface Answers {
  state: () => Turn;
  /** does an answer count now */
  open: () => boolean;
  /** take an answer: false if one does not count now, and from here until
      the game asks again, nothing else counts */
  take: () => boolean;
  /** after the feedback, then: the next word, usually */
  after: (then: () => void, feedback?: Feedback) => void;
  /** a word is up: answers count again */
  ask: () => void;
  /** the round is over */
  finish: () => void;
}

export function answers(life: Life): Answers {
  let turn: Turn = 'asking';
  /* bumped whenever the turn moves on, so a wait from an earlier turn (a
     round started again, or ended) does nothing when it finishes */
  let gen = 0;
  return {
    state: () => turn,
    open: () => turn === 'asking',
    take: () => {
      if (turn !== 'asking') return false;
      turn = 'feedback';
      return true;
    },
    after: (then, feedback = {}) => {
      const mine = gen;
      const shortest = Math.max(feedback.min ?? 0, readMs(feedback.read ?? ''));
      const speak = feedback.speak ?? (feedback.say ? (end: () => void) => say(feedback.say!, { onEnd: end }) : null);
      let spoken = !speak;
      let waited = false;
      let moved = false;
      const go = (): void => {
        if (moved || mine !== gen || turn !== 'feedback') return;
        moved = true;
        then();
      };
      const check = (): void => { if (spoken && waited) go(); };
      life.later(() => { waited = true; check(); }, shortest);
      if (speak) {
        const longest = feedback.max ?? (feedback.say ? speakingMs(feedback.say) : 6000);
        life.later(go, shortest + longest + SAID_GAP_MS);
        speak(() => life.later(() => { spoken = true; check(); }, SAID_GAP_MS));
      }
    },
    ask: () => { gen += 1; turn = 'asking'; },
    finish: () => { gen += 1; turn = 'done'; },
  };
}
