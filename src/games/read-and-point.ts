/* Read and Point — read a little story together, and point to the sight
 * words in it.
 *
 * His teacher's suggestion for home is a simple picture book read together,
 * the child pointing out the sight words as they come. Here the book is a
 * short story at his level (STORIES in words.ts: every word one he can read)
 * and the pointing is a tap.
 *
 * Three ways to play, chosen in ⚙. One word: "Find every the", and a count of
 * how many there are, so he knows when he has them all. Every sight word:
 * all the words from the school's list up to his level, wherever they are.
 * Read in scoops: the story in phrases, a curve under each, the way his
 * teacher marks a book. He taps each scoop in turn to hear it and says it
 * after, in one go, as talking sounds; then one of its sentences scooped
 * two ways, and which reads like talking ("The ants sat / in a tin", not
 * "The ants sat in a / tin").
 *
 * A tap on the wrong word says that word aloud. That is the useful part of
 * a mistake here: he tapped "they" thinking it was "the", and now he has
 * heard the difference. A word found lights up, its tricky letters marked,
 * as in Tricky Words. "Read it to me" reads the story a sentence at a time
 * with the sentence lit, for reading along, at any point.
 *
 * Where a story is, is one Phase, and to() draws what that phase shows; the
 * reading aloud is its own small machine (a lifetime while it reads), which
 * a tap, the next story or leaving stops in one place, stopReading(). */

import { el, replay } from '../lib/dom';
import { lifetime, type Life } from '../lib/life';
import { shuffle } from '../lib/random';
import { say } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { awardFace } from '../lib/stickers';
import { setMarked } from '../lib/highlight';
import { read, write } from '../lib/storage';
import { settings } from '../lib/settings';
import { ALL_STORIES, LEVELS, type Level, type SightWord, type Story } from '../content/index';
import { TRICKY, sightSetsUpTo, sightWordsIn } from '../content/sight';
import { SCOOPS, askable, findLine, huntFor, pieces, scoopsOf } from '../content/stories';
import { celebrate, counter, resultsTray, scoreLine, topbar } from '../ui/components';
import { MEDAL_CHEER, medalLine, roundMedal } from '../lib/medals';

type Mode = 'one' | 'all' | 'scoops';

/** where a story is */
type Phase =
  /** finding sight words: one word, or every one */
  | 'hunting'
  /** every one found: on to the next story */
  | 'found'
  /** read in scoops, each in turn */
  | 'scooping'
  /** every scoop read: which way reads like talking? */
  | 'which'
  /** answered: on to the next story */
  | 'answered'
  /** the round is over */
  | 'results';

/** what each phase shows; the rest is hidden */
const SHOWS: Record<Phase, { story: boolean; which: boolean; next: boolean }> = {
  hunting: { story: true, which: false, next: false },
  found: { story: true, which: false, next: true },
  scooping: { story: true, which: false, next: false },
  which: { story: true, which: true, next: false },
  answered: { story: true, which: true, next: true },
  results: { story: false, which: false, next: false },
};

/** how long to wait for a sentence that never says it has finished: some voices never do */
const sentenceMs = (s: string): number => 1200 + s.length * 75;

export function mount(root: HTMLElement): () => void {
  const life = lifetime();

  const week = settings().levels;
  const modeSel = el('select', { 'aria-label': 'What to find' },
    el('option', { value: 'one', text: 'One sight word' }),
    el('option', { value: 'all', text: 'Every sight word' }),
    el('option', { value: 'scoops', text: 'Read in scoops' }),
  );
  const savedMode = read<string>('point-mode', 'one');
  modeSel.value = savedMode === 'all' || savedMode === 'scoops' ? savedMode : 'one';
  /* the levels that have stories; past the last of them, all of them */
  const storyTop = Math.max(...ALL_STORIES.map((s) => s.level));
  const levelSel = el('select', { 'aria-label': 'Stories up to' },
    ...LEVELS.filter((l) => l.n <= storyTop).map((l) => el('option', { value: String(l.n), text: `Stories up to level ${l.n}` })));
  levelSel.value = String(Math.min(week.length ? Math.max(...week) : storyTop, storyTop));
  const lenSel = el('select', { 'aria-label': 'How many stories' },
    el('option', { value: '3', text: '3 stories', selected: 'selected' }),
    el('option', { value: '5', text: '5 stories' }),
  );
  modeSel.addEventListener('change', () => { write('point-mode', modeSel.value); start(); });
  levelSel.addEventListener('change', () => start());
  lenSel.addEventListener('change', () => start());
  const panel = el('div', { class: 'panel', hidden: 'hidden' },
    el('div', { class: 'row' }, el('span', { class: 'lbl', text: 'This game' }), modeSel, levelSel, lenSel));

  const storyNum = counter('Story');
  const totalEl = el('span', { text: '0' });
  const foundCount = counter('Found');

  const title = el('h2', { class: 'rp-title' });
  const page = el('p', { class: 'rp-story' });
  const book = el('article', { class: 'rp-book', vars: { '--found': TRICKY.light, '--found-deep': TRICKY.deep } }, title, page);
  const find = el('span', { class: 'rp-target' });
  const hear = el('button', {
    class: 'btn ghost small', type: 'button', text: '🔊', 'aria-label': 'Say the word to find',
    on: { click: () => { if (target) say(target); } },
  });
  const tally = el('span', { class: 'rp-tally', 'aria-live': 'polite' });
  const ask = el('div', { class: 'rp-ask' }, find, hear, tally);
  const note = el('p', { class: 'rp-note', 'aria-live': 'polite' });
  /* Read in scoops: one sentence scooped two ways */
  const which = el('div', { class: 'rp-which', hidden: 'hidden' });
  const readBtn = el('button', { class: 'btn ghost', type: 'button', text: '🔊 Read it to me', on: { click: () => readAloud() } });
  const nextBtn = el('button', { class: 'btn', type: 'button', text: 'Next story ▶', hidden: 'hidden', on: { click: () => next() } });
  const actions = el('div', { class: 'row rp-actions' }, readBtn, nextBtn);

  const resultList = el('ul', {});
  const results = resultsTray('Stories read', resultList,
    el('button', { class: 'btn', type: 'button', text: 'Play again', on: { click: () => start() } }),
  );

  const node = el('div', { class: 'wrap' },
    topbar({
      title: 'Read and', swash: 'Point',
      tagline: 'Read the story together. Tap the sight words.',
      onSetup: (open) => { panel.hidden = !open; },
    }),
    panel,
    scoreLine(el('span', {}, storyNum.node, ' of ', totalEl), foundCount.node),
    ask, book, which, note, actions, results.node,
  );

  let queue: Story[] = [];
  let index = 0;
  let sight: SightWord[] = [];
  let target: string | null = null;
  let wanted = new Set<string>();
  let words: { word: string; node: HTMLButtonElement; found: boolean; sentence: number }[] = [];
  /** Read in scoops: the scoops, and the next to read */
  let scoops: HTMLButtonElement[] = [];
  let nextScoop = 0;
  let toFind = 0;
  let found = 0;
  let misses = 0;
  let totalFound = 0;
  let log: { story: Story; misses: number }[] = [];
  /** set only through to(), which draws it */
  let phase: Phase = 'hunting';
  /** the story being read aloud, or null */
  let reader: Life | null = null;

  const mode = (): Mode => modeSel.value as Mode;

  function to(p: Phase): void {
    phase = p;
    node.dataset.phase = p;
    const v = SHOWS[p];
    for (const n of [ask, book, note, actions]) n.hidden = !v.story;
    /* a story with no sentence to ask about has nothing to show here */
    which.hidden = !v.which || !which.childElementCount;
    nextBtn.hidden = !v.next;
    nextBtn.textContent = index + 1 < queue.length ? 'Next story ▶' : 'Finish';
    if (p !== 'results') results.hide();
  }

  /** stops the reading aloud, and nothing stays lit */
  function stopReading(): void {
    reader?.end();
    reader = null;
    for (const w of words) w.node.classList.remove('reading');
    for (const b of scoops) b.classList.remove('reading');
  }

  function start(): void {
    life.clear();
    stopReading();
    const upTo = Number(levelSel.value) as Level;
    sight = sightWordsIn(sightSetsUpTo([upTo]));
    /* his own level first, then the levels below it, each shuffled */
    const fit = ALL_STORIES.filter((s) => s.level <= upTo);
    queue = [...shuffle(fit.filter((s) => s.level >= upTo - 1)), ...shuffle(fit.filter((s) => s.level < upTo - 1))]
      .slice(0, Number(lenSel.value));
    index = 0; totalFound = 0; log = [];
    foundCount.set(0);
    totalEl.textContent = String(queue.length);
    foundCount.node.hidden = mode() === 'scoops';
    begin();
  }

  /** the story at index, from the start */
  function begin(): void {
    stopReading();
    const story = queue[index];
    storyNum.set(index + 1);
    title.textContent = story.title;
    note.textContent = '';
    found = 0; misses = 0;
    which.replaceChildren();
    scoops = [];
    if (mode() === 'scoops') { beginScoops(story); return; }

    const sightTexts = new Set(sight.map((w) => w.text.toLowerCase()));
    target = mode() === 'one' ? huntFor(story, sight) : null;
    wanted = target ? new Set([target]) : sightTexts;

    page.replaceChildren();
    words = [];
    pieces(story).forEach((p, i) => {
      if (i > 0) page.append(' ');
      if (!p.word) { page.append(p.text); return; }
      const btn = el('button', { class: 'rp-word', type: 'button', text: p.text, dataset: { word: p.word } });
      const entry = { word: p.word, node: btn, found: false, sentence: p.sentence };
      btn.addEventListener('click', () => tap(entry));
      words.push(entry);
      /* a word and its marks stay on one line: no full stop alone at the start of the next */
      page.append(el('span', { class: 'rp-chunk' }, p.lead, btn, p.tail));
    });
    toFind = words.filter((w) => wanted.has(w.word)).length;
    find.replaceChildren(...(target
      ? ['Find every ', el('b', { class: 'rp-find-word', text: target })]
      : ['Find every sight word']));
    hear.hidden = !target;
    drawTally();
    to('hunting');
    say(findLine(target));
  }

  function drawTally(): void {
    tally.textContent = mode() === 'scoops' ? `${nextScoop} of ${scoops.length} scoops` : `${found} of ${toFind}`;
  }

  /* ── Read in scoops ──────────────────────────────────────────────────── */

  function beginScoops(story: Story): void {
    target = null;
    words = [];
    nextScoop = 0;
    scoops = scoopsOf(story).map((text, k) => {
      const b = el('button', { class: 'rp-scoop', type: 'button', text, dataset: { scoop: String(k) } });
      b.addEventListener('click', () => tapScoop(k));
      return b;
    });
    page.replaceChildren(...scoops.flatMap((b, k) => (k ? [' ', b] : [b])));
    find.replaceChildren('Read it in scoops');
    hear.hidden = true;
    markNext();
    drawTally();
    to('scooping');
    say(SCOOPS.ask);
  }

  function markNext(): void {
    scoops.forEach((b, k) => b.classList.toggle('next', k === nextScoop));
  }

  function tapScoop(k: number): void {
    /* a tap stops the story being read aloud: he is reading it now */
    stopReading();
    const b = scoops[k];
    /* one already read, or every one read: heard again */
    if (phase !== 'scooping' || k < nextScoop) { say(b.textContent ?? ''); return; }
    if (k > nextScoop) {
      /* in order: the one to read next shows itself */
      replay(scoops[nextScoop], 'nope');
      return;
    }
    b.classList.add('read');
    nextScoop += 1;
    markNext();
    drawTally();
    const text = b.textContent ?? '';
    if (nextScoop < scoops.length) { say(text); return; }
    /* the last one: said, then the question */
    const story = queue[index];
    let asked = false;
    const go = (): void => { if (asked) return; asked = true; life.later(() => askWhich(story), 300); };
    say(text, { onEnd: go });
    life.later(go, sentenceMs(text));
  }

  /** one of the story's sentences scooped right and wrong: which reads like talking? */
  function askWhich(story: Story): void {
    /* only for the story still being read, and only once */
    if (phase !== 'scooping' || queue[index] !== story) return;
    const qs = askable(story);
    if (!qs.length) { endScoops(); return; }
    const q = qs[Math.floor(Math.random() * qs.length)];
    const way = (kind: 'right' | 'bad', parts: string[]) => {
      const b = el('button', { class: 'rp-way', type: 'button', dataset: { way: kind }, 'aria-label': parts.join(' / ') },
        ...parts.flatMap((p, i) => [...(i ? [' '] : []), el('span', { class: 'rp-way-scoop', text: p })])) as HTMLButtonElement;
      b.addEventListener('click', () => {
        if (phase !== 'which') return;
        for (const w of ways) w.disabled = true;
        const ok = kind === 'right';
        right.classList.add('right');
        if (!ok) { b.classList.add('wrong'); misses += 1; sfx.wrong(); } else sfx.right();
        const said = ok ? `Yes! ${q.why}` : q.why;
        note.textContent = said;
        say(said);
        endScoops();
      });
      return b;
    };
    const right = way('right', q.right);
    const ways = shuffle([right, way('bad', q.bad.scoops)]);
    which.replaceChildren(el('p', { class: 'rp-which-ask', text: SCOOPS.which }), el('div', { class: 'rp-ways' }, ...ways));
    note.textContent = SCOOPS.done;
    to('which');
    say(`${SCOOPS.done} ${SCOOPS.which}`);
  }

  function endScoops(): void {
    log.push({ story: queue[index], misses });
    to('answered');
  }

  function tap(entry: { word: string; node: HTMLButtonElement; found: boolean }): void {
    /* a tap stops the story being read aloud: he is reading it now */
    stopReading();
    /* one found already, or every one found: heard again, never a miss */
    if (entry.found || phase !== 'hunting') { say(entry.word); return; }
    if (!wanted.has(entry.word)) {
      /* the useful part of a mistake: he hears what he tapped */
      misses += 1;
      sfx.wrong();
      replay(entry.node, 'nope');
      say(entry.word);
      note.textContent = target ? `That says ${entry.word}.` : `${entry.word} is not on the sight word list.`;
      return;
    }
    entry.found = true;
    found += 1;
    totalFound += 1;
    foundCount.set(totalFound);
    sfx.right();
    entry.node.classList.add('found');
    /* now its tricky letters light up, as in Tricky Words */
    const w = sight.find((s) => s.text.toLowerCase() === entry.word);
    if (w) setMarked(entry.node, entry.node.textContent ?? '', w.spans, { tones: TRICKY });
    say(entry.word);
    note.textContent = '';
    drawTally();
    if (found === toFind) done();
  }

  function done(): void {
    log.push({ story: queue[index], misses });
    note.textContent = target ? `You found every ${target}!` : 'You found every sight word!';
    sfx.win();
    to('found');
  }

  function next(): void {
    if (phase !== 'found' && phase !== 'answered') return;
    index += 1;
    if (index >= queue.length) { finish(); return; }
    begin();
  }

  /** the story aloud, one sentence at a time, each lit as it is read; in
      scoops, a scoop at a time */
  function readAloud(): void {
    const story = queue[index];
    if (!story || phase === 'results') return;
    stopReading();
    const me = lifetime();
    reader = me;
    const inScoops = mode() === 'scoops';
    const lines = inScoops ? scoopsOf(story) : story.sentences;
    const light = (n: number): void => {
      if (inScoops) scoops.forEach((b, k) => b.classList.toggle('reading', k === n));
      else for (const w of words) w.node.classList.toggle('reading', w.sentence === n);
    };
    const step = (n: number): void => {
      if (!me.alive()) return;
      if (n >= lines.length) { stopReading(); return; }
      light(n);
      let moved = false;
      const go = (): void => { if (moved) return; moved = true; me.later(() => step(n + 1), inScoops ? 400 : 250); };
      say(lines[n], { onEnd: go });
      me.later(go, sentenceMs(lines[n]));
    };
    step(0);
  }

  function finish(): void {
    stopReading();
    to('results');
    resultList.replaceChildren(...log.map((e) => el('li', { class: e.misses ? 'miss' : '' },
      e.story.title, e.misses ? el('span', { class: 'mk', text: `${e.misses} to look at again` }) : '')));
    const medal = roundMedal('read-and-point', log.every((e) => !e.misses), log.map((e) => e.story.level));
    results.show(awardFace('read-and-point', '👉'), medal && medalLine(medal, 'level'));
    celebrate(medal?.fresh ? MEDAL_CHEER[medal.medal] : log.every((e) => !e.misses) ? 'Every one first time!' : 'Good reading!');
  }

  root.append(node);
  start();
  return () => { stopReading(); life.end(); };
}
