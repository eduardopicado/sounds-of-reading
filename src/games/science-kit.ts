/* The frame the science games share (src/content/science.ts): a big picture
 * with its words, the question, and the answers; a life cycle to tap in
 * order; and the push-or-pull picture, a thing with a hand pushing it or
 * pulling it by a rope from one side. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import type { SciQuestion, SciStep } from '../content/science';
import { mountMaths, type Kit } from './maths-kit';
import { svg } from '../ui/writing';

export interface ScienceGame {
  id: string;
  title: string;
  swash: string;
  tagline: string;
  steps: SciStep[];
  face: string;
  cheer: string;
  question: (task: string) => SciQuestion;
}

/** the push or the pull: the thing in the middle, the hand on one side */
function forcePicture(f: NonNullable<SciQuestion['force']>): SVGSVGElement {
  const root = svg('svg', { class: 'sc-force', viewBox: '0 0 320 120', role: 'img', 'aria-label': `${f.kind === 'push' ? 'A hand pushing' : 'A hand pulling a rope tied to'} the thing, from the ${f.from}` }) as SVGSVGElement;
  root.append(svg('line', { x1: 0, y1: 100, x2: 320, y2: 100, class: 'sc-ground' }));
  const thing = svg('text', { x: 160, y: 92, 'text-anchor': 'middle', class: 'sc-thing' });
  thing.textContent = f.thing;
  root.append(thing);
  const left = f.from === 'left';
  if (f.kind === 'push') {
    const hand = svg('text', { x: left ? 104 : 216, y: 84, 'text-anchor': 'middle', class: 'sc-hand' });
    hand.textContent = left ? '🫸' : '🫷';
    root.append(hand);
  } else {
    /* a rope from the thing out to a hand holding it */
    root.append(svg('path', { d: left ? 'M130 70 Q90 78 52 64' : 'M190 70 Q230 78 268 64', class: 'sc-rope' }));
    const hand = svg('text', { x: left ? 38 : 282, y: 78, 'text-anchor': 'middle', class: 'sc-hand' });
    hand.textContent = '✊';
    root.append(hand);
  }
  return root;
}

export function mountScience(game: ScienceGame, root: HTMLElement): () => void {
  return mountMaths<SciStep>({
    id: game.id, title: game.title, swash: game.swash, tagline: game.tagline, steps: game.steps, face: game.face, cheer: game.cheer,
    /* the answers are sentences ("Take three slow, deep breaths"): each has a 🔊 */
    hearAnswers: true,
    build: (kit: Kit) => build(kit, game),
  }, root);
}

function build(kit: Kit, game: ScienceGame) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'sc-board' });
  const node = el('div', { class: 'mx-stage sc-stage' }, board, ask);
  let last = '';

  /** tap the stages in order into numbered slots; true if no wrong tap */
  function inOrder(stages: NonNullable<SciQuestion['order']>): Promise<boolean> {
    return new Promise((resolve) => {
      let next = 0;
      let clean = true;
      const slots = el('ol', { class: 'sc-slots' }, ...stages.map(() => el('li', { class: 'sc-slot' })));
      let mixed = [...stages].sort(() => Math.random() - 0.5);
      if (mixed.every((s, i) => s === stages[i])) mixed = [...stages].reverse();
      const card = (s: (typeof stages)[number]): HTMLElement => el('span', { class: 'sc-stagecard' },
        s.pic ? el('span', { class: 'sc-pic', text: s.pic, 'aria-hidden': 'true' }) : null, el('span', { class: 'sc-name', text: s.name }));
      const tray = el('div', { class: 'sc-tray' }, ...mixed.map((s) => {
        const b = el('button', { class: 'sc-card', type: 'button', dataset: { name: s.name } }, card(s)) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (s !== stages[next]) {
            clean = false;
            sfx.wrong();
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
            kit.note(next === 0 ? 'Not that one yet. What comes first?' : 'Not that one yet. What comes next?', false);
            return;
          }
          sfx.tap();
          b.remove();
          slots.children[next].append(card(s));
          next += 1;
          if (next === stages.length) resolve(clean);
        });
        return b;
      }));
      board.replaceChildren(slots, tray);
    });
  }

  async function finish(q: SciQuestion, ok: boolean): Promise<boolean> {
    const said = ok ? `Yes! ${q.why}` : q.why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  return {
    node,
    ask: async (step: SciStep): Promise<boolean> => {
      let q = game.question(step.task);
      for (let i = 0; i < 20 && q.ask + (q.caption ?? '') + (q.picture ?? '') + JSON.stringify(q.force ?? '') === last; i += 1) q = game.question(step.task);
      last = q.ask + (q.caption ?? '') + (q.picture ?? '') + JSON.stringify(q.force ?? '');
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      /* the words under the picture, then the question; a full stop only where the words have none */
      say(q.caption && q.task !== 'living' && q.task !== 'made-of' && q.task !== 'grows' && q.task !== 'property'
        ? `${q.caption}${/[.!?]$/.test(q.caption) ? '' : '.'} ${q.ask}` : q.ask);
      /* the question over a life cycle to put in order, under a picture */
      if (q.order) node.insertBefore(ask, board); else node.insertBefore(board, ask);
      if (q.order) {
        board.replaceChildren();
        const ok = await inOrder(q.order);
        kit.note('', true);
        return finish(q, ok);
      }
      board.replaceChildren(...(q.force ? [forcePicture(q.force)] : []),
        ...(q.picture ? [el('div', { class: 'sc-picture', text: q.picture, 'aria-hidden': 'true' })] : []),
        ...(q.caption ? [el('p', { class: 'sc-caption', text: q.caption })] : []));
      const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
      kit.choices.revealWord(q.answer, picked);
      return finish(q, picked === q.answer);
    },
  };
}
