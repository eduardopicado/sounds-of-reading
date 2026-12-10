/* Where the recorded words are kept on the iPad once heard.
 *
 * The app ships thousands of recordings, and downloading them all on the
 * first visit made the first open long and heavy (a friend's iPad, the
 * school's Wi-Fi). So the service worker (src/sw.ts) keeps the app itself,
 * the sound effects and the sounds on their own, and saves each recorded
 * word the first time it plays. A recording's file is named after its words
 * (src/lib/clip-id.ts), so a saved one never goes stale.
 *
 * Offline, a word never heard before has no recording to play, and the
 * device voice says it instead (src/lib/audio.ts asks this cache first,
 * rather than trying the network and failing). */

export const WORD_CACHE = 'sor-words-v1';

/** the clip id in a recording's address: ./audio/0a1b2c3d.mp3 → 0a1b2c3d */
export function clipIdOf(url: string): string | null {
  const m = /\/audio\/([0-9a-z]+)\.mp3(?:[?#].*)?$/i.exec(url);
  return m ? m[1] : null;
}
