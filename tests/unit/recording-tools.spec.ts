/* The tools that make the recordings (tools/make-audio.ts, tools/make-sfx.ts):
 * what they ask ElevenLabs for, how they wait when it is busy, and that the
 * list of clips holds every line the games actually say. Nothing here talks
 * to ElevenLabs.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODE_MODELS, voiceSettings, brazilianProblem, clips, commentatorAudition, eachOf, fetchRetrying, forGames, ptAudition, recordings, ttsRequest, wanted, type Clip } from '../../tools/make-audio';
import { EFFECTS, sfxRequest } from '../../tools/make-sfx';
import { WAYS, soundRequest, textFor } from '../../tools/make-sounds';
import { PHONEMES } from '../../src/content/words';
import { ALL_PHRASES, ALL_SIGHT_WORDS, PRACTICE_SOUNDS, REAL_WORDS } from '../../src/content/index';
import { refereeLines, weighLines } from '../../src/content/bjj';
import { PT_SAVES, ptGoals } from '../../src/content/commentary';
import { clipId, sentencesOf, speakable } from '../../src/lib/clip-id';
import { callFor } from '../../src/games/narration';
import { TEAMS } from '../../src/games/teams';

const ENV = { ELEVENLABS_API_KEY: 'test-key', ELEVENLABS_VOICE_EN: 'aussie', ELEVENLABS_VOICE_PT: 'carioca', ELEVENLABS_VOICE_PT_COMMENTATOR: 'narrador' };
const body = (init: RequestInit): Record<string, unknown> => JSON.parse(String(init.body));

describe('asking for a word', () => {
  it('asks the English voice, with the key, for an mp3', () => {
    const { url, init } = ttsRequest({ text: 'rain', voice: 'en' }, ENV);
    expect(url).toBe('https://api.elevenlabs.io/v1/text-to-speech/aussie?output_format=mp3_44100_64');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['xi-api-key']).toBe('test-key');
    expect(body(init).model_id).toBe('eleven_v4');
  });

  it('says a single word as a statement, and leaves a sentence alone', () => {
    expect(body(ttsRequest({ text: 'rain', voice: 'en' }, ENV).init).text).toBe('rain.');
    expect(body(ttsRequest({ text: 'Well done!', voice: 'en' }, ENV).init).text).toBe('Well done!');
  });

  it('gives the Portuguese lines to the Portuguese voice, and the shouting to the commentator', () => {
    expect(ttsRequest({ text: 'Queda. Quantos pontos?', voice: 'pt' }, ENV).url).toContain('/text-to-speech/carioca?');
    expect(ttsRequest({ text: 'Que defesa!', voice: 'pt-commentator' }, ENV).url).toContain('/text-to-speech/narrador?');
  });

  it('stops before asking with no key, or no voice chosen', () => {
    expect(() => ttsRequest({ text: 'rain', voice: 'en' }, {})).toThrow(/ELEVENLABS_API_KEY/);
    expect(() => ttsRequest({ text: 'Queda.', voice: 'pt' }, { ELEVENLABS_API_KEY: 'k' })).toThrow(/ELEVENLABS_VOICE_PT /);
    expect(() => ttsRequest({ text: 'Que defesa!', voice: 'pt-commentator' }, { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_PT: 'carioca' }))
      .toThrow(/ELEVENLABS_VOICE_PT_COMMENTATOR/);
  });
});

describe('Portuguese is always Brazilian', () => {
  it('gives every Portuguese line a Portuguese voice, none taken by an English twin', () => {
    const voiceOf = new Map(clips().map((c) => [speakable(c.text), c.voice]));
    const shouted = [...PT_SAVES, ...ptGoals(), ...TEAMS.flatMap((t) => (t.pt ? ptGoals(t.pt) : []))];
    const said = [...refereeLines().map((l) => l.pt), ...weighLines().map((l) => l.pt)];
    expect(shouted.length + said.length).toBeGreaterThan(100);
    for (const line of shouted) expect(voiceOf.get(speakable(line)), line).toBe('pt-commentator');
    for (const line of said) expect(voiceOf.get(speakable(line)), line).toBe('pt');
  });

  it('auditions the Portuguese voices with lines the games give them', () => {
    const voiceOf = new Map(clips().map((c) => [speakable(c.text), c.voice]));
    for (const line of ptAudition()) expect(voiceOf.get(speakable(line)), line).toBe('pt');
    for (const line of commentatorAudition()) expect(voiceOf.get(speakable(line)), line).toBe('pt-commentator');
  });

  it('takes a voice whose verified language is pt-BR, or that is labelled Brazilian', () => {
    expect(brazilianProblem({ name: 'A', verified_languages: [{ language: 'pt', locale: 'pt-BR', accent: 'brazilian' }] })).toBeNull();
    expect(brazilianProblem({ name: 'B', labels: { accent: 'brazilian', language: 'pt' } })).toBeNull();
  });

  it('refuses a European Portuguese voice, or one that says nothing, and says what it found', () => {
    expect(brazilianProblem({ name: 'Joana', verified_languages: [{ language: 'pt', locale: 'pt-PT', accent: 'european' }] }))
      .toMatch(/Joana.*pt european pt-PT/);
    expect(brazilianProblem({ name: 'Matilda', labels: { accent: 'australian' } })).toMatch(/accent: australian/);
    expect(brazilianProblem({ name: 'Blank' })).toMatch(/nothing about its language/);
  });

  it('sends the language code to a model that takes one, and only there', () => {
    const pt = { text: 'Que defesa!', voice: 'pt' as const };
    const v2 = { ...ENV, ELEVENLABS_MODEL: 'eleven_multilingual_v2' };
    expect(body(ttsRequest(pt, v2).init).language_code).toBeUndefined();
    for (const model of LANGUAGE_CODE_MODELS) {
      expect(body(ttsRequest(pt, { ...ENV, ELEVENLABS_MODEL: model }).init).language_code).toBe('pt');
      expect(body(ttsRequest({ ...pt, voice: 'pt-commentator' }, { ...ENV, ELEVENLABS_MODEL: model }).init).language_code).toBe('pt');
      expect(body(ttsRequest({ text: 'rain', voice: 'en' }, { ...ENV, ELEVENLABS_MODEL: model }).init).language_code).toBe('en');
    }
  });

  it('sends v4 only the two settings it takes, and v2 its slower pace', () => {
    expect(Object.keys(body(ttsRequest({ text: 'rain', voice: 'en' }, ENV).init).voice_settings as object).sort())
      .toEqual(['similarity_boost', 'stability']);
    expect(voiceSettings('eleven_multilingual_v2').speed).toBe(0.9);
  });
});

describe('asking for a sound effect', () => {
  it('asks for one plain sound, as long as it should be, looped only where it plays on', () => {
    const cheer = sfxRequest(EFFECTS.cheer, ENV);
    expect(cheer.url).toBe('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_64');
    expect(body(cheer.init)).toEqual({ text: EFFECTS.cheer.prompt, duration_seconds: 1.5, prompt_influence: 0.5 });
    expect(body(sfxRequest(EFFECTS.crowd, ENV).init).loop).toBe(true);
  });

  it('keeps every effect within what the service makes, and every gain gentle', () => {
    for (const [name, e] of Object.entries(EFFECTS)) {
      expect(e.seconds, name).toBeGreaterThanOrEqual(0.5);
      expect(e.seconds, name).toBeLessThanOrEqual(30);
      expect(e.gain, name).toBeGreaterThan(0);
      expect(e.gain, name).toBeLessThanOrEqual(1);
    }
  });
});

describe('when the service is busy', () => {
  /** a pretend service answering with these statuses, one a request */
  function service(statuses: number[]) {
    const waits: number[] = [];
    let calls = 0;
    const fetcher = (async () => new Response(null, { status: statuses[Math.min(calls++, statuses.length - 1)] })) as typeof fetch;
    const wait = async (ms: number): Promise<void> => { waits.push(ms); };
    return { fetcher, wait, waits, calls: () => calls };
  }

  it('waits longer each time it is told to slow down, then carries on', async () => {
    const s = service([429, 503, 200]);
    const res = await fetchRetrying('https://example.test', {}, s.fetcher, s.wait);
    expect(res.status).toBe(200);
    expect(s.waits).toEqual([2000, 4000]);
  });

  it('does not ask again when the answer is no', async () => {
    const s = service([401]);
    expect((await fetchRetrying('https://example.test', {}, s.fetcher, s.wait)).status).toBe(401);
    expect(s.calls()).toBe(1);
  });

  it('gives up after four tries more', async () => {
    const s = service([500]);
    expect((await fetchRetrying('https://example.test', {}, s.fetcher, s.wait)).status).toBe(500);
    expect(s.calls()).toBe(5);
    expect(s.waits).toEqual([2000, 4000, 8000, 16000]);
  });
});

describe('several at a time', () => {
  const soon = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

  it('does each one once, never more at a time than asked', async () => {
    const done: number[] = [];
    let now = 0;
    let most = 0;
    await eachOf([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      now += 1;
      most = Math.max(most, now);
      await soon(n % 3);
      now -= 1;
      done.push(n);
    });
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(most).toBe(3);
  });

  it('when one fails, starts no more, keeps what was under way, and says why', async () => {
    const kept: number[] = [];
    await expect(eachOf([1, 2, 3, 4, 5, 6], 3, async (n) => {
      await soon(n === 2 ? 1 : 8);
      if (n === 2) throw new Error('out of credits');
      kept.push(n);
    })).rejects.toThrow('out of credits');
    expect(kept.sort()).toEqual([1, 3]);
  });
});

describe('the list of clips', () => {
  const list = new Map(clips().map((c) => [speakable(c.text), c.voice]));

  it('has every goal and save the commentator can shout, each in its own language', () => {
    for (const team of TEAMS) {
      for (let i = 0; i < 30; i += 1) {
        for (const moment of ['goal', 'save'] as const) {
          expect(list.get(speakable(callFor(moment, team, 'pt'))), callFor(moment, team, 'pt')).toBe('pt-commentator');
          expect(list.get(speakable(callFor(moment, team, 'en'))), callFor(moment, team, 'en')).toBe('en');
        }
      }
    }
  });

  it('has every line the referee games say, both ways', () => {
    for (const line of refereeLines()) {
      expect(list.get(speakable(line.en)), line.en).toBe('en');
      expect(list.get(speakable(line.pt)), line.pt).toBe('pt');
    }
  });

  it("has Weigh-In's questions, both ways, and none with a weight in it", () => {
    for (const line of weighLines()) {
      expect(list.get(speakable(line.en)), line.en).toBe('en');
      expect(list.get(speakable(line.pt)), line.pt).toBe('pt');
      expect(`${line.en} ${line.pt}`).not.toMatch(/\d+ (kg|g)\b/);
    }
  });

  it('never has the name of a sound on its own, which a voice reads as letters', () => {
    const words = new Set([...REAL_WORDS, ...ALL_SIGHT_WORDS, ...ALL_PHRASES].map((w) => speakable(w.text)));
    const names = PRACTICE_SOUNDS.map((s) => speakable(s.label)).filter((n) => !words.has(n));
    expect(names.length).toBeGreaterThan(40);
    const recorded = new Set(wanted());
    expect(names.filter((n) => recorded.has(n))).toEqual([]);
  });

  it('lists each clip once', () => {
    expect(new Set(wanted()).size).toBe(wanted().length);
  });
});

describe('the recordings that say every line', () => {
  const en = (...texts: string[]): Clip[] => texts.map((text) => ({ text, voice: 'en' }));
  const made = (have: string[], lines: Clip[]): string[] => recordings(new Set(have.map(clipId)), lines).map((c) => c.text).sort();

  it('a sentence several lines share is made once, and a line that shares none stays whole', () => {
    expect(made([], en('Yes! The bus is late.', 'Listen again. The bus is late.', 'Tap it. Then wait.')))
      .toEqual(['Listen again.', 'Tap it. Then wait.', 'The bus is late.', 'Yes!']);
  });

  it('a line already recorded whole is left as it is, and its sentences are not made again', () => {
    expect(made(['Yes! A red hat.'], en('Yes! A red hat.', 'Look! A red hat.'))).toEqual(['Look! A red hat.', 'Yes! A red hat.']);
    /* but one recorded on its own is used */
    expect(made(['Yes!'], en('Yes!', 'Yes! A red hat.'))).toEqual(['A red hat.', 'Yes!']);
  });

  it('never splits what the commentator shouts, nor takes a sentence out that is said in the other language', () => {
    const shout: Clip[] = [{ text: 'Gol! Gol!', voice: 'pt-commentator' }, { text: 'Gol! Que gol!', voice: 'pt-commentator' }];
    expect(made([], shout)).toEqual(['Gol! Gol!', 'Gol! Que gol!']);
    const mixed: Clip[] = [{ text: 'Mount!', voice: 'en' }, { text: 'Mount! Agora.', voice: 'pt' }, { text: 'Agora.', voice: 'pt' }];
    expect(made([], mixed)).toEqual(['Agora.', 'Mount!', 'Mount! Agora.']);
  });

  it('between them they say every line in the app, in its own voice, with no two sharing a file', () => {
    const list = recordings();
    const byId = new Map(list.map((c) => [clipId(c.text), c]));
    expect(byId.size).toBe(list.length);
    const fits = (text: string, voice: string): boolean => byId.get(clipId(text))?.voice === voice;
    expect(clips().filter((c) => !fits(c.text, c.voice) && !sentencesOf(c.text).every((s) => fits(s, c.voice)))).toEqual([]);
  });

  it('one game at a time: all it says and nothing else, and a wrong name is refused', () => {
    const list = recordings(new Set());
    const one = new Set(forGames(['sentences'], list).map((c) => c.text));
    expect(one).toContain('Listen, then build the sentence.');
    expect(one).not.toContain('rain');
    expect(() => forGames(['sentence'], list)).toThrow(/no game called sentence: the games are .*sentences/);
  });
});

describe('asking for a sound on its own', () => {
  it('reads the IPA between slashes in v4, in English', () => {
    const { url, init } = soundRequest(PHONEMES.sh, 'ipa', ENV);
    expect(url).toContain('/text-to-speech/aussie?');
    expect(body(init)).toMatchObject({ text: '/ʃ/', model_id: 'eleven_v4', language_code: 'en' });
  });

  it('puts the phoneme tag only to Flash v2, the model that reads it', () => {
    expect(body(soundRequest(PHONEMES.sh, 'tag', ENV).init)).toMatchObject({
      text: '<phoneme alphabet="ipa" ph="ʃ">shhh</phoneme>', model_id: 'eleven_flash_v2',
    });
    expect(body(soundRequest(PHONEMES.sh, 'tag', ENV).init).language_code).toBeUndefined();
  });

  it('has no spelt-out way for a stop, which cannot be held', () => {
    expect(textFor(PHONEMES.b, 'say')).toBeNull();
    for (const p of Object.values(PHONEMES)) if (p.stop) expect(p.say, p.ipa).toBeUndefined();
  });

  it('records every sound for the app under its own name, apart from the words', () => {
    for (const id of Object.keys(PHONEMES)) expect(WAYS.some((w) => textFor(PHONEMES[id], w))).toBe(true);
  });
});
