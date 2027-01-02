/* Pre-recorded words, with the device's own voice as the fallback.
 *
 * The iPad turned out to offer web pages only com.apple.voice.super-compact
 * .en-AU.Karen — Apple's lowest tier — and no enhanced or premium voice at
 * all, however many are downloaded in Settings. So the words a child is asked
 * to read are recorded ahead of time by a real text-to-speech engine and
 * shipped with the app.
 *
 * Nothing here talks to a text-to-speech service. The clips are made offline
 * by tools/make-audio.ts and served from our own origin like any other asset,
 * so the app still makes no third-party request and nothing leaves the device.
 *
 * Coverage is deliberately partial. Made-up words have no clip — no engine
 * says "shink" convincingly — so they fall through to speechSynthesis, and
 * any string without a clip does the same. That means this can ship with ten
 * clips or fifteen hundred and the app works either way. */

import { clipId, sentencesOf } from './clip-id';
import { WORD_CACHE, clipIdOf } from './word-cache';

/**
 * A list of recordings (a manifest), and where it has got to:
 * - idle: not asked for yet;
 * - loading: on its way;
 * - ready: here. A build with no recordings has none, and its list is
 *   missing (a 404): that is ready and empty, every word to the device voice;
 * - failed: it could not be fetched (no internet the first time the app
 *   opened). Not the same as "no recordings": it is asked for again when
 *   the device comes back online, or when the list is next wanted, so the
 *   recorded voice comes back without closing the app.
 */
type ListState =
  | { kind: 'idle' }
  | { kind: 'loading'; done: Promise<void> }
  | { kind: 'ready'; ids: Set<string> }
  | { kind: 'failed'; url: string };

interface List {
  state: ListState;
  /** fetch it, unless it is here or on its way */
  load: (url: string) => Promise<void>;
  has: (id: string) => boolean;
  size: () => number;
}

function list(arrived: (url: string) => void): List {
  const me: List = {
    state: { kind: 'idle' },
    load: (url) => {
      const st = me.state;
      if (st.kind === 'loading') return st.done;
      if (st.kind === 'ready') return Promise.resolve();
      /* loading before the fetch starts, so a fetch that fails at once
         still ends as failed, not loading */
      let settle = (): void => undefined;
      const done = new Promise<void>((resolve) => { settle = resolve; });
      me.state = { kind: 'loading', done };
      void (async () => {
        try {
          const res = await fetch(url, { cache: 'force-cache' });
          const got: unknown = res.ok ? await res.json() : [];
          me.state = { kind: 'ready', ids: new Set(Array.isArray(got) ? got.filter((x): x is string => typeof x === 'string') : []) };
          if (res.ok) arrived(url);
        } catch {
          me.state = { kind: 'failed', url };
        } finally {
          settle();
        }
      })();
      return done;
    },
    has: (id) => me.state.kind === 'ready' && me.state.ids.has(id),
    size: () => (me.state.kind === 'ready' ? me.state.ids.size : 0),
  };
  return me;
}

let base = '';
/** the words: ids we have a file for */
const clips = list((url) => { if (!base) setClipBase(url.replace(/\/[^/]*$/, '')); });

/* The sounds on their own ("sss", "sh", "ai" as in rain), one per phoneme
   (PHONEMES in src/content/words.ts), in a folder and a manifest of their
   own: the sound "a" and the word "a" are never the same clip. */
let soundBase = '';
const sounds = list((url) => { soundBase = url.replace(/\/[^/]*$/, ''); });

/* a list that failed for want of internet is asked for again when it is back */
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    for (const l of [clips, sounds]) if (l.state.kind === 'failed') void l.load(l.state.url);
  });
}

/** where the clips live, relative to the page, so any deploy path works */
export function setClipBase(url: string): void {
  base = url.replace(/\/+$/, '');
}

/**
 * Loads the list of clips we shipped.
 *
 * A missing manifest is not an error: it means this build has no recorded
 * audio, and every word goes to the device voice instead. One that could
 * not be fetched is tried again (ListState above).
 */
export function loadClips(url = './audio/clips.json'): Promise<void> {
  return clips.load(url);
}

/**
 * Loads the list of sounds we shipped. Missing means none, and every game
 * that needs a bare sound stays hidden: the device voice would say a letter's
 * name instead.
 */
export function loadSounds(url = './audio/sounds/sounds.json'): Promise<void> {
  return sounds.load(url);
}

/* The recorded words already on the iPad. The service worker saves each
   word the first time it plays (src/lib/word-cache.ts); offline, a word
   never heard has nothing to play, so it goes straight to the device voice
   rather than to a fetch that can only fail. */
let kept: Set<string> = new Set();

/** reads which recorded words are saved on the iPad; none, where the
    browser keeps no caches */
export async function loadKept(): Promise<void> {
  try {
    if (typeof caches === 'undefined') return;
    const saved = await (await caches.open(WORD_CACHE)).keys();
    kept = new Set(saved.map((r) => clipIdOf(r.url)).filter((id): id is string => !!id));
  } catch {
    /* no caches here: every word is fetched, online, as before */
  }
}

/** every recorded word's address, for saving them all at once (Grown-ups,
    src/lib/save-words.ts); none when this build has no recordings */
export async function recordedWords(): Promise<string[]> {
  /* asked for again here if it failed: Grown-ups opened with the internet back */
  await (clips.state.kind === 'failed' ? clips.load(clips.state.url) : loadClips());
  return clips.state.kind === 'ready' ? [...clips.state.ids].map((id) => `${base}/${id}.mp3`) : [];
}

/** is the device offline, so only what is saved can play? */
const offline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** is there a recording of this sound (a key of PHONEMES)? */
export function hasSound(phoneme: string): boolean {
  return sounds.has(phoneme);
}

/** the list of recordings, while it is still on its way: a word said before
    it arrives would miss its recording and go to the device voice */
export function clipsPending(): Promise<void> | null {
  return clips.state.kind === 'loading' ? clips.state.done : null;
}

/** can this one's own recording play now: with no signal, only if it is saved here */
export function playable(text: string): boolean {
  const id = clipId(text);
  return clips.has(id) && (!offline() || kept.has(id));
}

/**
 * What to play to say this: its own recording, or, for a line recorded a
 * sentence at a time ("Yes!", then the answer, each recorded once for every
 * line it is in), one for each sentence. Nothing means the device voice, and
 * it says the whole line: never half in one voice and half in the other.
 */
export function recordingsOf(text: string): string[] {
  if (!text) return [];
  if (clips.has(clipId(text))) return [text];
  const each = sentencesOf(text);
  return each.length > 1 && each.every(playable) ? each : [];
}

/** is there a recording of this, or does it need the device voice? */
export const hasClip = (text: string): boolean => recordingsOf(text).length > 0;

/** fetches a recording that is about to be played and is not saved yet, so
    the next sentence follows the last with no wait for the internet */
export function fetchClip(text: string): void {
  const id = clipId(text);
  if (!clips.has(id) || kept.has(id) || offline()) return;
  try { void fetch(`${base}/${id}.mp3`).catch(() => undefined); } catch { /* it is fetched when it plays */ }
}

/* One element plays every recording.
 *
 * Safari on the iPad lets a page start a sound only inside a tap, and it
 * keeps that permission per element. Most words are said a moment after a
 * tap, once the ball has flown or the next card is dealt, so an element made
 * for each word would be refused almost every time and the word would go to
 * the device voice. An element that has played inside a tap may play again
 * whenever it likes, so the first tap unlocks this one (unlockClips, from
 * src/main.ts) and every recording goes through it. One element is also
 * "one voice at a time" for free. */
let player: HTMLAudioElement | null = null;
/** the clip the element holds, so the same word again is not fetched again */
let holding = '';
/** counts every play and every stop, so a play cut short knows it was */
let turn = 0;
/** a recording has played, so the element is allowed to and needs no more unlocking */
let unlocked = false;

const element = (): HTMLAudioElement => {
  player ??= new Audio();
  return player;
};

/**
 * Unlocks the player inside a tap, called on every tap until a recording has
 * played. It is stopped again before a sound comes out (and usually holds
 * nothing yet, so the play is refused for want of a source), but by then
 * Safari has marked the element as started by a tap.
 */
export function unlockClips(): void {
  if (unlocked || (!clips.size() && !sounds.size())) return;
  try {
    const audio = element();
    /* saying a word already, so already allowed */
    if (!audio.paused) return;
    void audio.play()?.catch(() => undefined);
    audio.pause();
  } catch {
    /* the first word said inside a tap unlocks it instead */
  }
}

/**
 * Plays one recording (recordingsOf gives a line's), resolving true if it
 * played, or if it was cut short by the next word or by stopClips(): either
 * way there is nothing left for the caller to say.
 *
 * False means the caller should fall back to speech: no clip, or the browser
 * refused to play it.
 */
export async function playClip(
  text: string,
  options: { slow?: boolean; onEnd?: () => void } = {},
): Promise<boolean> {
  if (!text || !playable(text)) return false;
  const id = clipId(text);
  const played = await playFile(id, `${base}/${id}.mp3`, options);
  /* the worker has saved it now, for next time with no signal */
  if (played) kept.add(id);
  return played;
}

/** plays the recording of a sound, as playClip; false when there is none,
    and then nothing is to be said instead */
export async function playSound(phoneme: string, options: { onEnd?: () => void } = {}): Promise<boolean> {
  if (!hasSound(phoneme)) return false;
  return playFile(`sound:${phoneme}`, `${soundBase}/${phoneme}.mp3`, options);
}

async function playFile(
  id: string, src: string,
  options: { slow?: boolean; onEnd?: () => void },
): Promise<boolean> {
  const mine = (turn += 1);
  try {
    const audio = element();
    /* The handlers must be set every time, including to nothing. Left over,
       the last caller's onEnd would fire again the next time anyone played a
       word, even from another game. And once: an error followed by the
       fallback to speech must not report the end twice. */
    audio.onended = null;
    audio.pause();
    if (holding !== id) {
      audio.src = src;
      holding = id;
    }
    audio.currentTime = 0;
    /* "sound it out for me" slows the recording rather than dropping to the
       device voice, which would change who is speaking mid-game. Loading a
       new clip resets the rate to the default, so both are set */
    audio.defaultPlaybackRate = audio.playbackRate = options.slow ? 0.6 : 1;
    let ended = false;
    audio.onended = options.onEnd ? () => { if (!ended) { ended = true; options.onEnd?.(); } } : null;
    await audio.play();
    unlocked = true;
    return true;
  } catch {
    /* cut short: the next word, or leaving the game, has taken over */
    if (mine !== turn) return true;
    /* blocked or missing: the caller speaks it instead, and reports the end */
    if (player) player.onended = null;
    holding = '';
    return false;
  }
}

/** stop any recording that is playing, for leaving a game or the device voice taking over */
export function stopClips(): void {
  turn += 1;
  if (!player) return;
  try {
    player.onended = null;
    player.pause();
  } catch {
    /* already stopped */
  }
}
