/* Mirror Kit: paint the other half, like a mirror (src/content/mirror.ts).
 *
 * A picture on a grid with a dashed mirror line down the middle: one half
 * painted, the other half squares to tap. A tap paints a square blue, and
 * where there is yellow a second tap makes it yellow, a third white again.
 * Done checks it; a square that does not match is marked to fix. Then which
 * of three pictures matches itself, the one square on the right that does
 * not, and the mirror lying down across the middle. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import {
  MIRROR_STEPS, PAINT_NAME, SAYS, mirrorQuestion, nextPaint,
  type MirrorQuestion, type MirrorStep, type Paint,
} from '../content/mirror';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<MirrorStep>({
    id: 'mirror-kit',
    title: 'Mirror',
    swash: 'Kit',
    tagline: 'Paint the other half, like a mirror.',
    steps: MIRROR_STEPS,
    face: '🪞',
    cheer: 'Mirror magic!',
    build,
  }, root);
}

const cellName = (r: number, c: number, p: Paint): string => `Row ${r + 1}, square ${c + 1}: ${PAINT_NAME[p]}`;

/** a small picture with its mirror line, for choosing between */
const thumb = (rows: readonly string[]): HTMLElement => el('span', {
  class: 'mir-thumb', 'aria-hidden': 'true', vars: { '--w': String(rows[0].length) },
}, ...rows.flatMap((row) => [...row].map((p) => el('span', { class: 'mir-dot', dataset: { paint: p } }))));

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'mir-board' });
  const node = el('div', { class: 'mx-stage mir-stage' }, ask, board);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3600);
    return ok;
  }

  /** is this square in the half he paints? the right of a line down, the bottom of one across */
  const his = (q: MirrorQuestion, r: number, c: number): boolean =>
    q.axis === 'down' ? c >= q.picture.rows[0].length / 2 : r >= q.picture.rows.length / 2;

  /** the grid, with its mirror line; `cell` makes each square */
  const grid = (q: MirrorQuestion, rows: readonly string[], cell: (r: number, c: number, p: Paint) => HTMLElement): HTMLElement =>
    el('div', { class: `mir-grid ${q.axis}`, vars: { '--w': String(rows[0].length) } },
      ...rows.flatMap((row, r) => [...row].map((p, c) => cell(r, c, p as Paint))));

  /** a square already painted, and not his to change */
  const shown = (r: number, c: number, p: Paint): HTMLElement =>
    el('span', { class: 'mir-cell shown', role: 'img', 'aria-label': cellName(r, c, p), dataset: { paint: p, r: String(r), c: String(c) } });

  /** his half to paint; resolves true if right the first time Done was tapped */
  function paint(q: MirrorQuestion): Promise<boolean> {
    const target = q.picture.rows;
    return new Promise((resolve) => {
      let clean = true;
      const mine: { b: HTMLButtonElement; r: number; c: number }[] = [];
      const view = grid(q, target, (r, c, p) => {
        if (!his(q, r, c)) return shown(r, c, p);
        const b = el('button', {
          class: 'mir-cell', type: 'button', 'aria-label': cellName(r, c, '.'),
          dataset: { paint: '.', r: String(r), c: String(c) },
        }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          sfx.tap();
          const now = nextPaint(b.dataset.paint as Paint, q.colours);
          b.dataset.paint = now;
          b.setAttribute('aria-label', cellName(r, c, now));
          b.classList.remove('off');
        });
        mine.push({ b, r, c });
        return b;
      });
      const done = el('button', { class: 'btn mir-done', type: 'button', text: '✔ Done' }) as HTMLButtonElement;
      done.addEventListener('click', () => {
        let wrong = 0;
        for (const { b, r, c } of mine) {
          const off = b.dataset.paint !== target[r][c];
          b.classList.toggle('off', off);
          if (off) wrong += 1;
        }
        if (wrong) {
          clean = false;
          sfx.wrong();
          kit.note(SAYS.fix, false);
          say(SAYS.fix);
          return;
        }
        done.disabled = true;
        for (const { b } of mine) b.disabled = true;
        board.classList.add('made');
        void finish(clean, q.why).then(resolve);
      });
      board.replaceChildren(view, done);
    });
  }

  /** three pictures: the one the same on both sides */
  function which(q: MirrorQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const buttons = q.options.map((k) => el('button', {
        class: 'mir-choice', type: 'button', dataset: { n: k }, 'aria-label': q.labels[k],
      }, thumb(q.pictures[k])) as HTMLButtonElement);
      for (const b of buttons) {
        b.addEventListener('click', () => {
          for (const o of buttons) o.disabled = true;
          sfx.tap();
          for (const o of buttons) {
            o.classList.toggle('right', o.dataset.n === q.answer);
            o.classList.toggle('wrong', o === b && b.dataset.n !== q.answer);
          }
          void finish(b.dataset.n === q.answer, q.why).then(resolve);
        });
      }
      board.replaceChildren(el('div', { class: 'mir-choices' }, ...buttons));
    });
  }

  /** the picture with one square on the right that does not match: tap it */
  function findBug(q: MirrorQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const mine: HTMLButtonElement[] = [];
      const view = grid(q, q.painted!, (r, c, p) => {
        if (!his(q, r, c)) return shown(r, c, p);
        const b = el('button', {
          class: 'mir-cell', type: 'button', 'aria-label': cellName(r, c, p),
          dataset: { paint: p, r: String(r), c: String(c) },
        }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          for (const o of mine) o.disabled = true;
          sfx.tap();
          const bug = mine.find((o) => o.dataset.r === String(q.bug!.r) && o.dataset.c === String(q.bug!.c))!;
          bug.classList.add('bug');
          if (b !== bug) b.classList.add('off');
          void finish(b === bug, q.why).then(resolve);
        });
        mine.push(b);
        return b;
      });
      board.replaceChildren(view);
    });
  }

  return {
    node,
    ask: async (step: MirrorStep): Promise<boolean> => {
      let q = mirrorQuestion(step.task);
      for (let i = 0; i < 20 && q.answer + q.picture.name === last && q.task !== 'which'; i += 1) q = mirrorQuestion(step.task);
      last = q.answer + q.picture.name;
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      /* the picture to make, for the tests: rows of . b y */
      node.dataset.target = q.picture.rows.join('/');
      board.classList.remove('made');
      ask.textContent = q.ask;
      say(q.ask);
      if (q.task === 'which') return which(q);
      if (q.task === 'bug') return findBug(q);
      return paint(q);
    },
  };
}

