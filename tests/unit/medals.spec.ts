/* Medals: which medal a perfect round wins, the same way every time; each
 * kept for good from the first time; what is said; and a saved shelf that
 * is not one never breaking the home screen.
 *
 *   npm run test:unit */

import { afterEach, describe, expect, it, vi } from 'vitest';

function fakeStorage(seed: Record<string, unknown> = {}) {
  const items = new Map(Object.entries(seed).map(([k, v]) => [`sor:${k}`, JSON.stringify(v)]));
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { items.set(k, v); },
  };
}

async function load(seed: Record<string, unknown> = {}) {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage: fakeStorage(seed) });
  return import('../../src/lib/medals');
}

describe('medals', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('cuts a ladder in three: bronze on the first steps, gold on the top ones, the first always bronze and the top always gold', async () => {
    const { medalForStep } = await load();
    const ladder = (n: number) => Array.from({ length: n }, (_, i) => medalForStep(i, n));
    expect(ladder(1)).toEqual(['bronze']);
    expect(ladder(2)).toEqual(['bronze', 'gold']);
    expect(ladder(3)).toEqual(['bronze', 'silver', 'gold']);
    expect(ladder(5)).toEqual(['bronze', 'bronze', 'silver', 'silver', 'gold']);
    expect(ladder(6)).toEqual(['bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
    for (let n = 3; n <= 20; n += 1) {
      const l = ladder(n);
      expect(l[0]).toBe('bronze');
      expect(l.at(-1)).toBe('gold');
      expect(l).toContain('silver');
      /* never back down a medal going up the ladder */
      const order = ['bronze', 'silver', 'gold'];
      for (let i = 1; i < n; i += 1) expect(order.indexOf(l[i])).toBeGreaterThanOrEqual(order.indexOf(l[i - 1]));
    }
  });

  it('gives a reading round the medal of its hardest level: 1 to 3 bronze, 4 to 6 silver, 7 and up gold', async () => {
    const { medalForLevel, roundMedal } = await load();
    expect([1, 3, 4, 6, 7, 10].map(medalForLevel)).toEqual(['bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
    expect(roundMedal('sound-sort', true, [2, 5, 3])?.medal).toBe('silver');
    expect(roundMedal('sound-sort', false, [2, 5, 3])).toBeNull();
    /* a sight word from outside the school list has no level */
    expect(roundMedal('tricky-words', true, [null, 2])?.medal).toBe('bronze');
    expect(roundMedal('tricky-words', true, [null])).toBeNull();
    /* none for a warm-up's short round */
    expect(roundMedal('real-or-silly', true, [4], true)).toBeNull();
  });

  it('keeps a medal from the first time, one of each, and says when it is new', async () => {
    const { winMedal, medalsOf, bestMedal, allMedals } = await load();
    expect(bestMedal('fan-survey')).toBeNull();
    expect(winMedal('fan-survey', 'bronze', 10)).toEqual({ game: 'fan-survey', medal: 'bronze', fresh: true });
    expect(winMedal('fan-survey', 'bronze', 20).fresh).toBe(false);
    winMedal('fan-survey', 'gold', 30);
    winMedal('jump-line', 'silver', 40);
    expect(medalsOf('fan-survey')).toEqual(['bronze', 'gold']);
    expect(bestMedal('fan-survey')).toBe('gold');
    /* gold first, and the first bronze kept, not the second */
    expect(allMedals()).toEqual([
      { game: 'fan-survey', medal: 'gold', at: 30 },
      { game: 'jump-line', medal: 'silver', at: 40 },
      { game: 'fan-survey', medal: 'bronze', at: 10 },
    ]);
  });

  it('says the medal, and where the next one up is while there is one to win', async () => {
    const { medalLine, winMedal } = await load();
    expect(medalLine(winMedal('fan-survey', 'bronze'), 'step')).toBe('🥉 Bronze medal! Every one right first time. 🥈 Silver is for the middle steps.');
    expect(medalLine(winMedal('fan-survey', 'bronze'), 'step')).toBe('Every one right first time. You have the 🥉 bronze medal for this already. 🥈 Silver is for the middle steps.');
    winMedal('fan-survey', 'silver');
    expect(medalLine(winMedal('fan-survey', 'bronze'), 'step')).toMatch(/🥇 Gold is for the top steps\.$/);
    expect(medalLine(winMedal('sound-sort', 'silver'), 'level')).toBe('🥈 Silver medal! Every one right first time. 🥇 Gold is for levels 7 and up.');
    expect(medalLine(winMedal('sound-sort', 'gold'), 'level')).toBe('🥇 Gold medal! Every one right first time.');
  });

  it('reads a shelf that is not one as empty, and keeps only real medals', async () => {
    expect((await load({ medals: [1, 2] })).allMedals()).toEqual([]);
    expect((await load({ medals: 'gold' })).allMedals()).toEqual([]);
    const { allMedals } = await load({ medals: { 'fan-survey': { gold: 5, platinum: 9, silver: 'x' }, broken: null } });
    expect(allMedals()).toEqual([{ game: 'fan-survey', medal: 'gold', at: 5 }]);
  });
});
