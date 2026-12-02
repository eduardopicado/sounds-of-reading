/* After an answer, before the next word: the turn as asking, feedback and
 * done, and a feedback that waits for what is said and what is shown.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** what was said, each with the end the game is waiting for */
const spoken: { text: string; end: () => void }[] = [];
vi.mock('../../src/lib/speech', () => ({
  say: (text: string, options: { onEnd?: () => void } = {}) => { spoken.push({ text, end: () => options.onEnd?.() }); },
  speakingMs: (text: string) => 600 + 80 * text.length,
}));

async function setUp() {
  const { lifetime } = await import('../../src/lib/life');
  const { answers, readMs } = await import('../../src/lib/answers');
  const life = lifetime();
  return { life, turn: answers(life), readMs };
}

describe('the turn', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout });
    spoken.length = 0;
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('takes one answer, and no more until it asks again', async () => {
    const { turn } = await setUp();
    expect(turn.state()).toBe('asking');
    expect(turn.take()).toBe(true);
    expect(turn.state()).toBe('feedback');
    expect(turn.open()).toBe(false);
    expect(turn.take()).toBe(false);
    turn.ask();
    expect(turn.take()).toBe(true);
  });

  it('with nothing said or shown, moves on after the game\'s own pause', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { min: 780 });
    vi.advanceTimersByTime(779);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('a sentence on the screen stays up long enough to read, a quarter second a word', async () => {
    const { turn, readMs } = await setUp();
    expect(readMs('b is tall: it reaches the top line.')).toBe(700 + 250 * 8);
    expect(readMs('')).toBe(0);
    const then = vi.fn();
    turn.take();
    turn.after(then, { read: 'b is tall: it reaches the top line.', min: 1300 });
    vi.advanceTimersByTime(1300);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2700 - 1300);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('waits for what is said to finish, and a breath after, however long it takes', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { say: 'ship', min: 500 });
    expect(spoken.map((s) => s.text)).toEqual(['ship']);
    /* past the shortest pause, and short of the longest wait for the voice */
    vi.advanceTimersByTime(1000);
    expect(then).not.toHaveBeenCalled();
    spoken[0].end();
    vi.advanceTimersByTime(399);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('a voice that never says it has finished is waited for only so long', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { say: 'ship', min: 500 });
    vi.advanceTimersByTime(500 + 600 + 80 * 4 + 400);
    expect(then).toHaveBeenCalledTimes(1);
    spoken[0].end();
    vi.advanceTimersByTime(2000);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('something said another way (the commentator, then the word) is waited for too', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    let end: () => void = () => undefined;
    turn.take();
    turn.after(then, { speak: (e) => { end = e; }, min: 3400, max: 6000 });
    vi.advanceTimersByTime(4000);
    expect(then).not.toHaveBeenCalled();
    end();
    vi.advanceTimersByTime(400);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('a wait from a round started again does nothing when it finishes', async () => {
    const { life, turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { say: 'ship', min: 500 });
    /* a new round: its timers cleared, and a new word up */
    life.clear();
    turn.ask();
    spoken[0].end();
    vi.advanceTimersByTime(5000);
    expect(then).not.toHaveBeenCalled();
    expect(turn.state()).toBe('asking');
  });

  it('once the round is over, nothing counts', async () => {
    const { turn } = await setUp();
    turn.finish();
    expect(turn.state()).toBe('done');
    expect(turn.open()).toBe(false);
    expect(turn.take()).toBe(false);
  });

  it('nothing moves on after he has left the game', async () => {
    const { life, turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { say: 'ship', min: 500 });
    life.end();
    spoken[0].end();
    vi.advanceTimersByTime(10_000);
    expect(then).not.toHaveBeenCalled();
  });
});
