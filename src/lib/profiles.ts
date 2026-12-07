/* Who is playing: his profile, and any others a grown-up adds (one to test
 * with, a friend's). Each keeps its own everything: levels, the coach's
 * record, stickers, crests, how far he got in each game, settings. Switched
 * only in the Grown-ups corner, behind the hold, so he cannot wander into
 * someone else's; the home screen says so whenever it is not his.
 *
 * His profile is the first, and its values are where they always were
 * (storage.ts), so it can be neither removed nor renamed away. A switch
 * reloads the page, so every game and setting reads the new profile afresh. */

import { MAIN, activeProfile, everything, readFrom, readProfiles, replaceEverything, writeProfiles, type ProfileList } from './storage';

export { MAIN };

export interface Profile { id: string; name: string; emoji: string; main: boolean }

/** how many a grown-up may add, besides his */
export const MAX_PROFILES = 6;
/** the badge each new profile gets, in turn: the first is for testing */
export const EMOJIS = ['🧪', '🐯', '🚀', '🦘', '🐙', '🦊'];

/** his name, from his own settings, or a stand-in */
function hisName(): string {
  const settings = readFrom<Record<string, unknown>>(MAIN, 'settings', {});
  return typeof settings.name === 'string' && settings.name.trim() ? settings.name.trim() : 'His profile';
}

/** every profile, his first */
export function profiles(): Profile[] {
  const { list } = readProfiles();
  return [{ id: MAIN, name: hisName(), emoji: '⭐', main: true },
    ...list.map((p) => ({ ...p, main: false }))];
}

/** the profile in use */
export const current = (): Profile => profiles().find((p) => p.id === activeProfile()) ?? profiles()[0];
export const onMain = (): boolean => activeProfile() === MAIN;

const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, 20);

/** a new profile, empty or a copy of his; null when there are already as
    many as there can be, the name is empty, or this iPad would not keep it */
export function addProfile(name: string, copyHis = false): Profile | null {
  const clean = cleanName(name);
  const saved = readProfiles();
  if (!clean || saved.list.length >= MAX_PROFILES) return null;
  /* an id no profile has had: a different one each time, so a removed
     profile's leftovers can never turn up in a new one */
  let id = '';
  do id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 36 ** 3).toString(36)}`.slice(0, 16);
  while (id === MAIN || saved.list.some((p) => p.id === id));
  const emoji = EMOJIS.find((e) => !saved.list.some((p) => p.emoji === e)) ?? EMOJIS[saved.list.length % EMOJIS.length];
  const next: ProfileList = { ...saved, list: [...saved.list, { id, name: clean, emoji }] };
  /* his things first, then the profile, so a copy that will not fit leaves no
     half-made profile behind */
  if (copyHis && !replaceEverything(everything(MAIN), id)) return null;
  if (!writeProfiles(next)) {
    replaceEverything({}, id);
    return null;
  }
  return { id, name: clean, emoji, main: false };
}

export function renameProfile(id: string, name: string): boolean {
  const clean = cleanName(name);
  const saved = readProfiles();
  if (!clean || id === MAIN || !saved.list.some((p) => p.id === id)) return false;
  return writeProfiles({ ...saved, list: saved.list.map((p) => (p.id === id ? { ...p, name: clean } : p)) });
}

/** a profile and everything it saved; his cannot be. Removing the one in use
    goes back to his. The page should reload after */
export function removeProfile(id: string): boolean {
  const saved = readProfiles();
  if (id === MAIN || !saved.list.some((p) => p.id === id)) return false;
  if (!writeProfiles({ current: saved.current === id ? MAIN : saved.current, list: saved.list.filter((p) => p.id !== id) })) return false;
  replaceEverything({}, id);
  return true;
}

/** play as this profile from now on; the page should reload after */
export function switchTo(id: string): boolean {
  const saved = readProfiles();
  if (id !== MAIN && !saved.list.some((p) => p.id === id)) return false;
  return writeProfiles({ ...saved, current: id });
}
