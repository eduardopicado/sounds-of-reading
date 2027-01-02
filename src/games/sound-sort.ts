/* Sound Sort — which sound is hiding in this word?
 *
 * The word arrives with nothing highlighted, because working out where the
 * sound is IS the puzzle. Drop it in the right bin and the letters light up.
 * Two misses and the word shows you. Nothing is ever marked wrong twice.
 *
 * Listen first (the setting, on by default): the word is heard and its
 * picture shown, but not written until it is sorted, so the bins cannot be
 * matched by looking at the letters. Where two bins are one sound spelt two
 * ways with a rule between them (ay at the end, ai inside), only words that
 * keep the rule come up; where there is no rule (ee and ea), the word has to
 * be seen, and it shows (sort-sets.ts, sortBy). */

import { el, replay } from '../lib/dom';
import { lifetime } from '../lib/life';
import { drag } from '../lib/drag';
import { answers } from '../lib/answers';
import { shuffle, spreadAcross } from '../lib/random';
import { say, sayInTurn } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { marked, setMarked } from '../lib/highlight';
import { fitsAnother, picturable, realWords, sound, type Sound, type Word } from '../content/index';
import { END_OR_INSIDE, SORT_SETS, hearable, sortBy, type SortBy } from '../content/sort-sets';
import { read, write } from '../lib/storage';
import { celebrate, counter, createSetup, resultsTray, scoreLine, topbar } from '../ui/components';
import { award } from '../lib/stickers';
import { mark } from '../lib/coach';
import { MEDAL_CHEER, medalLine, roundMedal } from '../lib/medals';


export function mount(root: HTMLElement): () => void {
  const life = lifetime();
  const setSel = el('select', { 'aria-label': 'Which sorting task' });
  const lenSel = el('select', { 'aria-label': 'How many words' },
    el('option', { value: '8', text: '8 words' }),
    el('option', { value: '12', text: '12 words', selected: 'selected' }),
    el('option', { value: '16', text: '16 words' }),
  );
  const showSel = el('select', { 'aria-label': 'When the word shows' },
    el('option', { value: 'after', text: '👂 Listen first' }),
    el('option', { value: 'before', text: '👀 Show the word' }),
  ) as HTMLSelectElement;
  showSel.value = read<string>('sort-word', 'after') === 'before' ? 'before' : 'after';
  const showNote = el('p', { class: 'sort-note' });
  const extra = el('div', { class: 'row' },
    el('span', { class: 'lbl', text: 'This game' }), setSel, lenSel, showSel,
  );
  setSel.addEventListener('change', () => start());
  lenSel.addEventListener('change', () => start());
  showSel.addEventListener('change', () => { write('sort-word', showSel.value); start(); });

  const setup = createSetup({ extra: [extra, showNote], onChange: () => { fillSets(); start(); } });

  const done = counter('Sorted');
  const totalEl = el('span', { text: '0' });
  const rightFirst = counter('Right first try');
  const picEl = el('div', { class: 'pic', text: '🎈' });
  const wordEl = el('div', { class: 'word', text: 'ready?' });
  const hand = el('div', { class: 'hand' }, picEl, wordEl);
  const stage = el('div', { class: 'stage' }, hand);
  const bins = el('div', { class: 'bins' });
  const resultList = el('ul', {});
  const results = resultsTray('How it went', resultList,
    el('button', { class: 'btn', type: 'button', text: 'Play again', on: { click: () => start() } }),
  );

  const node = el('div', { class: 'wrap' },
    topbar({
      title: 'Sound', swash: 'Sort',
      tagline: 'Which sound is hiding in the word? Put it in the right bin.',
      onSetup: (open) => setup.open(open),
    }),
    setup.node,
    scoreLine(el('span', {}, done.node, ' of ', totalEl), rightFirst.node),
    stage,
    el('div', { class: 'row', style: { justifyContent: 'center' } },
      el('button', { class: 'btn ghost', type: 'button', text: '🔊 Say it again', on: { click: () => current && say(current.text) } })),
    bins, results.node,
  );

  let queue: Word[] = [];
  let current: Word | null = null;
  let tries = 0;
  let sorted = 0;
  let firstTry = 0;
  /* asking, or showing the answer, or done (src/lib/answers.ts) */
  const turn = answers(life);
  let log: { word: Word; firstTry: boolean }[] = [];
  let binSounds: Sound[] = [];
  /** the word hidden until it is sorted */
  let hidden = false;
  let by: SortBy = 'listen';

  /** only offer contrasts whose sounds are all actually in play */
  function fillSets(): void {
    const available = new Set(setup.available().map((s) => s.id));
    const chosen = setup.filter().sounds;
    const keep = setSel.value;
    setSel.replaceChildren();
    if (chosen.length >= 2 && chosen.length <= 4) {
      setSel.append(el('option', { value: 'chosen', text: 'My chosen sounds', selected: 'selected' }));
    }
    for (const preset of SORT_SETS) {
      if (!preset.sounds.every((id) => available.has(id))) continue;
      setSel.append(el('option', { value: preset.id, text: preset.label }));
    }
    if (!setSel.options.length) {
      /* fall back to the first two sounds available, whatever they are */
      setSel.append(el('option', { value: 'auto', text: 'Mixed sounds' }));
    }
    if ([...setSel.options].some((o) => o.value === keep)) setSel.value = keep;
  }

  function currentBins(): Sound[] {
    const chosen = setup.filter().sounds;
    if (setSel.value === 'chosen' && chosen.length >= 2) return chosen.slice(0, 4).map(sound);
    const preset = SORT_SETS.find((p) => p.id === setSel.value);
    if (preset) return preset.sounds.map(sound);
    const pool = setup.available();
    return pool.slice(0, Math.min(4, Math.max(2, pool.length)));
  }

  function start(): void {
    life.clear();
    binSounds = currentBins();
    by = sortBy(binSounds);
    hidden = showSel.value === 'after' && by !== 'look';
    showNote.textContent = showSel.value !== 'after' ? ''
      : by === 'look' ? 'These bins are one sound spelt different ways, with no rule to choose between them, so the word shows.'
        : by === 'rule' ? 'Two bins are one sound spelt two ways: listen for where it is. At the end of a word, or inside it? Only words that keep the rule come up.'
          : '';
    node.dataset.sortBy = by;
    node.dataset.hidden = String(hidden);
    const levels = setup.filter().levels;
    /* the picture tells him which word it is, so he can get on with finding
       the sound in it — prefer words that have one, and only fall back when a
       bin would otherwise run short */
    const groups = binSounds.map((s) => {
      /* a word that would fit another bin too has no one right answer */
      const all = realWords({ sounds: [s.id], levels })
        .filter((w) => !binSounds.some((o) => fitsAnother(w, o)))
        /* heard, not seen: only the words the rule can sort */
        .filter((w) => !hidden || hearable(w, binSounds));
      const withPicture = picturable(all);
      return withPicture.length >= 6 ? withPicture : [...withPicture, ...all.filter((w) => !w.picture)];
    });
    const wanted = Number(lenSel.value);
    queue = shuffle(spreadAcross(groups.filter((g) => g.length), wanted));

    sorted = 0; firstTry = 0; log = []; current = null;
    done.set(0); rightFirst.set(0); totalEl.textContent = String(queue.length);
    results.hide();
    resultList.replaceChildren();
    hand.style.display = '';

    bins.replaceChildren();
    bins.style.gridTemplateColumns = `repeat(${Math.min(binSounds.length, 2)}, 1fr)`;
    for (const s of binSounds) {
      const bin = el('button', {
        class: 'bin', type: 'button', vars: { '--tone': s.tones.light },
        dataset: { sound: s.id }, 'aria-label': `Put it in the ${s.label} bin`,
      }, el('span', { class: 'name', text: s.label }), el('span', { class: 'stack' }));
      bin.addEventListener('click', () => { if (!dropped) drop(s.id, bin); });
      bins.append(bin);
    }
    next();
  }

  function next(): void {
    const word = queue.pop();
    if (!word) { finish(); return; }
    turn.ask();
    current = word;
    tries = 0;
    hand.classList.remove('right', 'wrong');
    hand.style.removeProperty('--tone');
    picEl.textContent = word.picture ?? '🔤';
    /* deliberately plain — finding the sound is the game; and when he is to
       listen first, not there at all until it is sorted */
    wordEl.textContent = hidden ? '?' : word.text;
    /* the word the card stands for, whether or not it is written yet */
    hand.dataset.word = word.text;
    wordEl.classList.toggle('unseen', hidden);
    wordEl.setAttribute('aria-label', hidden ? 'Listen to the word' : word.text);
    say(word.text);
  }

  function drop(soundId: string, bin: HTMLElement): void {
    if (!turn.open() || !current) return;
    tries += 1;
    const word = current;
    const s = sound(word.sound);

    /* only the first try tells the coach anything */
    if (tries === 1) mark(word, soundId === word.sound);

    if (soundId === word.sound) {
      turn.take();
      sfx.cheer();
      hand.classList.add('right');
      hand.style.setProperty('--tone', s.tones.deep);
      /* the reveal: now the letters light up */
      wordEl.classList.remove('unseen');
      wordEl.setAttribute('aria-label', word.text);
      setMarked(wordEl, word.text, word.spans, { tones: s.tones });
      const tile = el('span', { class: 'tile' });
      tile.append(marked(word.text, word.spans, { tones: s.tones }));
      bin.querySelector('.stack')?.append(tile);
      if (tries === 1) { firstTry += 1; rightFirst.set(firstTry); }
      log.push({ word, firstTry: tries === 1 });
      sorted += 1;
      done.set(sorted);
      current = null;
      /* the word, written now, stays up long enough to read */
      turn.after(next, { read: word.text, min: 780 });
    } else {
      sfx.wrong();
      replay(hand, 'wrong');
      bin.classList.add('over');
      life.later(() => bin.classList.remove('over'), 200);
      /* after two misses, stop letting him flounder */
      if (tries === 2) {
        wordEl.classList.remove('unseen');
        wordEl.setAttribute('aria-label', word.text);
        setMarked(wordEl, word.text, word.spans, { tones: s.tones });
      } else if (hidden) {
        /* hear it again; where a rule decides it, the clue to listen for */
        const ruled = by === 'rule' && hearable(word, binSounds) && binSounds.some((b) => b.id !== word.sound && b.phoneme === s.phoneme);
        if (ruled) sayInTurn([word.text, END_OR_INSIDE], { whole: `${word.text}. ${END_OR_INSIDE}` });
        else say(word.text);
      }
    }
  }

  function finish(): void {
    turn.finish();
    current = null;
    hand.style.display = 'none';
    resultList.replaceChildren();
    for (const entry of log) {
      const s = sound(entry.word.sound);
      const li = el('li', { class: entry.firstTry ? '' : 'miss' });
      li.append(marked(entry.word.text, entry.word.spans, { tones: s.tones }));
      if (!entry.firstTry) li.append(el('span', { class: 'mk', text: 'retry' }));
      resultList.append(li);
    }
    const sticker = award(log.map((entry) => entry.word.sound));
    /* every one first time: a medal by the hardest sound's level (src/lib/medals.ts) */
    const medal = roundMedal('sound-sort', firstTry === log.length, log.map((entry) => sound(entry.word.sound).level));
    results.show(sticker, medal && medalLine(medal, 'level'));
    celebrate(medal?.fresh ? MEDAL_CHEER[medal.medal] : firstTry === log.length ? 'Perfect sorting!' : 'Nice work!');
  }

  /* dragging, as well as tapping — the prototype supported both and the child
     reaches for the card first. One finger drags it (src/lib/drag.ts): a
     second one landing on the card is ignored */
  /* The card being dragged sits under his finger, so the topmost thing at
     that point is always the card itself. Look through it for the bin. */
  const binAt = (x: number, y: number): HTMLElement | null => {
    for (const n of document.elementsFromPoint(x, y)) {
      const bin = n.closest('.bin');
      if (bin instanceof HTMLElement && bins.contains(bin)) return bin;
    }
    return null;
  };
  /** the bin lit up under the card: where letting go puts it */
  let overBin: HTMLElement | null = null;
  /* Letting go of a dragged card over a bin can also count as a tap on the
     bin — Safari sends the click to whatever is under the finger once the
     card has gone back — and the word would be dropped twice. */
  let dropped = false;
  /** the card back in his hand, nothing lit */
  const putBack = (): void => {
    overBin = null;
    hand.classList.remove('dragging');
    hand.style.transform = '';
    for (const b of bins.querySelectorAll('.bin')) b.classList.remove('over');
  };
  drag(hand, {
    press: () => !!current && turn.open(),
    move: (e, dragging, from) => {
      if (!dragging) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      hand.classList.add('dragging');
      hand.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.03}deg)`;
      for (const b of bins.querySelectorAll('.bin')) b.classList.remove('over');
      overBin = binAt(e.clientX, e.clientY);
      overBin?.classList.add('over');
    },
    release: (e, dragging) => {
      /* found while the card is still where he let go of it, not after it
         has gone back: the one lit up, or failing that the one under it */
      const under = dragging ? overBin ?? binAt(e.clientX, e.clientY) : null;
      putBack();
      if (!dragging) { if (current) say(current.text); return; }
      if (under?.dataset.sound) {
        dropped = true;
        life.later(() => { dropped = false; }, 0);
        drop(under.dataset.sound, under);
      }
    },
    cancel: putBack,
  });

  root.append(node);
  fillSets();
  start();
  return life.end;
}
