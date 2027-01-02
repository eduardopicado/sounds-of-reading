/* Speech, defensively.
 *
 * The family is in Australia and also speaks Portuguese, so an English word
 * read by the device's default voice comes out mangled. We hunt for en-AU,
 * fall back to en-GB, then any English voice, and never inherit the device
 * language.
 *
 * Apple ships three tiers of each voice and only the worst one is installed by
 * default. They are told apart by the identifier, not the name — Karen may be
 * com.apple.voice.compact.en-AU.Karen or ...enhanced... or ...premium... — so
 * a device can offer two voices called "Karen" that sound nothing alike. We
 * rank by tier and pick the best installed, which is the most a web page can
 * do: a voice that has not been downloaded in Settings simply is not in the
 * list, and Siri's voices are never exposed to the web at all.
 *
 * Reading `window.speechSynthesis` can itself throw in some embedded contexts,
 * which is what produced the prototypes' unattributed "Script error." — so
 * even reaching for the object is inside a try. On iOS nothing is spoken until
 * a user gesture has happened, so the first tap in the app unlocks it. */

import { clipsPending, fetchClip, hasSound, playClip, playSound, playable, recordingsOf, stopClips } from './audio';
import { sentencesOf } from './clip-id';
import { duckSfx } from './sfx';

export { hasSound };

/* ── a line, from asking to the end ──────────────────────────────────── */

/**
 * How a line ended, once it has. Said: it finished, or there was nothing to
 * say (speech off, no voice). Stopped: something else was said over it,
 * speech was turned off, or he left the game. Timeout: the voice never said
 * it had finished, and it has had as long as saying it could take.
 *
 * A game used to hear only the first of these, through onEnd, and kept a
 * timer of its own for the third; now every line settles exactly once, and
 * the timer is here.
 */
export type Outcome = 'said' | 'stopped' | 'timeout';

/** a line being said, or a run of them said one after another */
export interface Utterance {
  /** settles once, with how it ended */
  readonly done: Promise<Outcome>;
  /** how it ended, or null while it is still being said */
  outcome: () => Outcome | null;
}

class Line implements Utterance {
  readonly done: Promise<Outcome>;
  private ended: Outcome | null = null;
  private resolve: (o: Outcome) => void = () => undefined;
  private timer: number | undefined;
  constructor() {
    this.done = new Promise((r) => { this.resolve = r; });
  }
  outcome(): Outcome | null { return this.ended; }
  /** the first end is the one that counts */
  settle(o: Outcome): void {
    if (this.ended) return;
    this.ended = o;
    if (this.timer !== undefined) {
      try { window.clearTimeout(this.timer); } catch { /* no timers here */ }
    }
    this.resolve(o);
  }
  /** a voice that never says it has finished is given this long */
  limit(ms: number): void {
    try { this.timer = window.setTimeout(() => this.settle('timeout'), ms); } catch { /* no timers here */ }
  }
}

/** the line being said now: only one at a time */
let current: Line | null = null;

/** a new line, stopping the one before */
function begin(ms: number): Line {
  current?.settle('stopped');
  const line = new Line();
  current = line;
  line.limit(ms);
  return line;
}

/** a line with nothing to say, which is over at once */
export function silence(): Utterance {
  const line = new Line();
  line.settle('said');
  return line;
}

/**
 * Lines one after another, each when the one before has been said: the whole
 * ends as the last does, or as soon as one is stopped or never says it has
 * finished (and the rest are not said). A part may say nothing.
 */
export function inOrder(...parts: (() => Utterance | void)[]): Utterance {
  const whole = new Line();
  const step = (i: number): void => {
    if (i === parts.length) { whole.settle('said'); return; }
    const u = parts[i]();
    if (!u) { step(i + 1); return; }
    void u.done.then((o) => { if (o === 'said') step(i + 1); else whole.settle(o); });
  };
  step(0);
  return whole;
}

/**
 * A line, then what comes next however the first ended: said, stopped, or
 * never saying it had finished. The commentator's call, then the word.
 * `schedule` starts the next part, through a game's lifetime, so nothing
 * follows once he has left the game. The whole ends as the next part does.
 */
export function followedBy(first: Utterance, next: () => Utterance | void, schedule: (fn: () => void) => void): Utterance {
  const whole = new Line();
  void first.done.then(() => schedule(() => {
    const u = next();
    if (!u) { whole.settle('said'); return; }
    void u.done.then((o) => whole.settle(o));
  }));
  return whole;
}

let cached: SpeechSynthesisVoice | null = null;
/**
 * The utterance being said now, if any.
 *
 * Two jobs. Its end is reported only while it is still this one: stopping
 * speech makes the engine fire `error` (Chrome) or `end` (Safari) on whatever
 * it was saying, and passing that on as "finished" let a game that had just
 * been left carry on — the commentator's "Goooool!" was cut off on the way
 * out and the word after it was then said over the home screen. And holding
 * it here keeps it from being garbage-collected mid-sentence, which in some
 * engines means its end never fires at all.
 */
let speaking: SpeechSynthesisUtterance | null = null;
let unlocked = false;
let enabled = true;
/** a voice the parent chose by hand, which beats anything we would rank */
let preferredURI: string | null = null;
const voiceListeners = new Set<() => void>();
let lastSignature = '';

function engine(): SpeechSynthesis | null {
  try {
    return window.speechSynthesis ?? null;
  } catch {
    return null;
  }
}

/* accent first: an Australian child is learning Australian vowels */
const ACCENT_RANK: [RegExp, number][] = [
  [/^en[-_]AU/i, 0],
  [/^en[-_]GB/i, 1],
  [/^en[-_]NZ/i, 2],
  [/^en[-_]IE/i, 3],
  [/^en/i, 4],
];

export type Quality =
  | 'premium' | 'enhanced' | 'compact' | 'super-compact' | 'unknown' | 'retro' | 'novelty';

/**
 * Apple puts the tier in the identifier; other engines name theirs in words.
 *
 * "compact" sounds like the worst of the bunch and is not: it is the ordinary
 * Siri-family voice and the sensible baseline. The genuinely poor ones carry
 * no tier marker at all — the Eloquence set (com.apple.eloquence.*), which is
 * the retro speech engine, and the novelty voices (Bubbles, Zarvox and
 * friends) — so anything unmarked must rank below compact, never above it.
 *
 * "super-compact" is the exception that has to be tested first: it is the
 * cut-down voice iOS keeps for low memory, it sounds worse than compact, and
 * its identifier ends in the word "compact" — so a plain substring check reads
 * it as the better tier. An iPad really does offer both
 * com.apple.voice.compact.en-US.Samantha and ...super-compact..., and calling
 * them the same tier let the dedupe below drop whichever came first.
 */
export function qualityOf(voice: SpeechSynthesisVoice): Quality {
  const id = `${voice.voiceURI} ${voice.name}`.toLowerCase();
  if (id.includes('premium')) return 'premium';
  if (id.includes('enhanced') || id.includes('neural') || id.includes('natural')) return 'enhanced';
  if (id.includes('eloquence')) return 'retro';
  if (id.includes('com.apple.speech.synthesis.voice.')) return 'novelty';
  if (/super[-_ ]?compact/.test(id)) return 'super-compact';
  if (id.includes('compact')) return 'compact';
  return 'unknown';
}

const QUALITY_RANK: Record<Quality, number> = {
  premium: 0, enhanced: 1, compact: 2, 'super-compact': 3,
  unknown: 4, retro: 5, novelty: 6,
};

/** English voices this device actually has, best first */
export function englishVoices(): SpeechSynthesisVoice[] {
  const synth = engine();
  if (!synth) return [];
  try {
    const ranked = synth.getVoices()
      .filter((v) => ACCENT_RANK.some(([re]) => re.test(v.lang)))
      .sort((a, b) => score(a) - score(b));
    /* iOS lists the same voice twice — an iPad shows two Samanthas that are
       indistinguishable to a parent. Collapse anything matching in name,
       accent and tier, keeping the better-ranked one. Two tiers of the same
       name stay apart, because choosing between them is the whole point. */
    const seen = new Set<string>();
    return ranked.filter((v) => {
      const key = `${v.name}|${v.lang}|${qualityOf(v)}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } catch {
    return [];
  }
}

/** every voice in a language (English by default) with the details behind
 *  it, for the diagnostics screen */
export function voiceReport(lang = 'en'): { name: string; lang: string; uri: string; local: boolean; quality: Quality }[] {
  const synth = engine();
  if (!synth) return [];
  const base = lang.split('-')[0].toLowerCase();
  try {
    return synth.getVoices()
      .filter((v) => v.lang.replace('_', '-').toLowerCase().split('-')[0] === base)
      .map((v) => ({
        name: v.name, lang: v.lang, uri: v.voiceURI,
        local: v.localService, quality: qualityOf(v),
      }));
  } catch {
    return [];
  }
}

function score(v: SpeechSynthesisVoice): number {
  const accent = ACCENT_RANK.find(([re]) => re.test(v.lang))?.[1] ?? 9;
  /* accent dominates, then how good the voice is, then whether it needs the
     network — the app has to keep working in the car with no signal */
  return accent * 100 + QUALITY_RANK[qualityOf(v)] * 10 + (v.localService ? 0 : 1);
}

function chooseVoice(): SpeechSynthesisVoice | null {
  const voices = englishVoices();
  if (!voices.length) return null;
  if (preferredURI) {
    const picked = voices.find((v) => v.voiceURI === preferredURI);
    if (picked) return picked;
  }
  return voices[0];
}

/** the parent's pick, or null to go back to choosing automatically */
export function setPreferredVoice(uri: string | null): void {
  preferredURI = uri;
  cached = null;
}

/**
 * True when nothing better than a compact voice is installed — the state of a
 * device where nobody has downloaded one.
 *
 * This asks whether any voice is enhanced or premium rather than whether every
 * voice is compact: a single Eloquence voice in the list, which iOS ships by
 * default, would otherwise silence the hint on exactly the devices that need
 * it most.
 */
export function onlyCompactVoices(): boolean {
  const voices = englishVoices();
  if (!voices.length) return false;
  return !voices.some((v) => {
    const q = qualityOf(v);
    return q === 'enhanced' || q === 'premium';
  });
}

export function setSpeechEnabled(on: boolean): void {
  enabled = on;
  if (!on) cancelSpeech();
}

/**
 * iOS stays silent until speech has been started inside a real gesture, so
 * the first tap in the app starts an empty utterance to open the gate.
 *
 * The list of voices can also arrive late, and `voiceschanged` does not fire
 * everywhere, so we re-read it a few times afterwards and tell anyone
 * listening if it changed. That is a cheap hedge against slow loading, not a
 * way to summon a downloaded voice: an iPad with Karen Enhanced installed
 * still never offered her to the page, unlock or no unlock.
 *
 * An engine that is already saying something is already open, so nothing
 * is started then. Queuing the empty utterance behind a word in progress
 * froze the whole page in WebKit's Linux build: the next word's speak()
 * never returned. Safari on the iPad has not been seen to, but there is no
 * gate left to open, so there is nothing to lose by not asking.
 */
export function unlockSpeech(): void {
  if (unlocked) return;
  const synth = engine();
  if (!synth) return;
  try {
    if (!synth.speaking && !synth.pending) {
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      synth.speak(u);
    }
    unlocked = true;
    for (const delay of [0, 250, 750, 2000]) window.setTimeout(rescanVoices, delay);
  } catch {
    /* stays locked; the next tap tries again */
  }
}

/** a cheap fingerprint of the voice list, to spot it growing */
function signature(): string {
  const synth = engine();
  if (!synth) return '';
  try {
    return synth.getVoices().map((v) => v.voiceURI).join('|');
  } catch {
    return '';
  }
}

/** re-reads the voice list and notifies listeners only if it actually changed */
export function rescanVoices(): void {
  const next = signature();
  if (next === lastSignature) return;
  lastSignature = next;
  cached = null;
  for (const fn of voiceListeners) {
    try { fn(); } catch { /* a listener must not break speech */ }
  }
}

/** called whenever the set of installed voices changes, including after the
 *  first tap on iOS reveals the downloaded ones */
export function onVoicesChanged(fn: () => void): () => void {
  voiceListeners.add(fn);
  return () => voiceListeners.delete(fn);
}

/** silence: the device voice and any recording. Called when a game is left.
 *  Whatever was being said is dropped, not finished: its onEnd never runs */
export function cancelSpeech(): void {
  current?.settle('stopped');
  current = null;
  quiet();
}

/** stop whatever is coming out, the device voice or a recording, without
    ending the line that is about to take over */
function quiet(): void {
  if (speaking) deviceQuietAt = Date.now();
  speaking = null;
  asked += 1;
  stopClips();
  try {
    engine()?.cancel();
  } catch {
    /* ignore */
  }
}

/* ── the iPad turning its sound down ─────────────────────────────────── */

/**
 * While its own voice speaks, an iPad turns every other sound down, and
 * leaves it down for about a second afterwards (WebKit bug 278598: no
 * setting stops it). A recording started in that second began too quiet to
 * hear: in Mate in One the device voice says which move was the checkmate,
 * and the next question is a recording. So a recording waits until the sound
 * is back up. Only an iPad or an iPhone does this; an iPad says it is a Mac,
 * but no Mac has a touch screen.
 */
const SOUND_BACK_MS = 1200;
/** when the device voice last stopped; 0 before it has said anything */
let deviceQuietAt = 0;
const turnsSoundDown = (): boolean => {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
};

/** how long until a recording would be heard at its full volume */
function soundBackIn(): number {
  if (!turnsSoundDown()) return 0;
  if (speaking) return SOUND_BACK_MS;
  return Math.min(SOUND_BACK_MS, Math.max(0, deviceQuietAt + SOUND_BACK_MS - Date.now()));
}

/** stops what is being said and plays a recording, once it would be heard;
    not at all if something else is said, or he leaves the game, first */
function playAloud(play: () => void): void {
  quiet();
  const wait = soundBackIn();
  const mine = asked;
  const start = (): void => {
    /* a cheer that has just started goes quiet under the word */
    duckSfx();
    play();
  };
  if (!wait) { start(); return; }
  window.setTimeout(() => { if (mine === asked) start(); }, wait);
}

/** about as long as a voice takes to say this, at the app's rate (a little
    over 12 letters a second) with a moment to start: what a game waits for at
    most when a voice never says it has finished. An iPad's voices always do */
export const speakingMs = (text: string): number => 600 + 80 * text.length;

/** and a recording: the slowest so far takes 1.8 times as long as that, and
    one cut off here was talked over by the next question. A recording always
    reports its end, so this is only for one that stalls */
const recordingMs = (text: string): number => sentencesOf(text).reduce((ms, s) => ms + 2 * speakingMs(s), 0);

export interface SayOptions {
  /** slower, for "sound it out for me" */
  slow?: boolean;
  /**
   * Never use a recording, even where one exists.
   *
   * For anything spoken BEFORE the child has answered. Real words have clips
   * and made-up ones never will, so the two sound audibly different — and in
   * Real or Silly, "sound it out for me" speaks the word while he is still
   * deciding. He could tell real from made-up by which voice came out,
   * without reading a thing.
   *
   * After he has answered there is nothing left to give away, so the clip is
   * used there and he gets the clear voice as the reward.
   */
  deviceVoiceOnly?: boolean;
  /** for a line said in parts (sayInTurn): the same line as one piece, with
   *  the full stops a part on its own does not have, for the device voice */
  whole?: string;
  /** speak through this exact voice instead of the chosen one, for #/voices,
   *  where every row has to be audibly itself rather than the app's pick */
  voiceURI?: string;
  /**
   * Another language, for the football narration ("Goooool do Brasil!"),
   * which is shouted in Portuguese the way it is at home. A recording of the
   * line where one was made, and otherwise the best installed voice for the
   * language, never the English voice, which would mangle it: check
   * hasClip() or canSpeak() first.
   */
  lang?: string;
  /**
   * Called once when it has been said, or at once if it cannot be said at all.
   *
   * Not called when it is stopped — by leaving the game, by turning speech
   * off, or by something else being said over it — so a game never carries
   * on from speech it did not hear the end of. Some engines never report an
   * end even for speech that finished: a game that has to carry on whatever
   * happens waits on the Utterance's `done` instead, which settles once
   * however it ended, the timeout included.
   */
  onEnd?: () => void;
}

function voiceByURI(uri: string): SpeechSynthesisVoice | null {
  const synth = engine();
  if (!synth) return null;
  try {
    return synth.getVoices().find((v) => v.voiceURI === uri) ?? null;
  } catch {
    return null;
  }
}

/** installed voices for a language, best first: the exact region (pt-BR)
 *  before its cousins (pt-PT), then by quality */
export function voicesFor(lang: string): SpeechSynthesisVoice[] {
  const synth = engine();
  if (!synth) return [];
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const want = norm(lang);
  const base = want.split('-')[0];
  /* Portuguese is Brazilian or nothing: a pt-PT voice reading the
     commentator or the referee is a different accent from the one he hears
     at the academy. English keeps its cousins (en-AU, then en-GB) */
  const fits = base === 'pt'
    ? (v: SpeechSynthesisVoice) => norm(v.lang) === 'pt-br'
    : (v: SpeechSynthesisVoice) => norm(v.lang).split('-')[0] === base;
  try {
    return synth.getVoices()
      .filter(fits)
      .sort((a, b) => Number(norm(b.lang) === want) - Number(norm(a.lang) === want)
        || QUALITY_RANK[qualityOf(a)] - QUALITY_RANK[qualityOf(b)]);
  } catch {
    return [];
  }
}

/** can this device say something in that language at all? */
export const canSpeak = (lang: string): boolean => voicesFor(lang).length > 0;

/** counts every word asked for and every stop, so a word waiting for the
    list of recordings knows when something else has been said since */
let asked = 0;
/** how long a word waits for the list of recordings before the device voice says it */
const LIST_WAIT_MS = 1500;

export function say(text: string, options: SayOptions = {}): Utterance {
  return sayInTurn(text ? [text] : [], options);
}

/**
 * Several lines, one after another: a sentence too long to record in every
 * form is said in recorded phrases. Anything said next, or leaving the game,
 * stops the speech, and with it the lines still to come.
 *
 * All recorded or none: with a phrase missing, the device voice says the
 * whole sentence, rather than two voices taking turns inside it.
 */
export function sayInTurn(lines: readonly string[], options: SayOptions = {}): Utterance {
  if (!enabled || !lines.length) { options.onEnd?.(); return silence(); }
  /* A game opened straight from the home-screen icon says its first word at
     once, often before the list of recordings has loaded, and that word went
     to the device voice. It waits for the list (briefly) instead; anything
     said or stopped meanwhile takes its place. */
  const mine = (asked += 1);
  const pending = options.deviceVoiceOnly || options.voiceURI ? null : clipsPending();
  /* as long as saying it could take (twice that slowed down), and the waits
     for the list and for the sound to come back up */
  const recorded = !!pending || recordingsFor(lines, options).length > 0;
  const ms = recorded ? lines.reduce((n, l) => n + recordingMs(l), 0) : speakingMs(options.whole ?? lines.join(' '));
  const line = begin(ms * (options.slow ? 2 : 1) + (pending ? LIST_WAIT_MS : 0) + (recorded ? soundBackIn() : 0));
  const said: SayOptions = { ...options, onEnd: () => { line.settle('said'); options.onEnd?.(); } };
  if (pending) {
    const late = new Promise<void>((done) => { window.setTimeout(done, LIST_WAIT_MS); });
    void Promise.race([pending, late]).then(() => {
      if (mine === asked) sayNow(lines, said);
    });
    return line;
  }
  sayNow(lines, said);
  return line;
}

/** the recordings that say these lines, in order; none unless every line has
    its own, and, with no signal, unless all of them are saved. A recording where we shipped one (in either language), the device
    voice everywhere else. The diagnostics screen asks for a named voice, so
    it always gets the real thing rather than a clip that would sound the
    same in every row. */
function recordingsFor(lines: readonly string[], options: SayOptions): string[] {
  if (options.deviceVoiceOnly || options.voiceURI) return [];
  const each = lines.map(recordingsOf);
  const clips = each.flat();
  return each.every((c) => c.length) && (clips.length === 1 || clips.every(playable)) ? clips : [];
}

function sayNow(lines: readonly string[], options: SayOptions): void {
  const clips = recordingsFor(lines, options);
  if (clips.length) {
    clips.slice(1).forEach(fetchClip);
    playAloud(() => playInTurn(clips, options));
    return;
  }
  duckSfx();
  speakAloud(options.whole ?? lines.join(' '), options);
}

/** between two sentences recorded apart, on top of the quarter of a second of
    quiet at the end of each: half a second in all, as the voice leaves when
    it says both in one go. Compared by ear; a shorter one sounded rushed */
const BREATH_MS = 250;
const endsSentence = (text: string): boolean => /[.!?]["”’]?$/.test(text);

/** these recordings one after another, with a breath after a sentence and
    none inside one, unless he has left or something else is said; from one
    that will not play, the device voice says the rest */
function playInTurn(clips: readonly string[], options: SayOptions): void {
  const rest = clips.slice(1);
  const mine = asked;
  const next = (): void => {
    if (!endsSentence(clips[0])) { playInTurn(rest, options); return; }
    window.setTimeout(() => { if (mine === asked) playInTurn(rest, options); }, BREATH_MS);
  };
  void playClip(clips[0], { slow: options.slow, onEnd: rest.length ? next : options.onEnd })
    .then((played) => { if (!played) speakAloud(clips.join(' '), options); });
}

/** a sound on its own is short: this long, at most */
const SOUND_MS = 1500;

/**
 * Says a sound on its own ("sss", "sh", the ai in rain), a key of PHONEMES
 * in src/content/words.ts. Only ever its recording: the device voice reads
 * "sh" or "a" as letter names, which in a phonics game is worse than
 * nothing, so with no recording nothing is said, and a game that needs bare
 * sounds checks hasSound() before it offers itself.
 */
export function saySound(phoneme: string, options: { onEnd?: () => void } = {}): Utterance {
  if (!enabled || !hasSound(phoneme)) { options.onEnd?.(); return silence(); }
  const line = begin(SOUND_MS + soundBackIn());
  const end = (): void => { line.settle('said'); options.onEnd?.(); };
  playAloud(() => { void playSound(phoneme, { onEnd: end }).then((played) => { if (!played) end(); }); });
  return line;
}

/**
 * A sound, then a word it is in: "sh … ship". With no recording of the sound
 * (or no sound given), just the word, as before there were any.
 */
export function saySoundThen(phoneme: string | undefined, text: string, options: SayOptions = {}): Utterance {
  if (!enabled || !phoneme || !hasSound(phoneme)) return say(text, options);
  return inOrder(() => saySound(phoneme), () => say(text, options));
}

/**
 * A word sound by sound, then whole: sh · i · p, ship. Each sound waits for
 * the one before it, so nothing needs a timer, and leaving the game stops
 * the rest (cancelSpeech drops the onEnd that would say the next one).
 *
 * False, and nothing said, unless every sound is recorded: half a word
 * sounded out and half spelt in letter names would be worse than the word.
 */
export function soundOut(phonemes: readonly string[] | null, word: string, options: SayOptions = {}): Utterance | null {
  if (!enabled || !phonemes?.length || !phonemes.every(hasSound)) return null;
  return inOrder(...phonemes.map((p) => () => saySound(p)), () => say(word, options));
}

function speakAloud(text: string, options: SayOptions): void {
  /* a recording still playing would talk over the device voice */
  stopClips();
  const synth = engine();
  if (!synth) { options.onEnd?.(); return; }
  /* a line in another language, with no voice for it, would come out of the
     English voice mangled. That only happens when its recording would not
     play, and saying nothing is better */
  if (options.lang && !options.voiceURI && !canSpeak(options.lang)) { options.onEnd?.(); return; }
  try {
    /* drop the one being said before the engine reports it stopped */
    speaking = null;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    let voice: SpeechSynthesisVoice | null;
    if (options.voiceURI) {
      voice = voiceByURI(options.voiceURI);
    } else if (options.lang) {
      voice = voicesFor(options.lang)[0] ?? null;
    } else {
      cached ??= chooseVoice();
      voice = cached;
    }
    /* Setting .voice can throw on its own in some engines. Losing the voice is
       survivable — losing the whole utterance is not — so it gets its own try,
       and lang still carries the accent we want. */
    try {
      if (voice) u.voice = voice;
    } catch {
      /* fall back to lang alone */
    }
    u.lang = voice?.lang ?? options.lang ?? 'en-AU';
    /* a touch slower than normal for a beginner reader, and much slower for
       "sound it out for me". Pitch stays at 1: above it Apple's voices sound
       synthetic */
    u.rate = options.slow ? 0.45 : 0.9;
    u.pitch = 1;
    /* an error that is not a stop (no voice, the engine failing) still ends
       it, so a game waiting on it does not wait for ever */
    const finished = (): void => {
      if (speaking !== u) return;
      speaking = null;
      deviceQuietAt = Date.now();
      options.onEnd?.();
    };
    u.onend = finished;
    u.onerror = finished;
    speaking = u;
    synth.speak(u);
  } catch {
    speaking = null;
    options.onEnd?.();
  }
}

/** voices load asynchronously in most browsers, so re-pick when they arrive */
export function watchVoices(): void {
  const synth = engine();
  if (!synth) return;
  try {
    lastSignature = signature();
    cached = chooseVoice();
    synth.addEventListener('voiceschanged', rescanVoices);
  } catch {
    /* ignore */
  }
}

/** for the tests and the parent panel: which voice ended up being used */
export function currentVoice(): SpeechSynthesisVoice | null {
  cached ??= chooseVoice();
  return cached;
}

/* Every voice says what it is. Calling the ordinary one "basic" read as a
   warning and made the retro voices look like the better choice. */
const QUALITY_LABEL: Record<Quality, string> = {
  premium: ' — premium, clearest',
  enhanced: ' — enhanced, clearer',
  compact: ' — standard',
  'super-compact': ' — standard, lower detail',
  unknown: '',
  retro: ' — retro, robotic',
  novelty: ' — novelty, just for fun',
};

export const describeVoice = (v: SpeechSynthesisVoice): string =>
  `${v.name} (${v.lang})${QUALITY_LABEL[qualityOf(v)]}`;
