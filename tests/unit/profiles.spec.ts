/* Profiles: his values where they always were, every other profile's apart,
 * a copy of his, removing one, and a damaged list that falls back to his.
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
  return { ...(await import('../../src/lib/profiles')), ...(await import('../../src/lib/storage')) };
}

const HIS = { 'sor:settings': '{"name":"Lucas","levels":[3]}', 'sor:stickers': '[{"face":"⚽"}]' };

describe('profiles', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('with none added, there is only his, and his values are where they always were', async () => {
    const items: Record<string, string> = { ...HIS };
    const p = await load(items);
    expect(p.profiles()).toEqual([{ id: 'main', name: 'Lucas', emoji: '⭐', main: true }]);
    expect(p.onMain()).toBe(true);
    expect(p.read('settings', {})).toMatchObject({ name: 'Lucas' });
    p.write('stars', 3);
    expect(items['sor:stars']).toBe('3');
  });

  it('a new profile starts empty, and what it saves never touches his', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const testing = p.addProfile('Testing')!;
    expect(testing).toMatchObject({ name: 'Testing', emoji: '🧪', main: false });
    expect(p.switchTo(testing.id)).toBe(true);
    p = await load(items);
    expect(p.onMain()).toBe(false);
    expect(p.current().name).toBe('Testing');
    expect(p.read('settings', {})).toEqual({});
    p.write('settings', { name: 'Dad' });
    p.write('stickers', []);
    expect(items['sor:settings']).toBe(HIS['sor:settings']);
    expect(items['sor:stickers']).toBe(HIS['sor:stickers']);
    expect(items[`sor~${testing.id}:settings`]).toBe('{"name":"Dad"}');
    /* and a backup of it is only its own */
    expect(Object.keys(p.everything())).toEqual(['settings', 'stickers']);
    expect(p.everything()).toEqual({ settings: '{"name":"Dad"}', stickers: '[]' });
    /* back to his, as he left it */
    p.switchTo('main');
    p = await load(items);
    expect(p.read('settings', {})).toMatchObject({ name: 'Lucas' });
    expect(p.profiles().map((x) => x.name)).toEqual(['Lucas', 'Testing']);
  });

  it('a copy of his starts where he is, and goes its own way', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const copy = p.addProfile('Trying his level', true)!;
    p.switchTo(copy.id);
    p = await load(items);
    expect(p.read('settings', {})).toMatchObject({ name: 'Lucas', levels: [3] });
    p.write('stickers', []);
    expect(items['sor:stickers']).toBe(HIS['sor:stickers']);
  });

  it('removing one takes everything it saved, and removing the one playing goes back to his', async () => {
    const items: Record<string, string> = { ...HIS };
    let p = await load(items);
    const a = p.addProfile('A')!;
    const b = p.addProfile('B')!;
    expect(b.emoji).not.toBe(a.emoji);
    p.switchTo(a.id);
    p = await load(items);
    p.write('stars', 9);
    expect(p.removeProfile(a.id)).toBe(true);
    p = await load(items);
    expect(p.onMain()).toBe(true);
    expect(Object.keys(items).filter((k) => k.startsWith(`sor~${a.id}:`))).toEqual([]);
    expect(p.profiles().map((x) => x.name)).toEqual(['Lucas', 'B']);
    expect(items['sor:settings']).toBe(HIS['sor:settings']);
  });

  it('his can be neither removed nor renamed, nor a nameless one added', async () => {
    const p = await load({ ...HIS });
    expect(p.removeProfile('main')).toBe(false);
    expect(p.renameProfile('main', 'Someone')).toBe(false);
    expect(p.addProfile('   ')).toBeNull();
    const t = p.addProfile('  Testing   it  ')!;
    expect(t.name).toBe('Testing it');
    expect(p.renameProfile(t.id, 'Dad')).toBe(true);
    expect(p.profiles()[1].name).toBe('Dad');
  });

  it('no more than six besides his', async () => {
    const p = await load({});
    for (let i = 0; i < p.MAX_PROFILES; i += 1) expect(p.addProfile(`P${i}`)).not.toBeNull();
    expect(p.addProfile('One too many')).toBeNull();
    expect(p.profiles()).toHaveLength(p.MAX_PROFILES + 1);
  });

  it('a copy that will not fit leaves no half-made profile behind', async () => {
    const items: Record<string, string> = { ...HIS };
    /* room for his two values and one more */
    const p = await load(items, 3);
    expect(p.addProfile('Copy', true)).toBeNull();
    expect(p.profiles()).toHaveLength(1);
    expect(Object.keys(items).sort()).toEqual(Object.keys(HIS).sort());
  });

  it('a damaged list, or one naming a profile that is not there, falls back to his', async () => {
    for (const registry of ['{broken', '[1]', '{"current":"ghost","list":[]}', '{"current":"../x","list":[{"id":"../x","name":"x","emoji":"x"}]}']) {
      const p = await load({ ...HIS, 'sor~profiles': registry });
      expect(p.onMain(), registry).toBe(true);
      expect(p.read('settings', {}), registry).toMatchObject({ name: 'Lucas' });
    }
  });
});
