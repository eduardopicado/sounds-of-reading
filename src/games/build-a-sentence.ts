/* Build a Sentence: hear it, then build it a word at a time
 * (src/content/sentences.ts).
 *
 * The sentence is said; its words lie in a muddle, small letters and no
 * mark; he taps them in the order he heard. A word out of turn shakes and
 * the sentence is said again. Built, it is written properly, with its
 * capital and its mark. Then joining words (and, but, so, because), two
 * sentences made one, and reading a sentence back to see it makes sense: a
 * word left out, or two the wrong way round to tap. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { ASK, SENTENCE_STEPS, sentenceQuestion, tileOf, wordsOf, type SentenceQuestion, type SentenceStep } from '../content/sentences';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<SentenceStep>({
    id: 'build-a-sentence',
    title: 'Build a',
    swash: 'Sentence',
    tagline: 'Hear it, then put the words in order.',
    steps: SENTENCE_STEPS,
    face: '📝',
    cheer: 'What a writer!',
    build,
  }, root);
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'bs-board' });
  const node = el('div', { class: 'mx-stage bs-stage' }, ask, board);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  /** the sentence heard, built from its tiles in order; true if no tile
      was tapped out of turn */
  function buildIt(q: SentenceQuestion): Promise<boolean> {
    const target = wordsOf(q.sentence!).map(tileOf);
    return new Promise((resolve) => {
      let next = 0;
      let clean = true;
      const slots = target.map(() => el('li', { class: 'bs-slot' }));
      const line = el('ol', { class: 'bs-line', 'aria-label': 'Your sentence' }, ...slots);
      const again = el('button', { class: 'btn ghost bs-again', type: 'button', text: '🔊 Hear it again' });
      again.addEventListener('click', () => say(q.sentence!));
      const tiles = q.tiles!.map((word) => {
        const b = el('button', { class: 'bs-tile', type: 'button', text: word, dataset: { word } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (next >= target.length) return;
          if (word !== target[next]) {
            clean = false;
            sfx.wrong();
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
            kit.note(ASK.again, false);
            say(`${ASK.again} ${q.sentence}`);
            return;
          }
          sfx.tap();
          b.remove();
          slots[next].textContent = word;
          slots[next].classList.add('filled');
          next += 1;
          if (next === target.length) {
            /* written properly now: its capital and its mark */
            again.remove();
            line.replaceWith(el('p', { class: 'bs-done', text: q.sentence! }));
            kit.note('', true);
            void finish(clean, q.why).then(resolve);
          }
        });
        return b;
      });
      board.replaceChildren(line, el('div', { class: 'bs-tray' }, ...tiles), again);
    });
  }

  /** two words the wrong way round, to tap; true if no other word was
      tapped first */
  function unswap(q: SentenceQuestion): Promise<boolean> {
    const swap = q.swap!;
    return new Promise((resolve) => {
      let clean = true;
      const found = new Set<number>();
      const words = swap.words.map((word, i) => {
        const b = el('button', { class: 'bs-tile bs-word', type: 'button', text: word, dataset: { at: String(i) } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (found.size === 2 || found.has(i)) return;
          if (i !== swap.at && i !== swap.at + 1) {
            clean = false;
            sfx.wrong();
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
            kit.note(ASK.swapAgain, false);
            say(ASK.swapAgain);
            return;
          }
          sfx.tap();
          found.add(i);
          b.classList.add('picked');
          if (found.size < 2) return;
          /* put right: the two change places */
          const fixed = wordsOf(swap.full).map((w, j) => (j === swap.at || j === swap.at + 1 ? el('span', { class: 'bs-fixed', text: w }) : w));
          board.replaceChildren(el('p', { class: 'bs-done' }, ...fixed.flatMap((w, j) => (j ? [' ', w] : [w])), swap.full.slice(-1)));
          kit.note('', true);
          void finish(clean, q.why).then(resolve);
        });
        return b;
      });
      board.replaceChildren(el('p', { class: 'bs-muddle' }, ...words, el('span', { class: 'bs-mark', text: swap.shown.slice(-1) })));
    });
  }

  /** a joining word to choose, a missing word, or the one sentence two make */
  async function choose(q: SentenceQuestion): Promise<boolean> {
    if (q.join) {
      const blank = el('span', { class: 'bs-blank', text: '?' });
      board.replaceChildren(el('p', { class: 'bs-sentence' }, `${q.join.before} `, blank, ` ${q.join.after}`));
      const picked = await kit.choices.askWords(q.options);
      kit.choices.revealWord(q.answer, picked);
      blank.textContent = q.join.word;
      blank.classList.add('filled');
      return finish(picked === q.answer, q.why);
    }
    if (q.missing) {
      const m = q.missing;
      board.replaceChildren(el('p', { class: 'bs-sentence', text: m.shown }));
      const picked = await kit.choices.askWords(q.options);
      kit.choices.revealWord(q.answer, picked);
      /* the word put in its place */
      const tail = /^[.?!]$/.test(m.after) ? m.after : ` ${m.after}`;
      board.replaceChildren(el('p', { class: 'bs-sentence' }, `${m.before} `, el('span', { class: 'bs-blank filled', text: m.word }), tail));
      return finish(picked === q.answer, q.why);
    }
    board.replaceChildren(el('div', { class: 'bs-twos' },
      el('p', { class: 'bs-sentence small', text: q.two!.first }), el('span', { class: 'bs-plus', text: '+', 'aria-hidden': 'true' }),
      el('p', { class: 'bs-sentence small', text: q.two!.second })));
    const picked = await kit.choices.askWords(q.options);
    kit.choices.revealWord(q.answer, picked);
    return finish(picked === q.answer, q.why);
  }

  return {
    node,
    ask: async (step: SentenceStep): Promise<boolean> => {
      const keyOf = (x: SentenceQuestion): string => x.ask + x.answer;
      let q = sentenceQuestion(step.task);
      for (let i = 0; i < 20 && keyOf(q) === last; i += 1) q = sentenceQuestion(step.task);
      last = keyOf(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      if (q.sentence) {
        say(`${q.ask} ${q.sentence}`);
        return buildIt(q);
      }
      if (q.swap) {
        say(`${q.swap.shown} ${q.ask}`);
        return unswap(q);
      }
      if (q.missing) say(`${q.missing.shown} ${q.ask}`);
      else say(q.two ? `${q.two.first} ${q.two.second} ${q.ask}` : q.ask);
      return choose(q);
    },
  };
}
