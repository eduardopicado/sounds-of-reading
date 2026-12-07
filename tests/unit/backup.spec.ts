/* His progress in a file: everything the app keeps goes in, only a file this
 * app made comes back, and a restore is all or nothing.
 *
 *   npm run test:unit */

import { afterEach, describe, expect, it, vi } from 'vitest';

/** a localStorage with these items, which throws once `room` values are in it */
function storage(items: Record<string, string>, room = Infinity) {
  return {
    get length() { return Object.keys(items).length; },
    key: (i: number) => Object.keys(items)[i] ?? null,
    getItem: (k: string) => items[k] ?? null,
    setItem: (k: string, v: string) => {
      if (!(k in items) && Object.keys(items).length >= room) throw new DOMException('full', 'QuotaExceededError');
      items[k] = v;
    },
    removeItem: (k: string) => { delete items[k]; },
  };
}

async function load(items: Record<string, string>, room = Infinity) {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage: storage(items, room) });
  return import('../../src/lib/backup');
}

const SAVED = {
  'sor:settings': JSON.stringify({ name: 'Lucas', levels: [1, 2, 3, 4], sounds: [] }),
  'sor:stickers': JSON.stringify([{ face: '⚽' }, { face: '🧠' }, { face: '📰' }]),
  'sor:crests': JSON.stringify({ you: 'data:image/png;base64,AAAA' }),
  'sor:maths-step:match-report': '3',
  'sor:maths-step:clock-trainer': '1',
  /* another page on the same site: not the app's */
  'other-app:token': 'not ours',
};

describe('saving', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('takes every value the app keeps, and nothing of anyone else\'s', async () => {
    const { makeBackup, fileName } = await load({ ...SAVED });
    const b = makeBackup(new Date('2026-12-06T04:40:00Z'));
    expect(b.app).toBe('sounds-of-reading');
    expect(b.version).toBe(1);
    expect(Object.keys(b.items).sort()).toEqual(['crests', 'maths-step:clock-trainer', 'maths-step:match-report', 'settings', 'stickers']);
    expect(b.items['maths-step:match-report']).toBe(3);
    expect(b.items.settings).toMatchObject({ name: 'Lucas' });
    expect(fileName(b)).toBe('sounds-progress-2026-12-06.json');
    expect(fileName(b, 'João Pedro')).toBe('sounds-progress-joao-pedro-2026-12-06.json');
  });

  it('leaves out a half-written value rather than failing', async () => {
    const { makeBackup } = await load({ 'sor:good': '1', 'sor:broken': '{"a":' });
    expect(Object.keys(makeBackup().items)).toEqual(['good']);
  });
});

describe('opening a file', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('takes a file it made, and says what is in it', async () => {
    const { makeBackup, openBackup, summarise } = await load({ ...SAVED });
    const opened = openBackup(JSON.stringify(makeBackup(new Date('2026-12-06T04:40:00Z'))));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(summarise(opened.backup)).toMatch(/^Saved Sun, 6 Dec 2026, .+: Lucas, 3 stickers, 1 crest, levels 1–4 and how far he got in 2 games\.$/);
  });

  it('refuses anything else, and says nothing was changed', async () => {
    const { openBackup, SAYS } = await load({});
    const file = (over: Record<string, unknown>) => JSON.stringify({ app: 'sounds-of-reading', version: 1, saved: '2026-12-06T04:40:00Z', items: { a: 1 }, ...over });
    expect(openBackup('hello')).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup('[1,2]')).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ app: 'something-else' }))).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ version: 2 }))).toEqual({ ok: false, why: SAYS.newer });
    expect(openBackup(file({ version: 0 }))).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ saved: 'yesterday' }))).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ items: [1] }))).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ items: { 'bad key!': 1 } }))).toEqual({ ok: false, why: SAYS.notOurs });
    expect(openBackup(file({ items: {} }))).toEqual({ ok: false, why: SAYS.empty });
    expect(openBackup('x'.repeat(8 * 1024 * 1024 + 1))).toEqual({ ok: false, why: SAYS.big });
    for (const why of Object.values(SAYS).filter((s): s is string => typeof s === 'string' && /^That/.test(s))) {
      expect(why).toMatch(/Nothing was changed\.$/);
    }
  });

  it('says the levels the way a grown-up would', async () => {
    const { summarise } = await load({});
    const with_ = (levels: number[]) => summarise({ app: 'sounds-of-reading', version: 1, saved: '2026-12-06T04:40:00Z', items: { settings: { levels } } });
    expect(with_([3])).toContain(': level 3.');
    expect(with_([1, 2, 3])).toContain(': levels 1–3.');
    expect(with_([2, 4, 6])).toContain(': levels 2, 4 and 6.');
    expect(with_([])).toContain(': all levels.');
  });
});

describe('restoring', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('replaces everything the app keeps, and leaves others alone', async () => {
    const items: Record<string, string> = { 'sor:settings': '{"name":"Tom"}', 'sor:maths-step:x': '5', 'other-app:token': 'not ours' };
    const { restoreBackup } = await load(items);
    const ok = restoreBackup({ app: 'sounds-of-reading', version: 1, saved: '2026-12-06T04:40:00Z', items: { settings: { name: 'Lucas' }, stickers: [] } });
    expect(ok).toBe(true);
    expect(items).toEqual({ 'sor:settings': '{"name":"Lucas"}', 'sor:stickers': '[]', 'other-app:token': 'not ours' });
  });

  it('is all or nothing: if it will not all fit, what was there is put back', async () => {
    const items: Record<string, string> = { 'sor:settings': '{"name":"Tom"}', 'sor:stickers': '[1]' };
    /* room for two of the app's values and no more */
    const { restoreBackup } = await load(items, 2);
    const ok = restoreBackup({ app: 'sounds-of-reading', version: 1, saved: '2026-12-06T04:40:00Z', items: { a: 1, b: 2, c: 3 } });
    expect(ok).toBe(false);
    expect(items).toEqual({ 'sor:settings': '{"name":"Tom"}', 'sor:stickers': '[1]' });
  });

  it('restored into a profile, keeps the profile\'s own name when the file\'s is another\'s', async () => {
    const items: Record<string, string> = { 'sor:settings': '{"name":"Testing"}' };
    const { restoreBackup } = await load(items);
    const file = { app: 'sounds-of-reading' as const, version: 1, saved: '2026-12-06T04:40:00Z', items: { settings: { name: 'Lucas', nickname: 'Lu', levels: [3] } } };
    const mine = { name: 'Testing', nickname: '' };
    expect(restoreBackup(file, { mine, taken: (n) => n.toLowerCase() === 'lucas' })).toBe(true);
    expect(JSON.parse(items['sor:settings'])).toEqual({ name: 'Testing', nickname: '', levels: [3] });
    /* into a fresh app, where nobody else is called Lucas, it is Lucas again */
    expect(restoreBackup(file, { mine: { name: '', nickname: '' }, taken: () => false })).toBe(true);
    expect(JSON.parse(items['sor:settings'])).toMatchObject({ name: 'Lucas', nickname: 'Lu' });
  });

  it('what it saves, it restores exactly', async () => {
    const items: Record<string, string> = { ...SAVED };
    const { makeBackup, openBackup, restoreBackup } = await load(items);
    const text = JSON.stringify(makeBackup());
    for (const k of Object.keys(items)) if (k.startsWith('sor:')) items[k] = '"changed"';
    const opened = openBackup(text);
    expect(opened.ok && restoreBackup(opened.backup)).toBe(true);
    expect(items).toEqual(SAVED);
  });
});
