/* Then and Now — how everyday things have changed (src/content/history.ts).
 *
 * Which of two is from longer ago; what we use today for a job people did
 * long ago; three things put in order, oldest first; what life was like
 * when his grandparents were six, with something to go and ask them; and
 * football long ago. In English or Portuguese, with the flags, like the
 * geography games. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { HISTORY_STEPS, SAYS, historyQuestion, type HistoryQuestion, type HistoryStep, type Thing } from '../content/history';
import type { Both } from '../content/pt';
import { mountMaths, type Kit } from './maths-kit';
import { GEO_LANG, langSwitch, speak, speakTurn, talkMs } from './lang-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<HistoryStep>({
    id: 'then-and-now',
    title: 'Then and',
    swash: 'Now',
    tagline: 'Long ago or today? How things have changed.',
    steps: HISTORY_STEPS,
    face: '🕰️',
    cheer: 'Good history detective work!',
    build,
  }, root);
}

function build(kit: Kit) {
  const langs = langSwitch(GEO_LANG);
  const lang = () => langs.lang();
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'tn-board' });
  const node = el('div', { class: 'mx-stage tn-stage' }, langs.node, board, ask);
  let retext: () => void = () => undefined;
  langs.onChange(() => retext());
  let last = '';

  const card = (t: Thing): HTMLElement => el('span', { class: 'tn-thing' },
    el('span', { class: 'tn-pic', text: t.pic, 'aria-hidden': 'true' }), el('span', { class: 'tn-name', text: t.name[lang()] }));

  /** tap the things oldest first into numbered slots; true if no wrong tap */
  function inOrder(things: Thing[]): Promise<boolean> {
    return new Promise((resolve) => {
      let next = 0;
      let clean = true;
      const slots = el('ol', { class: 'tn-slots' }, ...things.map(() => el('li', { class: 'tn-slot' })));
      let mixed = [...things].sort(() => Math.random() - 0.5);
      if (mixed.every((t, i) => t === things[i])) mixed = [...things].reverse();
      const tray = el('div', { class: 'tn-tray' }, ...mixed.map((t) => {
        const b = el('button', { class: 'tn-card', type: 'button', dataset: { pic: t.pic } }, card(t)) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (t !== things[next]) {
            clean = false;
            sfx.wrong();
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
            const hint: Both = next === 0
              ? { en: 'Not that one yet. Which is the oldest?', pt: 'Esse ainda não. Qual é o mais antigo?' }
              : { en: 'Not that one yet. Which came next?', pt: 'Esse ainda não. Qual veio depois?' };
            kit.note(hint[lang()], false);
            return;
          }
          sfx.tap();
          b.remove();
          slots.children[next].append(card(t));
          next += 1;
          if (next === things.length) resolve(clean);
        });
        return b;
      }));
      board.replaceChildren(el('div', { class: 'tn-ends', 'aria-hidden': 'true' },
        el('span', { class: 'tn-end', dataset: { side: 'then' } }), el('span', { class: 'tn-end', dataset: { side: 'now' } })), slots, tray);
      const ends = board.querySelectorAll<HTMLElement>('.tn-end');
      retext = () => {
        ask.textContent = '';
        ends[0].textContent = lang() === 'pt' ? '⏳ Mais antigo' : '⏳ Oldest';
        ends[1].textContent = lang() === 'pt' ? 'Mais novo ✨' : 'Newest ✨';
        for (const n of board.querySelectorAll<HTMLElement>('.tn-name')) {
          const pic = n.parentElement!.querySelector('.tn-pic')!.textContent;
          const t = things.find((x) => x.pic === pic);
          if (t) n.textContent = t.name[lang()];
        }
      };
    });
  }

  async function finish(q: HistoryQuestion, ok: boolean): Promise<boolean> {
    if (ok) sfx.cheer(); else sfx.wrong();
    const lines: Both[] = ok ? [SAYS.yes, q.why] : [q.why];
    const show = (): void => kit.note(lines.map((l) => l[lang()]).join(' '), ok);
    show();
    const was = retext;
    retext = () => { was(); show(); };
    const now = lang();
    await kit.said((end) => speakTurn(lines, now, end), ok ? 2600 : 4200, talkMs(lines));
    return ok;
  }

  return {
    node,
    ask: async (step: HistoryStep): Promise<boolean> => {
      let q = historyQuestion(step.task);
      for (let i = 0; i < 20 && q.ask.en + q.answer === last; i += 1) q = historyQuestion(step.task);
      last = q.ask.en + q.answer;
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      speak(q.ask, lang());
      if (q.order) {
        const done = inOrder(q.order);
        const inner = retext;
        retext = () => { inner(); ask.textContent = q.ask[lang()]; };
        node.insertBefore(ask, board);
        retext();
        const ok = await done;
        kit.note('', true);
        return finish(q, ok);
      }
      node.insertBefore(board, ask);
      const caption = el('p', { class: 'tn-caption' });
      board.replaceChildren(...(q.picture ? [el('div', { class: 'tn-picture', text: q.picture, 'aria-hidden': 'true' })] : []), ...(q.caption ? [caption] : []));
      const label = (k: string): string => { const l = q.labels[k]; return `${l.pic ? `${l.pic} ` : ''}${l[lang()]}`; };
      retext = () => { ask.textContent = q.ask[lang()]; if (q.caption) caption.textContent = q.caption[lang()]; kit.choices.relabel(label); };
      const asked = kit.choices.askWords(q.options, label);
      retext();
      const picked = await asked;
      kit.choices.revealWord(q.answer, picked);
      return finish(q, picked === q.answer);
    },
  };
}
