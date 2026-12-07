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

/* ── profiles ──────────────────────────────────────────────────────────────
   Each profile keeps its own values under a prefix of its own: his, the
   first, under sor: as everything always was, so nothing of his moved when
   profiles came; any other under sor~<id>: (a grown-up testing, a friend).
   Every profile is the same kind of thing: the first only keeps the old
   place. Which is in use, and the list, are kept outside every profile, in
   sor~profiles; src/lib/profiles.ts looks after the list. The page reloads
   on a switch, so the prefix is worked out once. */

export const MAIN = 'main';
const REGISTRY = 'sor~profiles';
/** an id the app made: a few lower-case letters and numbers */
export const isProfileId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9]{1,16}$/.test(id);
export const prefixOf = (profile: string): string => (profile === MAIN ? 'sor:' : `sor~${profile}:`);

/** one profile in the list: its name and nickname are in its own settings */
export interface ProfileEntry {
  id: string;
  emoji: string;
  /** when it was made, for the list */
  made?: number;
  /** how it started: a fresh start, or a copy of another profile (copyOf, its name then) */
  from?: 'copy' | 'fresh';
  copyOf?: string;
  /** a name from before names moved into each profile's settings; read, never written */
  name?: string;
}
export interface ProfileList { current: string; list: ProfileEntry[] }

/** the first profile, his progress from before profiles came, where it always was */
const FIRST: ProfileEntry = { id: MAIN, emoji: '⭐' };

function cleanEntry(p: unknown): ProfileEntry | null {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const r = p as Record<string, unknown>;
  if (!isProfileId(r.id) || typeof r.emoji !== 'string' || !r.emoji || r.emoji.length > 8) return null;
  const out: ProfileEntry = { id: r.id, emoji: r.emoji };
  if (typeof r.made === 'number' && Number.isFinite(r.made)) out.made = r.made;
  if (r.from === 'copy' || r.from === 'fresh') out.from = r.from;
  if (typeof r.copyOf === 'string') out.copyOf = r.copyOf.slice(0, 40);
  if (typeof r.name === 'string') out.name = r.name.slice(0, 40);
  return out;
}

/** the list of profiles, as saved, never empty: only well-formed entries,
    each once. A list from before every profile was in it (version 1, his
    left out) has his put first */
export function readProfiles(): ProfileList {
  const none: ProfileList = { current: MAIN, list: [FIRST] };
  try {
    const raw = window.localStorage.getItem(REGISTRY);
    if (raw === null) return none;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return none;
    const { current, list, version } = data as Record<string, unknown>;
    const seen = new Set<string>();
    const entries = (Array.isArray(list) ? list : []).map(cleanEntry)
      .filter((p): p is ProfileEntry => !!p && !seen.has(p.id) && !!seen.add(p.id));
    if (version !== 2 && !seen.has(MAIN)) entries.unshift(FIRST);
    if (!entries.length) return none;
    return { current: entries.some((p) => p.id === current) ? (current as string) : entries[0].id, list: entries };
  } catch {
    return none;
  }
}

export function writeProfiles(profiles: ProfileList): boolean {
  try {
    window.localStorage.setItem(REGISTRY, JSON.stringify({ version: 2, ...profiles }));
    active = null;
    return true;
  } catch {
    return false;
  }
}

/** the profile in use, worked out once */
let active: string | null = null;
export const activeProfile = (): string => (active ??= readProfiles().current);
const prefix = (): string => prefixOf(activeProfile());

/** is this the same kind of value as the fallback? A null fallback takes anything */
function sameKind(value: unknown, fallback: unknown): boolean {
  if (fallback === null || fallback === undefined) return true;
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === typeof fallback;
}

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(prefix() + key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return sameKind(value, fallback) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(prefix() + key, JSON.stringify(value));
  } catch {
    /* nothing saved, nothing broken */
  }
}

/* ── a profile's whole lot: a backup (src/lib/backup.ts), and a profile
   copied or removed (src/lib/profiles.ts) ────────────────────────────────
   Only the app's own keys: the site's address is shared with other pages on
   GitHub Pages, and their saved values are none of ours. */

const keysOf = (s: Storage, profile: string): string[] => {
  const start = prefixOf(profile);
  const keys: string[] = [];
  for (let i = 0; i < s.length; i += 1) {
    const k = s.key(i);
    if (k?.startsWith(start)) keys.push(k);
  }
  return keys;
};

/** every value a profile has saved (the one in use, unless named), exactly
    as it was saved, by its key */
export function everything(profile = activeProfile()): Record<string, string> {
  const out: Record<string, string> = {};
  const start = prefixOf(profile);
  try {
    const s = window.localStorage;
    for (const k of keysOf(s, profile)) {
      const v = s.getItem(k);
      if (v !== null) out[k.slice(start.length)] = v;
    }
  } catch {
    /* nothing that can be read */
  }
  return out;
}

/** a profile's saved values (the one in use, unless named) replaced by
    these, all or nothing: if they will not all go in (a full iPad), what was
    there before is put back. True when they did */
export function replaceEverything(items: Record<string, string>, profile = activeProfile()): boolean {
  const before = everything(profile);
  const start = prefixOf(profile);
  const putIn = (s: Storage, values: Record<string, string>): void => {
    for (const k of keysOf(s, profile)) s.removeItem(k);
    for (const [k, v] of Object.entries(values)) s.setItem(start + k, v);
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

/** one value from a profile that is not in use: his name, for the list */
export function readFrom<T>(profile: string, key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(prefixOf(profile) + key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return sameKind(value, fallback) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

/** one value into a profile that may not be in use; false if it would not keep it */
export function writeTo(profile: string, key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(prefixOf(profile) + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
