/* Fuel for the Match — eating and drinking for a footballer
 * (src/content/food.ts).
 *
 * Everyday or sometimes; which of the five food groups; match day, before,
 * at half time and after; the group missing from a lunch; the odd one out;
 * and a lunchbox for training to pack, one food from each group, checked
 * when it is full and fixed until it is right. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { FOOD_STEPS, LUNCHBOX, cap, checkLunchbox, food, foodQuestion, type FoodQuestion, type FoodStep } from '../content/food';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<FoodStep>({
    id: 'fuel-for-the-match',
    title: 'Fuel for the',
    swash: 'Match',
    tagline: 'Everyday or sometimes? Food groups, match day, and a lunchbox to pack.',
    steps: FOOD_STEPS,
    face: '🍎',
    cheer: 'Ready for the match!',
    hearAnswers: true,
    build,
  }, root);
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'fu-board' });
  const node = el('div', { class: 'mx-stage fu-stage' }, board, ask);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  /** a food as a card: its picture and its name */
  const card = (pic: string): HTMLElement => el('span', { class: 'fu-food' },
    el('span', { class: 'fu-pic', text: pic, 'aria-hidden': 'true' }), el('span', { class: 'fu-name', text: cap(food(pic).name) }));

  /** pack the lunchbox: true if it was right the first time it was full */
  function lunchbox(q: FoodQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const size = 5;
      const packed: string[] = [];
      let clean = true;
      let checking = false;
      const slots = Array.from({ length: size }, () => el('li', { class: 'fu-slot' }));
      const box = el('ol', { class: 'fu-box', 'aria-label': 'The lunchbox' }, ...slots);
      const buttons = new Map<string, HTMLButtonElement>();

      /** the lunchbox drawn again from what is in it */
      const draw = (): void => {
        slots.forEach((slot, i) => {
          const pic = packed[i];
          if (!pic) { slot.replaceChildren(); return; }
          const out = el('button', { class: 'fu-packed', type: 'button', dataset: { pic }, 'aria-label': `Take out ${food(pic).name}` }, card(pic)) as HTMLButtonElement;
          out.addEventListener('click', () => {
            if (checking) return;
            sfx.tap();
            packed.splice(packed.indexOf(pic), 1);
            buttons.get(pic)!.classList.remove('packed');
            buttons.get(pic)!.disabled = false;
            draw();
          });
          slot.replaceChildren(out);
        });
      };

      async function check(): Promise<void> {
        const wrong = checkLunchbox(packed);
        if (!wrong) {
          checking = true;
          for (const b of node.querySelectorAll<HTMLButtonElement>('.fu-packed, .fu-choice')) b.disabled = true;
          await finish(true, LUNCHBOX.ok);
          resolve(clean);
          return;
        }
        clean = false;
        sfx.wrong();
        /* the sometimes food shakes, to show which one to swap */
        const treat = packed.find((p) => !food(p).group);
        if (treat) {
          const b = box.querySelector<HTMLElement>(`.fu-packed[data-pic="${treat}"]`);
          b?.classList.remove('nope');
          void b?.offsetWidth;
          b?.classList.add('nope');
        }
        kit.note(wrong, false);
        await kit.say(wrong, 1200);
      }

      const tray = el('div', { class: 'fu-tray' }, ...(q.tray ?? []).map((pic) => {
        const f = food(pic);
        const b = el('button', { class: 'fu-choice', type: 'button', dataset: { pic, group: f.group ?? 'sometimes' } }, card(pic)) as HTMLButtonElement;
        buttons.set(pic, b);
        b.addEventListener('click', () => {
          if (checking) return;
          if (packed.length >= size) {
            sfx.wrong();
            kit.note(LUNCHBOX.full, false);
            return;
          }
          sfx.tap();
          packed.push(pic);
          b.classList.add('packed');
          b.disabled = true;
          draw();
          if (packed.length === size) void check();
        });
        return b;
      }));
      board.replaceChildren(el('div', { class: 'fu-lunch' }, el('span', { class: 'fu-lid', text: '🎒', 'aria-hidden': 'true' }), box), tray);
      kit.note(LUNCHBOX.how, false);
    });
  }

  return {
    node,
    ask: async (step: FoodStep): Promise<boolean> => {
      let q = foodQuestion(step.task);
      for (let i = 0; i < 20 && q.ask + q.answer + (q.plate ?? []).join('') === last; i += 1) q = foodQuestion(step.task);
      last = q.ask + q.answer + (q.plate ?? []).join('');
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      say(q.ask);
      if (q.task === 'lunchbox') {
        node.insertBefore(ask, board);
        return lunchbox(q);
      }
      node.insertBefore(board, ask);
      board.replaceChildren(
        ...(q.picture ? [el('div', { class: 'fu-picture', text: q.picture, 'aria-hidden': 'true' })] : []),
        ...(q.caption ? [el('p', { class: 'fu-caption', text: q.caption })] : []),
        ...(q.plate ? [el('div', { class: 'fu-plate', role: 'img', 'aria-label': `A lunch of ${q.plate.map((p) => food(p).name).join(', ')}` },
          ...q.plate.map((p) => el('span', { class: 'fu-on-plate', text: p, title: cap(food(p).name) })))] : []),
      );
      const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
      kit.choices.revealWord(q.answer, picked);
      return finish(picked === q.answer, q.why);
    },
  };
}
