/* Unit tests for the shared code the games stand on: audio, timers, the
 * coach's picks and saved settings. These run in Node with small fakes in
 * place of the browser, so they are quick and say exactly what broke.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clipId, sentencesOf } from '../../src/lib/clip-id';
import { REAL_WORDS, type Word } from '../../src/content/index';

/* ── a pretend browser: just enough for audio.ts ──────────────────────── */

class FakeAudio {
  static made: FakeAudio[] = [];
  src: string;
  currentTime = 0;
  playbackRate = 1;
  preload = '';
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(src: string) { this.src = src; FakeAudio.made.push(this); }
  play(): Promise<void> { this.paused = false; return Promise.resolve(); }
  pause(): void { this.paused = true; }
  /** the clip reaching its end, as the browser would report it */
  finish(): void { this.paused = true; this.onended?.(); }
}

describe('a line cut into its sentences', () => {
  it.each([
    ['Yes! The bus is late.', ['Yes!', 'The bus is late.']],
    ['"Went" is the plain word. Which is better?', ['"Went" is the plain word.', 'Which is better?']],
    ['Yes! "Big" is the plain word.', ['Yes!', '"Big" is the plain word.']],
    ['Isso! É a Terra!', ['Isso!', 'É a Terra!']],
    ['February has 28 days. 29 in a leap year.', ['February has 28 days.', '29 in a leap year.']],
    /* and these stay in one piece */
    ['It is 1.5 metres.', ['It is 1.5 metres.']],
    ['Today I hit. Yesterday I…', ['Today I hit.', 'Yesterday I…']],
    ['"Goal!" said Tom.', ['"Goal!" said Tom.']],
    ['rain', ['rain']],
  ])('%s', (line, each) => { expect(sentencesOf(line)).toEqual(each); });
});

describe('recorded clips', () => {
  beforeEach(() => {
    vi.resetModules();
    FakeAudio.made = [];
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => [clipId('cat'), clipId('dog')] }));
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('a list that could not be fetched is asked for again: when back online, or when next wanted', async () => {
    let calls = 0;
    let up = false;
    const listeners: Record<string, () => void> = {};
    vi.stubGlobal('window', { addEventListener: (type: string, f: () => void) => { listeners[type] = f; } });
    vi.stubGlobal('fetch', async () => {
      calls += 1;
      if (!up) throw new TypeError('Failed to fetch');
      return { ok: true, json: async () => [clipId('cat')] };
    });
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    expect(audio.hasClip('cat')).toBe(false);
    /* the device voice says it meanwhile, with no wait for a list that is not coming */
    expect(audio.clipsPending()).toBeNull();
    up = true;
    listeners.online();
    await audio.clipsPending();
    expect(audio.hasClip('cat')).toBe(true);
    expect(calls).toBe(2);
    /* and once here, never fetched again */
    await audio.loadClips('./audio/clips.json');
    expect(calls).toBe(2);
  });

  it('a build with no recordings (no list at all) is not asked again', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => { calls += 1; return { ok: false, json: async () => { throw new Error('not json'); } }; });
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadClips('./audio/clips.json');
    expect(await audio.recordedWords()).toEqual([]);
    expect(calls).toBe(1);
  });

  it('is on its way from the moment it is asked for, even if the fetch fails at once', async () => {
    vi.stubGlobal('fetch', () => { throw new TypeError('no fetch here'); });
    const audio = await import('../../src/lib/audio');
    const asked = audio.loadClips('./audio/clips.json');
    await asked;
    /* failed, not stuck on its way */
    expect(audio.clipsPending()).toBeNull();
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => [clipId('dog')] }));
    expect(await audio.recordedWords()).toEqual([`./audio/${clipId('dog')}.mp3`]);
  });

  it('reports the end of a clip to the caller who asked, once', async () => {
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    const first = vi.fn();
    expect(await audio.playClip('cat', { onEnd: first })).toBe(true);
    FakeAudio.made[0].finish();
    expect(first).toHaveBeenCalledTimes(1);

    /* the same word again, from somewhere that does not want to know: the
       first caller must not hear about it. It used to, because the cached
       element kept the old handler — a save in Penalty Shootout could be
       unlocked by the word being said in another game. */
    expect(await audio.playClip('cat')).toBe(true);
    FakeAudio.made[0].finish();
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('stops every clip when asked, and forgets who was waiting', async () => {
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    const waiting = vi.fn();
    await audio.playClip('dog', { onEnd: waiting });
    audio.stopClips();
    expect(FakeAudio.made[0].paused).toBe(true);
    FakeAudio.made[0].finish();
    expect(waiting).not.toHaveBeenCalled();
  });

  it('offline, plays only words already saved on the iPad; the rest go to the device voice', async () => {
    vi.stubGlobal('caches', { open: async () => ({ keys: async () => [{ url: `http://x/audio/${clipId('cat')}.mp3` }] }) });
    vi.stubGlobal('navigator', { onLine: false });
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadKept();
    expect(await audio.playClip('cat')).toBe(true);
    /* recorded, but never heard here: nothing to play with no signal */
    expect(await audio.playClip('dog')).toBe(false);
    expect(FakeAudio.made[0].src).toContain(clipId('cat'));
  });

  it('offline, a line in sentences plays only when every one is saved, never half in each voice', async () => {
    const each = ['Yes!', 'The bus is late.'];
    const saved = each.map((s) => ({ url: `http://x/audio/${clipId(s)}.mp3` }));
    let kept = saved.slice(0, 1);
    vi.stubGlobal('caches', { open: async () => ({ keys: async () => kept }) });
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => each.map(clipId) }));
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadKept();
    expect(audio.recordingsOf(each.join(' '))).toEqual([]);
    kept = saved;
    await audio.loadKept();
    expect(audio.recordingsOf(each.join(' '))).toEqual(each);
  });

  it('online, plays any word recorded, and remembers it as saved for offline', async () => {
    vi.stubGlobal('caches', { open: async () => ({ keys: async () => [] }) });
    const online = { onLine: true };
    vi.stubGlobal('navigator', online);
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    await audio.loadKept();
    expect(await audio.playClip('dog')).toBe(true);
    online.onLine = false;
    expect(await audio.playClip('dog')).toBe(true);
    expect(await audio.playClip('cat')).toBe(false);
  });

  it('says it did not play when the browser refuses, so speech can take over', async () => {
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    const refused = vi.fn();
    FakeAudio.prototype.play = function play(this: FakeAudio) { return Promise.reject(new Error('NotAllowedError')); };
    try {
      expect(await audio.playClip('cat', { onEnd: refused })).toBe(false);
      /* the caller speaks it and reports the end; the clip must not as well */
      FakeAudio.made[0].finish();
      expect(refused).not.toHaveBeenCalled();
    } finally {
      FakeAudio.prototype.play = function play(this: FakeAudio) { this.paused = false; return Promise.resolve(); };
    }
  });

  it('plays every clip through one element, which the first tap unlocks', async () => {
    /* Safari lets an element play outside a tap only once it has played
       inside one, and most words are said a moment after a tap */
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    audio.unlockClips();
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0].paused).toBe(true);
    await audio.playClip('cat');
    await audio.playClip('dog');
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0].src).toBe(`./audio/${clipId('dog')}.mp3`);
  });

  it('does not say a word again in the device voice when the next word cuts it short', async () => {
    /* an element still starting a word, the way a real one is for a moment:
       stopping it (or giving it the next word) rejects the play it was on */
    class Starting extends FakeAudio {
      stopped: ((e: Error) => void) | null = null;
      play(): Promise<void> { this.paused = false; return new Promise((_, fail) => { this.stopped = fail; }); }
      pause(): void { this.paused = true; this.stopped?.(new Error('AbortError')); this.stopped = null; }
    }
    vi.stubGlobal('Audio', Starting);
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    const cat = audio.playClip('cat');
    const dog = audio.playClip('dog');
    /* true: nothing for the caller to fall back to, the next word took over */
    expect(await cat).toBe(true);
    audio.stopClips();
    expect(await dog).toBe(true);
  });

  it('has no clip for a word that was not recorded', async () => {
    const audio = await import('../../src/lib/audio');
    await audio.loadClips('./audio/clips.json');
    expect(audio.hasClip('cat')).toBe(true);
    expect(audio.hasClip('shink')).toBe(false);
    expect(await audio.playClip('shink')).toBe(false);
  });
});

/* ── a game's lifetime ─────────────────────────────────────────────────── */

describe('lifetime', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('runs what was scheduled while the game is open', async () => {
    const { lifetime } = await import('../../src/lib/life');
    const life = lifetime();
    const fn = vi.fn();
    life.later(fn, 500);
    vi.advanceTimersByTime(499);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('runs nothing once the game has been left', async () => {
    const { lifetime } = await import('../../src/lib/life');
    const life = lifetime();
    const fn = vi.fn();
    life.later(fn, 500);
    life.end();
    life.later(fn, 10);
    vi.advanceTimersByTime(2000);
    expect(fn).not.toHaveBeenCalled();
    expect(life.alive()).toBe(false);
  });

  it('a new round cancels the old round\'s timers but keeps going', async () => {
    const { lifetime } = await import('../../src/lib/life');
    const life = lifetime();
    const old = vi.fn();
    const fresh = vi.fn();
    life.later(old, 500);
    life.clear();
    life.later(fresh, 500);
    vi.advanceTimersByTime(600);
    expect(old).not.toHaveBeenCalled();
    expect(fresh).toHaveBeenCalledTimes(1);
  });

  it('can cancel one plan and keep the rest', async () => {
    const { lifetime } = await import('../../src/lib/life');
    const life = lifetime();
    const dropped = vi.fn();
    const kept = vi.fn();
    const cancel = life.later(dropped, 500);
    life.later(kept, 500);
    cancel();
    vi.advanceTimersByTime(600);
    expect(dropped).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
  });
});

/* ── the coach's picks ─────────────────────────────────────────────────── */

describe('coachPick', () => {
  it('never picks the same word twice, even when it is listed under several sounds', async () => {
    const { coachPick } = await import('../../src/lib/coach');
    /* snap, spin, tip... are each listed under two to four sounds */
    const pool = REAL_WORDS.filter((w) => w.level === 1);
    for (let i = 0; i < 50; i += 1) {
      const picked = coachPick(pool, 16).map((w) => w.text);
      expect(new Set(picked).size).toBe(picked.length);
    }
  });

  it('returns what it has when asked for more', async () => {
    const { coachPick } = await import('../../src/lib/coach');
    const pool: Word[] = REAL_WORDS.slice(0, 3);
    expect(coachPick(pool, 10)).toHaveLength(new Set(pool.map((w) => w.text)).size);
  });
});

/* ── saved settings ────────────────────────────────────────────────────── */

describe('saved settings', () => {
  it('drops sound ids that no longer exist, and levels that never did', async () => {
    const { cleanSettings } = await import('../../src/lib/settings');
    const got = cleanSettings({ sounds: ['sh', 'a-sound-that-was-renamed', 7, 'sh'], levels: [5, 4, 4, 99, 0, 'x'] });
    expect(got.sounds).toEqual(['sh']);
    expect(got.levels).toEqual([4, 5]);
  });

  it('keeps levels 9 and 10, in number order, and nothing past them', async () => {
    const { cleanSettings } = await import('../../src/lib/settings');
    expect(cleanSettings({ levels: [10, 9, 8, 11] }).levels).toEqual([8, 9, 10]);
  });

  it('keeps his name to one short line', async () => {
    const { cleanSettings, cleanName } = await import('../../src/lib/settings');
    expect(cleanName('  Lucas \n Silva  ')).toBe('Lucas Silva');
    expect(cleanName('A'.repeat(40))).toHaveLength(20);
    expect(cleanSettings({ name: ' Lucas ', nickname: 7 })).toEqual({ name: 'Lucas' });
  });

  it('ignores values of the wrong type and keeps the default instead', async () => {
    const { cleanSettings } = await import('../../src/lib/settings');
    expect(cleanSettings({ pro: 'yes', coach: false, voiceURI: 3 })).toEqual({ coach: false });
    expect(cleanSettings('not an object')).toEqual({});
    expect(cleanSettings(['sh'])).toEqual({});
    expect(cleanSettings(null)).toEqual({});
  });
});

/* ── the football commentator ──────────────────────────────────────────── */

describe('commentary', () => {
  it('knows every team in Portuguese, with its article', async () => {
    const { TEAMS, real } = await import('../../src/games/teams');
    const missing = TEAMS.filter((t) => real(t) && !/^(do|da|de) \S/.test(t.pt ?? ''));
    expect(missing.map((t) => t.id)).toEqual([]);
  });

  it('shouts a goal for the team that scored, and a save for the keeper', async () => {
    const { callFor } = await import('../../src/games/narration');
    const { teamById, YOU } = await import('../../src/games/teams');
    const brazil = teamById('brazil')!;
    for (let i = 0; i < 20; i += 1) {
      expect(callFor('goal', brazil, 'pt')).toMatch(/^(Goooool|É gol|Golaço) do Brasil!$/);
      expect(callFor('goal', teamById('argentina')!, 'pt')).toMatch(/ da Argentina!$/);
      expect(callFor('save', brazil, 'pt')).toMatch(/^(Defendeu o goleiro|Que defesa|Pegou o goleiro)!$/);
      /* his own side has no name to shout, so just the goal */
      expect(callFor('goal', YOU, 'pt')).toMatch(/^(Goooool|Golaço|É gol)!$/);
      expect(callFor('goal', brazil, 'en')).toBe('Goooal for Brazil!');
      /* the cup for his side, and the moments that are the same for everyone */
      expect(callFor('champion', brazil, 'pt')).toMatch(/^É campeão!( É campeão!)?$/);
      expect(callFor('champion', brazil, 'en')).toBe('Brazil are the champions!');
      expect(callFor('champion', YOU, 'en')).toBe('Champions!');
      expect(callFor('post', brazil, 'pt')).toMatch(/^(Na trave|No pau|Bateu na trave)!$/);
      expect(callFor('close', brazil, 'en')).toMatch(/^(So close|Just wide)!$/);
      expect(callFor('own-goal', brazil, 'pt')).toBe('Gol contra!');
    }
  });
});
