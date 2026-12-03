/* After an answer, before the next word: the turn as asking, feedback and
 * done, and a feedback that waits for what is said and what is shown.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Outcome = 'said' | 'stopped' | 'timeout';
/** a line being said, and how to end it */
const line = () => {
  let end: (o: Outcome) => void = () => undefined;
  const done = new Promise<Outcome>((r) => { end = r; });
  return { done, outcome: () => null, end };
};
/** what was said, each with how the test ends it */
const spoken: { text: string; end: (o?: Outcome) => void }[] = [];
vi.mock('../../src/lib/speech', () => ({
  say: (text: string) => {
    const l = line();
    spoken.push({ text, end: (o = 'said') => l.end(o) });
    return l;
  },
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
    await vi.advanceTimersByTimeAsync(399);
    expect(then).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('a voice that never says it has finished moves on when speech gives up on it, and only once', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    turn.take();
    turn.after(then, { say: 'ship', min: 500 });
    vi.advanceTimersByTime(5000);
    expect(then).not.toHaveBeenCalled();
    spoken[0].end('timeout');
    await vi.advanceTimersByTimeAsync(400);
    expect(then).toHaveBeenCalledTimes(1);
    spoken[0].end('said');
    await vi.advanceTimersByTimeAsync(2000);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('something said another way (the commentator, then the word) is waited for too', async () => {
    const { turn } = await setUp();
    const then = vi.fn();
    const call = line();
    turn.take();
    turn.after(then, { speak: () => call, min: 3400 });
    vi.advanceTimersByTime(4000);
    expect(then).not.toHaveBeenCalled();
    call.end('said');
    await vi.advanceTimersByTimeAsync(400);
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
    await vi.advanceTimersByTimeAsync(5000);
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
    await vi.advanceTimersByTimeAsync(10_000);
    expect(then).not.toHaveBeenCalled();
  });
});
