/* Little sounds: made in the browser, or recorded for the big moments.
 *
 * Every sound can be made here from a few tones, so with nothing else
 * shipped there is nothing to fetch and the app stays offline-capable and
 * request-free. Kept gentle: a rising third for right, a soft low thud for
 * wrong — never a buzzer.
 *
 * The big moments can also be recorded (tools/make-sfx.ts): a crowd, the
 * referee's whistle, a boot on the ball, a chess piece set down. The files
 * come from the app's own origin, listed in audio/sfx/sfx.json with how loud
 * each one plays, and load on the first tap. A sound plays its recording
 * once that has loaded; until then, and for every sound without one, the
 * made one plays as before. */

let ctx: AudioContext | null = null;
/* on or off is the grown-ups' setting (src/lib/settings.ts), which sets
   this as the app starts */
let enabled = true;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

export function setSfxEnabled(on: boolean): void {
  enabled = on;
}

/** browsers suspend audio until a gesture, same as speech. The first tap
    also loads the recordings, now that there is a context to decode them */
export function unlockSfx(): void {
  try {
    void audio()?.resume();
  } catch {
    /* ignore */
  }
  void loadSfx();
}

/** the sounds that can be recorded; tools/make-sfx.ts says what each one is */
export type Recordable = 'cheer' | 'win' | 'whistle' | 'crowd' | 'kick' | 'clack' | 'post' | 'move' | 'take' | 'roll' | 'goal' | 'groan';

/** the recordings that have loaded, with how loud each one plays */
const recorded = new Map<string, { buffer: AudioBuffer; gain: number }>();
let loading: Promise<void> | null = null;

/** the callback form, which every Safari has; newer engines also return a
    promise, which rejects as well as calling back, so it is caught */
function decode(ac: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((done, fail) => {
    try {
      void ac.decodeAudioData(data, done, fail)?.catch(() => undefined);
    } catch (e) {
      fail(e);
    }
  });
}

/**
 * Loads the recorded sounds listed in sfx.json.
 *
 * A missing or unreadable list means this build has no recordings, and a
 * file that will not load or decode leaves that one sound made here: none of
 * it is an error.
 */
export function loadSfx(url = './audio/sfx/sfx.json'): Promise<void> {
  if (loading) return loading;
  const ac = audio();
  if (!ac) return Promise.resolve();
  const dir = url.replace(/\/[^/]*$/, '');
  loading = (async () => {
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) return;
      const list: unknown = await res.json();
      if (!list || typeof list !== 'object') return;
      await Promise.all(Object.entries(list).map(async ([name, gain]) => {
        if (!/^[a-z]+$/.test(name) || typeof gain !== 'number') return;
        try {
          const file = await fetch(`${dir}/${name}.mp3`, { cache: 'force-cache' });
          if (!file.ok) return;
          const buffer = await decode(ac, await file.arrayBuffer());
          recorded.set(name, { buffer, gain: Math.min(1, Math.max(0.01, gain)) });
        } catch {
          /* this one stays made here */
        }
      }));
    } catch {
      /* no recordings: every sound is made here */
    }
  })();
  return loading;
}

/**
 * Wakes the sounds again after iOS has put them to sleep.
 *
 * The first tap is not enough on an iPad. When the screen locks, another app
 * plays audio, or the home-screen app is left and reopened, Safari moves the
 * audio context to "interrupted" (or "suspended") and it stays silent until
 * resumed inside another gesture. Cheap to ask, so every tap asks.
 */
export function wakeSfx(): void {
  try {
    if (ctx && ctx.state !== 'running') void ctx.resume();
  } catch {
    /* ignore */
  }
}

interface Note { hz: number; at: number; for: number; gain?: number; type?: OscillatorType }

/* The crowd under the words. A cheer, a roar or a groan lasts a second or
   two, and a game says the word as it starts, so the two were heard on top
   of each other. These loud ones go through a volume of their own, turned
   down while a word is said (duckSfx, from src/lib/speech.ts) and back up
   after, the way the crowd sits under the commentary on the telly. */
const LOUD = new Set<string>(['cheer', 'win', 'goal', 'groan', 'crowd']);
let under: GainNode | null = null;
/** where the sound being made goes: under the words for a loud one */
let toUnder = false;

function out(ac: AudioContext): AudioNode {
  if (!toUnder) return ac.destination;
  if (!under) {
    under = ac.createGain();
    under.connect(ac.destination);
  }
  return under;
}

/** make a sound, sent under the words if it is a loud one */
function routed(name: string, make: () => void): void {
  toUnder = LOUD.has(name);
  try { make(); } finally { toUnder = false; }
}

/** how far the crowd goes down while a word is said */
const DUCKED = 0.2;

/**
 * Turns the cheers and the crowd down while a word is said, then back up:
 * held down for `seconds`, as long as a cheer lasts, unless a later word
 * holds it longer. Called by say() for every word.
 */
export function duckSfx(seconds = 1.6): void {
  if (!ctx || !under) return;
  try {
    const g = under.gain;
    const now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(DUCKED, now + 0.12);
    g.setValueAtTime(DUCKED, now + seconds);
    g.linearRampToValueAtTime(1, now + seconds + 0.4);
  } catch {
    /* at full volume, as before */
  }
}

/* Everything scheduled and not yet finished, with when it ends, so leaving a
   game can silence it: a crowd murmur runs as long as the take it sits
   under, and a fanfare lasts most of a second. */
const playing = new Map<AudioScheduledSourceNode, number>();

function track(source: AudioScheduledSourceNode, end: number): void {
  playing.set(source, end);
  source.onended = () => playing.delete(source);
}

/** a tap's click is over almost before the next screen opens: let it finish */
const MOMENT = 0.15;

/** stop the sound effects still playing. Called when a game is left; the
    click of the tap that left it is allowed to finish */
export function hushSfx(): void {
  const now = ctx?.currentTime ?? 0;
  for (const [source, end] of playing) {
    if (end - now <= MOMENT) continue;
    try { source.stop(); } catch { /* not started, or already over */ }
    playing.delete(source);
  }
}

function play(notes: Note[]): void {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  try {
    const now = ac.currentTime;
    for (const note of notes) {
      const osc = ac.createOscillator();
      const vol = ac.createGain();
      osc.type = note.type ?? 'sine';
      osc.frequency.value = note.hz;
      const start = now + note.at;
      const peak = note.gain ?? 0.16;
      /* ramped rather than switched, so nothing clicks */
      vol.gain.setValueAtTime(0.0001, start);
      vol.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.0001, start + note.for);
      osc.connect(vol).connect(out(ac));
      osc.start(start);
      osc.stop(start + note.for + 0.02);
      track(osc, start + note.for + 0.02);
    }
  } catch {
    /* a game without sound effects is still a game */
  }
}

/**
 * A burst of filtered noise: the nearest thing to a crowd that three lines
 * of Web Audio can make. Band-passed so it is a roar and not a hiss, and
 * swelled in and out so it never clicks.
 */
function noise(seconds: number, peak: number): void {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  try {
    const length = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.6;
    const vol = ac.createGain();
    const now = ac.currentTime;
    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(peak, now + seconds * 0.25);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(band).connect(vol).connect(out(ac));
    source.start(now);
    source.stop(now + seconds + 0.02);
    track(source, now + seconds + 0.02);
  } catch {
    /* no crowd, still a goal */
  }
}

/**
 * Plays the recording of a sound, once, or looped for `seconds` and swelled
 * in and out the way the made crowd is. False if there is none (or it would
 * not start), so the made sound plays instead.
 */
function recording(name: Recordable, seconds?: number): boolean {
  const take = recorded.get(name);
  if (!take || !ctx) return false;
  try {
    const source = ctx.createBufferSource();
    source.buffer = take.buffer;
    const vol = ctx.createGain();
    const now = ctx.currentTime;
    let end = now + take.buffer.duration;
    if (seconds) {
      source.loop = true;
      end = now + seconds;
      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.exponentialRampToValueAtTime(take.gain, now + seconds * 0.25);
      vol.gain.setValueAtTime(take.gain, end - seconds * 0.25);
      vol.gain.exponentialRampToValueAtTime(0.0001, end);
    } else {
      vol.gain.value = take.gain;
    }
    source.connect(vol).connect(out(ctx));
    source.start(now);
    if (seconds) source.stop(end + 0.02);
    track(source, end + 0.02);
    return true;
  } catch {
    return false;
  }
}

/** the recording of a sound where there is one, and the made one otherwise */
function sound(name: Recordable, made: () => void): void {
  if (!enabled) return;
  routed(name, () => { if (!recording(name)) made(); });
}

const TAP: Note[] = [{ hz: 520, at: 0, for: 0.05, gain: 0.07 }];
const KICK: Note[] = [
  { hz: 120, at: 0, for: 0.08, gain: 0.3 },
  { hz: 70, at: 0.02, for: 0.12, gain: 0.2 },
];
const CRACK: Note[] = [
  { hz: 140, at: 0, for: 0.12, type: 'sawtooth', gain: 0.09 },
  { hz: 95, at: 0.08, for: 0.16, type: 'sawtooth', gain: 0.07 },
];

export const sfx = {
  /** a bright rising third */
  right: () => play([{ hz: 660, at: 0, for: 0.12 }, { hz: 880, at: 0.09, for: 0.18 }]),
  /** a soft step down — a nudge, not a buzzer. Two notes high enough for an
      iPad's speaker, which barely plays the single 180 Hz note this once was */
  wrong: () => play([
    { hz: 392, at: 0, for: 0.12, type: 'triangle', gain: 0.14 },
    { hz: 294, at: 0.1, for: 0.18, type: 'triangle', gain: 0.14 },
  ]),
  /** a card turning over: a quick flick up, louder than a tap */
  flip: () => play([{ hz: 620, at: 0, for: 0.06, gain: 0.12 }, { hz: 930, at: 0.045, for: 0.08, gain: 0.1 }]),
  /** the little click of a card or tile */
  tap: () => play(TAP),
  /** something landed in the right place */
  land: () => play([{ hz: 440, at: 0, for: 0.08 }, { hz: 660, at: 0.06, for: 0.12 }]),
  /** a fanfare for finishing */
  win: () => sound('win', () => play([
    { hz: 523, at: 0, for: 0.16 },
    { hz: 659, at: 0.13, for: 0.16 },
    { hz: 784, at: 0.26, for: 0.16 },
    { hz: 1047, at: 0.39, for: 0.34 },
  ])),
  /** a quick upward sweep — something caught in flight */
  zap: () => play([
    { hz: 700, at: 0, for: 0.06, type: 'square', gain: 0.06 },
    { hz: 1050, at: 0.05, for: 0.1, type: 'square', gain: 0.05 },
  ]),
  /** a thud and a rattle — a shield taking a hit */
  crack: () => play(CRACK),
  /** three falling notes for a round that is over */
  over: () => play([
    { hz: 494, at: 0, for: 0.18, type: 'triangle' },
    { hz: 392, at: 0.18, for: 0.18, type: 'triangle' },
    { hz: 294, at: 0.36, for: 0.34, type: 'triangle' },
  ]),
  /** boot on ball: a low, short thump */
  kick: () => sound('kick', () => play(KICK)),
  /** a little plastic player or button striking the ball: foosball and botão */
  clack: () => sound('clack', () => play(KICK)),
  /** the ball off the post */
  post: () => sound('post', () => play(CRACK)),
  /** a chess piece set down on its square */
  move: () => sound('move', () => play(TAP)),
  /** a chess piece taking another */
  take: () => sound('take', () => play(KICK)),
  /** the referee: two short blasts */
  whistle: () => sound('whistle', () => play([
    { hz: 2200, at: 0, for: 0.12, gain: 0.06 },
    { hz: 2300, at: 0.17, for: 0.28, gain: 0.06 },
  ])),
  /** a crowd murmuring under the commentary, for as long as asked */
  crowd: (seconds: number) => {
    const s = Math.max(1, seconds);
    if (enabled) routed('crowd', () => { if (!recording('crowd', s)) noise(s, 0.07); });
  },
  /** a goal or a save, or any right answer: the crowd, and the rising third on top */
  cheer: () => sound('cheer', () => {
    noise(1.3, 0.22);
    play([{ hz: 660, at: 0.05, for: 0.12 }, { hz: 880, at: 0.14, for: 0.2 }]);
  }),
  /** the football games' right answer: a stadium roaring for a goal */
  goal: () => sound('goal', () => {
    noise(1.8, 0.3);
    play([{ hz: 523, at: 0.05, for: 0.12 }, { hz: 659, at: 0.15, for: 0.12 }, { hz: 784, at: 0.25, for: 0.3 }]);
  }),
  /** the football games' miss: the crowd's "oooh" as it goes wide */
  groan: () => sound('groan', () => {
    noise(1.1, 0.12);
    play([
      { hz: 392, at: 0, for: 0.2, type: 'triangle', gain: 0.13 },
      { hz: 330, at: 0.18, for: 0.2, type: 'triangle', gain: 0.13 },
      { hz: 262, at: 0.36, for: 0.36, type: 'triangle', gain: 0.13 },
    ]);
  }),
  /** the tumble of the die */
  roll: () => sound('roll', () => play([
    { hz: 300, at: 0, for: 0.05, type: 'square', gain: 0.05 },
    { hz: 260, at: 0.12, for: 0.05, type: 'square', gain: 0.05 },
    { hz: 340, at: 0.26, for: 0.05, type: 'square', gain: 0.05 },
    { hz: 420, at: 0.44, for: 0.08, type: 'square', gain: 0.05 },
  ])),
};

/* ── music ───────────────────────────────────────────────────────────── */

/* Copy the Chant's claps, drum and whistle, each at a moment from now, so a
   chant keeps time however busy the page is: the audio clock places them,
   not a timer. They play even with the game sounds turned off, since in a
   music game they are the game, not effects; leaving the game stops them
   like any other sound. */

let clapTake: AudioBuffer | null = null;

/** a hand clap: three quick slaps of noise and a short ring after, made once */
function clapNoise(ac: AudioContext): AudioBuffer {
  if (clapTake) return clapTake;
  const rate = ac.sampleRate;
  const length = Math.floor(rate * 0.2);
  const buffer = ac.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const t = i / rate;
    let level = 0;
    for (const at of [0, 0.011, 0.022]) if (t >= at) level += Math.exp(-(t - at) / 0.004);
    if (t >= 0.022) level += 0.6 * Math.exp(-(t - 0.022) / 0.05);
    data[i] = (Math.random() * 2 - 1) * Math.min(1, level);
  }
  clapTake = buffer;
  return buffer;
}

/** a tone that slides from one pitch to another as it dies away: a drum */
function thump(ac: AudioContext, start: number, from: number, to: number, seconds: number, peak: number, type: OscillatorType): void {
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds * 0.6);
  vol.gain.setValueAtTime(0.0001, start);
  vol.gain.exponentialRampToValueAtTime(peak, start + 0.006);
  vol.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(vol).connect(ac.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
  track(osc, start + seconds + 0.02);
}

/** the audio clock `seconds` from now, or nothing if there is no sound to make */
function when(seconds: number): { ac: AudioContext; start: number } | null {
  const ac = audio();
  if (!ac || ac.state !== 'running') return null;
  return { ac, start: ac.currentTime + Math.max(0, seconds) };
}

export const music = {
  /** whether sounds can be heard now: not before the first tap has woken them */
  ready: (): boolean => audio()?.state === 'running',
  /** how long, in seconds, a sound takes from being played to coming out of
      the speaker, as far as the browser knows */
  latency: (): number => {
    try {
      const ac = audio();
      const s = (ac as (AudioContext & { outputLatency?: number }) | null)?.outputLatency ?? ac?.baseLatency ?? 0;
      return Number.isFinite(s) && s > 0 && s < 0.5 ? s : 0;
    } catch {
      return 0;
    }
  },
  /** a hand clap, `at` seconds from now, `loud` from 0 to 1 */
  clap: (at = 0, loud = 1): void => {
    const w = when(at);
    if (!w) return;
    try {
      const source = w.ac.createBufferSource();
      source.buffer = clapNoise(w.ac);
      const band = w.ac.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1500;
      band.Q.value = 0.7;
      const vol = w.ac.createGain();
      vol.gain.value = 0.9 * Math.max(0.01, loud);
      source.connect(band).connect(vol).connect(w.ac.destination);
      source.start(w.start);
      track(source, w.start + 0.2);
    } catch {
      /* a clap missed */
    }
  },
  /** the crowd's big drum, high enough in its knock for an iPad's speaker */
  drum: (at = 0, loud = 1): void => {
    const w = when(at);
    if (!w) return;
    try {
      thump(w.ac, w.start, 150, 60, 0.3, 0.5 * loud, 'sine');
      thump(w.ac, w.start, 330, 160, 0.09, 0.22 * loud, 'triangle');
    } catch {
      /* a beat missed */
    }
  },
  /** a wood block for counting in */
  tick: (at = 0): void => {
    const w = when(at);
    if (!w) return;
    try { thump(w.ac, w.start, 1250, 1100, 0.05, 0.16, 'triangle'); } catch { /* a tick missed */ }
  },
  /** a bar of a xylophone: a struck tone that rings and dies away, with the
      bright, slightly out-of-tune overtone a wooden bar has */
  bell: (hz: number, at = 0, loud = 1): void => {
    const w = when(at);
    if (!w) return;
    try {
      const { ac, start } = w;
      const ring = 0.9;
      for (const [mult, level] of [[1, 0.28], [3.93, 0.06]] as const) {
        const osc = ac.createOscillator();
        const vol = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = hz * mult;
        const peak = level * loud;
        vol.gain.setValueAtTime(0.0001, start);
        vol.gain.exponentialRampToValueAtTime(peak, start + 0.005);
        vol.gain.exponentialRampToValueAtTime(0.0001, start + (mult === 1 ? ring : ring / 3));
        osc.connect(vol).connect(ac.destination);
        osc.start(start);
        osc.stop(start + ring + 0.02);
        track(osc, start + ring + 0.02);
      }
    } catch {
      /* a bar missed */
    }
  },
  /** a note on the whistle, a soft flute-like tone with a little wobble */
  note: (hz: number, at = 0, seconds = 0.5, loud = 1): void => {
    const w = when(at);
    if (!w) return;
    try {
      const { ac, start } = w;
      const osc = ac.createOscillator();
      const wobble = ac.createOscillator();
      const depth = ac.createGain();
      const vol = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.value = hz;
      wobble.frequency.value = 5.5;
      depth.gain.value = hz * 0.006;
      wobble.connect(depth).connect(osc.frequency);
      const peak = 0.2 * loud;
      vol.gain.setValueAtTime(0.0001, start);
      vol.gain.exponentialRampToValueAtTime(peak, start + 0.03);
      vol.gain.setValueAtTime(peak, start + seconds - 0.08);
      vol.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(vol).connect(ac.destination);
      for (const o of [osc, wobble]) {
        o.start(start);
        o.stop(start + seconds + 0.02);
        track(o, start + seconds + 0.02);
      }
    } catch {
      /* a note missed */
    }
  },
};
