/* His favourite games: held on the home screen, a game's tile goes into
 * "My games" at the top, and held again it comes out. Kept per profile,
 * through storage.ts, like everything else he saves. */

import { read, write } from './storage';

const KEY = 'favourites';
/** enough for a row or two at the top, never a second copy of home */
export const MAX_FAVOURITES = 12;

/** his starred games, in the order he starred them */
export function favourites(): string[] {
  const saved = read<string[]>(KEY, []);
  return Array.isArray(saved) ? [...new Set(saved.filter((x): x is string => typeof x === 'string'))].slice(0, MAX_FAVOURITES) : [];
}

export const isFavourite = (path: string): boolean => favourites().includes(path);

/** star a game or take its star off: what happened, or 'full' when there
    is no room for another */
export function toggleFavourite(path: string): 'added' | 'removed' | 'full' {
  const now = favourites();
  if (now.includes(path)) {
    write(KEY, now.filter((p) => p !== path));
    return 'removed';
  }
  if (now.length >= MAX_FAVOURITES) return 'full';
  write(KEY, [...now, path]);
  return 'added';
}
