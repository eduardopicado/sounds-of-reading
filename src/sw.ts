/* The offline worker: the app, precached, so it works in the car with no
 * signal; each recorded word saved the first time it plays (src/lib/
 * word-cache.ts); and the recordings handed over the way Safari needs.
 *
 * Safari plays an <audio> file only when its Range request ("bytes=0-1",
 * then the rest) is answered with 206 Partial Content. The precache answers
 * every request with the whole file and a 200, which Chrome plays and
 * Safari refuses, so on the iPad every recording failed to play and the app
 * fell back to the device voice. A recording is therefore answered here
 * first, from the precache, cut to the bytes asked for.
 *
 * Otherwise this is what vite-plugin-pwa would generate on its own: the
 * precache, old caches cleared, every page served by index.html, and the
 * "New version! Tap to update" button's message (src/lib/update.ts). */

/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { createPartialResponse } from 'workbox-range-requests';
import { WORD_CACHE, clipIdOf } from './lib/word-cache';

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting();
});

/** a recorded word: from the words saved on the iPad, or else fetched whole
    (never just the range asked for) and saved for next time */
async function word(url: string): Promise<Response | undefined> {
  const cache = await caches.open(WORD_CACHE);
  const kept = await cache.match(url);
  if (kept) return kept;
  const res = await fetch(url);
  if (res.status !== 200) return res;
  await cache.put(url, res.clone());
  return res;
}

/* Registered before the precache, whose own route would answer with the
   whole file. The sound effects and the sounds on their own are precached;
   the words are saved as they are first heard. */
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.endsWith('.mp3'),
  async ({ request }) => {
    let found = await matchPrecache(request.url);
    if (!found && clipIdOf(request.url)) {
      try {
        found = await word(request.url);
      } catch {
        return Response.error();
      }
      if (found && found.status !== 200) return found;
    }
    if (!found) return fetch(request);
    return request.headers.has('range') ? createPartialResponse(request, found) : found;
  },
);

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));
