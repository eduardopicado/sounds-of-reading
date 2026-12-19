/* Every recorded word saved on the iPad at once, for a trip with no signal.
 *
 * The words are saved one by one as he first hears them (src/lib/word-cache.ts),
 * which keeps the first install small. In the car or on a plane, a word he
 * has never heard has no recording yet and the device voice says it. So
 * Grown-ups has a button that saves the rest in one go: a few at a time,
 * each into the same cache the service worker keeps them in, with the count
 * as it goes, until it is done, stopped, offline or out of space.
 *
 * Recordings are named after their words (src/lib/clip-id.ts), so one no
 * longer in the list is a word the app no longer says: those are cleared out
 * on the way, so the saved words never grow past what the app uses. */

import { clipIdOf } from './word-cache';

/** how saving ended */
export type SaveOutcome =
  /** every word is on the iPad */
  | 'done'
  /** the grown-up stopped it, or left the page */
  | 'stopped'
  /** no internet, or it went away part way */
  | 'offline'
  /** the iPad has no room left */
  | 'full'
  /** finished, but some words could not be downloaded */
  | 'some-failed';

export interface SaveCount {
  /** recorded words on the iPad */
  saved: number;
  /** recorded words the app has */
  total: number;
}

export interface SaveResult extends SaveCount {
  outcome: SaveOutcome;
  /** words that could not be downloaded this time */
  failed: number;
}

/** the parts of a Cache this needs, so the unit tests can stand one in */
export type WordStore = Pick<Cache, 'keys' | 'match' | 'put' | 'delete'>;

export interface SaveOptions {
  store: WordStore;
  get?: (url: string, init: { signal?: AbortSignal }) => Promise<Response>;
  signal?: AbortSignal;
  onProgress?: (count: SaveCount) => void;
  /** downloads at once: enough to be quick, few enough not to swamp the Wi-Fi */
  workers?: number;
  /** is the device offline? */
  isOffline?: () => boolean;
}

/** a run of failures this long with the device saying it is online means
    the Wi-Fi has gone all the same: stop rather than fail every word left */
const GIVE_UP_AFTER = 8;

/** the average recording, measured on the words in December 2026, for
    saying how much space saving them all takes */
export const AVERAGE_WORD_KB = 15.5;

/** "about 68 MB" for so many words */
export const sizeOf = (words: number): string => {
  const mb = (words * AVERAGE_WORD_KB) / 1024;
  return mb < 1 ? 'under 1 MB' : `about ${Math.round(mb)} MB`;
};

const n = (x: number): string => x.toLocaleString('en-AU');

/** what the card says while nothing is saving */
export const countLine = ({ saved, total }: SaveCount): string =>
  saved >= total ? `All ${n(total)} words are on this iPad.` : `${n(saved)} of ${n(total)} words are on this iPad.`;

/** what the card says while saving */
export const savingLine = ({ saved, total }: SaveCount): string => `Saving… ${n(saved)} of ${n(total)} words`;

/** what the card says when saving has ended */
export function endLine(r: SaveResult): string {
  const left = `${n(r.saved)} of ${n(r.total)} words are on this iPad`;
  switch (r.outcome) {
    case 'done': return `All ${n(r.total)} words are saved. He can play anywhere, with or without internet.`;
    case 'stopped': return `Stopped. ${left}; tap Save to carry on.`;
    case 'offline': return `No internet. ${left}; connect to Wi-Fi and tap Save to carry on.`;
    case 'full': return `The iPad has run out of space. ${left}; free some up, then tap Save to carry on.`;
    case 'some-failed': return `${left}. ${n(r.failed)} could not be downloaded; tap Save to try again.`;
  }
}

/** where Words for a trip is. Each state is everything the card shows, and
    the only way between them is Grown-ups' card setting the next one */
export type TripState =
  /** finding out how many are saved; the card is not shown yet */
  | { kind: 'counting' }
  /** no recordings in this build, or nowhere on the device to keep them */
  | { kind: 'none' }
  /** waiting for a tap, with how the last saving ended if there was one */
  | { kind: 'ready'; count: SaveCount; ended?: SaveResult }
  /** saving, with what stops it */
  | { kind: 'saving'; count: SaveCount; stop: AbortController }
  /** Stop tapped: the downloads under way are being cancelled */
  | { kind: 'stopping'; count: SaveCount };

/** what the card shows in a state */
export interface TripView {
  shown: boolean;
  button: string;
  /** can the button be tapped? */
  live: boolean;
  said: string;
  /** the progress bar, shown while saving */
  bar: SaveCount | null;
}

export function tripView(s: TripState): TripView {
  switch (s.kind) {
    case 'counting':
    case 'none':
      return { shown: false, button: '', live: false, said: '', bar: null };
    case 'ready': {
      const left = s.count.total - s.count.saved;
      return {
        shown: true,
        button: left > 0 ? `⬇️ Save all words (${sizeOf(left)})` : '✅ All saved',
        live: left > 0,
        said: s.ended ? endLine(s.ended) : countLine(s.count),
        bar: null,
      };
    }
    case 'saving':
      return { shown: true, button: '■ Stop', live: true, said: savingLine(s.count), bar: s.count };
    case 'stopping':
      return { shown: true, button: 'Stopping…', live: false, said: savingLine(s.count), bar: s.count };
  }
}

const navigatorOffline =(): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

const isFull = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'name' in e && (e as { name: unknown }).name === 'QuotaExceededError';

/** how many of these recordings are saved, clearing out saved ones no longer used */
export async function countSaved(urls: string[], store: WordStore): Promise<SaveCount & { missing: string[] }> {
  const wanted = new Map<string, string>();
  for (const url of urls) {
    const id = clipIdOf(url);
    if (id) wanted.set(id, url);
  }
  const have = new Set<string>();
  for (const req of await store.keys()) {
    const id = clipIdOf(req.url);
    if (!id) continue;
    /* only with a list to go by: an empty one means it failed to load */
    if (wanted.size && !wanted.has(id)) await store.delete(req);
    else have.add(id);
  }
  const missing = [...wanted].filter(([id]) => !have.has(id)).map(([, url]) => url);
  return { saved: wanted.size - missing.length, total: wanted.size, missing };
}

/** saves every one of these recordings not already saved */
export async function saveWords(urls: string[], options: SaveOptions): Promise<SaveResult> {
  const { store, signal, onProgress, workers = 6 } = options;
  const get = options.get ?? ((url, init) => fetch(url, init));
  const isOffline = options.isOffline ?? navigatorOffline;

  const counted = await countSaved(urls, store);
  let { saved } = counted;
  const { total } = counted;
  const queue = [...counted.missing];
  let failed = 0;
  let inARow = 0;
  let ended: SaveOutcome | null = null;
  onProgress?.({ saved, total });

  if (queue.length && isOffline()) return { saved, total, failed, outcome: 'offline' };

  async function worker(): Promise<void> {
    while (queue.length && !ended) {
      if (signal?.aborted) { ended = 'stopped'; return; }
      const url = queue.shift()!;
      try {
        const res = await get(url, { signal });
        if (!res.ok) { failed += 1; continue; }
        /* the service worker, in charge, has saved it on the way through;
           when it is not (the first visit), it is saved here */
        if (!(await store.match(url))) await store.put(url, res);
        saved += 1;
        inARow = 0;
        onProgress?.({ saved, total });
      } catch (e) {
        if (signal?.aborted) { ended ??= 'stopped'; return; }
        if (isFull(e)) { ended ??= 'full'; return; }
        failed += 1;
        inARow += 1;
        if (isOffline() || inARow >= GIVE_UP_AFTER) { ended ??= 'offline'; return; }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, workers) }, worker));
  const outcome: SaveOutcome = ended ?? (signal?.aborted ? 'stopped' : failed ? 'some-failed' : 'done');
  return { saved, total, failed, outcome };
}
