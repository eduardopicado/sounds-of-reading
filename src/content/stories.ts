/* Read and Point: a story cut into the words he can tap, and the sight words
 * worth hunting for in it.
 *
 * The stories are in words.ts (STORIES), read at the level of their hardest
 * word. Here a story becomes a row of pieces, a word each with the marks
 * that stick to it, so the game can make every word a thing to tap and keep
 * "start." on one line, and each word knows the sentence it is in, for
 * reading the story aloud a sentence at a time, and the scoop it is in.
 *
 * A scoop is a phrase read in one go, drawn as a curve under it, the way his
 * teacher marks a book: "The ants sat / in a tin." Reading in scoops, not a
 * word at a time, is what makes reading sound like talking. A scoop never
 * ends on "a", "the" or "in": those go with the word after them. */

import { ALL_SIGHT_WORDS, ALL_STORIES, type SightWord, type Story } from './index';

export interface Piece {
  /** the word as written, "The"; or, for a piece with no word, its marks */
  text: string;
  /** the word in lower case, for matching; null for a piece with no word */
  word: string | null;
  /** marks before and after the word, kept on its line: "start." and "\"You" */
  lead: string;
  tail: string;
  /** which sentence it is in, counting from 0 */
  sentence: number;
  /** which scoop it is in, counting from 0 through the whole story */
  scoop: number;
}

/** the story word by word, each with the marks that stick to it, sentence by sentence */
export function pieces(story: Story): Piece[] {
  const out: Piece[] = [];
  let scoop = 0;
  story.scoops.forEach((phrases, n) => {
    for (const phrase of phrases) {
      for (const chunk of phrase.split(/\s+/).filter(Boolean)) {
        const m = /^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/.exec(chunk);
        out.push(m
          ? { text: m[2], word: m[2].toLowerCase(), lead: m[1], tail: m[3], sentence: n, scoop }
          : { text: chunk, word: null, lead: '', tail: '', sentence: n, scoop });
      }
      scoop += 1;
    }
  });
  return out;
}

/** every scoop in the story, in order */
export const scoopsOf = (story: Story): string[] => story.scoops.flat();

/* ── which reads like talking? ───────────────────────────────────────── */

/** the words a scoop never ends on: they go with the word after them */
export const NEVER_END = new Set(['a', 'an', 'the', 'my', 'his', 'her', 'our', 'your', 'their', 'some',
  'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'and', 'as', 'but', 'so']);
/** the clearest of them: a scoop cut after one of these is plainly wrong */
const POINTERS = new Set(['a', 'an', 'the', 'my', 'his', 'her']);

const bare = (w: string): string => w.replace(/[^A-Za-z']/g, '').toLowerCase();

export interface BadScoops {
  /** the sentence scooped wrong */
  scoops: string[];
  /** the word it stops after, and the one that goes with it */
  stop: string;
  next: string;
}

/**
 * A sentence scooped wrong, the same number of scoops where it can be: one
 * break moved to just after "a" or "the", so a scoop ends on a word that
 * goes with the next ("The ants sat in a / tin."). Null for a sentence with
 * no "a" or "the" to cut after, which is never asked about.
 */
export function badScoops(phrases: readonly string[]): BadScoops | null {
  const words = phrases.flatMap((p) => p.split(' '));
  const starts: number[] = [];
  let at = 0;
  for (const p of phrases) { starts.push(at); at += p.split(' ').length; }
  /* the places a break could go: after a pointer word with a word after it */
  const cuts = words.map((_, i) => i + 1).filter((p) => p < words.length && POINTERS.has(bare(words[p - 1])));
  if (!cuts.length) return null;
  /* move the break nearest to it, so the number of scoops stays the same */
  const breaks = starts.slice(1);
  let best: { from: number | null; to: number } | null = null;
  for (const to of cuts) {
    if (breaks.includes(to)) continue;
    const from = breaks.length ? breaks.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a)) : null;
    if (!best || (from !== null && best.from !== null && Math.abs(to - from) < Math.abs(best.to - best.from))) best = { from, to };
  }
  if (!best) return null;
  const moved = [...breaks.filter((b) => b !== best!.from), best.to].sort((a, b) => a - b);
  const bounds = [0, ...moved, words.length];
  const scoops = bounds.slice(1).map((end, i) => words.slice(bounds[i], end).join(' '));
  return { scoops, stop: words[best.to - 1], next: bare(words[best.to]) };
}

export const SCOOPS = {
  ask: 'Tap a scoop to hear it, then say it in one go.',
  which: 'Which one reads like talking?',
  done: 'You read it in scoops!',
};
export const scoopWhy = (bad: BadScoops): string => `We never stop after "${bare(bad.stop)}": it goes with the word after it.`;

export interface ScoopQuestion {
  /** the sentence asked about, scooped right and wrong */
  right: string[];
  bad: BadScoops;
  why: string;
}

/** the sentences of a story that can be asked about */
export const askable = (story: Story): ScoopQuestion[] => story.scoops.flatMap((right) => {
  const bad = badScoops(right);
  return bad ? [{ right, bad, why: scoopWhy(bad) }] : [];
});

/** each sight word in the story, in lower case, and how many times it comes */
export function sightCounts(story: Story, sight: readonly SightWord[]): Map<string, number> {
  const known = new Set(sight.map((w) => w.text.toLowerCase()));
  const counts = new Map<string, number>();
  for (const p of pieces(story)) {
    if (p.word && known.has(p.word)) counts.set(p.word, (counts.get(p.word) ?? 0) + 1);
  }
  return counts;
}

/**
 * The sight word to hunt for in a story: one that comes at least twice, so
 * finding one is not the end of it, and not a single letter (every a on a
 * page is no hunt) unless the story has nothing else. Among those, any; the
 * caller's random number picks, so a story read again asks for another.
 */
export function huntFor(story: Story, sight: readonly SightWord[], rand: () => number = Math.random): string | null {
  const counts = [...sightCounts(story, sight).entries()];
  const good = counts.filter(([w, n]) => n >= 2 && w.length > 1);
  const pool = good.length ? good : counts.filter(([, n]) => n >= 2).length ? counts.filter(([, n]) => n >= 2) : counts;
  if (!pool.length) return null;
  return pool[Math.floor(rand() * pool.length)][0];
}

/** what he is asked to find: one sight word, or all of them */
export const findLine = (target: string | null): string => (target ? `Find every ${target}.` : 'Find every sight word.');

/**
 * Everything Read and Point says, so each can be recorded: every sentence of
 * every story (read aloud a sentence at a time), every scoop, every word he
 * can tap, what he is asked to find, for every sight word a story has, and
 * why a scoop goes where it does.
 */
export function storyLines(): string[] {
  const out = new Set<string>([findLine(null), ...Object.values(SCOOPS), `${SCOOPS.done} ${SCOOPS.which}`]);
  for (const story of ALL_STORIES) {
    for (const sentence of story.sentences) out.add(sentence);
    for (const scoop of scoopsOf(story)) out.add(scoop);
    for (const q of askable(story)) out.add(q.why).add(`Yes! ${q.why}`);
    for (const p of pieces(story)) if (p.word) out.add(p.text);
    for (const w of sightCounts(story, ALL_SIGHT_WORDS).keys()) out.add(findLine(w));
  }
  return [...out];
}
