/* Turns the hand-written content file into typed data the games can use.
 *
 * The one job that matters here: work out exactly which letters to underline,
 * and refuse to guess. A spelling that appears twice in a word with no
 * brackets to say which one is meant throws, and the content test turns that
 * into a failing build rather than a child seeing "in *the* bath". */

import {
  SOUNDS, FAMILIES, PHRASES, LEVELS, TOP_LEVEL, BLOCKLIST, SIGHT_WORDS, SOUNDS_ALIKE, COMMENTARY, STORIES, FLASH_PHRASES, PHONEMES,
  type SoundSpec, type PhonemeSpec, type FamilySpec, type Level, type Slot,
} from './words';
import { tonesFor, type Tones } from '../lib/colour';
import { ContentError, resolveSpans, unmark, type Span } from './spans';

export type { Level, Slot, SoundSpec, FamilySpec, PhonemeSpec };
export { LEVELS, TOP_LEVEL, BLOCKLIST, SOUNDS_ALIKE, PHONEMES };
export { ContentError, resolveSpans, unmark, type Span } from './spans';

export interface Sound extends SoundSpec {
  tones: Tones;
}

export interface Word {
  text: string;
  picture?: string;
  /** the level a child needs to decode this, not just to know its sound */
  level: Level;
  sound: string;
  spans: Span[];
  real: boolean;
}

/**
 * A word that cannot be sounded out, and the part of it that misbehaves.
 *
 * Deliberately not a Word: a Word carries the sound it practises, and a
 * tricky word practises no sound at all — the whole point is that the letters
 * lie. Forcing one into the other would mean inventing a sound for "said".
 */
export interface SightWord {
  text: string;
  /** the letters that do not say what they should — none for a word that is only early */
  spans: Span[];
  /** which set it was taught in, for the parent to choose between */
  set: string;
  /** the school level that teaches it; null for a word from outside the school list */
  level: Level | null;
}

export interface Phrase {
  text: string;
  slot: Slot;
  sound: string;
  level: Level;
  spans: Span[];
}

const LEVEL_RE = /^@(10|[1-9])$/;

function parseWordList(raw: string, sound: SoundSpec, real: boolean): Word[] {
  if (!raw.trim()) return [];
  return raw.split('|').map((chunk) => {
    const bits = chunk.trim().split(/\s+/).filter(Boolean);
    const marked = bits.shift();
    if (!marked) throw new ContentError(`${sound.id}: empty entry in word list`);
    let level: Level = sound.level;
    let picture: string | undefined;
    for (const bit of bits) {
      const m = LEVEL_RE.exec(bit);
      if (m) level = Number(m[1]) as Level;
      else picture = bit;
    }
    const { text, spans } = resolveSpans(marked, sound.spellings, `${sound.id} ${real ? 'words' : 'silly'}`);
    return { text, picture, level, sound: sound.id, spans, real };
  });
}

/* ── the loaded content ──────────────────────────────────────────────────── */

export const ALL_SOUNDS: Sound[] = SOUNDS.map((s) => ({
  ...s,
  tones: tonesFor(s.hue ?? 0),
}));

export const SOUND_BY_ID: ReadonlyMap<string, Sound> = new Map(ALL_SOUNDS.map((s) => [s.id, s]));

export function sound(id: string): Sound {
  const s = SOUND_BY_ID.get(id);
  if (!s) throw new ContentError(`no sound "${id}"`);
  return s;
}

/** the sounds a game may offer as a target */
export const PRACTICE_SOUNDS: Sound[] = ALL_SOUNDS.filter((s) => s.practice);

export const REAL_WORDS: Word[] = PRACTICE_SOUNDS.flatMap((s) => parseWordList(s.words ?? '', s, true));
export const SILLY_WORDS: Word[] = PRACTICE_SOUNDS.flatMap((s) => parseWordList(s.silly ?? '', s, false));

export const ALL_SIGHT_WORDS: SightWord[] = SIGHT_WORDS.flatMap(({ name, level, words }) =>
  words.split('|').map((chunk) => {
    const marked = chunk.trim();
    if (!marked) throw new ContentError(`${name}: empty entry in the tricky word list`);
    /* unmark, not resolveSpans: the brackets here mark the letters that lie,
       and there is no sound they are supposed to be spelling. No brackets is
       allowed — see the note above SIGHT_WORDS — and the content test checks
       such a word really is ahead of its level. */
    const { text, spans } = unmark(marked);
    return { text, spans, set: name, level };
  }),
);

/** the sets a parent can choose between, in the order they are taught */
export const SIGHT_SETS: string[] = SIGHT_WORDS.map((s) => s.name);

/**
 * Could a child reasonably read this word as having the sound?
 *
 * Used to keep a word out of a "not this sound" pile. Deliberately generous:
 * any word that merely contains one of the sound's spellings counts, even
 * where those letters say something else, because a wrong answer that a
 * careful reader could argue was right is a trap, not a test. "bed" is never
 * a dodge word when the sound is e. Split digraphs (a_e) match with one or two
 * consonants between their letters, so "shake" counts for a_e.
 *
 * Not for highlighting — that always uses the explicit positions.
 */
export function mightContain(text: string, target: Sound): boolean {
  const t = text.toLowerCase();
  return target.spellings.some((sp) => {
    if (!sp.includes('_')) return t.includes(sp);
    const [a, b] = sp.split('_');
    return new RegExp(`${a}[b-df-hj-np-tv-z]{1,2}${b}`).test(t);
  });
}

/**
 * Would a careful reader say this word belongs to the other sound too?
 *
 * For games that sort words between sounds (Sound Sort, Memory Match): a
 * word may only be offered if it fits exactly one of the choices. "which" is
 * a wh word with a ch in it, so it cannot go in a sh · ch · th · wh sort.
 *
 * Unlike mightContain, the word's own marked letters do not count. Where two
 * sounds share a spelling — th in them and thin, oo in moon and book — those
 * letters are the question itself and the ear decides; only a second, other
 * place in the word would make it a trap.
 */
export function fitsAnother(word: Word, other: Sound): boolean {
  if (other.id === word.sound) return false;
  const t = word.text.toLowerCase();
  const own = new Set(word.spans.map((sp) => `${sp.at}:${sp.len}`));
  const ownSound = SOUND_BY_ID.get(word.sound);
  return other.spellings.some((sp) => {
    if (sp.includes('_')) {
      /* a split spelling the word's own sound also uses is the same question */
      if (ownSound?.spellings.includes(sp)) return false;
      return mightContain(t, { ...other, spellings: [sp] });
    }
    for (let i = t.indexOf(sp); i >= 0; i = t.indexOf(sp, i + 1)) {
      if (!own.has(`${i}:${sp.length}`)) return true;
    }
    return false;
  });
}

/** one of each word: the same word is listed under every sound it practises
 *  (snap is an s, a, n and p word), and a round must not show it twice */
export function uniqueWords<T extends { text: string }>(words: readonly T[]): T[] {
  const seen = new Set<string>();
  return words.filter((w) => {
    const key = w.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const ALL_FAMILIES: FamilySpec[] = FAMILIES;

/** what a family build spells out: onset + rime, either way round */
export function buildWord(family: FamilySpec, part: string): string {
  return family.kind === 'rime' ? part + family.fixed : family.fixed + part;
}

/** where the practised sound sits in a built word */
export function familySpans(family: FamilySpec, part: string): Span[] {
  const word = buildWord(family, part);
  const s = sound(family.sound);
  try {
    return resolveSpans(word, s.spellings, `family ${family.id}`).spans;
  } catch {
    return [];
  }
}

export const ALL_PHRASES: Phrase[] = (Object.keys(PHRASES) as Slot[]).flatMap((slot) =>
  PHRASES[slot].split('|').map((chunk) => {
    const raw = chunk.trim();
    const m = /^(.*?)\s*~(\S+)(?:\s*@(10|[1-9]))?$/.exec(raw);
    if (!m) throw new ContentError(`phrase "${raw}" needs a ~sound tag`);
    const [, marked, soundId, lvl] = m;
    const s = sound(soundId);
    const { text, spans } = resolveSpans(marked, s.spellings, `phrase "${marked}"`);
    return { text, slot, sound: soundId, level: (lvl ? Number(lvl) : s.level) as Level, spans };
  }),
);

/* ── queries the games use ───────────────────────────────────────────────── */

export interface Filter {
  sounds?: readonly string[];
  levels?: readonly Level[];
}

const inLevels = (level: Level, levels?: readonly Level[]) => !levels || levels.length === 0 || levels.includes(level);
const inSounds = (id: string, sounds?: readonly string[]) => !sounds || sounds.length === 0 || sounds.includes(id);

export const realWords = (f: Filter = {}): Word[] =>
  REAL_WORDS.filter((w) => inSounds(w.sound, f.sounds) && inLevels(w.level, f.levels));

export const sillyWords = (f: Filter = {}): Word[] =>
  SILLY_WORDS.filter((w) => inSounds(w.sound, f.sounds) && inLevels(w.level, f.levels));

export const phrases = (f: Filter = {}): Phrase[] =>
  ALL_PHRASES.filter((p) => inSounds(p.sound, f.sounds) && inLevels(p.level, f.levels));

export const families = (f: Filter = {}): FamilySpec[] =>
  ALL_FAMILIES.filter((fam) => inSounds(fam.sound, f.sounds) && inLevels(fam.level, f.levels));

/* ── commentary ────────────────────────────────────────────────────────── */

export type Mood = 'excited' | 'asking' | 'calm';

export interface CommentaryLine {
  /** as written, with {us} and {them} still in it */
  text: string;
  /** the phrases, split where the content file puts a / */
  chunks: string[];
  level: Level;
  /** from the last mark: ! excited, ? asking, . calm */
  mood: Mood;
}

export const ALL_COMMENTARY: CommentaryLine[] = COMMENTARY.map((raw) => {
  const m = /^(.*\S)\s+@(10|[1-9])$/.exec(raw.trim());
  if (!m) throw new ContentError(`commentary: "${raw}" needs a level at the end, like @3`);
  const chunks = m[1].split('/').map((c) => c.trim()).filter(Boolean);
  const text = chunks.join(' ');
  const last = text.slice(-1);
  if (!'!?.'.includes(last)) throw new ContentError(`commentary: "${text}" must end with ! ? or .`);
  const mood: Mood = last === '!' ? 'excited' : last === '?' ? 'asking' : 'calm';
  return { text, chunks, level: Number(m[2]) as Level, mood };
});

/** a little story for Read and Point */
export interface Story {
  title: string;
  /** the whole story, as written */
  text: string;
  /** its sentences, for reading it aloud one at a time */
  sentences: string[];
  /** each sentence's phrases, split where the content file puts a /: the
      scoops, each read in one go */
  scoops: string[][];
  /** the highest level of any word in it */
  level: Level;
}

/* a sentence ends at . ! or ?, with any closing quote that goes with it */
const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?]["”]?)\s+/).filter(Boolean);

export const ALL_STORIES: Story[] = STORIES.map((raw) => {
  const m = /^(.*?)\s*\|\s*(.*\S)\s+@(10|[1-9])$/.exec(raw.trim());
  if (!m) throw new ContentError(`story: "${raw}" needs a title, a | and a level at the end, like @3`);
  const text = m[2].replace(/\s*\/\s*/g, ' ');
  const sentences = sentencesOf(text);
  const scoops = sentencesOf(m[2]).map((s) => s.split('/').map((c) => c.trim()).filter(Boolean));
  if (scoops.length !== sentences.length || scoops.some((c, i) => c.join(' ') !== sentences[i])) {
    throw new ContentError(`story: "${m[1]}" has a / at the end of a sentence; a sentence's end is a breath already`);
  }
  return { title: m[1], text, sentences, scoops, level: Number(m[3]) as Level };
});

/** a phrase for Flash Phrases: its words, and the highest level of any of them */
export interface FlashPhrase { text: string; level: Level }

export const ALL_FLASH_PHRASES: FlashPhrase[] = FLASH_PHRASES.map((raw) => {
  const m = /^([a-zA-Z ]*[a-zA-Z])\s+@(10|[1-9])$/.exec(raw.trim());
  if (!m) throw new ContentError(`flash phrase: "${raw}" needs only words and a level at the end, like @3`);
  return { text: m[1], level: Number(m[2]) as Level };
});

/* every word mapped to the words it sounds exactly like */
const TWINS = new Map<string, Set<string>>();
for (const line of SOUNDS_ALIKE) {
  const group = line.toLowerCase().split(/\s+/).filter(Boolean);
  for (const w of group) {
    const twins = TWINS.get(w) ?? new Set<string>();
    for (const other of group) if (other !== w) twins.add(other);
    TWINS.set(w, twins);
  }
}

/** would a child hearing one of these words have no way to tell it from the other? */
export const soundsAlike = (a: string, b: string): boolean =>
  TWINS.get(a.toLowerCase())?.has(b.toLowerCase()) ?? false;

/** words with a picture, for the games that show one */
export const picturable = (words: Word[]): Word[] => words.filter((w) => !!w.picture);
