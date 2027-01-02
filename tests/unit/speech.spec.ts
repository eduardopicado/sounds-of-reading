/* Speech: which voice is chosen, and when a game hears that a word has been
 * said. Run in Node against a pretend engine that behaves the way the real
 * ones do when they are stopped: they report the end of whatever they were
 * saying, a moment later.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeVoice { name: string; lang: string; voiceURI: string; localService: boolean; default: boolean }

class FakeUtterance {
  text: string; lang = ''; rate = 1; pitch = 1; volume = 1; voice: FakeVoice | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) { this.text = text; }
}

/** an engine that is always mid-sentence until told the sentence is over */
function fakeEngine(voices: FakeVoice[]) {
  const said: FakeUtterance[] = [];
  let current: FakeUtterance | null = null;
  const engine = {
    said,
    get speaking() { return current !== null; },
    pending: false,
    getVoices: () => voices,
    speak: (u: FakeUtterance) => { said.push(u); current = u; },
    /* Chrome fires error on a stopped utterance and Safari fires end; either
       way it arrives after cancel() has returned */
    cancel: () => {
      const u = current;
      current = null;
      if (u) queueMicrotask(() => u.onerror?.());
    },
    addEventListener: () => undefined,
    /** the engine reaching the end of what it was saying */
    finish: () => { const u = current; current = null; u?.onend?.(); },
    /** the engine giving up on its own, with nothing having stopped it */
    fail: () => { const u = current; current = null; u?.onerror?.(); },
  };
  return engine;
}

const voice = (name: string, lang: string, uri: string): FakeVoice =>
  ({ name, lang, voiceURI: uri, localService: true, default: false });

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

let engine: ReturnType<typeof fakeEngine>;

async function load(voices: FakeVoice[] = [voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen')]) {
  vi.resetModules();
  engine = fakeEngine(voices);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('window', { speechSynthesis: engine, setTimeout, clearTimeout });
  return import('../../src/lib/speech');
}

describe('the end of a word', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('is reported once, when the engine finishes it', async () => {
    const speech = await load();
    const onEnd = vi.fn();
    speech.say('rain', { onEnd });
    expect(onEnd).not.toHaveBeenCalled();
    engine.finish();
    await settle();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('is not reported when the game is left mid-word', async () => {
    const speech = await load();
    const onEnd = vi.fn();
    speech.say('Goooool!', { onEnd });
    /* what the router does on the way out */
    speech.cancelSpeech();
    await settle();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('is not reported for a word cut off by the next one, which is', async () => {
    const speech = await load();
    const first = vi.fn();
    const second = vi.fn();
    speech.say('sheep', { onEnd: first });
    speech.say('ship', { onEnd: second });
    await settle();
    expect(first).not.toHaveBeenCalled();
    engine.finish();
    await settle();
    expect(second).toHaveBeenCalledTimes(1);
    expect(engine.said.map((u) => u.text)).toEqual(['sheep', 'ship']);
  });

  it('is still reported when the engine fails on its own, so nothing waits for ever', async () => {
    const speech = await load();
    const onEnd = vi.fn();
    speech.say('quick', { onEnd });
    engine.fail();
    await settle();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('is reported at once when speech is switched off', async () => {
    const speech = await load();
    speech.setSpeechEnabled(false);
    const onEnd = vi.fn();
    speech.say('rain', { onEnd });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(engine.said).toEqual([]);
  });
});

describe('choosing a voice', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('tells the tiers apart by identifier, super-compact below compact', async () => {
    const speech = await load();
    const tier = (uri: string) => speech.qualityOf(voice('Karen', 'en-AU', uri) as unknown as SpeechSynthesisVoice);
    expect(tier('com.apple.voice.premium.en-AU.Karen')).toBe('premium');
    expect(tier('com.apple.voice.enhanced.en-AU.Karen')).toBe('enhanced');
    expect(tier('com.apple.voice.compact.en-AU.Karen')).toBe('compact');
    expect(tier('com.apple.voice.super-compact.en-AU.Karen')).toBe('super-compact');
    expect(tier('com.apple.eloquence.en-US.Rocko')).toBe('retro');
    expect(tier('com.apple.speech.synthesis.voice.Bubbles')).toBe('novelty');
  });

  it('puts the accent first, then the tier', async () => {
    const speech = await load([
      voice('Daniel', 'en-GB', 'com.apple.voice.premium.en-GB.Daniel'),
      voice('Karen', 'en-AU', 'com.apple.voice.super-compact.en-AU.Karen'),
      voice('Karen', 'en-AU', 'com.apple.voice.enhanced.en-AU.Karen'),
      voice('Luciana', 'pt-BR', 'com.apple.voice.premium.pt-BR.Luciana'),
    ]);
    expect(speech.englishVoices().map((v) => v.voiceURI)).toEqual([
      'com.apple.voice.enhanced.en-AU.Karen',
      'com.apple.voice.super-compact.en-AU.Karen',
      'com.apple.voice.premium.en-GB.Daniel',
    ]);
    speech.say('rain');
    expect(engine.said[0].voice?.voiceURI).toBe('com.apple.voice.enhanced.en-AU.Karen');
  });

  it('speaks Portuguese with a Portuguese voice, never the English one', async () => {
    const speech = await load([
      voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen'),
      voice('Joana', 'pt-PT', 'com.apple.voice.premium.pt-PT.Joana'),
      voice('Luciana', 'pt-BR', 'com.apple.voice.compact.pt-BR.Luciana'),
    ]);
    speech.say('Goooool do Brasil!', { lang: 'pt-BR' });
    /* the exact region beats a better voice from the cousin */
    expect(engine.said[0].voice?.voiceURI).toBe('com.apple.voice.compact.pt-BR.Luciana');
    expect(speech.canSpeak('pt-BR')).toBe(true);
    expect(speech.canSpeak('fr-FR')).toBe(false);
  });

  it('never says Portuguese in a European voice, so with no Brazilian one it cannot speak it', async () => {
    const speech = await load([
      voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen'),
      voice('Joana', 'pt-PT', 'com.apple.voice.premium.pt-PT.Joana'),
      voice('Catarina', 'pt_PT', 'com.apple.voice.enhanced.pt-PT.Catarina'),
    ]);
    expect(speech.voicesFor('pt-BR')).toEqual([]);
    expect(speech.voicesFor('pt')).toEqual([]);
    expect(speech.canSpeak('pt-BR')).toBe(false);
    speech.say('Que defesa!', { lang: 'pt-BR' });
    expect(engine.said).toEqual([]);
  });

  it('finds a Brazilian voice however the engine writes it', async () => {
    const speech = await load([voice('Luciana', 'pt_BR', 'com.apple.voice.compact.pt-BR.Luciana')]);
    expect(speech.voicesFor('pt-BR').map((v) => v.voiceURI)).toEqual(['com.apple.voice.compact.pt-BR.Luciana']);
  });

  it('keeps English cousins: en-AU first, then en-GB', async () => {
    const speech = await load([
      voice('Daniel', 'en-GB', 'com.apple.voice.compact.en-GB.Daniel'),
      voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen'),
    ]);
    expect(speech.voicesFor('en-AU').map((v) => v.lang)).toEqual(['en-AU', 'en-GB']);
  });

  it('says there is nothing better installed only when no voice is enhanced or premium', async () => {
    const plain = await load([
      voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen'),
      voice('Rocko', 'en-US', 'com.apple.eloquence.en-US.Rocko'),
    ]);
    expect(plain.onlyCompactVoices()).toBe(true);
    const good = await load([voice('Karen', 'en-AU', 'com.apple.voice.premium.en-AU.Karen')]);
    expect(good.onlyCompactVoices()).toBe(false);
  });
});

describe('a line in Portuguese', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** a build with a recording of each of these lines */
  async function recorded(lines: string[]): Promise<string[]> {
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> { this.paused = false; played.push(this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => lines.map((l) => clipId(l)) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    return played;
  }

  it('plays its recording where there is one, with no Portuguese voice needed', async () => {
    const speech = await load([voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen')]);
    const played = await recorded(['Goooool do Brasil!']);
    speech.say('Goooool do Brasil!', { lang: 'pt-BR' });
    await settle();
    expect(played).toHaveLength(1);
    expect(engine.said).toEqual([]);
  });

  it('says nothing, rather than mangle it in the English voice, with neither', async () => {
    const speech = await load([voice('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen')]);
    await recorded([]);
    const onEnd = vi.fn();
    speech.say('Goooool do Brasil!', { lang: 'pt-BR', onEnd });
    await settle();
    expect(engine.said).toEqual([]);
    /* and a game waiting for the end of it is not left waiting */
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('a sentence in phrases', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** a build with these recordings, and a player that can be told a clip has ended */
  async function recorded(lines: string[]) {
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    let player: { onended: (() => void) | null } | null = null;
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      constructor() { player = this; }
      play(): Promise<void> { this.paused = false; played.push(this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => lines.map((l) => clipId(l)) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    return { played, end: () => player?.onended?.(), id: clipId };
  }

  const PHRASES = ['Put the dog,', 'in the box,', 'then tap the cat.'];

  it('plays each phrase in turn, the next when the last has ended, then reports the end', async () => {
    const speech = await load();
    const clips = await recorded(PHRASES);
    const onEnd = vi.fn();
    speech.sayInTurn(PHRASES, { onEnd });
    await settle();
    expect(clips.played).toHaveLength(1);
    for (let i = 1; i < 3; i += 1) {
      clips.end();
      await settle();
      expect(clips.played).toHaveLength(i + 1);
      expect(clips.played[i]).toContain(clips.id(PHRASES[i]));
    }
    expect(onEnd).not.toHaveBeenCalled();
    clips.end();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(engine.said).toEqual([]);
  });

  it('with a phrase not recorded, says the whole sentence in the device voice, never two voices in one', async () => {
    const speech = await load();
    const clips = await recorded(PHRASES.slice(0, 2));
    speech.sayInTurn(PHRASES);
    await settle();
    expect(clips.played).toEqual([]);
    expect(engine.said.map((u) => u.text)).toEqual(['Put the dog, in the box, then tap the cat.']);
  });
});

describe('a line recorded a sentence at a time', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  /** a build with these recordings, and a player whose clips end when told;
      `refuses` is one that will not play */
  async function recorded(lines: string[], refuses = '') {
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    let player: { onended: (() => void) | null } | null = null;
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      constructor() { player = this; }
      play(): Promise<void> {
        const line = lines.find((l) => this.src.includes(clipId(l))) ?? this.src;
        if (line === refuses) return Promise.reject(new Error('no'));
        this.paused = false; played.push(line); return Promise.resolve();
      }
      pause(): void { this.paused = true; }
    });
    const fetched: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { fetched.push(url); return { ok: true, json: async () => lines.map((l) => clipId(l)) }; });
    await (await import('../../src/lib/audio')).loadClips('./audio/clips.json');
    return { played, fetched, end: () => player?.onended?.(), id: clipId };
  }
  /** the breath between two sentences */
  const breath = (): Promise<void> => new Promise((r) => { setTimeout(r, 280); });
  const LINE = 'Yes! The bus is late. What a pity!';
  const EACH = ['Yes!', 'The bus is late.', 'What a pity!'];

  it('plays each sentence when the last has ended, as one line with one end', async () => {
    const speech = await load();
    const clips = await recorded(EACH);
    const onEnd = vi.fn();
    const line = speech.say(LINE, { onEnd });
    await settle();
    expect(clips.played).toEqual(EACH.slice(0, 1));
    /* the rest are on their way already, so there is no wait between them */
    expect(clips.fetched.slice(1)).toEqual(EACH.slice(1).map((s) => `./audio/${clips.id(s)}.mp3`));
    clips.end();
    await breath();
    clips.end();
    await breath();
    expect(clips.played).toEqual(EACH);
    expect(onEnd).not.toHaveBeenCalled();
    expect(line.outcome()).toBeNull();
    clips.end();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(await line.done).toBe('said');
    expect(engine.said).toEqual([]);
  });

  it('plays the whole line where that was recorded', async () => {
    const speech = await load();
    const clips = await recorded([LINE, ...EACH]);
    speech.say(LINE);
    await settle();
    expect(clips.played).toEqual([LINE]);
  });

  it('with one sentence not recorded, the device voice says the whole line', async () => {
    const speech = await load();
    const clips = await recorded(EACH.slice(0, 2));
    speech.say(LINE);
    await settle();
    expect(clips.played).toEqual([]);
    expect(engine.said.map((u) => u.text)).toEqual([LINE]);
  });

  it('with no signal and only some phrases saved, the device voice says it all', async () => {
    const online = { onLine: true, userAgent: '', maxTouchPoints: 0 };
    vi.stubGlobal('navigator', online);
    const speech = await load();
    const clips = await recorded(['Put the dog,', 'in the box.']);
    speech.say('Put the dog,');
    await settle();
    online.onLine = false;
    speech.sayInTurn(['Put the dog,', 'in the box.']);
    await settle();
    expect(clips.played).toEqual(['Put the dog,']);
    expect(engine.said.map((u) => u.text)).toEqual(['Put the dog, in the box.']);
  });

  it('with one that will not play, the device voice says the rest and nothing twice', async () => {
    const speech = await load();
    const clips = await recorded(EACH, EACH[1]);
    speech.say(LINE);
    await settle();
    clips.end();
    await breath();
    expect(clips.played).toEqual(EACH.slice(0, 1));
    expect(engine.said.map((u) => u.text)).toEqual(['The bus is late. What a pity!']);
  });

  it('says no more once he has left the game, or something else is said', async () => {
    const speech = await load();
    const clips = await recorded([...EACH, 'dog']);
    const left = speech.say(LINE);
    await settle();
    /* between the two, in the breath */
    clips.end();
    speech.cancelSpeech();
    await breath();
    expect(clips.played).toEqual(['Yes!']);
    expect(await left.done).toBe('stopped');
    speech.say(LINE);
    await settle();
    speech.say('dog');
    await settle();
    clips.end();
    await breath();
    expect(clips.played).toEqual(['Yes!', 'Yes!', 'dog']);
  });

  it('several lines in turn can have one of these among them', async () => {
    const speech = await load();
    const clips = await recorded([...EACH, 'Listen again.']);
    speech.sayInTurn(['Listen again.', LINE]);
    await settle();
    clips.end();
    /* a breath after a sentence, so not at once */
    await settle();
    expect(clips.played).toEqual(['Listen again.']);
    await breath();
    for (let i = 0; i < 3; i += 1) { clips.end(); await breath(); }
    expect(clips.played).toEqual(['Listen again.', ...EACH]);
  });

  it('gives a recording time to finish: the slowest takes nearly twice as long as the device voice would', async () => {
    vi.useFakeTimers();
    const speech = await load();
    await recorded(['wait and s: waits.']);
    const line = speech.say('wait and s: waits.');
    /* as long as it really is */
    await vi.advanceTimersByTimeAsync(3427);
    expect(line.outcome()).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(line.outcome()).toBe('timeout');
  });
});

describe('the first tap', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('opens the gate with a silent utterance', async () => {
    const speech = await load();
    speech.unlockSpeech();
    expect(engine.said.map((u) => u.text)).toEqual(['']);
    expect(engine.said[0].volume).toBe(0);
  });

  it('starts nothing while a word is being said: the engine is already open', async () => {
    const speech = await load();
    speech.say('chain');
    speech.unlockSpeech();
    expect(engine.said.map((u) => u.text)).toEqual(['chain']);
    /* and the next word is said as usual */
    speech.say('hay');
    expect(engine.said.map((u) => u.text)).toEqual(['chain', 'hay']);
  });

  it('only once', async () => {
    const speech = await load();
    speech.unlockSpeech();
    speech.unlockSpeech();
    expect(engine.said).toHaveLength(1);
  });
});

describe('a sound on its own', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** a build with recordings of these sounds, and no recorded words */
  async function withSounds(ids: string[]): Promise<string[]> {
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> { this.paused = false; played.push(this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async (url: string) => ({ ok: true, json: async () => (url.includes('sounds.json') ? ids : []) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadSounds('./audio/sounds/sounds.json');
    return played;
  }

  it('plays its own recording, from the sounds folder, never the word spelt the same', async () => {
    const speech = await load();
    const played = await withSounds(['a', 'sh']);
    expect(speech.hasSound('a')).toBe(true);
    speech.saySound('a');
    await settle();
    expect(played).toEqual(['./audio/sounds/a.mp3']);
    expect(engine.said).toEqual([]);
  });

  it('says nothing with no recording, rather than let the device voice read a letter name', async () => {
    const speech = await load();
    await withSounds([]);
    const onEnd = vi.fn();
    expect(speech.hasSound('sh')).toBe(false);
    speech.saySound('sh', { onEnd });
    await settle();
    expect(engine.said).toEqual([]);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('a sound, then a word', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** recordings of these sounds; the player ends each one at once */
  async function withSounds(ids: string[]): Promise<string[]> {
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> {
        this.paused = false; played.push(this.src);
        queueMicrotask(() => { this.paused = true; this.onended?.(); });
        return Promise.resolve();
      }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async (url: string) => ({ ok: true, json: async () => (url.includes('sounds.json') ? ids : []) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadSounds('./audio/sounds/sounds.json');
    return played;
  }

  it('says the sound, then the word it is in', async () => {
    const speech = await load();
    const played = await withSounds(['sh']);
    speech.saySoundThen('sh', 'ship');
    await settle(); await settle();
    expect(played).toEqual(['./audio/sounds/sh.mp3']);
    expect(engine.said.map((u) => u.text)).toEqual(['ship']);
  });

  it('says only the word when the sound is not recorded', async () => {
    const speech = await load();
    const played = await withSounds([]);
    speech.saySoundThen('o', 'dog');
    await settle();
    expect(played).toEqual([]);
    expect(engine.said.map((u) => u.text)).toEqual(['dog']);
  });

  it('sounds a word out one sound after another, then says it whole', async () => {
    const speech = await load();
    const played = await withSounds(['sh', 'i', 'p']);
    const line = speech.soundOut(['sh', 'i', 'p'], 'ship');
    expect(line).not.toBeNull();
    for (let i = 0; i < 8; i += 1) await settle();
    expect(played).toEqual(['sh', 'i', 'p'].map((p) => `./audio/sounds/${p}.mp3`));
    expect(engine.said.map((u) => u.text)).toEqual(['ship']);
    /* the whole is said once the word is */
    expect(line!.outcome()).toBeNull();
    engine.finish();
    expect(await line!.done).toBe('said');
  });

  it('sounds out nothing when one sound is missing, rather than spell it in letter names', async () => {
    const speech = await load();
    const played = await withSounds(['d', 'g']);
    expect(speech.soundOut(['d', 'o', 'g'], 'dog')).toBeNull();
    await settle();
    expect(played).toEqual([]);
    expect(engine.said).toEqual([]);
  });

  it('stops sounding out when he leaves the game', async () => {
    const speech = await load();
    const played = await withSounds(['sh', 'i', 'p']);
    speech.soundOut(['sh', 'i', 'p'], 'ship');
    speech.cancelSpeech();
    for (let i = 0; i < 8; i += 1) await settle();
    expect(played.length).toBeLessThanOrEqual(1);
    expect(engine.said).toEqual([]);
  });
});

describe('his name', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  async function withClips(lines: string[]): Promise<string[]> {
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> { this.paused = false; played.push(this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => lines.map((l) => clipId(l)) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    return played;
  }

  it('plays the Portuguese recording of Lucas, with no Portuguese voice needed', async () => {
    await load();
    const played = await withClips(['Lucas', 'Luquinhas']);
    const { updateSettings } = await import('../../src/lib/settings');
    const { sayName } = await import('../../src/lib/name');
    updateSettings({ name: 'Lucas', nickname: '' });
    sayName();
    await settle();
    expect(played).toHaveLength(1);
    expect(engine.said).toEqual([]);
  });

  it('says any other name in the device voice', async () => {
    await load();
    await withClips(['Lucas']);
    const { updateSettings } = await import('../../src/lib/settings');
    const { sayName } = await import('../../src/lib/name');
    updateSettings({ name: 'Tom', nickname: '' });
    sayName();
    await settle();
    expect(engine.said.map((u) => u.text)).toEqual(['Tom']);
  });

  it('says the praise, then the name; and nothing more with no name given', async () => {
    await load();
    await withClips([]);
    const { updateSettings } = await import('../../src/lib/settings');
    const { praise } = await import('../../src/lib/name');
    updateSettings({ name: 'Tom', nickname: 'Tommy' });
    praise('Every one right!');
    engine.finish();
    await settle();
    expect(engine.said.map((u) => u.text)).toEqual(['Every one right!', expect.stringMatching(/^(Tom|Tommy)$/)]);
    updateSettings({ name: '', nickname: '' });
    const onEnd = vi.fn();
    praise('Good game!', { onEnd });
    engine.finish();
    expect(engine.said.map((u) => u.text).slice(2)).toEqual(['Good game!']);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('a word said before the list of recordings has loaded', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** a build whose list of recordings arrives only when `arrive` is called */
  async function slowList(lines: string[]) {
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> { this.paused = false; played.push(this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    let arrive: () => void = () => undefined;
    const gate = new Promise<void>((r) => { arrive = r; });
    vi.stubGlobal('fetch', async () => { await gate; return { ok: true, json: async () => lines.map((l) => clipId(l)) }; });
    const audio = await import('../../src/lib/audio');
    const loaded = audio.loadClips('./audio/clips.json');
    return { played, arrive: async () => { arrive(); await loaded; await settle(); } };
  }

  it('waits for the list, then plays the recording rather than the device voice', async () => {
    const speech = await load();
    const list = await slowList(['cat']);
    speech.say('cat');
    await settle();
    expect(engine.said).toEqual([]);
    await list.arrive();
    expect(list.played).toHaveLength(1);
    expect(engine.said).toEqual([]);
  });

  it('says nothing of it once the game is left, or something else is said', async () => {
    const speech = await load();
    const list = await slowList(['cat', 'dog']);
    speech.say('cat');
    speech.cancelSpeech();
    speech.say('dog');
    await list.arrive();
    expect(list.played).toHaveLength(1);
    expect(list.played[0]).not.toContain(((await import('../../src/lib/clip-id')).clipId('cat')));
  });
});

describe('how a line ended', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('said, once the engine finishes it', async () => {
    const speech = await load();
    const line = speech.say('dog');
    expect(line.outcome()).toBeNull();
    engine.finish();
    expect(await line.done).toBe('said');
  });

  it('stopped, when the next line is said over it, which carries on', async () => {
    const speech = await load();
    const first = speech.say('dog');
    const second = speech.say('cat');
    expect(await first.done).toBe('stopped');
    await settle();
    expect(second.outcome()).toBeNull();
    engine.finish();
    expect(await second.done).toBe('said');
  });

  it('stopped, when he leaves the game; and its onEnd is still never called', async () => {
    const speech = await load();
    const onEnd = vi.fn();
    const line = speech.say('dog', { onEnd });
    speech.cancelSpeech();
    expect(await line.done).toBe('stopped');
    await settle();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('said at once, when speech is off: there is nothing to wait for', async () => {
    const speech = await load();
    speech.setSpeechEnabled(false);
    expect(await speech.say('dog').done).toBe('said');
  });

  it('timeout, when the voice never says it has finished, after as long as saying it could take', async () => {
    vi.useFakeTimers();
    const speech = await load();
    const line = speech.say('ship');
    await vi.advanceTimersByTimeAsync(speech.speakingMs('ship') - 1);
    expect(line.outcome()).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(line.outcome()).toBe('timeout');
  });

  it('twice as long for one said slowly', async () => {
    vi.useFakeTimers();
    const speech = await load();
    const line = speech.say('ship', { slow: true });
    await vi.advanceTimersByTimeAsync(speech.speakingMs('ship') + 10);
    expect(line.outcome()).toBeNull();
    await vi.advanceTimersByTimeAsync(speech.speakingMs('ship'));
    expect(line.outcome()).toBe('timeout');
  });

  it('settles once: an end after the timeout changes nothing, though onEnd still comes', async () => {
    vi.useFakeTimers();
    const speech = await load();
    const onEnd = vi.fn();
    const line = speech.say('ship', { onEnd });
    await vi.advanceTimersByTimeAsync(speech.speakingMs('ship'));
    engine.finish();
    expect(await line.done).toBe('timeout');
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('lines one after another', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('in order: each when the last is said, the whole when the last one is', async () => {
    const speech = await load();
    const whole = speech.inOrder(() => speech.say('one'), () => speech.say('two'));
    expect(engine.said.map((u) => u.text)).toEqual(['one']);
    engine.finish();
    await settle();
    expect(engine.said.map((u) => u.text)).toEqual(['one', 'two']);
    expect(whole.outcome()).toBeNull();
    engine.finish();
    expect(await whole.done).toBe('said');
  });

  it('in order: stopped part way, the rest is not said', async () => {
    const speech = await load();
    const whole = speech.inOrder(() => speech.say('one'), () => speech.say('two'));
    speech.cancelSpeech();
    expect(await whole.done).toBe('stopped');
    await settle();
    expect(engine.said.map((u) => u.text)).toEqual(['one']);
  });

  it('followed by: the next part comes however the first ended, through the game\'s own timer', async () => {
    const speech = await load();
    const first = speech.say('Gooool!');
    const scheduled: (() => void)[] = [];
    const whole = speech.followedBy(first, () => speech.say('ship'), (fn) => { scheduled.push(fn); });
    /* stopped, not said: the word still follows, once the game says so */
    speech.cancelSpeech();
    await settle();
    expect(scheduled).toHaveLength(1);
    scheduled[0]();
    expect(engine.said.map((u) => u.text)).toEqual(['Gooool!', 'ship']);
    engine.finish();
    expect(await whole.done).toBe('said');
  });

  it('followed by: nothing follows if the game has gone (its timer never runs)', async () => {
    const speech = await load();
    const whole = speech.followedBy(speech.say('Gooool!'), () => speech.say('ship'), () => undefined);
    speech.cancelSpeech();
    await settle();
    expect(engine.said.map((u) => u.text)).toEqual(['Gooool!']);
    expect(whole.outcome()).toBeNull();
  });
});

describe('a recording after the iPad\'s own voice, which leaves the sound turned down for a second', () => {
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const QUESTION = 'White to move. Find the move that checkmates the black king.';
  const WHY = 'That is not check. The checkmate is the queen to e7.';
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  /** the app on a device, with these lines recorded; what has been played */
  async function on(device: { userAgent: string; maxTouchPoints: number }, lines: string[] = [QUESTION]) {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { ...device, onLine: true });
    const speech = await load();
    const { clipId } = await import('../../src/lib/clip-id');
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      src = ''; paused = true; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; onended: (() => void) | null = null;
      play(): Promise<void> { this.paused = false; played.push(lines.find((l) => this.src.includes(clipId(l))) ?? this.src); return Promise.resolve(); }
      pause(): void { this.paused = true; }
    });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => lines.map((l) => clipId(l)) }));
    await (await import('../../src/lib/audio')).loadClips('./audio/clips.json');
    return { speech, played };
  }
  const iPad = { userAgent: IPAD, maxTouchPoints: 5 };

  it('waits until the sound is back up, as in Mate in One: the move in the device voice, then the next question', async () => {
    const { speech, played } = await on(iPad);
    speech.say(WHY);
    expect(engine.said.map((u) => u.text)).toEqual([WHY]);
    engine.finish();
    /* the frame's own breath between the two */
    await vi.advanceTimersByTimeAsync(400);
    const line = speech.say(QUESTION);
    await vi.advanceTimersByTimeAsync(700);
    expect(played).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(played).toEqual([QUESTION]);
    /* and it still has as long to be said as it would have had */
    await vi.advanceTimersByTimeAsync(speech.speakingMs(QUESTION) - 200);
    expect(line.outcome()).toBeNull();
  });

  it('starts at once when the device voice has been quiet a while, or never spoke, and for the next recording', async () => {
    const { speech, played } = await on(iPad, [QUESTION, 'Checkmate!']);
    speech.say(QUESTION);
    await vi.advanceTimersByTimeAsync(0);
    expect(played).toEqual([QUESTION]);
    speech.say(WHY);
    engine.finish();
    await vi.advanceTimersByTimeAsync(3000);
    speech.say(QUESTION);
    speech.say('Checkmate!');
    await vi.advanceTimersByTimeAsync(0);
    expect(played).toEqual([QUESTION, QUESTION, 'Checkmate!']);
  });

  it('waits from when the device voice was cut short, too', async () => {
    const { speech, played } = await on(iPad);
    speech.say(WHY);
    await vi.advanceTimersByTimeAsync(500);
    speech.say(QUESTION);
    await vi.advanceTimersByTimeAsync(1100);
    expect(played).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(played).toEqual([QUESTION]);
  });

  it('is never said once he has left the game, or something else has been said instead', async () => {
    const { speech, played } = await on(iPad, [QUESTION, 'Checkmate!']);
    speech.say(WHY);
    engine.finish();
    speech.say(QUESTION);
    speech.say('Checkmate!');
    await vi.advanceTimersByTimeAsync(3000);
    expect(played).toEqual(['Checkmate!']);
    speech.say(WHY);
    engine.finish();
    speech.say(QUESTION);
    speech.cancelSpeech();
    await vi.advanceTimersByTimeAsync(3000);
    expect(played).toEqual(['Checkmate!']);
  });

  it('does not wait on a device that leaves the sound alone: a Mac, an Android tablet', async () => {
    for (const device of [{ userAgent: IPAD, maxTouchPoints: 0 }, { userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140', maxTouchPoints: 5 }]) {
      const { speech, played } = await on(device);
      speech.say(WHY);
      engine.finish();
      speech.say(QUESTION);
      await vi.advanceTimersByTimeAsync(0);
      expect(played, device.userAgent).toEqual([QUESTION]);
      vi.useRealTimers();
    }
  });
});
