/* Saving every recorded word for a trip: only the ones not yet saved, old
 * ones no longer used cleared out, the count as it goes, and a stop for the
 * button, the internet going and the iPad filling up.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { countLine, countSaved, endLine, saveWords, savingLine, sizeOf, type WordStore } from '../../src/lib/save-words';

const at = (id: string) => `https://app.test/audio/${id}.mp3`;

/** a cache in a Map, keyed by address */
function store(ids: string[] = []): WordStore & { saved: Map<string, Response>; puts: string[] } {
  const saved = new Map(ids.map((id) => [at(id), new Response('kept')]));
  const puts: string[] = [];
  return {
    saved,
    puts,
    keys: async () => [...saved.keys()].map((url) => new Request(url)),
    match: async (req: RequestInfo | URL) => saved.get(typeof req === 'string' ? req : (req as Request).url),
    put: async (req: RequestInfo | URL, res: Response) => {
      const url = typeof req === 'string' ? req : (req as Request).url;
      puts.push(url);
      saved.set(url, res);
    },
    delete: async (req: RequestInfo | URL) => saved.delete(typeof req === 'string' ? req : (req as Request).url),
  } as WordStore & { saved: Map<string, Response>; puts: string[] };
}

const ok = async () => new Response('mp3', { status: 200 });

describe('saving every word for a trip', () => {
  it('downloads only the words not yet saved, and counts them as it goes', async () => {
    const words = ['aa', 'bb', 'cc', 'dd'].map(at);
    const s = store(['bb']);
    const got: string[] = [];
    const counts: number[] = [];
    const r = await saveWords(words, {
      store: s, workers: 2, isOffline: () => false,
      get: async (url) => { got.push(url); return ok(); },
      onProgress: (c) => counts.push(c.saved),
    });
    expect(r).toEqual({ saved: 4, total: 4, failed: 0, outcome: 'done' });
    expect(got.sort()).toEqual([at('aa'), at('cc'), at('dd')]);
    expect(counts).toEqual([1, 2, 3, 4]);
    expect([...s.saved.keys()].sort()).toEqual(words.slice().sort());
  });

  it('does not save a word twice when the service worker saved it on the way through', async () => {
    const s = store();
    await saveWords([at('aa')], {
      store: s, isOffline: () => false,
      get: async (url) => { await s.put(url, new Response('by the worker')); return ok(); },
    });
    expect(s.puts).toEqual([at('aa')]);
  });

  it('clears out saved words the app no longer says, but never on an empty list', async () => {
    const s = store(['old', 'aa']);
    const c = await countSaved([at('aa'), at('bb')], s);
    expect(c).toEqual({ saved: 1, total: 2, missing: [at('bb')] });
    expect([...s.saved.keys()]).toEqual([at('aa')]);
    /* a list that failed to load is not a reason to throw every word away */
    const kept = store(['aa']);
    expect((await countSaved([], kept)).total).toBe(0);
    expect(kept.saved.size).toBe(1);
  });

  it('stops when told to, keeping what it has saved', async () => {
    const stop = new AbortController();
    const s = store();
    const r = await saveWords(['aa', 'bb', 'cc', 'dd'].map(at), {
      store: s, workers: 1, signal: stop.signal, isOffline: () => false,
      get: async () => ok(),
      onProgress: (c) => { if (c.saved === 2) stop.abort(); },
    });
    expect(r.outcome).toBe('stopped');
    expect(r.saved).toBe(2);
    expect(s.saved.size).toBe(2);
  });

  it('says offline before starting with no internet, and stops when it goes', async () => {
    const before = await saveWords([at('aa')], { store: store(), isOffline: () => true, get: ok });
    expect(before).toMatchObject({ saved: 0, outcome: 'offline' });
    /* the Wi-Fi drops, though the device still says it is online */
    const r = await saveWords(Array.from({ length: 30 }, (_, i) => at(`w${i}`)), {
      store: store(), workers: 1, isOffline: () => false,
      get: async (url) => { if (url === at('w0')) return ok(); throw new TypeError('Load failed'); },
    });
    expect(r.outcome).toBe('offline');
    expect(r.saved).toBe(1);
    expect(r.failed).toBeLessThan(10);
  });

  it('stops when the iPad is full', async () => {
    const s = store();
    s.put = async () => { throw new DOMException('no room', 'QuotaExceededError'); };
    const r = await saveWords([at('aa'), at('bb')], { store: s, workers: 1, isOffline: () => false, get: ok });
    expect(r.outcome).toBe('full');
  });

  it('finishes past a word that would not download, and says how many', async () => {
    const r = await saveWords(['aa', 'bb', 'cc'].map(at), {
      store: store(), isOffline: () => false,
      get: async (url) => (url === at('bb') ? new Response('', { status: 404 }) : ok()),
    });
    expect(r).toEqual({ saved: 2, total: 3, failed: 1, outcome: 'some-failed' });
    expect(endLine(r)).toBe('2 of 3 words are on this iPad. 1 could not be downloaded; tap Save to try again.');
  });

  it('says it plainly', () => {
    expect(countLine({ saved: 1234, total: 4396 })).toBe('1,234 of 4,396 words are on this iPad.');
    expect(countLine({ saved: 4396, total: 4396 })).toBe('All 4,396 words are on this iPad.');
    expect(savingLine({ saved: 10, total: 4396 })).toBe('Saving… 10 of 4,396 words');
    expect(endLine({ saved: 4396, total: 4396, failed: 0, outcome: 'done' })).toMatch(/^All 4,396 words are saved\./);
    expect(sizeOf(4396)).toBe('about 67 MB');
    expect(sizeOf(10)).toBe('under 1 MB');
  });
});
