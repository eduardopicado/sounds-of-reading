/* Pixel Code: paint a picture from its code (src/content/pixels.ts).
 *
 * Each row of a 5 × 5 grid comes with its code: "1 ⬜ 3 🟩 1 ⬜". He taps
 * squares to paint them green and taps Done; a square that does not match
 * is marked for him to fix. Then which picture a code makes, which code a
 * row has, and the one square in a picture that does not match its code. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { PIXEL_STEPS, SAYS, SIZE, codeOf, codeWords, pixelQuestion, type PixelQuestion, type PixelStep, type Run } from '../content/pixels';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<PixelStep>({
    id: 'pixel-code',
    title: 'Pixel',
    swash: 'Code',
    tagline: 'A picture written as numbers: paint it from its code.',
    steps: PIXEL_STEPS,
    face: '🟩',
    cheer: 'Code cracked!',
    build,
  }, root);
}

/** a row's code as chips: how many, and a square of the colour */
const codeChips = (code: readonly Run[]): HTMLElement => el('span', { class: 'px-code', role: 'img', 'aria-label': codeWords(code) },
  ...code.map((r) => el('span', { class: 'px-run' }, el('span', { class: 'px-n', text: String(r.n) }),
    el('span', { class: r.green ? 'px-swatch green' : 'px-swatch' }))));

/** a small picture, for choosing between */
const thumb = (rows: readonly string[]): HTMLElement => el('span', { class: 'px-thumb', 'aria-hidden': 'true' },
  ...rows.flatMap((row) => row.split('').map((ch) => el('span', { class: ch === '#' ? 'px-dot green' : 'px-dot' }))));

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'px-board' });
  const node = el('div', { class: 'mx-stage px-stage' }, ask, board);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3600);
    return ok;
  }

  /** rows of squares to paint, each with its code beside it; resolves true
      if right the first time Done was tapped */
  function paint(q: PixelQuestion, rows: number[]): Promise<boolean> {
    const target = rows.map((i) => q.picture.rows[i]);
    return new Promise((resolve) => {
      let clean = true;
      const cells: HTMLButtonElement[][] = target.map((row, ri) => row.split('').map((_, c) => {
        const b = el('button', { class: 'px-cell', type: 'button', 'aria-pressed': 'false', 'aria-label': `Row ${ri + 1}, square ${c + 1}`, dataset: { r: String(ri), c: String(c) } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          sfx.tap();
          b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
          b.classList.remove('off');
        });
        return b;
      }));
      const done = el('button', { class: 'btn px-done', type: 'button', text: '✔ Done' }) as HTMLButtonElement;
      done.addEventListener('click', () => {
        let wrong = 0;
        cells.forEach((row, ri) => row.forEach((b, c) => {
          const green = b.getAttribute('aria-pressed') === 'true';
          const off = green !== (target[ri][c] === '#');
          b.classList.toggle('off', off);
          if (off) wrong += 1;
        }));
        if (wrong) {
          clean = false;
          sfx.wrong();
          kit.note(SAYS.fix, false);
          say(SAYS.fix);
          return;
        }
        done.disabled = true;
        for (const row of cells) for (const b of row) b.disabled = true;
        board.classList.add('made');
        void finish(clean, q.why).then(resolve);
      });
      board.replaceChildren(el('div', { class: 'px-grid' }, ...target.map((row, ri) => el('div', { class: 'px-row' },
        codeChips(codeOf(row)), el('div', { class: 'px-cells' }, ...cells[ri])))), done);
    });
  }

  /** choices drawn as pictures or codes; true if the right one was tapped */
  function choose(q: PixelQuestion, face: (k: string) => HTMLElement): Promise<boolean> {
    return new Promise((resolve) => {
      const buttons = q.options.map((k) => el('button', { class: 'px-choice', type: 'button', dataset: { n: k }, 'aria-label': q.labels[k] }, face(k)) as HTMLButtonElement);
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
      board.append(el('div', { class: 'px-choices' }, ...buttons));
    });
  }

  /** the picture painted with one square wrong: tap it */
  function findBug(q: PixelQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const cells = q.painted!.map((row, ri) => row.split('').map((ch, c) => el('button', {
        class: 'px-cell', type: 'button', 'aria-pressed': String(ch === '#'), 'aria-label': `Row ${ri + 1}, square ${c + 1}`,
        dataset: { r: String(ri), c: String(c) },
      }) as HTMLButtonElement));
      for (const row of cells) {
        for (const b of row) {
          b.addEventListener('click', () => {
            for (const r of cells) for (const o of r) o.disabled = true;
            sfx.tap();
            const bug = cells[q.bug!.r][q.bug!.c];
            bug.classList.add('bug');
            if (b !== bug) b.classList.add('off');
            void finish(b === bug, q.why).then(resolve);
          });
        }
      }
      board.replaceChildren(el('div', { class: 'px-grid' }, ...q.picture.rows.map((row, ri) => el('div', { class: 'px-row' },
        codeChips(codeOf(row)), el('div', { class: 'px-cells' }, ...cells[ri])))));
    });
  }

  return {
    node,
    ask: async (step: PixelStep): Promise<boolean> => {
      const keyOf = (x: PixelQuestion): string => x.task + x.answer + x.picture.name;
      let q = pixelQuestion(step.task);
      for (let i = 0; i < 20 && keyOf(q) === last; i += 1) q = pixelQuestion(step.task);
      last = keyOf(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      board.classList.remove('made');
      ask.textContent = q.ask;
      say(q.ask);
      if (q.task === 'row') return paint(q, [q.row!]);
      if (q.task === 'picture') return paint(q, Array.from({ length: SIZE }, (_, i) => i));
      if (q.task === 'bug') return findBug(q);
      if (q.task === 'which') {
        board.replaceChildren(el('div', { class: 'px-codes' }, ...q.picture.rows.map((row) => codeChips(codeOf(row)))));
        return choose(q, (k) => thumb(q.pictures![k].rows));
      }
      /* which code: the row painted, the codes to choose from */
      const row = q.picture.rows[q.row!];
      board.replaceChildren(el('div', { class: 'px-cells shown', role: 'img', 'aria-label': `A row: ${codeWords(codeOf(row))}` },
        ...row.split('').map((ch) => el('span', { class: ch === '#' ? 'px-cell green' : 'px-cell' }))));
      return choose(q, (k) => codeChips(q.codes![k]));
    },
  };
}
