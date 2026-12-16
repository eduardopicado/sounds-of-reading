/* Wow Words: a plain word swapped for one that says more
 * (src/content/wow-words.ts).
 *
 * A picture and a sentence as he might write it, its plain word underlined:
 * "said", "went", "big". He picks the word that fits what is happening, and
 * the plain one is crossed out with the better one written after it, the
 * way he would fix his own writing. The last step leaves the plain word
 * unmarked, and he finds it. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { WOW_STEPS, tokensOf, wowQuestion, type Wow, type WowQuestion, type WowStep } from '../content/wow-words';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<WowStep>({
    id: 'wow-words',
    title: 'Wow',
    swash: 'Words',
    tagline: 'Swap a plain word for one that says more.',
    steps: WOW_STEPS,
    face: '🤩',
    cheer: 'Wow words!',
    build,
  }, root);
}

/** a word as written: what comes before it ('"'), the word, what comes after ('!"') */
const partsOf = (text: string): [string, string, string] => {
  const m = /^([^A-Za-z']*)([A-Za-z']+)([^A-Za-z']*)$/.exec(text);
  return m ? [m[1], m[2], m[3]] : ['', text, ''];
};

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const picture = el('span', { class: 'ww-pic', 'aria-hidden': 'true' });
  const sentence = el('p', { class: 'ww-sentence' });
  const again = el('button', { class: 'btn ghost ww-again', type: 'button', text: '🔊', 'aria-label': 'Hear the sentence' });
  const card = el('div', { class: 'ww-card' }, picture, sentence, again);
  const node = el('div', { class: 'mx-stage ww-stage' }, ask, card);
  let heard = '';
  again.addEventListener('click', () => say(heard));
  let last = '';

  /** the sentence, a word at a time (buttons to tap when `tap`), and the
      plain word's place in it */
  function write(wow: Wow, tap: boolean): { plain: HTMLElement; words: HTMLButtonElement[] } {
    const at = wow.before.split(' ').length - 1;
    const words: HTMLButtonElement[] = [];
    let plain!: HTMLElement;
    const parts = tokensOf(wow.sentence).flatMap(({ text, word }, i) => {
      const [lead, core, tail] = partsOf(text);
      const w = tap
        ? el('button', { class: 'ww-word', type: 'button', text: core, dataset: { word } }) as HTMLButtonElement
        : el('span', { class: i === at ? 'ww-plain' : 'ww-w', text: core });
      if (tap) words.push(w as HTMLButtonElement);
      if (i === at) plain = w;
      const one = el('span', { class: 'ww-token' }, lead, w, tail);
      return i === 0 ? [one] : [' ', one];
    });
    sentence.replaceChildren(...parts);
    return { plain, words };
  }

  /** the plain word crossed out, the better one written after it */
  function better(plain: HTMLElement, wow: Wow): void {
    plain.classList.add('struck');
    plain.after(el('span', { class: 'ww-wow', text: wow.word }));
  }

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  /** the plain word to find: one tap, right or not */
  function spot(q: WowQuestion): Promise<boolean> {
    const { plain, words } = write(q.wow, true);
    return new Promise((resolve) => {
      for (const b of words) {
        b.addEventListener('click', () => {
          if (b.disabled) return;
          for (const w of words) w.disabled = true;
          const ok = b === plain;
          if (!ok) {
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
          }
          better(plain, q.wow);
          void finish(ok, q.why).then(resolve);
        });
      }
    });
  }

  return {
    node,
    ask: async (step: WowStep): Promise<boolean> => {
      let q = wowQuestion(step.task);
      for (let i = 0; i < 20 && q.wow.sentence === last; i += 1) q = wowQuestion(step.task);
      last = q.wow.sentence;
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      picture.textContent = q.wow.picture;
      heard = q.wow.sentence;
      say(q.said);
      if (q.task === 'spot') return spot(q);
      const { plain } = write(q.wow, false);
      const picked = await kit.choices.askWords(q.options);
      kit.choices.revealWord(q.answer, picked);
      better(plain, q.wow);
      return finish(picked === q.answer, q.why);
    },
  };
}
