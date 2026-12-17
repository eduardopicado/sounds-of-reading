/* Tricky Words — look at it, then find it again.
 *
 * Every other game rewards sounding a word out. These are the words where
 * that fails: "said" does not rhyme with paid, "one" does not start like
 * only — or where it cannot work yet, because the school needs "went" before
 * it teaches w. The list is the school's own. Either way the word has to be
 * known on sight, which is a different skill — not decoding faster, but not
 * decoding at all.
 *
 * So the word is shown, then taken away, and he picks it out of four that
 * look like it. A word he has to sound out cannot be found that way, because
 * there is nothing left on screen to sound out. Recognising the shape is the
 * whole exercise, and the flash is what forces it.
 *
 * Two deliberate choices:
 *
 * The app does not say the word. It could, and that would make the game
 * easier and kinder — but then he is matching a sound to a spelling, which
 * is what Bingo already does. Here the only clue is what he saw. The word is
 * spoken afterwards, once he has found it, when it can only confirm.
 *
 * The lookalikes are chosen, not random. there/their/where, could/should/
 * would, come/some — muddling those is exactly what a child does with sight
 * words, and a random pick would make the game trivial.
 *
 * A miss brings the word back and leaves it there, so the worst the game can
 * become is plain matching. Nothing is scored down and nothing is lost. */

import { el, prefersReducedMotion, replay } from '../lib/dom';
import { lifetime } from '../lib/life';
import { answers } from '../lib/answers';
import { shuffle } from '../lib/random';
import { sfx } from '../lib/sfx';
import { awardFace } from '../lib/stickers';
import { marked, setMarked } from '../lib/highlight';
import { ALL_SIGHT_WORDS, SIGHT_SETS, type SightWord } from '../content/index';
import { TRICKY, lookalikes, sightSetsUpTo } from '../content/sight';
import { celebrate, chip, counter, resultsTray, scoreLine, topbar } from '../ui/components';
import { pro, settings } from '../lib/settings';
import { MEDAL_CHEER, medalLine, roundMedal } from '../lib/medals';

/** how long the word stays on screen before he has to remember it */
const LOOK_MS = 1600;
/** and in Pro mode, a glance: long enough to read a known word, not to sound one out */
const PRO_LOOK_MS = 1000;

export function mount(root: HTMLElement): () => void {
  const life = lifetime();
  let chosen: string[] = sightSetsUpTo(settings().levels);

  const setRow = el('div', { class: 'row' });
  const lenSel = el('select', { 'aria-label': 'How many words' },
    el('option', { value: '6', text: '6 words' }),
    el('option', { value: '10', text: '10 words', selected: 'selected' }),
    el('option', { value: '14', text: '14 words' }),
  );
  lenSel.addEventListener('change', () => start());

  function drawSets(): void {
    setRow.replaceChildren(el('span', { class: 'lbl', text: 'Word sets' }));
    for (const name of SIGHT_SETS) {
      setRow.append(chip(name, chosen.includes(name), () => {
        chosen = chosen.includes(name) ? chosen.filter((s) => s !== name) : [...chosen, name];
        /* never leave him with nothing to play */
        if (!chosen.length) chosen = [name];
        drawSets();
        start();
      }, TRICKY.light));
    }
  }

  /* This game has its own panel rather than the shared one: the level and
     sound pickers steer which sounds are practised, and a tricky word
     practises none, so those controls would sit there doing nothing. */
  const panel = el('div', { class: 'panel', hidden: 'hidden' },
    setRow,
    el('div', { class: 'row' }, el('span', { class: 'lbl', text: 'This game' }), lenSel),
  );

  const done = counter('Found');
  const totalEl = el('span', { text: '0' });
  const rightFirst = counter('Right first try');

  const wordEl = el('div', { class: 'word tricky-word' });
  const hand = el('div', { class: 'hand' }, wordEl);
  const stage = el('div', { class: 'stage' }, hand);
  const askEl = el('p', { class: 'tag', hidden: 'hidden', text: 'Which one was it?' });
  const choices = el('div', { class: 'bins choices' });

  const lookBtn = el('button', {
    class: 'btn ghost', type: 'button', text: '👀 Show me again',
    on: { click: () => current && showWord(current) },
  });

  const resultList = el('ul', {});
  const results = resultsTray('How it went', resultList,
    el('button', { class: 'btn', type: 'button', text: 'Play again', on: { click: () => start() } }),
  );

  const node = el('div', { class: 'wrap' },
    topbar({
      title: 'Tricky', swash: 'Words',
      tagline: 'Words to know on sight. Look hard, then find it again.',
      onSetup: (open) => { panel.hidden = !open; },
    }),
    panel,
    scoreLine(el('span', {}, done.node, ' of ', totalEl), rightFirst.node),
    stage, askEl,
    el('div', { class: 'row', style: { justifyContent: 'center' } }, lookBtn),
    choices, results.node,
  );

  let queue: SightWord[] = [];
  let current: SightWord | null = null;
  let tries = 0;
  let found = 0;
  let firstTry = 0;
  /* asking, or showing the answer, or done (src/lib/answers.ts) */
  const turn = answers(life);
  let log: { word: SightWord; firstTry: boolean }[] = [];
  /** cancels the word disappearing, when it no longer should */
  let keepWord: () => void = () => undefined;

  const pool = (): SightWord[] => ALL_SIGHT_WORDS.filter((w) => chosen.includes(w.set));

  function start(): void {
    life.clear();
    keepWord();
    const words = pool();
    queue = shuffle(words).slice(0, Number(lenSel.value));

    found = 0; firstTry = 0; log = []; current = null;
    done.set(0); rightFirst.set(0); totalEl.textContent = String(queue.length);
    results.hide();
    resultList.replaceChildren();
    hand.style.display = '';
    next();
  }

  /** the look: the word, plainly, with nothing marked to lean on */
  function showWord(word: SightWord): void {
    keepWord();
    wordEl.classList.remove('gone');
    wordEl.textContent = word.text;
    askEl.hidden = true;
    /* Someone who has already missed it keeps the word. The game degrades
       into plain matching rather than into guessing. */
    if (tries > 0) { choices.classList.remove('waiting'); return; }
    /* The choices wait until the word has gone. With both on screen at once
       he can match letters to letters without remembering anything — which
       is exactly what he did, tapping before the word had time to leave. */
    choices.classList.add('waiting');
    /* a longer look when the device asks for less movement — the point is
       the memory, not the hurry */
    const look = pro() ? PRO_LOOK_MS : LOOK_MS;
    const ms = prefersReducedMotion() ? look * 1.5 : look;
    keepWord = life.later(() => {
      wordEl.classList.add('gone');
      wordEl.textContent = '?';
      askEl.hidden = false;
      choices.classList.remove('waiting');
    }, ms);
  }

  function drawChoices(word: SightWord): void {
    choices.replaceChildren();
    choices.style.gridTemplateColumns = 'repeat(2, 1fr)';
    const options = shuffle([word, ...lookalikes(word, pool(), 3)]);
    for (const option of options) {
      const btn = el('button', {
        class: 'bin choice', type: 'button', vars: { '--tone': TRICKY.light },
        dataset: { word: option.text }, 'aria-label': `Choose ${option.text}`,
      }, el('span', { class: 'name', text: option.text }));
      btn.addEventListener('click', () => choose(option, btn));
      choices.append(btn);
    }
  }

  function next(): void {
    const word = queue.pop();
    if (!word) { finish(); return; }
    turn.ask();
    current = word;
    tries = 0;
    hand.classList.remove('right', 'wrong');
    showWord(word);
    drawChoices(word);
  }

  function choose(picked: SightWord, btn: HTMLElement): void {
    if (!turn.open() || !current || choices.classList.contains('waiting')) return;
    tries += 1;
    const word = current;

    if (picked.text === word.text) {
      turn.take();
      keepWord();
      sfx.cheer();
      hand.classList.add('right');
      askEl.hidden = true;
      /* now the letters that lie light up: the lesson is which bit to
         distrust, not merely that the word is odd */
      wordEl.classList.remove('gone');
      setMarked(wordEl, word.text, word.spans, { tones: TRICKY });
      if (tries === 1) { firstTry += 1; rightFirst.set(firstTry); }
      log.push({ word, firstTry: tries === 1 });
      found += 1;
      done.set(found);
      current = null;
      /* spoken only now, where it can confirm and not give the answer, and
         the next word only once it has been said and the lit word seen */
      turn.after(next, { say: word.text, min: 950 });
      return;
    }

    sfx.wrong();
    replay(hand, 'wrong');
    btn.classList.add('over');
    life.later(() => btn.classList.remove('over'), 200);
    /* the word comes back and stays: he is never left guessing blind */
    showWord(word);
  }

  function finish(): void {
    turn.finish();
    current = null;
    keepWord();
    hand.style.display = 'none';
    askEl.hidden = true;
    choices.classList.remove('waiting');
    choices.replaceChildren();
    resultList.replaceChildren();
    for (const entry of log) {
      const li = el('li', { class: entry.firstTry ? '' : 'miss' });
      li.append(marked(entry.word.text, entry.word.spans, { tones: TRICKY }));
      if (!entry.firstTry) li.append(el('span', { class: 'mk', text: 'again' }));
      resultList.append(li);
    }
    /* a tricky word practises no sound, so the sticker is the game's own */
    /* a sight word's level is the school level that teaches it */
    const medal = roundMedal('tricky-words', firstTry === log.length, log.map((entry) => entry.word.level));
    results.show(awardFace('tricky-words', '🧠'), medal && medalLine(medal, 'level'));
    celebrate(medal?.fresh ? MEDAL_CHEER[medal.medal] : firstTry === log.length ? 'Every one!' : 'Good looking!');
  }

  drawSets();
  root.append(node);
  start();
  return life.end;
}
