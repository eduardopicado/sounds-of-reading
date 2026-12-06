/* localStorage, assuming it will fail.
 *
 * Private windows, blocked site data and iOS quota errors all throw, and the
 * app has to work anyway — a child who cannot save a setting should still be
 * able to play. Every read falls back, every write is allowed to fail.
 *
 * What comes back is also only what it says it is. A saved value outlives the
 * code that wrote it, and can be half-written or hand-edited; a `null` where
 * a game expected its saved object made it throw as it opened. So a read
 * returns the fallback unless the saved value is the same kind of thing: an
 * object for an object, a list for a list, a number for a number. A game
 * still checks the fields it uses (see cleanSettings in settings.ts). */

const PREFIX = 'sor:';

/** is this the same kind of value as the fallback? A null fallback takes anything */
function sameKind(value: unknown, fallback: unknown): boolean {
  if (fallback === null || fallback === undefined) return true;
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === typeof fallback;
}

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return sameKind(value, fallback) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* nothing saved, nothing broken */
  }
}

/* ── the whole lot, for a backup (src/lib/backup.ts) ─────────────────────
   Only the app's own keys: the site's address is shared with other pages on
   GitHub Pages, and their saved values are none of ours. */

const ours = (s: Storage): string[] => {
  const keys: string[] = [];
  for (let i = 0; i < s.length; i += 1) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  return keys;
};

/** every saved value, exactly as it was saved, by its key */
export function everything(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const s = window.localStorage;
    for (const k of ours(s)) {
      const v = s.getItem(k);
      if (v !== null) out[k.slice(PREFIX.length)] = v;
    }
  } catch {
    /* nothing that can be read */
  }
  return out;
}

/** every saved value replaced by these, all or nothing: if they will not all
    go in (a full iPad), what was there before is put back. True when they did */
export function replaceEverything(items: Record<string, string>): boolean {
  const before = everything();
  const putIn = (s: Storage, values: Record<string, string>): void => {
    for (const k of ours(s)) s.removeItem(k);
    for (const [k, v] of Object.entries(values)) s.setItem(PREFIX + k, v);
  };
  try {
    putIn(window.localStorage, items);
    return true;
  } catch {
    try {
      putIn(window.localStorage, before);
    } catch {
      /* as much as would go back */
    }
    return false;
  }
}
