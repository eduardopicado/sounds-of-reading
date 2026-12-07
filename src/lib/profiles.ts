/* Who is playing. Each profile is the same kind of thing: a name, a nickname
 * if wanted, and its own levels, coach's record, stickers, crests, settings
 * and how far it got in each game. Make one to test the games with, or for a
 * friend, without changing anyone else's.
 *
 * A profile's name is the only name the app uses for whoever plays it: in
 * the list, on the home screen ("Olá, Lucas!"), on the scoreboard and said
 * after a round. It is kept in that profile's own settings, where his always
 * was, so the list itself keeps only an id, a badge, and when and how it was
 * made (storage.ts).
 *
 * Switched only in the Grown-ups corner, behind the hold. A switch, an add
 * and a remove of the one playing reload the page, so every game and setting
 * reads the profile afresh. The one playing and the last one left cannot be
 * removed. */

import { MAIN, activeProfile, everything, readFrom, readProfiles, replaceEverything, writeProfiles, writeTo, type ProfileEntry } from './storage';
import { cleanName, settings, updateSettings } from './settings';

export interface Profile {
  id: string;
  /** its name, '' for none yet */
  name: string;
  nickname: string;
  emoji: string;
  made?: number;
  from?: 'copy' | 'fresh';
  /** the name of the profile it was a copy of, then */
  copyOf?: string;
}

/** how many profiles there can be */
export const MAX_PROFILES = 7;
/** each new profile's badge, the first not taken */
export const EMOJIS = ['⭐', '🧪', '🐯', '🚀', '🦘', '🐙', '🦊', '🐢'];

function profileOf(e: ProfileEntry): Profile {
  const own = e.id === activeProfile() ? settings() : readFrom<Record<string, unknown>>(e.id, 'settings', {});
  const name = typeof own.name === 'string' && own.name ? own.name : cleanName(e.name ?? '');
  const nickname = typeof own.nickname === 'string' ? own.nickname : '';
  return { id: e.id, name, nickname, emoji: e.emoji, made: e.made, from: e.from, copyOf: e.copyOf };
}

/** every profile, in the order they were made */
export const profiles = (): Profile[] => readProfiles().list.map(profileOf);

/** the profile playing now */
export const current = (): Profile => profiles().find((p) => p.id === activeProfile()) ?? profiles()[0];

/** is there more than one? Then the home screen says whose it is */
export const several = (): boolean => readProfiles().list.length > 1;

/** what a profile is called in the list and on the badge */
export const label = (p: Pick<Profile, 'name'>): string => p.name || 'No name yet';

/** is this name, or nickname, already another profile's? Letter case aside */
export function nameTaken(name: string, exceptId?: string): boolean {
  const n = cleanName(name).toLowerCase();
  return !!n && profiles().some((p) => p.id !== exceptId && [p.name, p.nickname].some((x) => x.toLowerCase() === n));
}

/** a name for a new profile, for the form: Testing, then Testing 2, … */
export function defaultName(): string {
  for (let i = 1; ; i += 1) {
    const name = i === 1 ? 'Testing' : `Testing ${i}`;
    if (!nameTaken(name)) return name;
  }
}

export type AddResult = { ok: true; profile: Profile } | { ok: false; why: 'empty' | 'taken' | 'full' | 'space' };

/** a new profile, and play as it straight away: a fresh start, or a copy of
    another profile (its levels, sounds, stickers, crests and steps), under its
    own name. The page should reload after */
export function addProfile(name: string, start: { copy: string } | 'fresh'): AddResult {
  const clean = cleanName(name);
  if (!clean) return { ok: false, why: 'empty' };
  if (nameTaken(clean)) return { ok: false, why: 'taken' };
  const saved = readProfiles();
  if (saved.list.length >= MAX_PROFILES) return { ok: false, why: 'full' };
  /* an id no profile has had: a removed profile's leftovers never turn up */
  let id = '';
  do id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 36 ** 3).toString(36)}`.slice(0, 16);
  while (id === MAIN || saved.list.some((p) => p.id === id));
  const emoji = EMOJIS.find((e) => !saved.list.some((p) => p.emoji === e)) ?? EMOJIS[saved.list.length % EMOJIS.length];

  const from = start === 'fresh' ? null : saved.list.find((p) => p.id === start.copy);
  let items: Record<string, string>;
  if (from) {
    items = everything(from.id);
    const theirs = from.id === activeProfile() ? settings() : readFrom<Record<string, unknown>>(from.id, 'settings', {});
    items.settings = JSON.stringify({ ...theirs, name: clean, nickname: '' });
  } else {
    items = { settings: JSON.stringify({ name: clean }) };
  }
  /* its things first, then the list: one that will not fit leaves nothing */
  if (!replaceEverything(items, id)) return { ok: false, why: 'space' };
  const entry: ProfileEntry = { id, emoji, made: Date.now(), from: from ? 'copy' : 'fresh' };
  if (from) entry.copyOf = profileOf(from).name;
  if (!writeProfiles({ current: id, list: [...saved.list, entry] })) {
    replaceEverything({}, id);
    return { ok: false, why: 'space' };
  }
  return { ok: true, profile: { id, name: clean, nickname: '', emoji, made: entry.made, from: entry.from, copyOf: entry.copyOf } };
}

export type NameResult = 'ok' | 'empty' | 'taken' | 'failed';

/** a profile's name or nickname changed. Every profile needs a name, and no
    two share one. The one playing goes through settings, which keeps its
    settings in memory and would write over a change made behind its back */
export function setNames(id: string, names: { name?: string; nickname?: string }): NameResult {
  const patch: { name?: string; nickname?: string } = {};
  if (names.name !== undefined) {
    patch.name = cleanName(names.name);
    if (!patch.name) return 'empty';
    if (nameTaken(patch.name, id)) return 'taken';
  }
  if (names.nickname !== undefined) {
    patch.nickname = cleanName(names.nickname);
    if (patch.nickname && nameTaken(patch.nickname, id)) return 'taken';
  }
  if (!readProfiles().list.some((p) => p.id === id)) return 'failed';
  if (id === activeProfile()) {
    updateSettings(patch);
    return readFrom<Record<string, unknown>>(id, 'settings', {}).name === settings().name ? 'ok' : 'failed';
  }
  const theirs = readFrom<Record<string, unknown>>(id, 'settings', {});
  return writeTo(id, 'settings', { ...theirs, ...patch }) ? 'ok' : 'failed';
}

/** can this profile be removed? Not the one playing, nor the last */
export const removable = (id: string): boolean => id !== activeProfile() && readProfiles().list.length > 1;

/** a profile and everything it saved */
export function removeProfile(id: string): boolean {
  const saved = readProfiles();
  if (!removable(id) || !saved.list.some((p) => p.id === id)) return false;
  if (!writeProfiles({ ...saved, list: saved.list.filter((p) => p.id !== id) })) return false;
  replaceEverything({}, id);
  return true;
}

/** play as this profile from now on; the page should reload after */
export function switchTo(id: string): boolean {
  const saved = readProfiles();
  if (!saved.list.some((p) => p.id === id)) return false;
  return writeProfiles({ ...saved, current: id });
}
