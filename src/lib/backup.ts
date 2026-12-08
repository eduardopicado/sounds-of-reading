/* His progress in a file: saved from the Grown-ups corner, and put back.
 *
 * A home-screen app on the iPad keeps what it has saved for as long as it is
 * on the home screen; removing it (to pick up a new icon, say) deletes the
 * lot, and so does moving to a new iPad. So everything the app keeps, his
 * settings, name, levels, the coach's record, stickers, crests and how far he
 * got in each game, goes into one file a grown-up keeps, and back from it.
 *
 * The app sends the file nowhere. Saving hands it to the iPad's share sheet
 * (Save to Files, AirDrop), or downloads it where there is none; where it goes
 * is the grown-up's choice. Restoring takes only a file this app made, says
 * what is in it before changing anything, and replaces everything at once or
 * nothing at all. A value in it is still only read back as what it should be
 * (storage.ts), so a hand-edited file can break no game. */

import { everything, replaceEverything } from './storage';

export const APP = 'sounds-of-reading';
export const VERSION = 1;
/** far more than everything the app keeps, crests included, comes to */
export const MAX_BYTES = 8 * 1024 * 1024;
/** a key the app could have written: letters, numbers and : . _ - */
const KEY = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,99}$/;

export interface Backup {
  app: typeof APP;
  version: number;
  /** when it was saved, as an ISO date */
  saved: string;
  /** every saved value, by its key */
  items: Record<string, unknown>;
}

export const SAYS = {
  notOurs: 'That is not a progress file from this app. Nothing was changed.',
  newer: 'That file was saved by a newer version of the app. Update the app first, then restore it. Nothing was changed.',
  empty: 'That progress file has nothing in it. Nothing was changed.',
  big: 'That file is too big to be a progress file. Nothing was changed.',
  unreadable: 'That file would not open. Nothing was changed.',
  full: 'This iPad would not keep it all, so nothing was changed. Free up some space and try again.',
  restored: 'Restored. Starting again…',
  replaces: (who: string) => `Restoring replaces everything ${who} has on this iPad. Other profiles aren’t touched.`,
  saved: (name: string) => `Saved as ${name}. Keep it somewhere you can find it again.`,
  cancelled: 'Not saved.',
  failed: 'This device would not save the file.',
};

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** everything the app keeps, now */
export function makeBackup(now = new Date()): Backup {
  const items: Record<string, unknown> = {};
  for (const [k, raw] of Object.entries(everything())) {
    try {
      items[k] = JSON.parse(raw);
    } catch {
      /* a half-written value is left behind */
    }
  }
  return { app: APP, version: VERSION, saved: now.toISOString(), items };
}

/** a name for a file: lucas, joao-pedro */
const slug = (name: string): string => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

/** sounds-progress-lucas-2026-12-06.json, whose and when */
export const fileName = (b: Backup, who = ''): string =>
  `sounds-progress-${slug(who) ? `${slug(who)}-` : ''}${b.saved.slice(0, 10)}.json`;

export const backupFile = (b: Backup, who = ''): File =>
  new File([JSON.stringify(b, null, 1)], fileName(b, who), { type: 'application/json' });

export type Opened = { ok: true; backup: Backup } | { ok: false; why: string };

/** a file's text, if it is a progress file this app made, or why not */
export function openBackup(text: string): Opened {
  const no = (why: string): Opened => ({ ok: false, why });
  if (text.length > MAX_BYTES) return no(SAYS.big);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return no(SAYS.notOurs);
  }
  if (!isObject(data) || data.app !== APP || !Number.isInteger(data.version) || (data.version as number) < 1) return no(SAYS.notOurs);
  if ((data.version as number) > VERSION) return no(SAYS.newer);
  if (typeof data.saved !== 'string' || !Number.isFinite(Date.parse(data.saved)) || !isObject(data.items)) return no(SAYS.notOurs);
  const keys = Object.keys(data.items);
  if (keys.some((k) => !KEY.test(k))) return no(SAYS.notOurs);
  if (!keys.length) return no(SAYS.empty);
  return { ok: true, backup: data as unknown as Backup };
}

/** put it all back in place of what is there; false when it would not fit,
    and then nothing has changed. With `names`, the profile keeps its own name
    and nickname when the file's are another profile's (Lucas's file put into
    Testing stays Testing, and there are never two Lucases) */
export function restoreBackup(b: Backup, names?: { mine: { name: string; nickname: string }; taken: (name: string) => boolean }): boolean {
  const items = { ...b.items };
  if (names) {
    const theirs = isObject(items.settings) ? items.settings : {};
    const name = typeof theirs.name === 'string' ? theirs.name : '';
    const nickname = typeof theirs.nickname === 'string' ? theirs.nickname : '';
    if (!name || names.taken(name) || (nickname && names.taken(nickname))) {
      items.settings = { ...theirs, name: names.mine.name, nickname: names.mine.nickname };
    }
  }
  return replaceEverything(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, JSON.stringify(v)])));
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** the levels as said: "levels 1–8", "level 3", "levels 2, 4 and 6" */
function levelsSaid(levels: number[]): string {
  const sorted = [...new Set(levels)].sort((a, b) => a - b);
  if (sorted.length === 1) return `level ${sorted[0]}`;
  const run = sorted.every((l, i) => !i || l === sorted[i - 1] + 1);
  if (run) return `levels ${sorted[0]}–${sorted.at(-1)}`;
  return `levels ${sorted.slice(0, -1).join(', ')} and ${sorted.at(-1)}`;
}

/** what is in it, for the grown-up to check before restoring:
    "Saved Sun, 6 Dec 2026, 3:40 pm: Lucas, 41 stickers, 3 crests, levels 1–8
    and how far he got in 12 games." */
export function summarise(b: Backup): string {
  const when = new Date(b.saved).toLocaleString('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const parts: string[] = [];
  const settings = isObject(b.items.settings) ? b.items.settings : {};
  if (typeof settings.name === 'string' && settings.name.trim()) parts.push(settings.name.trim());
  if (Array.isArray(b.items.stickers)) parts.push(plural(b.items.stickers.length, 'sticker'));
  if (isObject(b.items.crests)) parts.push(plural(Object.keys(b.items.crests).length, 'crest'));
  const levels = Array.isArray(settings.levels) ? settings.levels.filter((l): l is number => Number.isInteger(l)) : [];
  parts.push(levels.length ? levelsSaid(levels) : 'all levels');
  const games = Object.keys(b.items).filter((k) => k.startsWith('maths-step:')).length;
  if (games) parts.push(`how far he got in ${plural(games, 'game')}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `Saved ${when}: ${list}.`;
}

export type Saved = 'shared' | 'downloaded' | 'cancelled' | 'failed';

/** hand the file to the share sheet where there is one (the iPad: Save to
    Files, AirDrop), or download it. Called straight from the tap, which the
    share sheet needs */
export async function saveFile(file: File, who = ''): Promise<Saved> {
  try {
    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: who ? `Sounds: ${who}’s progress` : 'Sounds: progress' });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
    /* the share sheet would not take it: download it instead */
  }
  try {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    /* long enough for the download to have started */
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
