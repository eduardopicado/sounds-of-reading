/* The warm-up: what is noted after each answer, which steps count as the
 * ones to practise, how the three stops are chosen, and the warm-up kept
 * for the day, under way, moved on and done.
 *
 *   npm run test:unit */

import { afterEach, describe, expect, it, vi } from 'vitest';

function storage(items: Record<string, string>) {
  return {
    get length() { return Object.keys(items).length; },
    key: (i: number) => Object.keys(items)[i] ?? null,
    getItem: (k: string) => items[k] ?? null,
    setItem: (k: string, v: string) => { items[k] = v; },
    removeItem: (k: string) => { delete items[k]; },
  };
}

async function load(items: Record<string, string> = {}) {
  vi.resetModules();
  const loc = { hash: '' };
  vi.stubGlobal('window', { localStorage: storage(items) });
  vi.stubGlobal('location', loc);
  return {
    loc,
    ...(await import('../../src/lib/practice')),
    ...(await import('../../src/lib/warm-up')),
  };
}

const DAY = new Date(2026, 11, 10, 16, 0).getTime();
const MIN = 60_000;

describe('the practice record', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('keeps the last eight answers of each step, and when the game was played', async () => {
    const p = await load();
    for (let i = 0; i < 10; i += 1) p.markAnswer('flash-count', 2, i % 2 === 0, DAY + i);
    p.markAnswer('flash-count', 3, true, DAY + 20);
    const saved = JSON.parse((window as unknown as { localStorage: Storage }).localStorage.getItem('sor:practice')!);
    expect(saved['flash-count'].steps).toEqual({ 2: '10101010', 3: '1' });
    expect(saved['flash-count'].at).toBe(DAY + 20);
  });

  it('calls a step one to practise after four answers with a quarter or more missed, the worst first', async () => {
    const p = await load();
    const run = (game: string, step: number, answers: string, at = DAY) => {
      for (const a of answers) p.markAnswer(game, step, a === '1', at);
    };
    run('flash-count', 1, '0001');        // three of four missed
    run('jump-line', 0, '1110');          // one of four: a quarter
    run('keepy-uppy', 2, '111');          // too few to judge
    run('fan-survey', 4, '11111110');     // one of eight: fine
    run('scoreboard-sums', 0, '0000', DAY - 15 * 24 * 60 * MIN); // missed, but weeks ago
    expect(p.weakest(DAY).map((w) => [w.game, w.step])).toEqual([['flash-count', 1], ['jump-line', 0]]);
    expect(p.recentGames(DAY)).not.toContain('scoreboard-sums');
  });

  it('takes a game’s worst step, and shrugs off a record that is not one', async () => {
    const p = await load({ 'sor:practice': JSON.stringify({ x: 5, y: { at: 'no' }, 'jump-line': { at: DAY, steps: { 1: '1100', 2: '0000', bad: '01', 3: 'yes' } } }) });
    expect(p.weakest(DAY)).toEqual([{ game: 'jump-line', step: 2, tries: 4, misses: 4, at: DAY }]);
  });
});

describe('the warm-up', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('the two weakest steps, four questions each, with Real or Silly? in between', async () => {
    const w = await load();
    for (const a of '0001') w.markAnswer('flash-count', 1, a === '1', DAY);
    for (const a of '0011') w.markAnswer('jump-line', 3, a === '1', DAY);
    for (const a of '0111') w.markAnswer('keepy-uppy', 0, a === '1', DAY);
    expect(w.plan(DAY)).toEqual([
      { path: 'flash-count', step: 1, questions: 4 },
      { path: 'real-or-silly', questions: 8 },
      { path: 'jump-line', step: 3, questions: 4 },
    ]);
  });

  it('with nothing missed, the games played lately at the step he reached; with nothing played, two staples', async () => {
    const w = await load();
    w.markAnswer('fan-survey', 2, true, DAY - MIN);
    expect(w.plan(DAY)).toEqual([
      { path: 'fan-survey', step: undefined, questions: 4 },
      { path: 'real-or-silly', questions: 8 },
      { path: 'scoreboard-sums', step: undefined, questions: 4 },
    ]);
    const fresh = await load();
    expect(fresh.plan(DAY).map((s) => s.path)).toEqual(['scoreboard-sums', 'real-or-silly', 'number-line-penalty']);
  });

  it('is under way stop by stop, then done for the day', async () => {
    const w = await load();
    expect(w.state(DAY).kind).toBe('fresh');
    w.begin(DAY);
    expect(w.loc.hash).toBe('#/scoreboard-sums');
    expect(w.here('scoreboard-sums', DAY)).toEqual({
      stop: { path: 'scoreboard-sums', questions: 4 }, index: 0, total: 3, next: 'Real or Silly?',
    });
    /* another game is not a stop */
    expect(w.here('real-or-silly', DAY)).toBeNull();
    w.moveOn(DAY + MIN);
    expect(w.loc.hash).toBe('#/real-or-silly');
    expect(w.state(DAY + MIN)).toMatchObject({ kind: 'going', at: 1 });
    w.moveOn(DAY + 2 * MIN);
    expect(w.here('number-line-penalty', DAY + 2 * MIN)?.next).toBeNull();
    w.moveOn(DAY + 3 * MIN);
    expect(w.loc.hash).toBe('#/home');
    expect(w.state(DAY + 3 * MIN).kind).toBe('done');
    expect(w.here('number-line-penalty', DAY + 3 * MIN)).toBeNull();
  });

  it('left for half an hour, it is no longer under way, and tomorrow is planned afresh', async () => {
    const w = await load();
    w.begin(DAY);
    expect(w.here('scoreboard-sums', DAY + 29 * MIN)).not.toBeNull();
    expect(w.here('scoreboard-sums', DAY + 31 * MIN)).toBeNull();
    expect(w.state(DAY + 31 * MIN).kind).toBe('fresh');
    w.moveOn(DAY + 2 * MIN);
    w.moveOn(DAY + 3 * MIN);
    w.moveOn(DAY + 4 * MIN);
    expect(w.state(DAY + 5 * MIN).kind).toBe('done');
    expect(w.state(DAY + 24 * 60 * MIN).kind).toBe('fresh');
  });

  it('carrying on goes back to the stop he was on', async () => {
    const w = await load();
    w.begin(DAY);
    w.moveOn(DAY + MIN);
    w.loc.hash = '#/home';
    w.begin(DAY + 5 * MIN);
    expect(w.loc.hash).toBe('#/real-or-silly');
  });
});
