/* My games: starred in order, out again, no more than the most, nothing
 * that isn't a game's address, and each profile its own.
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

async function load(items: Record<string, string>) {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage: storage(items) });
  return { ...(await import('../../src/lib/favourites')), ...(await import('../../src/lib/profiles')) };
}

describe('my games', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('starred in the order he starred them, and out again', async () => {
    const items: Record<string, string> = {};
    const f = await load(items);
    expect(f.favourites()).toEqual([]);
    expect(f.toggleFavourite('rhyme-time')).toBe('added');
    expect(f.toggleFavourite('bin-sort')).toBe('added');
    expect(f.favourites()).toEqual(['rhyme-time', 'bin-sort']);
    expect(f.isFavourite('bin-sort')).toBe(true);
    expect(f.toggleFavourite('rhyme-time')).toBe('removed');
    expect(f.favourites()).toEqual(['bin-sort']);
    expect(JSON.parse(items['sor:favourites'])).toEqual(['bin-sort']);
  });

  it('no more than the most: the next is refused, not lost silently', async () => {
    const f = await load({});
    for (let i = 0; i < f.MAX_FAVOURITES; i += 1) expect(f.toggleFavourite(`game-${i}`)).toBe('added');
    expect(f.toggleFavourite('one-more')).toBe('full');
    expect(f.favourites()).toHaveLength(f.MAX_FAVOURITES);
  });

  it('a saved list of the wrong kind, or with junk in it, reads as what makes sense', async () => {
    expect((await load({ 'sor:favourites': '"rhyme-time"' })).favourites()).toEqual([]);
    expect((await load({ 'sor:favourites': '["rhyme-time", 3, null, "rhyme-time", "bin-sort"]' })).favourites()).toEqual(['rhyme-time', 'bin-sort']);
  });

  it('each profile has its own', async () => {
    const items: Record<string, string> = {};
    const f = await load(items);
    f.toggleFavourite('rhyme-time');
    const added = f.addProfile('Testing', 'fresh');
    expect(added.ok).toBe(true);
    const g = await load(items);
    expect(g.favourites()).toEqual([]);
    g.toggleFavourite('kit-patterns');
    expect(JSON.parse(items['sor:favourites'])).toEqual(['rhyme-time']);
  });
});
