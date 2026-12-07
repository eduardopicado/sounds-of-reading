/* Profiles: every profile the same kind of thing, its name in its own
 * settings; the first keeps his values where they always were; adding plays
 * as the new one; a copy under its own name; no two with one name; the one
 * playing and the last can't be removed; an old list still reads.
 *
 *   npm run test:unit */

import { afterEach, describe, expect, it, vi } from 'vitest';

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

/** the modules fresh, as after the page reloads on a switch */
async function load(items: Record<string, string>, room = Infinity) {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage: storage(items, room) });
  return { ...(await import('../../src/lib/profiles')), ...(await import('../../src/lib/storage')), ...(await import('../../src/lib/settings')) };
}

const HIS = { 'sor:settings': '{"name":"Lucas","nickname":"Luquinhas","levels":[3]}', 'sor:stickers': '[{"face":"⚽"}]' };
const settingsOf = (items: Record<string, string>, key: string) => JSON.parse(items[key]);

describe('profiles', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('with none added there is one, named from its own settings, his values where they always were', async () => {
    const items: Record<string, string> = { ...HIS };
    const p = await load(items);
    expect(p.profiles()).toMatchObject([{ id: 'main', name: 'Lucas', nickname: 'Luquinhas', emoji: '⭐' }]);
    expect(p.several()).toBe(false);
    p.write('stars', 3);
    expect(items['sor:stars']).toBe('3');
  });

  it('adding plays as the new one at once, a fresh start under its own name, and his untouched', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    expect(p.defaultName()).toBe('Testing');
    const added = p.addProfile('Testing', 'fresh');
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.profile).toMatchObject({ name: 'Testing', emoji: '🧪', from: 'fresh' });
    p = await load(items);
    expect(p.current().name).toBe('Testing');
    expect(p.several()).toBe(true);
    expect(p.settings().name).toBe('Testing');
    expect(p.settings().levels).not.toEqual([3]);
    p.write('stickers', []);
    expect(items['sor:stickers']).toBe(HIS['sor:stickers']);
    expect(p.defaultName()).toBe('Testing 2');
  });

  it('a copy starts where the other is, under its own name and with no nickname', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const added = p.addProfile('Trying', { copy: 'main' });
    expect(added.ok && added.profile).toMatchObject({ from: 'copy', copyOf: 'Lucas' });
    p = await load(items);
    expect(p.settings()).toMatchObject({ name: 'Trying', nickname: '', levels: [3] });
    expect(p.read('stickers', [])).toEqual([{ face: '⚽' }]);
    expect(settingsOf(items, 'sor:settings').name).toBe('Lucas');
  });

  it('no two profiles share a name or nickname, and every one has a name', async () => {
    const p = await load({ ...HIS });
    expect(p.addProfile('lucas', 'fresh')).toEqual({ ok: false, why: 'taken' });
    expect(p.addProfile('LUQUINHAS', 'fresh')).toEqual({ ok: false, why: 'taken' });
    expect(p.addProfile('   ', 'fresh')).toEqual({ ok: false, why: 'empty' });
    expect(p.nameTaken('Lucas', 'main')).toBe(false);
  });

  it('names change for the one playing through settings, and for another in its own settings', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const added = p.addProfile('Testing', 'fresh');
    if (!added.ok) throw new Error('not added');
    p = await load(items);
    /* the one playing: settings keeps it in memory, and saves it */
    expect(p.setNames(added.profile.id, { name: 'Dad' })).toBe('ok');
    expect(p.settings().name).toBe('Dad');
    /* another: his, left as it was but for its name */
    expect(p.setNames('main', { name: 'Lucas P', nickname: 'Lu' })).toBe('ok');
    expect(settingsOf(items, 'sor:settings')).toMatchObject({ name: 'Lucas P', nickname: 'Lu', levels: [3] });
    expect(p.setNames('main', { name: '' })).toBe('empty');
    expect(p.setNames('main', { name: 'dad' })).toBe('taken');
    expect(p.profiles().map((x) => x.name)).toEqual(['Lucas P', 'Dad']);
  });

  it('the one playing and the last one left can\'t be removed; another can, with all it saved', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    expect(p.removable('main')).toBe(false);
    const a = p.addProfile('A', 'fresh');
    if (!a.ok) throw new Error('not added');
    p = await load(items);
    p.write('stars', 9);
    expect(p.removable(a.profile.id)).toBe(false);
    expect(p.removeProfile(a.profile.id)).toBe(false);
    /* from A, Lucas's profile can go, like any other */
    expect(p.removable('main')).toBe(true);
    p.switchTo('main');
    p = await load(items);
    expect(p.removeProfile(a.profile.id)).toBe(true);
    expect(Object.keys(items).filter((k) => k.startsWith(`sor~${a.profile.id}:`))).toEqual([]);
    expect(p.profiles().map((x) => x.name)).toEqual(['Lucas']);
    expect(p.removable('main')).toBe(false);
  });

  it('removing the first leaves the others, and they carry on', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const a = p.addProfile('Mia', 'fresh');
    if (!a.ok) throw new Error('not added');
    p = await load(items);
    expect(p.removeProfile('main')).toBe(true);
    p = await load(items);
    expect(p.profiles().map((x) => x.name)).toEqual(['Mia']);
    expect(items['sor:settings']).toBeUndefined();
    expect(p.current().name).toBe('Mia');
  });

  it('no more than seven', async () => {
    const p = await load({});
    for (let i = 1; i < p.MAX_PROFILES; i += 1) expect(p.addProfile(`P${i}`, 'fresh').ok).toBe(true);
    expect(p.addProfile('One too many', 'fresh')).toEqual({ ok: false, why: 'full' });
  });

  it('a copy that will not fit leaves no half-made profile behind', async () => {
    const items: Record<string, string> = { ...HIS };
    const p = await load(items, 3);
    expect(p.addProfile('Copy', { copy: 'main' })).toEqual({ ok: false, why: 'space' });
    expect(p.profiles()).toHaveLength(1);
    expect(Object.keys(items).sort()).toEqual(Object.keys(HIS).sort());
  });

  it('a list from before (his left out, names in the list) still reads, and a damaged one falls back', async () => {
    const old = JSON.stringify({ current: 'ptest', list: [{ id: 'ptest', name: 'Testing', emoji: '🧪' }] });
    const p = await load({ ...HIS, 'sor~profiles': old });
    expect(p.profiles().map((x) => [x.name, x.emoji])).toEqual([['Lucas', '⭐'], ['Testing', '🧪']]);
    expect(p.current().name).toBe('Testing');
    for (const registry of ['{broken', '[1]', '{"version":2,"current":"x","list":[]}', '{"current":"../x","list":[{"id":"../x","emoji":"x"}]}']) {
      const q = await load({ ...HIS, 'sor~profiles': registry });
      expect(q.profiles().map((x) => x.name), registry).toEqual(['Lucas']);
      expect(q.read('settings', {}), registry).toMatchObject({ name: 'Lucas' });
    }
  });
});
