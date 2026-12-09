/* Rhyme Time — words that end the same (src/content/rhyme.ts).
 *
 * Do they rhyme; which one rhymes with cat; the odd one out; finish the
 * chant; make a rhyme by changing the first sound; and rhymes spelt
 * differently (kite, night). Every word is said as well as shown, since a
 * rhyme is something heard; once he has answered, the endings that rhyme
 * are marked. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say, sayInTurn } from '../lib/speech';
import { settings } from '../lib/settings';
import { marked } from '../lib/highlight';
import { tonesFor } from '../lib/colour';
import { TOP_LEVEL } from '../content/index';
import { RHYME_STEPS, SAYS, cap, rimeSpan, rhymeQuestion, type RhymeQuestion, type RhymeStep } from '../content/rhyme';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<RhymeStep>({
    id: 'rhyme-time',
    title: 'Rhyme',
    swash: 'Time',
    tagline: 'Cat, hat, mat: words that end the same.',
    steps: RHYME_STEPS,
    face: '🎤',
    cheer: 'What a lot of rhymes!',
    build,
  }, root);
}

const topLevel = (): number => (settings().levels.length ? Math.max(...settings().levels) : TOP_LEVEL);

/* the rhyming ending: an underline and a wash behind dark letters */
const RHYME_TONES = tonesFor(200);

/** a word, its rhyming ending marked once `show` */
const wordNode = (text: string, show = false): HTMLElement =>
  el('span', { class: 'rt-word', dataset: { word: text } }, marked(text, [rimeSpan(text)], { tones: RHYME_TONES, show }));

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const card = el('div', { class: 'rt-card' });
  const again = el('button', { class: 'btn ghost small', type: 'button', text: '🔊 Say it again' });
  const node = el('div', { class: 'mx-stage rt-stage' }, ask, card, again);
  let recent: string[] = [];

  /** the words on the card, the pair that rhymes marked once answered */
  function drawWords(q: RhymeQuestion, answered: boolean): void {
    const marks: string[] = answered ? [...(q.pair ?? [])] : [];
    if (q.task === 'chant') {
      const c = q.chant!;
      /* the word it rhymes with, the one marked in the content, once */
      const parts = c.before.split(' ').map((w, i) => (i === c.partnerAt && answered ? wordNode(w, true) : document.createTextNode(w)));
      const line: Node[] = [];
      parts.forEach((p, i) => { if (i) line.push(document.createTextNode(' ')); line.push(p); });
      line.push(document.createTextNode(' '),
        answered ? wordNode(c.answer, true) : el('span', { class: 'rt-blank', text: '?' }),
        document.createTextNode(c.end));
      card.replaceChildren(el('p', { class: 'rt-line' }, ...line));
      return;
    }
    if (q.task === 'make') {
      const made = answered ? q.pair![1] : null;
      card.replaceChildren(el('p', { class: 'rt-words' }, wordNode(q.shown[0], answered),
        el('span', { class: 'rt-and', text: '→', 'aria-hidden': 'true' }),
        made ? wordNode(made, true) : el('span', { class: 'rt-blank', text: `?${q.rime}` })));
      return;
    }
    const shown = q.task === 'odd' && answered ? q.options : q.shown;
    card.replaceChildren(el('p', { class: 'rt-words' },
      ...shown.map((w) => {
        const n = wordNode(w, marks.includes(w) || (q.task === 'odd' && answered && w !== q.answer));
        if (q.task === 'odd' && answered && w === q.answer) n.classList.add('odd');
        return n;
      })));
  }

  async function finish(q: RhymeQuestion, ok: boolean, picked: string): Promise<boolean> {
    again.hidden = true;
    drawWords(q, true);
    if (ok) sfx.cheer(); else sfx.wrong();
    let said = q.why;
    let note = q.note;
    if (!ok && q.task === 'make') {
      const silly = `${picked}${q.rime}`;
      said = [silly, SAYS.madeUp, q.pair![1]];
      note = `${cap(silly)} is a made-up word. ${q.note}`;
    }
    kit.note(ok ? `${SAYS.yes} ${note}` : note, ok);
    await kit.heard(sayInTurn(ok ? [SAYS.yes, ...said] : said), ok ? 2400 : 3800);
    return ok;
  }

  return {
    node,
    ask: async (step: RhymeStep): Promise<boolean> => {
      let q = rhymeQuestion(step.task, topLevel());
      const key = (x: RhymeQuestion): string => `${x.answer}|${x.shown.join(' ')}|${x.chant?.before ?? ''}`;
      for (let i = 0; i < 20 && recent.includes(key(q)); i += 1) q = rhymeQuestion(step.task, topLevel());
      recent = [...recent, key(q)].slice(-4);
      node.dataset.task = q.task;
      card.dataset.answer = q.answer;
      ask.textContent = q.ask;
      kit.note('');
      drawWords(q, false);
      again.hidden = false;
      again.onclick = () => { sfx.tap(); sayInTurn(q.said); };
      sayInTurn(q.said);
      const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
      kit.choices.revealWord(q.answer, picked);
      /* a word tapped is said, so he hears what he chose */
      if (q.task !== 'same' && q.task !== 'twins' && picked !== q.answer) say(q.labels[picked] ?? picked);
      return finish(q, picked === q.answer, picked);
    },
  };
}
