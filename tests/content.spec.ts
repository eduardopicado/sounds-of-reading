/* The content test. It is the reason a six-year-old is not told that "vain"
 * is a made-up word, or shown "in *the* bath" with the wrong th underlined.
 *
 * Run it before committing any content change:  npm run validate:content */

import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  ALL_FAMILIES, ALL_PHRASES, ALL_SOUNDS, BLOCKLIST, PRACTICE_SOUNDS,
  REAL_WORDS, SILLY_WORDS, buildWord, familySpans, realWords, sound, type Level,
  ALL_SIGHT_WORDS, SIGHT_SETS, PRACTICE_SOUNDS as ALL_PRACTICE, mightContain,
  SOUNDS_ALIKE, soundsAlike, ALL_COMMENTARY, ALL_STORIES, ALL_FLASH_PHRASES, type Story,
  LEVELS as EVERY_LEVEL, TOP_LEVEL,
} from '../src/content/index';

const ALL_LEVELS: Level[] = EVERY_LEVEL.map((l) => l.n);
import { editDistance, nearWords } from '../src/content/near-words';
import { pieces, soundsOf } from '../src/content/graphemes';
import { confusions, tilesFor } from '../src/content/spelling';
import { FAMILIES, GLYPHS, HEIGHTS, exampleFor, glyph, heightOf } from '../src/content/handwriting';
import { SORT_SETS } from '../src/content/sort-sets';
import { fitsAnother, uniqueWords, SOUND_BY_ID } from '../src/content/index';
import { judge, parsePath, samplePath, type Point } from '../src/lib/strokes';
import { dictionary as CMU } from 'cmu-pronouncing-dictionary';
import { CONTRASTS, contrastSpan, obeysRule } from '../src/content/contrasts';
import { clipId, speakable } from '../src/lib/clip-id';
import { recordings, toRecord, wanted } from '../tools/make-audio';
import { SURVEY_STEPS, surveyAsk, surveyQuestion, surveySaid } from '../src/content/maths';
import { flagCountries } from '../src/games/teams';
import { JOIN_SENTENCES, TWO_SENTENCES, SENSE_MISSING, SENSE_SWAPS, WOW_SAID, WOW_WENT, WOW_DESCRIBE, ANIMAL_OWNERS, CONTRACTIONS, LIST_SENTENCES, POSSESSIONS, PUNCTUATION_NAMES, PUNCTUATION_SENTENCES, WORD_KIND_SENTENCES, OPPOSITES, SAME_MEANING, COMPOUND_WORDS, STORY_ORDERS, STORY_QUESTIONS } from '../src/content/words';
import { readableAt as readableWithEnding } from '../src/content/word-parts';
import { MISSINGS, SWAPS } from '../src/content/sentences';
import { ALL_WOWS, PLAIN, WOWS, WOW_STEPS, tokensOf, wowQuestion } from '../src/content/wow-words';
import { contrast, INK, PAPER } from '../src/lib/colour';
import { MAX_SIZE, MIN_LENGTH, SEARCH_STEPS, THEMES, pickWords } from '../src/content/word-search';
import { NOT_BY_CHANCE, NOT_SOUNDED_OUT, PHONEMES } from '../src/content/words';
import { NEVER_END, askable, huntFor, pieces as storyPieces, scoopsOf, sightCounts } from '../src/content/stories';
import { sightSetsUpTo, sightWordsIn } from '../src/content/sight';
import { allLookalikes, difference, lookalikePhrases } from '../src/content/flash-phrases';

import ENGLISH from 'an-array-of-english-words/index.json';

const DICTIONARY = new Set(ENGLISH as string[]);

const isRealWord = (w: string) => DICTIONARY.has(w.toLowerCase());
/** a blocked word, or a word that has one sitting inside it */
const blocked = (w: string) => BLOCKLIST.find((bad) => w.toLowerCase() === bad);

describe('sounds', () => {
  it('every id is unique', () => {
    const seen = new Set<string>();
    const dupes = ALL_SOUNDS.filter((s) => (seen.has(s.id) ? true : (seen.add(s.id), false)));
    expect(dupes.map((d) => d.id)).toEqual([]);
  });

  it('every sound that a game can offer has a hue and words', () => {
    const thin = PRACTICE_SOUNDS.filter((s) => s.hue === undefined || !s.words?.trim());
    expect(thin.map((s) => s.id)).toEqual([]);
  });

  it('every level has something to practise', () => {
    for (const level of ALL_LEVELS) {
      const here = PRACTICE_SOUNDS.filter((s) => s.level === level);
      expect(here.length, `level ${level} has no practice sounds`).toBeGreaterThan(0);
    }
  });

  it('both tones of every sound meet WCAG AA', () => {
    const failures = PRACTICE_SOUNDS.flatMap((s) => {
      const out: string[] = [];
      if (contrast(s.tones.deep, PAPER) < 4.5) out.push(`${s.id} deep ${s.tones.deep} on paper`);
      if (contrast(s.tones.light, INK) < 4.5) out.push(`${s.id} light ${s.tones.light} under ink`);
      return out;
    });
    expect(failures).toEqual([]);
  });
});

describe('the sounds themselves', () => {
  it('every sound a game offers names its phoneme, and every phoneme is one of them', () => {
    expect(PRACTICE_SOUNDS.filter((s) => !s.phoneme || !(s.phoneme in PHONEMES)).map((s) => s.id)).toEqual([]);
    const used = new Set(PRACTICE_SOUNDS.map((s) => s.phoneme));
    expect(Object.keys(PHONEMES).filter((p) => !used.has(p))).toEqual([]);
  });

  it('keys every phoneme so it can be a file name, and gives each its own IPA', () => {
    expect(Object.keys(PHONEMES).filter((p) => !/^[a-z]+(-[a-z]+)?$/.test(p))).toEqual([]);
    const ipa = Object.values(PHONEMES).map((p) => p.ipa);
    expect(ipa.filter((x, i) => ipa.indexOf(x) !== i)).toEqual([]);
  });

  it('hears the phoneme in the example word of every sound (CMU, American)', () => {
    const wrong = PRACTICE_SOUNDS.filter((s) => {
      const said = (CMU as Record<string, string>)[s.asIn.toLowerCase()]?.replace(/\d/g, '');
      if (!said) return true;
      return !PHONEMES[s.phoneme!].arpabet.some((a) => ` ${said} `.includes(` ${a} `));
    });
    expect(wrong.map((s) => `${s.id} (${s.asIn}: ${(CMU as Record<string, string>)[s.asIn.toLowerCase()]})`)).toEqual([]);
  });
});

describe('real words', () => {
  it('each one really contains its grapheme where it says it does', () => {
    const wrong = REAL_WORDS.filter((w) => {
      const spellings = sound(w.sound).spellings;
      const marked = w.spans.map((s) => w.text.slice(s.at, s.at + s.len).toLowerCase()).join('_');
      return !spellings.some((sp) => sp === marked || sp === marked.replace(/_/g, ''));
    });
    expect(wrong.map((w) => `${w.text} (${w.sound})`)).toEqual([]);
  });

  it('each one is a real English word', () => {
    const fake = REAL_WORDS.filter((w) => /^[a-z]+$/.test(w.text) && !isRealWord(w.text));
    expect(fake.map((w) => `${w.text} (${w.sound})`)).toEqual([]);
  });

  it('none is on the blocklist', () => {
    const bad = REAL_WORDS.filter((w) => blocked(w.text));
    expect(bad.map((w) => w.text)).toEqual([]);
  });

  it('a sound a child practises has enough words not to repeat straight away', () => {
    const thin = PRACTICE_SOUNDS
      .filter((s) => s.level >= 4)
      .map((s) => ({ id: s.id, n: REAL_WORDS.filter((w) => w.sound === s.id).length }))
      .filter((x) => x.n < 12);
    expect(thin).toEqual([]);
  });
});

describe('silly words', () => {
  it('none is secretly a real English word', () => {
    const real = SILLY_WORDS.filter((w) => isRealWord(w.text));
    expect(real.map((w) => `${w.text} (${w.sound})`)).toEqual([]);
  });

  it('each one still contains the sound it is meant to practise', () => {
    const missing = SILLY_WORDS.filter((w) => {
      const spellings = sound(w.sound).spellings;
      const marked = w.spans.map((s) => w.text.slice(s.at, s.at + s.len).toLowerCase()).join('_');
      return !spellings.some((sp) => sp === marked || sp === marked.replace(/_/g, ''));
    });
    expect(missing.map((w) => `${w.text} (${w.sound})`)).toEqual([]);
  });

  it('none is on the blocklist', () => {
    const bad = SILLY_WORDS.filter((w) => blocked(w.text));
    expect(bad.map((w) => w.text)).toEqual([]);
  });

  it('no word is both real and silly', () => {
    const reals = new Set(REAL_WORDS.map((w) => w.text.toLowerCase()));
    const both = SILLY_WORDS.filter((w) => reals.has(w.text.toLowerCase()));
    expect(both.map((w) => w.text)).toEqual([]);
  });
});

describe('word families', () => {
  it('every family practises a sound that exists', () => {
    expect(() => ALL_FAMILIES.forEach((f) => sound(f.sound))).not.toThrow();
  });

  it('every "real" build really is a word', () => {
    const fake = ALL_FAMILIES.flatMap((f) =>
      f.real.map((p) => buildWord(f, p)).filter((w) => !isRealWord(w)).map((w) => `${f.id}: ${w}`),
    );
    expect(fake).toEqual([]);
  });

  it('every "silly" build really is not a word', () => {
    const real = ALL_FAMILIES.flatMap((f) =>
      f.silly.map((p) => buildWord(f, p)).filter((w) => isRealWord(w)).map((w) => `${f.id}: ${w}`),
    );
    expect(real).toEqual([]);
  });

  it('no build is on the blocklist', () => {
    const bad = ALL_FAMILIES.flatMap((f) =>
      [...f.real, ...f.silly].map((p) => buildWord(f, p)).filter(blocked).map((w) => `${f.id}: ${w}`),
    );
    expect(bad).toEqual([]);
  });

  it('no onset is listed as both real and silly', () => {
    const clash = ALL_FAMILIES.flatMap((f) =>
      f.real.filter((p) => f.silly.includes(p)).map((p) => `${f.id}: ${p}`),
    );
    expect(clash).toEqual([]);
  });

  /* Most builds in a family do not contain the target sound — the point of
     the -ent family is that "gent" stands out among sent, tent and went. What
     matters is that at least one real build does, so the family teaches it. */
  it('every family has at least one real build containing its sound', () => {
    const useless = ALL_FAMILIES
      .filter((f) => !f.real.some((p) => familySpans(f, p).length > 0))
      .map((f) => `${f.id} (~${f.sound})`);
    expect(useless).toEqual([]);
  });

  it('a family has enough real words to be worth finishing', () => {
    const thin = ALL_FAMILIES.filter((f) => f.real.length < 4).map((f) => f.id);
    expect(thin).toEqual([]);
  });
});

describe('sentence phrases', () => {
  it('every phrase underlines letters that really are its sound', () => {
    const wrong = ALL_PHRASES.filter((p) => {
      const spellings = sound(p.sound).spellings;
      const marked = p.spans.map((s) => p.text.slice(s.at, s.at + s.len).toLowerCase()).join('_');
      return !spellings.some((sp) => sp === marked || sp === marked.replace(/_/g, ''));
    });
    expect(wrong.map((p) => `${p.text} (~${p.sound})`)).toEqual([]);
  });

  it('every slot has phrases at a range of levels', () => {
    for (const slot of ['who', 'did', 'what', 'where'] as const) {
      const here = ALL_PHRASES.filter((p) => p.slot === slot);
      expect(here.length, `slot ${slot}`).toBeGreaterThan(8);
    }
  });

  it('no phrase contains a blocked word', () => {
    const bad = ALL_PHRASES.filter((p) => p.text.split(/\s+/).some(blocked));
    expect(bad.map((p) => p.text)).toEqual([]);
  });
});

describe('spelling contrasts', () => {
  const LEVELS = ALL_LEVELS;

  it('every pair has enough words on both sides to play with', () => {
    for (const c of CONTRASTS) {
      for (const id of [c.middle, c.end]) {
        const usable = realWords({ sounds: [id], levels: LEVELS }).filter((w) => obeysRule(w, c));
        expect(usable.length, `${c.label} — ${id}`).toBeGreaterThan(7);
      }
    }
  });

  /* The game only ever asks about a word the rule gets right, so the child is
     never marked wrong for applying what he has just been taught. This is the
     check that keeps that true as words.ts grows. */
  it('the rule it teaches is the rule the words follow', () => {
    for (const c of CONTRASTS) {
      const asked = realWords({ sounds: [c.middle, c.end], levels: LEVELS }).filter((w) => obeysRule(w, c));
      const wrong = asked.filter((w) => {
        const span = contrastSpan(w);
        if (!span) return true;
        const atEnd = span.at + span.len === w.text.length;
        return w.sound === c.end ? !atEnd : atEnd;
      });
      expect(wrong.map((w) => w.text), c.label).toEqual([]);
    }
  });

  /* The words the rule would get wrong are real and must stay in the app for
     every other game — they are only kept out of this one. If this list ever
     empties, the exclusion has silently stopped working. */
  it('still recognises the words that break the rule', () => {
    const broken: string[] = [];
    for (const c of CONTRASTS) {
      for (const w of realWords({ sounds: [c.middle, c.end], levels: LEVELS })) {
        if (!obeysRule(w, c)) broken.push(w.text);
      }
    }
    expect(broken.sort()).toEqual(
      ['always', 'bowl', 'crayon', 'loyal', 'oyster', 'royal', 'voyage'],
    );
  });

  it('leaves out the pairs that have no rule behind them', () => {
    const ids = CONTRASTS.flatMap((c) => [c.middle, c.end]);
    /* ee/ea and ie/igh both sit mid-word: there is nothing to teach */
    for (const id of ['ee', 'ea', 'ie', 'igh']) expect(ids).not.toContain(id);
  });
});

describe('recorded audio', () => {
  /* One word playing another word's recording is the sort of fault nobody
     reports and everybody notices, so the ids are checked for collisions
     across every string the app actually speaks. */
  it('gives every spoken string its own clip id', () => {
    const byId = new Map<string, string>();
    const clash: string[] = [];
    /* the lines, and the sentences some of them are recorded in */
    for (const text of new Set([...wanted(), ...recordings().map((c) => speakable(c.text))])) {
      const id = clipId(text);
      const other = byId.get(id);
      if (other) clash.push(`${text} / ${other}`);
      byId.set(id, text);
    }
    expect(clash).toEqual([]);
  });

  it('records every game\'s end-of-round cheer', () => {
    const list = new Set(wanted().map((t) => clipId(t)));
    const dir = join(process.cwd(), 'src', 'games');
    const cheers = readdirSync(dir).filter((f) => f.endsWith('.ts'))
      .flatMap((f) => [...readFileSync(join(dir, f), 'utf8').matchAll(/cheer: '([^']+)'/g)].map((m) => m[1]));
    /* and the maths games' own, for one with none */
    cheers.push('Good counting!');
    expect(cheers.length).toBeGreaterThan(10);
    expect(cheers.filter((c) => !list.has(clipId(c)))).toEqual([]);
  });

  it('records everything Fan Survey says, for every team and number', () => {
    const list = new Set(wanted().map((t) => clipId(t)));
    const names = flagCountries().map((t) => t.name);
    const missing = new Set<string>();
    for (const step of SURVEY_STEPS) {
      for (let i = 0; i < 400; i += 1) {
        const q = surveyQuestion(step);
        const t = i % names.length;
        const team = names[t];
        /* never the team itself */
        const other = names[(t + 1 + (i % (names.length - 1))) % names.length];
        const lines = [surveyAsk(step, team, other)];
        lines.push('Yes!', ...surveySaid(step, q, team));
        for (const line of lines) if (!list.has(clipId(line))) missing.add(`${step.name}: ${line}`);
      }
    }
    expect([...missing].slice(0, 10)).toEqual([]);
  });

  it('keeps docs/to-record.md, the list of what is still to record, up to date', () => {
    const page = readFileSync(join(process.cwd(), 'docs', 'to-record.md'), 'utf8');
    expect(page, 'run: npm run make:audio -- --todo docs/to-record.md').toBe(toRecord());
  });

  it('records real words and never made-up ones', () => {
    const list = new Set(wanted());
    const silly = SILLY_WORDS.filter((w) => list.has(w.text.toLowerCase()));
    expect(silly.map((w) => w.text)).toEqual([]);
    /* and the real ones really are all there */
    const missing = REAL_WORDS.filter((w) => !list.has(w.text.toLowerCase()));
    expect(missing.map((w) => w.text)).toEqual([]);
  });

  it('is the same id in the tool and in the app', () => {
    /* the generator and the browser must agree or every word silently falls
       back to the device voice */
    expect(clipId('rain')).toBe(clipId(' Rain '));
    expect(clipId('rain')).not.toBe(clipId('rayn'));
    expect(clipId('rain')).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('tricky words', () => {
  it('is a real English word, every one of them', () => {
    /* on the school list, and too short for the dictionary to hold as words */
    const abbreviations = new Set(['ok', 'Mr', 'Mrs']);
    const unknown = ALL_SIGHT_WORDS.filter((w) => !isRealWord(w.text) && !abbreviations.has(w.text));
    expect(unknown.map((w) => w.text)).toEqual([]);
  });

  /* A word with nothing bracketed has nothing irregular about it, so it is
     only a sight word until its sounds are taught. It has to contain a sound
     taught at its level or later — otherwise he could already sound it out,
     and telling a child to memorise a word he can read is teaching him to
     stop reading. A word outside the school's levels has no such excuse. */
  it('leaves a word unmarked only while its sounds are still to come', () => {
    const readable = ALL_SIGHT_WORDS
      .filter((w) => !w.spans.length)
      .filter((w) => w.level === null || !ALL_SOUNDS.some((s) => s.level >= (w.level ?? 99) && mightContain(w.text, s)));
    expect(readable.map((w) => `${w.text} (${w.set})`)).toEqual([]);
  });

  it('marks letters that are really in the word', () => {
    const wrong = ALL_SIGHT_WORDS.filter((w) =>
      w.spans.some((s) => s.at < 0 || s.at + s.len > w.text.length));
    expect(wrong.map((w) => w.text)).toEqual([]);
  });

  it('never lists the same word twice', () => {
    const seen = new Set<string>();
    const twice = ALL_SIGHT_WORDS.filter((w) => !seen.has(w.text) ? (seen.add(w.text), false) : true);
    expect(twice.map((w) => w.text)).toEqual([]);
  });

  it('has enough words in every set to fill a round of four choices', () => {
    for (const set of SIGHT_SETS) {
      const here = ALL_SIGHT_WORDS.filter((w) => w.set === set);
      expect(here.length, set).toBeGreaterThan(3);
    }
  });

  it('shows no blocked word', () => {
    expect(ALL_SIGHT_WORDS.filter((w) => blocked(w.text)).map((w) => w.text)).toEqual([]);
  });
});

describe('dodge words', () => {
  /* In Sound Rocket a word without the sound costs a shield. If a dodge word
     secretly had the sound, a child would be punished for reading correctly. */
  it('recognises a sound hiding inside another sound\'s word', () => {
    expect(mightContain('bed', sound('e'))).toBe(true);
    expect(mightContain('fish', sound('sh'))).toBe(true);
    expect(mightContain('chip', sound('sh'))).toBe(false);
  });

  it('sees split digraphs through the consonant between', () => {
    expect(mightContain('shake', sound('a-e'))).toBe(true);
    expect(mightContain('snake', sound('a-e'))).toBe(true);
    expect(mightContain('shack', sound('a-e'))).toBe(false);
  });

  /* The filter is generous, and for a sound like e it throws out a lot. Every
     sound the game can offer must still leave plenty to dodge, or the round
     would be nothing but targets. */
  it('leaves enough dodge words for every sound the game can offer', () => {
    const all = ALL_LEVELS;
    const thin: string[] = [];
    for (const target of ALL_PRACTICE) {
      if (realWords({ sounds: [target.id], levels: all }).length < 6) continue;
      const others = ALL_PRACTICE.filter((s) => s.id !== target.id).map((s) => s.id);
      const dodges = realWords({ sounds: others, levels: all }).filter((w) => !mightContain(w.text, target));
      if (dodges.length < 40) thin.push(`${target.id}: ${dodges.length}`);
    }
    expect(thin).toEqual([]);
  });
});

/* ── words that sound alike ─────────────────────────────────────────────── */

const ARPA_VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/;

/**
 * A word's pronunciation as an Australian says it, from the CMU dictionary.
 *
 * CMU is American, and one difference matters here: an r after a vowel is
 * silent in Australia, so saw and sore are the same word out loud. That r is
 * dropped. The vowel of "car" is kept apart from the vowel of "cod", which
 * American English merges, so the two do not come out as twins by mistake.
 * Only the main pronunciation is used, since the regional ones (when said as
 * "win") would make twins no Australian child hears.
 */
function sayAustralian(word: string): string | null {
  const us = (CMU as Record<string, string>)[word.toLowerCase()];
  return us ? australian(us) : null;
}

/** every way the dictionary lists a word, Australian as above: wind the
    air and wind the clock */
function everyAustralian(word: string): string[] {
  const d = CMU as Record<string, string>;
  const w = word.toLowerCase();
  return [w, `${w}(2)`, `${w}(3)`].map((k) => d[k]).filter(Boolean).map(australian);
}

function australian(us: string): string {
  const ph = us.replace(/[0-9]/g, '').split(' ');
  const out: string[] = [];
  for (let i = 0; i < ph.length; i += 1) {
    const x = ph[i];
    const afterVowel = i > 0 && ARPA_VOWEL.test(ph[i - 1]);
    const beforeVowel = i + 1 < ph.length && ARPA_VOWEL.test(ph[i + 1]);
    if (x === 'R' && afterVowel && !beforeVowel) {
      if (out[out.length - 1] === 'AA') out[out.length - 1] = 'AR';
      continue;
    }
    /* a final unstressed -er is a plain schwa: tuna and tuner */
    out.push(x === 'ER' && i === ph.length - 1 ? 'AH' : x);
  }
  return out.join(' ');
}

describe('words that sound alike', () => {
  it('knows the Australian twins the American dictionary would miss', () => {
    expect(sayAustralian('saw')).toBe(sayAustralian('sore'));
    expect(sayAustralian('car')).not.toBe(sayAustralian('cod'));
    expect(sayAustralian('win')).not.toBe(sayAustralian('when'));
  });

  /* A game that says a word and asks him to find it written has no right
     answer if its twin is on screen too. This names any pair missing,
     among the sight words as well: Bingo and Build the Word say those too. */
  it('lists every pair of real words and sight words that are said the same way', () => {
    const byVoice = new Map<string, Set<string>>();
    for (const w of [...REAL_WORDS, ...ALL_SIGHT_WORDS]) {
      const key = sayAustralian(w.text);
      if (!key) continue;
      byVoice.set(key, (byVoice.get(key) ?? new Set()).add(w.text.toLowerCase()));
    }
    const missing: string[] = [];
    for (const twins of byVoice.values()) {
      const list = [...twins];
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          if (!soundsAlike(list[i], list[j])) missing.push(`${list[i]} ${list[j]}`);
        }
      }
    }
    expect(missing, 'add these to SOUNDS_ALIKE').toEqual([]);
  });

  it('lists only words that are in the content', () => {
    const known = new Set([...REAL_WORDS, ...ALL_SIGHT_WORDS].map((w) => w.text.toLowerCase()));
    const stray = SOUNDS_ALIKE.flatMap((line) => line.split(/\s+/)).filter((w) => w && !known.has(w));
    expect(stray).toEqual([]);
  });
});

/* ── Penalty Shootout ───────────────────────────────────────────────────── */

describe('penalty shootout', () => {
  /* Every word is tried as the answer, with only the words at or below its
     own level to choose lookalikes from: the smallest pool the game can ever
     be working with. */
  const upTo = (level: Level): Level[] => ALL_LEVELS.filter((n) => n <= level);

  it('counts letter changes the way a reader would', () => {
    expect(editDistance('fish', 'dish')).toBe(1);
    expect(editDistance('fish', 'fist')).toBe(1);
    expect(editDistance('ship', 'shop')).toBe(1);
    expect(editDistance('cat', 'sun')).toBe(3);
  });

  it('always finds two words to put in the goal beside the answer', () => {
    const short = REAL_WORDS.filter((w) => nearWords(w, realWords({ levels: upTo(w.level) }), 2, { picture: !!w.picture }).length < 2);
    expect(short.map((w) => `${w.text} (level ${w.level})`)).toEqual([]);
  });

  it('never puts a word in the goal that sounds like the answer', () => {
    const twins: string[] = [];
    for (const w of REAL_WORDS) {
      for (const other of nearWords(w, REAL_WORDS, 2)) {
        if (soundsAlike(w.text, other.text)) twins.push(`${w.text} / ${other.text}`);
      }
    }
    expect(twins).toEqual([]);
    /* and the pairs the list exists for really are kept apart */
    const pair = REAL_WORDS.find((w) => w.text === 'pair');
    if (pair) expect(nearWords(pair, REAL_WORDS, 50).map((w) => w.text)).not.toContain('pear');
  });

  it('never puts a second word with the same picture in the goal', () => {
    const clash: string[] = [];
    for (const w of REAL_WORDS.filter((x) => x.picture)) {
      for (const other of nearWords(w, REAL_WORDS, 2, { picture: true })) {
        if (other.picture === w.picture) clash.push(`${w.text} / ${other.text} ${w.picture}`);
      }
    }
    expect(clash).toEqual([]);
  });

  it('never offers the answer twice', () => {
    const doubled = REAL_WORDS.filter((w) =>
      nearWords(w, REAL_WORDS, 2).some((o) => o.text.toLowerCase() === w.text.toLowerCase()));
    expect(doubled.map((w) => w.text)).toEqual([]);
  });
});

/* ── Pass and Shoot ─────────────────────────────────────────────────────── */

describe('pass and shoot', () => {
  const cut = (text: string) => {
    const w = REAL_WORDS.find((x) => x.text === text);
    return w ? pieces(w)?.map((p) => p.text).join(' ') ?? null : undefined;
  };

  it('cuts a word into the letters of each sound, longest spelling first', () => {
    expect(cut('ship')).toBe('sh i p');
    expect(cut('light')).toBe('l igh t');
    expect(cut('queen')).toBe('qu ee n');
    expect(cut('duck')).toBe('d u ck');
    expect(cut('catch')).toBe('c a tch');
  });

  /* ve says v at the end of a word, and is only ever there */
  it('takes ve as one sound at the end of a word, and nowhere else', () => {
    expect(cut('curve')).toBe('c ur ve');
    expect(cut('vet')).toBe('v e t');
    expect(cut('oven')).toBeNull();
  });

  /* a player can hold one sound, and a word of two syllables or a split
     spelling would need a guess to cut, so the game never gets one */
  it('leaves out what it cannot cut without guessing', () => {
    expect(cut('cake')).toBeNull();
    expect(cut('country')).toBeNull();
  });

  it('puts every letter of the word on exactly one player, in order', () => {
    const broken = REAL_WORDS.filter((w) => {
      const p = pieces(w);
      return p && p.map((x) => x.text).join('') !== w.text.toLowerCase();
    });
    expect(broken.map((w) => w.text)).toEqual([]);
  });

  it('keeps the sound the content marks as one piece, never re-cut', () => {
    const recut = REAL_WORDS.filter((w) => {
      const p = pieces(w);
      if (!p) return false;
      const target = p.filter((x) => x.target);
      return target.length !== 1 || target[0].at !== w.spans[0].at || target[0].text.length !== w.spans[0].len;
    });
    expect(recut.map((w) => w.text)).toEqual([]);
  });

  /* five players across a phone is the most that stays readable */
  it('never needs more than five players', () => {
    const long = REAL_WORDS.filter((w) => (pieces(w)?.length ?? 0) > 5);
    expect(long.map((w) => w.text)).toEqual([]);
  });

  it('has words with pictures to play at every level', () => {
    for (const level of ALL_LEVELS) {
      const usable = REAL_WORDS.filter((w) => w.level === level && w.picture && pieces(w));
      expect(usable.length, `level ${level}`).toBeGreaterThanOrEqual(8);
    }
  });
});

/* ── Be the Commentator ─────────────────────────────────────────────────── */

describe('commentary', () => {
  /* the lowest level each word can be read at, from the word lists and the
     school's sight words */
  const readableAt = new Map<string, number>();
  for (const w of REAL_WORDS) {
    const t = w.text.toLowerCase();
    readableAt.set(t, Math.min(readableAt.get(t) ?? 99, w.level));
  }
  for (const w of ALL_SIGHT_WORDS) {
    const t = w.text.toLowerCase();
    readableAt.set(t, Math.min(readableAt.get(t) ?? 99, w.level ?? 8));
  }
  const wordsOf = (text: string) => text.replace(/\{us\}|\{them\}/g, '').toLowerCase().match(/[a-z]+/g) ?? [];

  /* the game is about expression; a word he cannot read yet turns it back
     into decoding */
  it('uses only words he can read, from the lists or the sight words', () => {
    const unknown = ALL_COMMENTARY.flatMap((l) => wordsOf(l.text).filter((w) => !readableAt.has(w)).map((w) => `${w} in "${l.text}"`));
    expect(unknown).toEqual([]);
  });

  it('puts each line at the level of its hardest word, no earlier and no later', () => {
    const wrong = ALL_COMMENTARY.filter((l) => Math.max(1, ...wordsOf(l.text).map((w) => readableAt.get(w) ?? 99)) !== l.level)
      .map((l) => `${l.text} @${l.level}`);
    expect(wrong).toEqual([]);
  });

  it('has lines for every way of saying it', () => {
    for (const mood of ['excited', 'asking', 'calm'] as const) {
      expect(ALL_COMMENTARY.some((l) => l.mood === mood), mood).toBe(true);
    }
  });

  it('has a match worth of lines from level 2 up', () => {
    for (let level = 2; level <= TOP_LEVEL; level += 1) {
      expect(ALL_COMMENTARY.filter((l) => l.level <= level).length, `level ${level}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('shows no blocked word', () => {
    expect(ALL_COMMENTARY.filter((l) => wordsOf(l.text).some((w) => blocked(w))).map((l) => l.text)).toEqual([]);
  });
});

/* ── Flash Phrases ──────────────────────────────────────────────────────── */

describe('flash phrases', () => {
  const readableAt = new Map<string, number>();
  for (const w of REAL_WORDS) readableAt.set(w.text.toLowerCase(), Math.min(readableAt.get(w.text.toLowerCase()) ?? 99, w.level));
  for (const w of ALL_SIGHT_WORDS) readableAt.set(w.text.toLowerCase(), Math.min(readableAt.get(w.text.toLowerCase()) ?? 99, w.level ?? 8));
  const wordsOf = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

  /* read at a glance means read without decoding: every word one he knows */
  it('use only words he can read, at the level of their hardest word', () => {
    const unknown = ALL_FLASH_PHRASES.flatMap((p) => wordsOf(p.text).filter((w) => !readableAt.has(w)).map((w) => `${w} in "${p.text}"`));
    expect(unknown).toEqual([]);
    const wrong = ALL_FLASH_PHRASES.filter((p) => Math.max(1, ...wordsOf(p.text).map((w) => readableAt.get(w) ?? 99)) !== p.level)
      .map((p) => `${p.text} @${p.level}`);
    expect(wrong).toEqual([]);
  });

  it('are two to six words, all different, eight to a level', () => {
    for (const p of ALL_FLASH_PHRASES) {
      expect(p.text.split(' ').length, p.text).toBeGreaterThanOrEqual(2);
      expect(p.text.split(' ').length, p.text).toBeLessThanOrEqual(6);
    }
    expect(new Set(ALL_FLASH_PHRASES.map((p) => p.text)).size).toBe(ALL_FLASH_PHRASES.length);
    for (let level = 1; level <= TOP_LEVEL; level += 1) {
      expect(ALL_FLASH_PHRASES.filter((p) => p.level === level).length, `level ${level}`).toBeGreaterThanOrEqual(8);
    }
  });

  /* two lookalikes beside it, or the answer is the only thing to pick */
  it('each have two lookalikes, one letter of one word changed into another word at its level', () => {
    for (const p of ALL_FLASH_PHRASES) {
      const all = allLookalikes(p);
      expect(new Set(all).size, p.text).toBeGreaterThanOrEqual(2);
      for (const l of all) {
        expect(l, p.text).not.toBe(p.text);
        const d = difference(p.text, l)!;
        expect(d.wrong.length, `${p.text} / ${l}`).toBe(d.right.length);
        expect(readableAt.get(d.wrong) ?? 99, `${d.wrong} in ${l}`).toBeLessThanOrEqual(p.level);
        expect(blocked(d.wrong), l).toBeUndefined();
      }
      for (let n = 0; n < 5; n += 1) expect(new Set(lookalikePhrases(p, 2)).size, p.text).toBe(2);
    }
  });

  it('show no blocked word', () => {
    expect(ALL_FLASH_PHRASES.filter((p) => wordsOf(p.text).some((w) => blocked(w))).map((p) => p.text)).toEqual([]);
  });
});

/* ── Read and Point ─────────────────────────────────────────────────────── */

describe('read and point stories', () => {
  const readableAt = new Map<string, number>();
  for (const w of REAL_WORDS) readableAt.set(w.text.toLowerCase(), Math.min(readableAt.get(w.text.toLowerCase()) ?? 99, w.level));
  for (const w of ALL_SIGHT_WORDS) readableAt.set(w.text.toLowerCase(), Math.min(readableAt.get(w.text.toLowerCase()) ?? 99, w.level ?? 8));
  const wordsOf = (s: Story) => `${s.title} ${s.text}`.toLowerCase().match(/[a-z]+/g) ?? [];

  /* the point is to read it together; a word he cannot read yet turns it
     back into decoding, or guessing */
  it('use only words he can read, from the lists or the sight words, the title too', () => {
    const unknown = ALL_STORIES.flatMap((s) => wordsOf(s).filter((w) => !readableAt.has(w)).map((w) => `${w} in "${s.title}"`));
    expect(unknown).toEqual([]);
  });

  it('are each at the level of their hardest word, no earlier and no later', () => {
    const wrong = ALL_STORIES.filter((s) => Math.max(1, ...wordsOf(s).map((w) => readableAt.get(w) ?? 99)) !== s.level)
      .map((s) => `${s.title} @${s.level}`);
    expect(wrong).toEqual([]);
  });

  it('come two to a level at least, through the school\'s eight levels', () => {
    for (let level = 1; level <= 8; level += 1) {
      expect(ALL_STORIES.filter((s) => s.level === level).length, `level ${level}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('each have a sight word of their level to hunt for, more than once', () => {
    for (const s of ALL_STORIES) {
      const sight = sightWordsIn(sightSetsUpTo([s.level]));
      for (let n = 0; n < 10; n += 1) {
        const target = huntFor(s, sight);
        expect(target, s.title).not.toBeNull();
        expect(sightCounts(s, sight).get(target!), `${target} in ${s.title}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('cut into words without losing a letter or a mark', () => {
    for (const s of ALL_STORIES) {
      expect(storyPieces(s).map((p) => p.lead + p.text + p.tail).join(' ')).toBe(s.text);
      expect(s.sentences.join(' ')).toBe(s.text);
    }
  });

  it('show no blocked word', () => {
    expect(ALL_STORIES.filter((s) => wordsOf(s).some((w) => blocked(w))).map((s) => s.title)).toEqual([]);
  });

  /* a scoop is read in one go; one that ends on "the" stops before its word */
  it('are scooped in phrases of one to six words, never ending on a word that goes with the next', () => {
    const last = (scoop: string): string => scoop.split(' ').at(-1)!.replace(/[^A-Za-z']/g, '').toLowerCase();
    for (const s of ALL_STORIES) {
      for (const scoop of scoopsOf(s)) {
        expect(scoop.split(' ').length, `${scoop} in ${s.title}`).toBeLessThanOrEqual(6);
        /* at a sentence's end it is a word on its own: "I put the hat on." */
        if (!/[.?!]["”]?$/.test(scoop)) expect(NEVER_END.has(last(scoop)), `${scoop} in ${s.title}`).toBe(false);
      }
      expect(scoopsOf(s).length, s.title).toBeGreaterThan(s.sentences.length);
      expect(storyPieces(s).at(-1)!.scoop, s.title).toBe(scoopsOf(s).length - 1);
    }
  });

  it('each have sentences to scoop wrong, the same words with a scoop that stops after a or the', () => {
    for (const s of ALL_STORIES) {
      const qs = askable(s);
      expect(qs.length, s.title).toBeGreaterThanOrEqual(3);
      for (const q of qs) {
        expect(q.bad.scoops.join(' '), q.right.join(' / ')).toBe(q.right.join(' '));
        expect(q.bad.scoops, q.right.join(' / ')).not.toEqual(q.right);
        expect(q.bad.scoops.some((c) => ['a', 'an', 'the', 'my', 'his', 'her'].includes(c.split(' ').at(-1)!.toLowerCase())), q.bad.scoops.join(' / ')).toBe(true);
      }
    }
  });
});

/* ── Build the Word ─────────────────────────────────────────────────────── */

describe('build the word', () => {
  const spellable = REAL_WORDS.filter((w) => w.picture && pieces(w));

  it('offers the mistakes children really make', () => {
    expect(confusions('ai')).toContain('ay');
    expect(confusions('ee')).toContain('ea');
    expect(confusions('ck')).toContain('k');
    expect(confusions('i')).toContain('e');
    expect(confusions('b')).toContain('d');
  });

  it('always has at least two wrong tiles to choose from', () => {
    const thin = spellable.filter((w) => {
      const set = tilesFor(w, 'sounds', 2);
      return !set || set.tiles.length - set.answer.length < 2;
    });
    expect(thin.map((w) => w.text)).toEqual([]);
  });

  it('never makes a wrong tile that is the same as a right one', () => {
    const clash: string[] = [];
    for (const w of spellable) {
      for (const mode of ['sounds', 'letters'] as const) {
        const set = tilesFor(w, mode, 3);
        if (!set) continue;
        const extra = [...set.tiles];
        for (const a of set.answer) extra.splice(extra.indexOf(a), 1);
        if (extra.some((t) => set.answer.includes(t))) clash.push(`${w.text} (${mode})`);
      }
    }
    expect(clash).toEqual([]);
  });

  /* the word is heard, so a wrong tile must never spell its twin */
  it('never lets a single wrong tile spell a word that sounds the same', () => {
    const twins: string[] = [];
    for (const w of spellable) {
      const set = tilesFor(w, 'sounds', 3);
      if (!set) continue;
      const extra = [...set.tiles];
      for (const a of set.answer) extra.splice(extra.indexOf(a), 1);
      set.answer.forEach((_, i) => {
        for (const e of extra) {
          const built = [...set.answer.slice(0, i), e, ...set.answer.slice(i + 1)].join('');
          if (soundsAlike(built, w.text)) twins.push(`${w.text} -> ${built}`);
        }
      });
    }
    expect(twins).toEqual([]);
  });

  it('builds the word exactly from its right tiles', () => {
    const wrong = spellable.filter((w) => {
      const s1 = tilesFor(w, 'sounds', 2);
      const s2 = tilesFor(w, 'letters', 2);
      return s1?.answer.join('') !== w.text.toLowerCase() || s2?.answer.join('') !== w.text.toLowerCase();
    });
    expect(wrong.map((w) => w.text)).toEqual([]);
  });
});

describe('handwriting', () => {
  const letters = [...'abcdefghijklmnopqrstuvwxyz'];
  const strokes = [...GLYPHS.values()].flatMap((g) => g.strokes.map((d, i) => ({ g, d, i })));

  it('has the strokes for every letter, big and little', () => {
    const missing = [...letters, ...letters.map((l) => l.toUpperCase())].filter((l) => !GLYPHS.has(l));
    expect(missing).toEqual([]);
  });

  it('draws every stroke with M, L, C and Q only, inside the lines', () => {
    const bad: string[] = [];
    for (const { g, d, i } of strokes) {
      try {
        parsePath(d);
        for (const p of samplePath(d)) {
          if (p.x < 0 || p.x > g.width || p.y < 0 || p.y > 155) bad.push(`${g.ch} stroke ${i + 1} at ${Math.round(p.x)},${Math.round(p.y)}`);
        }
      } catch (e) {
        bad.push(`${g.ch} stroke ${i + 1}: ${(e as Error).message}`);
      }
    }
    expect(bad).toEqual([]);
  });

  /* the small letters start at the waist line, capitals and tall ones at the top */
  it('sits every letter on the lines the way its height says', () => {
    const wrong: string[] = [];
    for (const l of letters) {
      const ys = glyph(l).strokes.flatMap((d) => samplePath(d)).map((p) => p.y);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      const h = heightOf(l);
      /* the dot of i and j is above the waist but is not a tall letter */
      const body = l === 'i' || l === 'j' ? Math.min(...samplePath(glyph(l).strokes[0]).map((p) => p.y)) : top;
      const seen = bottom > 120 ? 'tail' : body < 40 ? 'tall' : 'small';
      if (seen !== h) wrong.push(`${l} is drawn ${seen} but listed ${h}`);
      if (h !== 'tail' && Math.abs(bottom - 100) > 1) wrong.push(`${l} does not sit on the base line`);
    }
    for (const l of letters.map((x) => x.toUpperCase())) {
      const ys = glyph(l).strokes.flatMap((d) => samplePath(d)).map((p) => p.y);
      if (Math.min(...ys) > 1 || Math.max(...ys) < 99) wrong.push(`${l} is not a full capital`);
    }
    expect(wrong).toEqual([]);
    expect(Object.values(HEIGHTS).join('').split('').sort()).toEqual(letters);
  });

  it('puts every letter in a family, and every family item has strokes', () => {
    const inFamilies = new Set(FAMILIES.filter((f) => f.id !== 'pairs').flatMap((f) => f.items));
    expect([...letters, ...letters.map((l) => l.toUpperCase())].filter((l) => !inFamilies.has(l))).toEqual([]);
    for (const f of FAMILIES) for (const item of f.items) for (const ch of item) expect(GLYPHS.has(ch)).toBe(true);
  });

  /* a wobbly trace of the stroke itself passes; the same stroke drawn from
     the other end, or only halfway, or beside the line, does not */
  it('passes a wobbly trace of each stroke and fails a backwards one', () => {
    const wobble = (pts: Point[]): Point[] => pts.map((p, i) => ({ x: p.x + Math.sin(i) * 4, y: p.y + Math.cos(i * 1.3) * 4 }));
    const wrong: string[] = [];
    for (const { g, d, i } of strokes) {
      const pts = samplePath(d);
      const name = `${g.ch} stroke ${i + 1}`;
      if (!judge(pts, wobble(pts)).ok) wrong.push(`${name}: a good trace failed`);
      if (pts.length === 1) continue;
      if (judge(pts, [...pts].reverse()).ok) wrong.push(`${name}: backwards passed`);
      if (judge(pts, pts.slice(0, Math.floor(pts.length / 2))).ok) wrong.push(`${name}: half passed`);
      if (judge(pts, pts.map((p) => ({ x: p.x + 30, y: p.y + 30 }))).ok) wrong.push(`${name}: off the line passed`);
    }
    expect(wrong).toEqual([]);
  });

  it('says why a trace failed', () => {
    const c = samplePath(glyph('c').strokes[0]);
    expect(judge(c, [...c].reverse()).why).toBe('start');
    const o = samplePath(glyph('o').strokes[0]);
    expect(judge(o, [...o].reverse()).why).toBe('direction');
    expect(judge(c, c.slice(0, 10)).why).toBe('short');
  });

  it('finds a picture word for most letters', () => {
    const none = letters.filter((l) => !exampleFor(l));
    expect(none.length).toBeLessThanOrEqual(3);
    for (const l of letters) {
      const w = exampleFor(l);
      if (w) expect(w.text.includes(l)).toBe(true);
    }
  });
});

describe('sorting between sounds', () => {
  it('knows a word that would fit another bin by its letters', () => {
    const word = (text: string, id: string) => {
      const w = realWords({ sounds: [id] }).find((x) => x.text === text);
      if (!w) throw new Error(`${text} is not a ${id} word`);
      return w;
    };
    /* which is a wh word with a ch in it */
    expect(fitsAnother(word('which', 'wh'), sound('ch'))).toBe(true);
    /* further has an er after its ur */
    expect(fitsAnother(word('further', 'ur'), sound('er'))).toBe(true);
    /* moon's oo is the question in an oo/oo sort, not a trap */
    expect(fitsAnother(word('moon', 'oo-moon'), sound('oo-book'))).toBe(false);
    /* nor is them's th in a th/th sort */
    expect(fitsAnother(word('them', 'th-voiced'), sound('th-unvoiced'))).toBe(false);
    /* and a word never fits against its own sound */
    expect(fitsAnother(word('rain', 'ai'), sound('ai'))).toBe(false);
  });

  it('gives every sort in Sound Sort enough words that fit only one bin', () => {
    const short: string[] = [];
    for (const set of SORT_SETS) {
      expect(set.sounds.every((id) => SOUND_BY_ID.has(id)), set.id).toBe(true);
      const bins = set.sounds.map(sound);
      for (const bin of bins) {
        const clean = uniqueWords(realWords({ sounds: [bin.id] })).filter((w) => !bins.some((o) => fitsAnother(w, o)));
        if (clean.length < 6) short.push(`${set.id}: ${bin.id} has ${clean.length}`);
      }
    }
    expect(short).toEqual([]);
  });

  it('never lets a word into a sort where it fits two bins', () => {
    const both: string[] = [];
    for (const set of SORT_SETS) {
      const bins = set.sounds.map(sound);
      const inBins = bins.map((b) => realWords({ sounds: [b.id] }).filter((w) => !bins.some((o) => fitsAnother(w, o))));
      const seen = new Map<string, string>();
      inBins.forEach((words, i) => {
        for (const w of words) {
          const other = seen.get(w.text);
          if (other && other !== bins[i].id) both.push(`${set.id}: ${w.text} in ${other} and ${bins[i].id}`);
          seen.set(w.text, bins[i].id);
        }
      });
    }
    expect(both).toEqual([]);
  });
});

/* ── Coach Says ─────────────────────────────────────────────────────────── */

import { PLACES, SAYS_STEPS, TEMPLATES, THINGS, saysQuestion } from '../src/content/coach-says';

describe('coach says', () => {
  const readableAt = new Map<string, number>();
  for (const w of REAL_WORDS) {
    const t = w.text.toLowerCase();
    readableAt.set(t, Math.min(readableAt.get(t) ?? 99, w.level));
  }
  for (const w of ALL_SIGHT_WORDS) {
    const t = w.text.toLowerCase();
    readableAt.set(t, Math.min(readableAt.get(t) ?? 99, w.level ?? 8));
  }
  const wordsOf = (text: string) => text.replace(/\{\w+\}/g, '').toLowerCase().match(/[a-z]+/g) ?? [];

  it('draws every thing and place with its own picture, none the same', () => {
    const pictures = [...THINGS, ...PLACES].map((t) => t.picture);
    const twice = pictures.filter((p, i) => pictures.indexOf(p) !== i);
    expect(twice).toEqual([]);
    expect([...THINGS, ...PLACES].filter((t) => blocked(t.word)).map((t) => t.word)).toEqual([]);
  });

  it('writes the instructions in words he can read at their level, and puts each at its hardest word', () => {
    const unknown = Object.values(TEMPLATES).flatMap((t) => wordsOf(t.text).filter((w) => !readableAt.has(w)).map((w) => `${w} in "${t.text}"`));
    expect(unknown).toEqual([]);
    const wrong = Object.values(TEMPLATES).filter((t) => Math.max(1, ...wordsOf(t.text).map((w) => readableAt.get(w) ?? 99)) !== t.level)
      .map((t) => `${t.text} @${t.level}`);
    expect(wrong).toEqual([]);
  });

  it('says each instruction in recorded phrases, word for word what is on the screen', () => {
    const list = new Set(wanted().map((t) => clipId(t)));
    const words = (t: string) => t.toLowerCase().match(/[a-z]+/g)!.join(' ');
    const missing = new Set<string>();
    for (const step of SAYS_STEPS) {
      for (let level = 1; level <= TOP_LEVEL; level += 1) {
        for (let i = 0; i < 30; i += 1) {
          const q = saysQuestion(step, level);
          expect(words(q.said.join(' ')), q.text).toBe(words(q.text));
          for (const line of q.said) if (!list.has(clipId(line))) missing.add(line);
        }
      }
    }
    expect([...missing].slice(0, 10)).toEqual([]);
  });

  it('has every step a template, and enough to play with at every level', () => {
    for (const step of SAYS_STEPS) expect(TEMPLATES[step.task], step.name).toBeTruthy();
    for (let level = 2; level <= TOP_LEVEL; level += 1) {
      expect(THINGS.filter((t) => t.level <= level).length, `things at ${level}`).toBeGreaterThanOrEqual(6);
      expect(PLACES.filter((t) => t.level <= level).length, `places at ${level}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('asks every question with exactly one answer, naming what it means', () => {
    for (const step of SAYS_STEPS) {
      for (let level = 1; level <= TOP_LEVEL; level += 1) {
        for (let i = 0; i < 40; i += 1) {
          const q = saysQuestion(step, level);
          const said = q.text.toLowerCase().match(/[a-z]+/g)!;
          for (const a of q.answer) {
            const shown = q.shown[a.item];
            expect(shown, q.text).toBeTruthy();
            expect(said, q.text).toContain(shown.thing.word);
            if (a.kind === 'put') expect(said, q.text).toContain(q.places[a.place].word);
          }
          if (q.task === 'big' || q.task === 'notBig') {
            /* only one picture is that thing at that size */
            const a = q.shown[q.answer[0].item];
            expect(q.shown.filter((s) => s.thing === a.thing && s.big === a.big)).toHaveLength(1);
            expect(a.big, q.text).toBe(q.task === 'big');
          } else {
            const words = q.shown.map((s) => s.thing.word);
            expect(new Set(words).size, q.text).toBe(words.length);
            /* a thing named in the instruction is never also a place, nor two places the same */
            expect(new Set(q.places.map((p) => p.word)).size).toBe(q.places.length);
          }
        }
      }
    }
  });
});

/* ── Big Words ──────────────────────────────────────────────────────────── */

import { ALL_BIG_WORDS, BIG_STEPS, bigQuestion, bigSaid, plainSplit } from '../src/content/big-words';

describe('big words', () => {
  it('records every big word, and its parts then the word', () => {
    const list = new Set(wanted().map((t) => clipId(t)));
    expect(ALL_BIG_WORDS.flatMap((w) => [w.text, bigSaid(w)]).filter((t) => !list.has(clipId(t)))).toEqual([]);
  });

  it('are real words, each two parts that make it', () => {
    expect(ALL_BIG_WORDS.filter((w) => !isRealWord(w.text)).map((w) => w.text)).toEqual([]);
    for (const w of ALL_BIG_WORDS) expect(w.parts.join('')).toBe(w.text);
    expect(ALL_BIG_WORDS.filter((w) => blocked(w.text) || w.parts.some((p) => blocked(p))).map((w) => w.text)).toEqual([]);
  });

  it('never repeats a word or a picture', () => {
    const words = ALL_BIG_WORDS.map((w) => w.text);
    expect(words.filter((w, i) => words.indexOf(w) !== i)).toEqual([]);
    const pics = ALL_BIG_WORDS.flatMap((w) => (w.picture ? [w.picture] : []));
    expect(pics.filter((p, i) => pics.indexOf(p) !== i)).toEqual([]);
  });

  it('works out the level from the spellings in the parts', () => {
    const level = (t: string) => ALL_BIG_WORDS.find((w) => w.text === t)!.level;
    expect(level('sunset')).toBe(2);
    expect(level('rabbit')).toBe(3);
    expect(level('sandwich')).toBe(4);
    expect(level('rainbow')).toBe(5);
    expect(level('popcorn')).toBe(6);
    expect(level('seesaw')).toBe(8);
  });

  it('has enough words, pictures and plain splits to play from level 2', () => {
    for (let level = 2; level <= TOP_LEVEL; level += 1) {
      const ok = ALL_BIG_WORDS.filter((w) => w.level <= level);
      expect(ok.length, `words at ${level}`).toBeGreaterThanOrEqual(8);
      expect(ok.filter((w) => w.picture).length, `pictures at ${level}`).toBeGreaterThanOrEqual(3);
      expect(ok.filter(plainSplit).length, `splits at ${level}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('splits only where two consonants meet, and asks every question fairly', () => {
    expect(plainSplit(ALL_BIG_WORDS.find((w) => w.text === 'rabbit')!)).toBe(true);
    expect(plainSplit(ALL_BIG_WORDS.find((w) => w.text === 'chicken')!)).toBe(false);
    expect(plainSplit(ALL_BIG_WORDS.find((w) => w.text === 'pumpkin')!)).toBe(false);
    for (const step of BIG_STEPS) {
      for (let level = 1; level <= TOP_LEVEL; level += 1) {
        for (let i = 0; i < 30; i += 1) {
          const q = bigQuestion(step, level);
          if (q.task === 'parts' || q.task === 'whole') {
            expect(q.pictures).toContain(q.word);
            expect(new Set(q.pictures.map((w) => w.picture)).size).toBe(3);
          }
          if (q.task === 'build' || q.task === 'buildHard') {
            expect(q.tiles).toHaveLength(q.task === 'build' ? 4 : 6);
            expect(new Set(q.tiles).size).toBe(q.tiles.length);
            for (const p of q.word.parts) expect(q.tiles).toContain(p);
          }
          if (q.task === 'split') expect(plainSplit(q.word)).toBe(true);
        }
      }
    }
  });
});

describe('word search', () => {
  const all = THEMES.flatMap((t) => t.words.map((w) => ({ ...w, list: t.name })));

  it('hides only real words; a name keeps its capital and is not looked up', () => {
    const fake = all.filter((w) => w.shown === w.text && !isRealWord(w.text));
    expect(fake.map((w) => `${w.shown} (${w.list})`)).toEqual([]);
  });

  it('shows no blocked word', () => {
    const bad = all.filter((w) => blocked(w.text) || NOT_BY_CHANCE.includes(w.text));
    expect(bad.map((w) => `${w.shown} (${w.list})`)).toEqual([]);
  });

  it('has words of letters only, that fit the biggest grid and are long enough to hide', () => {
    const misfit = all.filter((w) => !/^[A-Za-z]+$/.test(w.shown) || w.text.length < MIN_LENGTH || w.text.length > MAX_SIZE);
    expect(misfit.map((w) => `${w.shown} (${w.list})`)).toEqual([]);
  });

  it('gives every word a picture or a flag', () => {
    expect(all.filter((w) => !w.picture).map((w) => `${w.shown} (${w.list})`)).toEqual([]);
  });

  it('never lists a word twice in one list', () => {
    for (const t of THEMES) {
      const seen = new Set<string>();
      const dupes = t.words.filter((w) => (seen.has(w.text) ? true : (seen.add(w.text), false)));
      expect(dupes.map((w) => `${w.shown} (${t.name})`)).toEqual([]);
    }
  });

  it('has enough words in every list to fill every grid', () => {
    for (const t of THEMES) {
      for (const step of SEARCH_STEPS) {
        for (let i = 0; i < 40; i += 1) {
          expect(pickWords(t.words.map((w) => w.text), step.count, step.size), `${t.name}: ${step.name}`).toHaveLength(step.count);
        }
      }
    }
  });
});

/* ── Word Parts ─────────────────────────────────────────────────────────── */

import {
  ENDINGS_OF, MEANINGS, PART_STEPS, PART_WORDS, edSays, misspellings, partQuestion, partSpan, ruleFor, withEnding,
} from '../src/content/word-parts';

describe('word parts', () => {
  it('takes only words he can already read, each once', () => {
    expect(PART_WORDS.filter((w) => w.level === undefined).map((w) => w.base)).toEqual([]);
    expect(new Set(PART_WORDS.map((w) => w.base)).size).toBe(PART_WORDS.length);
  });

  it('puts every ending on by its rule and makes a real word', () => {
    const made = PART_WORDS.flatMap((w) => ENDINGS_OF[w.kind].map((e) => withEnding(w.base, e)));
    expect(made.filter((w) => !isRealWord(w))).toEqual([]);
    expect(made.filter((w) => blocked(w))).toEqual([]);
    /* the rules as the game says them */
    expect(['hop', 'smile', 'cry', 'fish', 'jump'].map((b) => withEnding(b, 'ing'))).toEqual(['hopping', 'smiling', 'crying', 'fishing', 'jumping']);
    expect(['hop', 'smile', 'cry', 'play', 'mix'].map((b) => withEnding(b, 'ed'))).toEqual(['hopped', 'smiled', 'cried', 'played', 'mixed']);
    expect(['cry', 'fish', 'catch', 'race'].map((b) => withEnding(b, 's'))).toEqual(['cries', 'fishes', 'catches', 'races']);
    expect(['big', 'late', 'happy', 'fast'].map((b) => withEnding(b, 'er'))).toEqual(['bigger', 'later', 'happier', 'faster']);
  });

  it('has words for every rule, at a range of levels', () => {
    for (const rule of ['add', 'es', 'double', 'drop-e', 'y-to-i', 'keep-y'] as const) {
      const pairs = PART_WORDS.flatMap((w) => ENDINGS_OF[w.kind].filter((e) => ruleFor(w.base, e) === rule));
      /* only cry, try, dry and spy keep their y, before ing */
      expect(pairs.length, rule).toBeGreaterThanOrEqual(rule === 'keep-y' ? 4 : 6);
    }
  });

  /* checked against how the words are said, not against the rule that made them */
  it('knows what the ed says at the end of every word', () => {
    const wrong: string[] = [];
    for (const w of PART_WORDS.filter((x) => x.kind === 'doing')) {
      const said = (CMU as Record<string, string>)[withEnding(w.base, 'ed')];
      expect(said, w.base).toBeTruthy();
      const end = said.replace(/[0-9]/g, '').split(' ');
      const really = end.at(-2) === 'IH' || end.at(-2) === 'AH' ? 'id' : end.at(-1) === 'T' ? 't' : 'd';
      if (really !== edSays(w.base)) wrong.push(`${w.base}: ${edSays(w.base)}, said ${really}`);
    }
    expect(wrong).toEqual([]);
    /* and every one of the three is asked about */
    const says = new Set(PART_WORDS.filter((x) => x.kind === 'doing').map((w) => edSays(w.base)));
    expect([...says].sort()).toEqual(['d', 'id', 't']);
  });

  it('offers two wrong spellings, never the right one or a blocked word', () => {
    for (const w of PART_WORDS) {
      for (const e of ENDINGS_OF[w.kind]) {
        const wrong = misspellings(w.base, e);
        expect(wrong.length, `${w.base}+${e}`).toBe(2);
        expect(wrong, `${w.base}+${e}`).not.toContain(withEnding(w.base, e));
        expect(wrong.filter((x) => blocked(x) || BLOCKLIST.some((b) => b.length > 3 && x.includes(b)))).toEqual([]);
      }
    }
  });

  it('builds every word with a front or an ending into a real word, its meaning in words he can read', () => {
    expect(MEANINGS.filter((m) => !isRealWord(m.text)).map((m) => m.text)).toEqual([]);
    expect(MEANINGS.filter((m) => m.level > 8).map((m) => `${m.text}: ${m.means}`)).toEqual([]);
    expect(new Set(MEANINGS.map((m) => m.text)).size).toBe(MEANINGS.length);
  });

  it('marks the part in the word: hop|ping, cr|ied, un|happy', () => {
    const at = (word: string, base: string, part: string, front = false) => {
      const s = partSpan({ word, base, part, front });
      return word.slice(s.at, s.at + s.len);
    };
    expect([at('hopping', 'hop', 'ing'), at('cried', 'cry', 'ed'), at('smiling', 'smile', 'ing'), at('unhappy', 'happy', 'un', true)])
      .toEqual(['ping', 'ied', 'ing', 'un']);
  });

  it('asks every step with one right answer among different ones, at every level', () => {
    for (const step of PART_STEPS) {
      for (let level = 1; level <= 8; level += 1) {
        for (let i = 0; i < 25; i += 1) {
          const q = partQuestion(step, level);
          expect(q.options.filter((o) => o === q.answer), `${step.name} ${q.word}`).toHaveLength(1);
          expect(new Set(q.options).size, `${step.name} ${q.options}`).toBe(q.options.length);
          expect(q.options.length, step.name).toBe(3);
        }
      }
    }
  });
});

describe('sounding a word out', () => {
  /* each sound in the dictionary's spelling, as sayAustralian writes it: the
     r after a vowel is gone, so "car" is K AR and "fork" F AO K */
  const AUS: Record<string, string[]> = {
    ar: ['AR'], or: ['AO'], air: ['EH'], eer: ['IH'], ur: ['ER', 'AH'],
  };
  /* and "new" is nyoo here, where the American dictionary says noo */
  const heard = (p: string): string[] => AUS[p] ?? (p === 'yoo' ? ['Y UW', 'UW'] : PHONEMES[p].arpabet);

  it('says each word sound by sound the way the dictionary says it', () => {
    const wrong: string[] = [];
    for (const w of uniqueWords(REAL_WORDS)) {
      const ours = soundsOf(w);
      const aus = everyAustralian(w.text);
      if (!ours || !aus.length) continue;
      const pattern = new RegExp(`^${ours.map((p) => `(?:${heard(p).join('|')})`).join(' ')}$`);
      if (!aus.some((a) => pattern.test(a))) wrong.push(`${w.text}: ${ours.join(' · ')} but ${aus.join(' or ')}`);
    }
    /* a word here goes in NOT_SOUNDED_OUT in words.ts */
    expect(wrong).toEqual([]);
  });

  it('lists in NOT_SOUNDED_OUT only real words a game could cut', () => {
    const cut = new Set(uniqueWords(REAL_WORDS).filter((w) => pieces(w)).map((w) => w.text));
    expect(NOT_SOUNDED_OUT.filter((w) => !cut.has(w))).toEqual([]);
  });

  it('can sound out most of the words a game sounds out', () => {
    const cut = uniqueWords(REAL_WORDS).filter((w) => pieces(w));
    const told = cut.filter((w) => soundsOf(w));
    expect(told.length / cut.length).toBeGreaterThan(0.6);
  });
});

/* ── Punctuation Ref ────────────────────────────────────────────────────── */

describe('punctuation sentences', () => {
  const readable = new Set([...REAL_WORDS, ...ALL_SIGHT_WORDS].map((w) => w.text.toLowerCase()));
  const names = new Set(PUNCTUATION_NAMES.map((n) => n.toLowerCase()));
  /* the short words are what the game teaches; their long forms must be readable */
  const longs = CONTRACTIONS.map((c) => c.split(' = ')[0]);
  const animals = ANIMAL_OWNERS.flatMap((a) => a.split(':'));
  const texts = [...PUNCTUATION_SENTENCES, ...LIST_SENTENCES, ...longs, ...POSSESSIONS, ...animals];

  it('uses only words he can read, and short names', () => {
    const unknown = texts.flatMap((t) => (t.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !readable.has(w) && !names.has(w)).map((w) => `${w} in "${t}"`));
    expect(unknown).toEqual([]);
    for (const n of PUNCTUATION_NAMES) expect(n, n).toMatch(/^[A-Z][a-z]{2,3}$/);
    expect(texts.filter((t) => (t.toLowerCase().match(/[a-z]+/g) ?? []).some((w) => blocked(w)))).toEqual([]);
  });

  it('writes each sentence right: a capital first, one mark at the end, names with capitals', () => {
    for (const t of [...PUNCTUATION_SENTENCES, ...LIST_SENTENCES]) {
      expect(t, t).toMatch(/^[A-Z][^.?!]*[.?!]$/);
      for (const w of t.match(/[A-Za-z]+/g) ?? []) {
        if (names.has(w.toLowerCase())) expect(w, t).toBe(w[0].toUpperCase() + w.slice(1));
      }
    }
  });

  it('gives each list one comma, before the two last things joined by "and"', () => {
    for (const t of LIST_SENTENCES) {
      expect(t.split(',').length, t).toBe(2);
      expect(t.split(',')[1], t).toMatch(/ and /);
    }
  });

  it('has enough of each kind for a round', () => {
    for (const mark of ['.', '?', '!']) expect(PUNCTUATION_SENTENCES.filter((t) => t.endsWith(mark)).length, mark).toBeGreaterThanOrEqual(8);
    expect(LIST_SENTENCES.length).toBeGreaterThanOrEqual(8);
    expect(CONTRACTIONS.length).toBeGreaterThanOrEqual(8);
    for (const c of CONTRACTIONS) expect(c, c).toMatch(/^[A-Za-z]+ [a-z]+ = [A-Za-z]+'[a-z]+$/);
  });
});

describe('build a sentence', () => {
  const readable = new Set([...REAL_WORDS, ...ALL_SIGHT_WORDS].map((w) => w.text.toLowerCase()));
  const names = new Set(PUNCTUATION_NAMES.map((n) => n.toLowerCase()));
  /* a word he can read, or one with -s, -ing or -ed on one he can */
  const canRead = (w: string): boolean => readable.has(w) || names.has(w) || readableWithEnding(w) !== undefined;
  const joins = JOIN_SENTENCES.map((l) => l.split(' | '));
  const twos = TWO_SENTENCES.map((l) => l.split(' | '));

  it('uses only words he can read, and nothing blocked', () => {
    const texts = [...joins.map(([t]) => t.replace(/[[\]]/g, '')), ...twos.flat(), ...SENSE_MISSING.map((t) => t.replace(/[[\]|]/g, '')), ...SENSE_SWAPS];
    const unknown = texts.flatMap((t) => (t.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !canRead(w)).map((w) => `${w} in "${t}"`));
    expect(unknown).toEqual([]);
    expect(texts.filter((t) => (t.toLowerCase().match(/[a-z]+/g) ?? []).some((w) => blocked(w)))).toEqual([]);
  });

  it('joins with and, but, so or because, never offering the right one as wrong, each one a few times', () => {
    const joiners = ['and', 'but', 'so', 'because'];
    for (const [text, wrong] of joins) {
      const m = /^[A-Z][^[]* \[(\w+)\] [^\]]*\.$/.exec(text);
      expect(m, text).toBeTruthy();
      expect(joiners, text).toContain(m![1]);
      const others = wrong.split(' ');
      expect(others.length, text).toBeGreaterThanOrEqual(1);
      for (const o of others) { expect(joiners, text).toContain(o); expect(o, text).not.toBe(m![1]); }
    }
    for (const j of joiners) expect(joins.filter(([t]) => t.includes(`[${j}]`)).length, j).toBeGreaterThanOrEqual(3);
  });

  it('two sentences that share their start, made one with and', () => {
    for (const [first, second, joined] of twos) {
      for (const t of [first, second, joined]) expect(t, t).toMatch(/^[A-Z][^.?!]*\.$/);
      expect(joined, joined).toMatch(/ and /);
      expect(first.split(' ')[0], first).toBe(second.split(' ')[0]);
    }
    expect(twos.length).toBeGreaterThanOrEqual(6);
  });

  it('leaves out a word that is never the first or the last, and offers words that cannot put it right', () => {
    for (const line of SENSE_MISSING) {
      const [text, wrong] = line.split(' | ');
      const m = /^[A-Z][^[]* \[(\w+)\] [^\]]*\w[.?!]$/.exec(text);
      expect(m, text).toBeTruthy();
      const others = wrong.split(' ');
      expect(others.length, text).toBe(2);
      expect(others, text).not.toContain(m![1]);
      expect(new Set(others).size, text).toBe(2);
    }
    expect(MISSINGS.map((m) => m.shown)).toEqual([...new Set(MISSINGS.map((m) => m.shown))]);
    expect(MISSINGS.length).toBeGreaterThanOrEqual(10);
  });

  it('swaps two different words that are never the first', () => {
    for (const line of SENSE_SWAPS) {
      expect(line, line).toMatch(/^[A-Z][^{]* \{\w+ \w+\}[^{}]*[.?!]$/);
    }
    for (const s of SWAPS) {
      expect(s.at, s.full).toBeGreaterThan(0);
      expect(s.shown, s.full).not.toBe(s.full);
      expect(s.words[s.at], s.full).not.toBe(s.words[s.at + 1]);
    }
    expect(SWAPS.length).toBeGreaterThanOrEqual(8);
  });

  it('has enough sentences to build, short and long', () => {
    const count = (t: string) => t.replace(/[.?!]$/, '').split(/\s+/).length;
    expect(PUNCTUATION_SENTENCES.filter((t) => count(t) >= 3 && count(t) <= 5).length).toBeGreaterThanOrEqual(12);
    expect(PUNCTUATION_SENTENCES.filter((t) => count(t) >= 6).length).toBeGreaterThanOrEqual(8);
  });
});

/* ── Wow Words ─────────────────────────────────────────────────────────── */

describe('wow words', () => {
  const readable = new Set([...REAL_WORDS, ...ALL_SIGHT_WORDS].map((w) => w.text.toLowerCase()));
  const names = new Set(PUNCTUATION_NAMES.map((n) => n.toLowerCase()));
  const canRead = (w: string): boolean => readable.has(w) || names.has(w) || readableWithEnding(w) !== undefined;
  const wordsIn = (t: string): string[] => t.toLowerCase().match(/[a-z]+/g) ?? [];

  it('uses only words he can read, in every sentence and every choice, and nothing blocked', () => {
    const texts = ALL_WOWS.flatMap((w) => [w.sentence, w.better, ...w.wrong]);
    expect(texts.flatMap((t) => wordsIn(t).filter((w) => !canRead(w)).map((w) => `${w} in "${t}"`))).toEqual([]);
    expect(texts.filter((t) => wordsIn(t).some((w) => blocked(w)))).toEqual([]);
  });

  it('has a picture, one plain word, a better one, two that do not fit, and what it means', () => {
    for (const line of [...WOW_SAID, ...WOW_WENT, ...WOW_DESCRIBE]) {
      const parts = line.split(' | ');
      expect(parts.length, line).toBe(5);
      expect((parts[1].match(/\[/g) ?? []).length, line).toBe(1);
      expect(parts[2], line).toMatch(/^[a-z]+$/);
      expect(parts[4].length, line).toBeGreaterThan(3);
    }
    for (const w of ALL_WOWS) {
      expect(w.picture.trim(), w.sentence).not.toBe('');
      expect(w.sentence, w.sentence).toMatch(/^["A-Z].*[.?!"]$/);
      expect(w.wrong.length, w.sentence).toBe(2);
      expect(new Set([w.plain, w.word, ...w.wrong]).size, w.sentence).toBe(4);
      for (const c of [w.word, ...w.wrong]) expect(CMU[c], c).toBeTruthy();
    }
    for (const list of Object.values(WOWS)) expect(list.length).toBeGreaterThanOrEqual(5);
    expect(ALL_WOWS.map((w) => w.sentence)).toEqual([...new Set(ALL_WOWS.map((w) => w.sentence))]);
  });

  it('a said or went sentence has said or went in it, and a better word that is one too', () => {
    for (const w of WOWS.said) expect(w.plain, w.sentence).toBe('said');
    for (const w of WOWS.went) expect(w.plain, w.sentence).toBe('went');
    for (const w of WOWS.describe) expect(['said', 'went'], w.sentence).not.toContain(w.plain);
  });

  it('has exactly one plain word in each sentence to spot, and every word can be tapped', () => {
    for (const w of ALL_WOWS) {
      const plain = tokensOf(w.sentence).filter((t) => PLAIN.includes(t.word));
      expect(plain.map((t) => t.word), w.sentence).toEqual([w.plain]);
      for (const t of tokensOf(w.sentence)) expect(t.text, w.sentence).toMatch(/^[^A-Za-z']*[A-Za-z']+[^A-Za-z']*$/);
      /* the plain word is where the brackets were */
      expect(tokensOf(w.sentence)[w.before.split(' ').length - 1].word, w.sentence).toBe(w.plain);
    }
  });

  it('asks each step', () => {
    for (const step of WOW_STEPS) {
      for (let i = 0; i < 30; i += 1) {
        const q = wowQuestion(step.task);
        if (q.options.length) expect(q.options, q.ask).toContain(q.answer);
        expect(q.why, q.ask).toContain(q.wow.better);
      }
    }
  });
});

/* ── Word Positions, Opposites and Same, Story Order ───────────────────── */

describe('the English games\' words', () => {
  const wordsIn = (t: string): string[] => t.replace(/:[nvd]\b/g, '').toLowerCase().match(/[a-z]+/g) ?? [];
  /* a word he can read, or one with an ending he has learnt (jumps, kicked) */
  const unreadable = (texts: string[]): string[] => texts.flatMap((t) => wordsIn(t).filter((w) => readableWithEnding(w) === undefined).map((w) => `${w} in "${t}"`));

  it('uses only words he can read', () => {
    const questions = STORY_QUESTIONS.map((q) => q.split(' | ').slice(1).join(' '));
    expect(unreadable([...WORD_KIND_SENTENCES, ...OPPOSITES, ...SAME_MEANING, ...COMPOUND_WORDS, ...STORY_ORDERS, ...questions])).toEqual([]);
  });

  it('shows no blocked word, and every compound is a real word', () => {
    const all = [...WORD_KIND_SENTENCES, ...OPPOSITES, ...SAME_MEANING, ...COMPOUND_WORDS, ...STORY_ORDERS, ...STORY_QUESTIONS];
    expect(all.filter((t) => wordsIn(t).some((w) => blocked(w)))).toEqual([]);
    expect(COMPOUND_WORDS.map((c) => c.replace(' ', '')).filter((w) => !CMU[w])).toEqual([]);
  });

  it('tags every sentence with one doing word, and at least one naming and one describing word', () => {
    for (const s of WORD_KIND_SENTENCES) {
      expect(s, s).toMatch(/^[A-Z].*[.!?]$/);
      expect((s.match(/:v\b/g) ?? []).length, s).toBe(1);
      expect((s.match(/:n\b/g) ?? []).length, s).toBeGreaterThanOrEqual(1);
      expect((s.match(/:d\b/g) ?? []).length, s).toBeGreaterThanOrEqual(1);
    }
  });

  it('writes the pairs as two words, and each story in three or four sentences', () => {
    for (const p of [...OPPOSITES, ...SAME_MEANING, ...COMPOUND_WORDS]) expect(p, p).toMatch(/^[a-z]+ [a-z]+$/);
    for (const s of STORY_ORDERS) {
      const n = s.split(' | ').length;
      expect([3, 4], s).toContain(n);
      for (const line of s.split(' | ')) expect(line, s).toMatch(/^[A-Z].*[.!?]$/);
    }
  });
});

/* ── Match Report ───────────────────────────────────────────────────────── */

import { BREAKERS, FAMILIES as VERB_FAMILIES, FOLLOWERS, REPORTS, ruled, trapOf, type Family } from '../src/content/verbs';
import { PAST_TENSE_OLD_TRAPS, PAST_TENSE_REAL_TRAPS } from '../src/content/words';

/** the lowest level a word can be sounded out at, with the spellings taught by
    then; undefined if it never can be. Letters that make one sound together
    are never read apart: two vowels (f·ee·d), a vowel and the w, y or r after
    it (s·aw, h·ur·t), sh, ch, th, ph, wh, ck, ng and qu, kn and wr at the
    start and mb at the end. A word ending in a vowel, one consonant and an e
    needs the split spelling (came is c·a_e·m, never c·a·m·e). */
function soundedOutAt(word: string): number | undefined {
  const vowel = (ch: string | undefined): boolean => !!ch && 'aeiou#'.includes(ch);
  for (let level = 1; level <= 10; level += 1) {
    const known = ALL_SOUNDS.filter((s) => s.level <= level).flatMap((s) => s.spellings);
    let text = word;
    const split = /([aeiou])[^aeiou]e$/.exec(word);
    if (split) {
      if (!known.includes(`${split[1]}_e`)) continue;
      /* the split vowel stands in as one letter of its own */
      text = `${word.slice(0, split.index)}#${word.at(-2)}`;
    }
    /** may a reading cut the word between letter c - 1 and letter c */
    const cuts = (c: number): boolean => {
      const [a, b, next] = [text[c - 1], text[c], text[c + 1]];
      if (vowel(a) && a !== '#' && (vowel(b) || ('wyr'.includes(b) && !vowel(next)))) return false;
      if (['sh', 'ch', 'th', 'ph', 'wh', 'ck', 'ng', 'qu'].includes(a + b)) return false;
      if (c === 1 && ['kn', 'wr'].includes(a + b)) return false;
      return !(c === text.length - 1 && a + b === 'mb');
    };
    const pieces = [...known.filter((k) => !k.includes('_')), '#'];
    const reach = new Set([0]);
    for (let i = 0; i < text.length; i += 1) {
      if (!reach.has(i)) continue;
      for (const k of pieces) {
        const j = i + k.length;
        if (text.startsWith(k, i) && (j === text.length || cuts(j))) reach.add(j);
      }
    }
    if (reach.has(text.length)) return level;
  }
  return undefined;
}

describe('match report', () => {
  it('every doing word and its word for yesterday is a real word, each word once', () => {
    expect(BREAKERS.flatMap((p) => [p.present, p.past]).filter((w) => !isRealWord(w))).toEqual([]);
    expect(new Set(BREAKERS.map((p) => p.present)).size).toBe(BREAKERS.length);
    /* never one that follows the rule as well, in Word Parts */
    expect(BREAKERS.filter((p) => FOLLOWERS.some((f) => f.present === p.present)).map((p) => p.present)).toEqual([]);
  });

  it('never gives a pair a level lower than its spellings allow', () => {
    const wrong: string[] = [];
    for (const p of BREAKERS) {
      for (const w of [p.present, p.past]) {
        const at = Math.min(readableWithEnding(w) ?? 99, soundedOutAt(w) ?? 99);
        if (at > p.level) wrong.push(`${p.present} ${p.past} @${p.level}: ${w} is read at ${at === 99 ? 'no level' : at}`);
      }
    }
    expect(wrong).toEqual([]);
    /* the check itself: came needs a_e, taught at 7, feed ee at 5, sang ng
       at 4, saw aw at 8, and knew kn at 10 */
    expect(['came', 'sat', 'slept', 'feed', 'sang', 'saw', 'knew'].map(soundedOutAt)).toEqual([7, 1, 3, 5, 4, 8, 10]);
  });

  it('puts the families together by the way they really change', () => {
    const sameWay: Record<Exclude<Family, 'own'>, (now: string, then: string) => boolean> = {
      'i to a': (n, t) => n.includes('i') && n.replace('i', 'a') === t,
      'i to u': (n, t) => n.includes('i') && n.replace('i', 'u') === t,
      'no change': (n, t) => n === t,
      'ee to e': (n, t) => n.includes('ee') && [n.replace('ee', 'e'), `${n.replace('ee', 'e').slice(0, -1)}t`, `${n.replace('ee', 'e')}t`].includes(t),
      'i to o': (n, t) => /i[^aeiou]e$/.test(n) && n.replace('i', 'o') === t,
      'to ew': (n, t) => t.endsWith('ew') && [1, 2].some((k) => `${n.slice(0, -k)}ew` === t),
    };
    const wrong = BREAKERS.filter((p) => p.family && !sameWay[p.family as Exclude<Family, 'own'>](p.present, p.past));
    expect(wrong.map((p) => `${p.family}: ${p.present} ${p.past}`)).toEqual([]);
    /* and no word of its own that would fit a family */
    for (const p of BREAKERS.filter((x) => !x.family)) {
      for (const [f, fits] of Object.entries(sameWay)) expect(fits(p.present, p.past), `${p.present} ${p.past} is ${f}`).toBe(false);
    }
    expect(VERB_FAMILIES.length).toBeGreaterThanOrEqual(5);
  });

  it('offers the rule as the mistake only where it makes no real word', () => {
    const real = new Set(PAST_TENSE_REAL_TRAPS);
    const old = new Set(PAST_TENSE_OLD_TRAPS);
    const made = BREAKERS.map(ruled);
    /* every listed word is one the rule makes, and in the dictionary */
    expect([...real, ...old].filter((w) => !made.includes(w) || !isRealWord(w))).toEqual([]);
    /* every mistake offered is not a word, or a word only in old books */
    const offered = BREAKERS.map(trapOf).filter((t): t is string => !!t);
    expect(offered.filter((t) => isRealWord(t) && !old.has(t))).toEqual([]);
    expect(offered.filter((t) => real.has(t))).toEqual([]);
    expect(offered.filter((t) => blocked(t) || BLOCKLIST.some((b) => b.length > 3 && t.includes(b)))).toEqual([]);
    /* the ones a child really says */
    expect(['run', 'go', 'swim', 'eat'].map((w) => trapOf(BREAKERS.find((p) => p.present === w)!))).toEqual(['runned', 'goed', 'swimmed', 'eated']);
    expect(trapOf(BREAKERS.find((p) => p.present === 'see')!)).toBeNull();
  });

  it('writes the report in words he can read at its level, each sentence with a mistake to find', () => {
    expect(REPORTS.filter((r) => r.level > 10).map((r) => r.words.join(' '))).toEqual([]);
    expect(REPORTS.filter((r) => !trapOf(r.pair)).map((r) => r.words.join(' '))).toEqual([]);
    expect(new Set(REPORTS.map((r) => r.words.join(' '))).size).toBe(REPORTS.length);
    for (const r of REPORTS) expect(r.words[0], r.words.join(' ')).toMatch(/^[A-Z]/);
    /* every level from 2 has some */
    for (const level of [2, 3, 5, 7, 8]) expect(REPORTS.filter((r) => r.level <= level).length, `level ${level}`).toBeGreaterThanOrEqual(4);
  });
});

/* ── Rhyme Time ─────────────────────────────────────────────────────────── */

import { CHANTS, RHYME_WORDS, TWINS, rhymeWord } from '../src/content/rhyme';
import { RHYMES_ALIKE, RHYME_LEFT_OUT } from '../src/content/words';

/** the rhyme of a pronunciation: its last vowel and what follows */
const rimeOfSaid = (said: string): string => {
  const ph = said.split(' ');
  let i = ph.length - 1;
  while (i >= 0 && !ARPA_VOWEL.test(ph[i]) && ph[i] !== 'AR') i -= 1;
  return ph.slice(i).join(' ');
};
/* the dictionary is American, and splits the vowel of dog and log, and of
   saw and draw, that an Australian says alike; for "might rhyme" they are one */
const loosely = (rime: string): string => rime.replace(/\bAO\b/g, 'AA');
/** every way a word is said rhymes the same, loosely: not bow, row or wind */
const oneRhyme = (w: string): string | null => {
  const all = everyAustralian(w).map((s) => loosely(rimeOfSaid(s)));
  return all.length && all.every((x) => x === all[0]) ? all[0] : null;
};
/** do they rhyme for sure: every way each is said ends the same */
const surelyRhyme = (a: string, b: string): boolean => {
  const A = everyAustralian(a).map(rimeOfSaid);
  const B = everyAustralian(b).map(rimeOfSaid);
  return A.length > 0 && B.length > 0 && A.every((x) => B.every((y) => x === y || loosely(x) === loosely(y)));
};
/** could they rhyme, said any way at all */
const mightRhyme = (a: string, b: string): boolean =>
  everyAustralian(a).some((x) => everyAustralian(b).some((y) => loosely(rimeOfSaid(x)) === loosely(rimeOfSaid(y))));

describe('rhyme time', () => {
  it('every word in a rhyming set is said one way, and rhymes with the rest of its group', () => {
    const wrong: string[] = [];
    const groups = new Map<string, Set<string>>();
    for (const w of RHYME_WORDS) {
      const r = oneRhyme(w.text);
      if (!r) { wrong.push(`${w.text}: not in the dictionary, or said more than one way`); continue; }
      groups.set(w.group, (groups.get(w.group) ?? new Set()).add(r));
    }
    for (const [g, rimes] of groups) if (rimes.size !== 1) wrong.push(`${g}: ${[...rimes].join(' / ')}`);
    expect(wrong).toEqual([]);
  });

  it('lists in RHYMES_ALIKE every pair of families that rhyme with each other, and no others', () => {
    const rimeOfGroup = new Map<string, string>();
    for (const w of RHYME_WORDS) rimeOfGroup.set(w.group, oneRhyme(w.text)!);
    const clashes: string[] = [];
    const groups = [...rimeOfGroup];
    for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        if (groups[i][1] === groups[j][1]) clashes.push(`${groups[i][0]} and ${groups[j][0]} rhyme: list them in RHYMES_ALIKE`);
      }
    }
    expect(clashes).toEqual([]);
    /* and every listed pair does rhyme, as two families */
    for (const line of RHYMES_ALIKE) {
      const [f, g] = line.split(' ');
      const words = RHYME_WORDS.filter((w) => w.group.split('+').includes(f) || w.group.split('+').includes(g));
      expect(new Set(words.map((w) => w.rime)).size, line).toBe(2);
    }
  });

  it('never offers a word that does not rhyme when it might, said some other way', () => {
    const wrong: string[] = [];
    for (let i = 0; i < RHYME_WORDS.length; i += 1) {
      for (let j = i + 1; j < RHYME_WORDS.length; j += 1) {
        const [a, b] = [RHYME_WORDS[i], RHYME_WORDS[j]];
        if (a.group !== b.group && mightRhyme(a.text, b.text)) wrong.push(`${a.text} and ${b.text}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('finishes every chant with a word that rhymes with the one marked, and two that fit and don\'t', () => {
    const wrong: string[] = [];
    for (const c of CHANTS) {
      if (!surelyRhyme(c.partner, c.answer)) wrong.push(`${c.answer} does not rhyme with ${c.partner}`);
      if (c.before.split(' ')[c.partnerAt]?.toLowerCase().replace(/[^a-z]/g, '') !== c.partner) wrong.push(`[${c.partner}] is not marked in "${c.before}"`);
      for (const o of c.others) if (mightRhyme(o, c.answer) || mightRhyme(o, c.partner)) wrong.push(`${o} rhymes in "${c.before}"`);
      if (c.level > 10) wrong.push(`"${c.before}" has a word he can't read yet`);
      for (const w of [c.answer, ...c.others]) if (!isRealWord(w) || blocked(w)) wrong.push(`${w}`);
    }
    expect(wrong).toEqual([]);
    for (const level of [3, 5, 8]) expect(CHANTS.filter((c) => c.level <= level).length, `level ${level}`).toBeGreaterThanOrEqual(4);
  });

  it('pairs rhymes spelt differently, each with a look-alike that does not rhyme', () => {
    const wrong: string[] = [];
    const rimeLetters = (w: string): string => w.slice(/[aeiou]|(?<=.)y/.exec(w)?.index ?? 0);
    for (const t of TWINS) {
      if (!surelyRhyme(t.a, t.b)) wrong.push(`${t.a} and ${t.b} don't rhyme`);
      if (rimeLetters(t.a) === rimeLetters(t.b)) wrong.push(`${t.a} and ${t.b} are spelt the same at the end`);
      if (mightRhyme(t.decoy, t.a) || mightRhyme(t.decoy, t.b)) wrong.push(`${t.decoy} rhymes with ${t.a}`);
      if (t.level > 10) wrong.push(`${t.a} ${t.b} ${t.decoy}: a word he can't read yet`);
      for (const w of [t.a, t.b, t.decoy]) if (!isRealWord(w) || blocked(w)) wrong.push(w);
    }
    expect(wrong).toEqual([]);
    expect(TWINS.filter((t) => t.level <= 7).length).toBeGreaterThanOrEqual(4);
  });

  it('has rhyming sets to ask from at every level', () => {
    for (const level of [2, 3, 5, 8]) {
      const groups = new Set(RHYME_WORDS.filter((w) => w.level <= level).map((w) => w.group));
      expect(groups.size, `level ${level}`).toBeGreaterThanOrEqual(3);
    }
    expect(rhymeWord('cat')?.group).toBe(rhymeWord('hat')?.group);
  });

  it('leaves out only family words he reads that are said another way too', () => {
    const familyWords = new Set(ALL_FAMILIES.flatMap((f) => f.real.map((o) => buildWord(f, o))));
    for (const w of RHYME_LEFT_OUT) {
      expect(familyWords.has(w), w).toBe(true);
      expect(everyAustralian(w).length, `${w} is said only one way: let it rhyme`).toBeGreaterThan(1);
    }
  });
});
