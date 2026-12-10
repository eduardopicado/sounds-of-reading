/* Bin Sort: which bin does it go in? (src/content/bins.ts)
 *
 * A thing to throw away, and the yellow, green and red bins: drag it into
 * one, or tap the bin. Then what happens to each bin's things, what a
 * recycled thing is made into, using things again, the tricky ones (a
 * battery goes in no bin at all), and bin night: a pile to sort, every
 * thing into its bin, a wrong one bouncing back out. */

import { el } from '../lib/dom';
import { drag } from '../lib/drag';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { BIN, BIN_STEPS, NIGHT, binQuestion, cap, type Bin, type BinQuestion, type BinStep, type Thing } from '../content/bins';
import { mountMaths, type Kit } from './maths-kit';
import { svg } from '../ui/writing';

export function mount(root: HTMLElement): () => void {
  return mountMaths<BinStep>({
    id: 'bin-sort',
    title: 'Bin',
    swash: 'Sort',
    tagline: 'Yellow, green or red? Put each thing in the right bin.',
    steps: BIN_STEPS,
    face: '♻️',
    cheer: 'Bins all sorted!',
    hearAnswers: true,
    build,
  }, root);
}

/** a wheelie bin with its lid, or for no bin, a drop-off box */
function binArt(bin: Bin): SVGSVGElement {
  const root = svg('svg', { class: 'bn-art', viewBox: '0 0 80 100', 'aria-hidden': 'true' }) as SVGSVGElement;
  const lid = BIN[bin].lid;
  if (bin === 'drop') {
    /* a crate with a slot, and an arrow into it */
    root.append(
      svg('rect', { x: 10, y: 40, width: 60, height: 50, rx: 6, fill: '#5E6B68', stroke: '#C9D2CF', 'stroke-width': 2 }),
      svg('rect', { x: 24, y: 50, width: 32, height: 6, rx: 3, fill: '#22302D' }),
      svg('path', { d: 'M40 6 V30 M30 20 L40 32 L50 20', fill: 'none', stroke: '#FFF6E7', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    );
    return root;
  }
  root.append(
    /* the handle behind, the lid, the body, ridges and wheels */
    svg('rect', { x: 52, y: 6, width: 20, height: 8, rx: 3, fill: '#2B3633' }),
    svg('rect', { x: 6, y: 12, width: 68, height: 14, rx: 5, fill: lid, stroke: 'rgba(0,0,0,.25)', 'stroke-width': 1.5 }),
    svg('path', { d: 'M12 28 H68 L63 88 H17 Z', fill: '#3A4744', stroke: 'rgba(255,246,231,.3)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
    svg('path', { d: 'M28 38 L30 78 M40 38 V78 M52 38 L50 78', stroke: 'rgba(255,246,231,.14)', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    svg('circle', { cx: 22, cy: 90, r: 7, fill: '#1C2422', stroke: '#596663', 'stroke-width': 2 }),
    svg('circle', { cx: 58, cy: 90, r: 7, fill: '#1C2422', stroke: '#596663', 'stroke-width': 2 }),
  );
  return root;
}

/** a thing as a card: its picture and its name */
const card = (t: Thing): HTMLElement => el('span', { class: 'bn-face' },
  el('span', { class: 'bn-pic', text: t.pic, 'aria-hidden': 'true' }), el('span', { class: 'bn-name', text: cap(t.name) }));

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'bn-board' });
  const node = el('div', { class: 'mx-stage bn-stage' }, board, ask);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  /** the bins as buttons, each with a place for what goes in it */
  function binRow(bins: Bin[], tapped: (bin: Bin, button: HTMLButtonElement) => void): HTMLElement {
    return el('div', { class: `bn-bins n${bins.length}` }, ...bins.map((bin) => {
      const b = el('button', {
        /* named by what it shows: "Yellow bin Recycling", "Not in a bin Drop-off" */
        class: 'bn-bin', type: 'button', dataset: { bin }, vars: { '--lid': BIN[bin].lid },
      }, binArt(bin), el('span', { class: 'bn-bin-name', text: BIN[bin].name }), el('span', { class: 'bn-bin-for', text: BIN[bin].for }),
      el('span', { class: 'bn-in' })) as HTMLButtonElement;
      b.addEventListener('click', () => tapped(bin, b));
      return b;
    }));
  }

  /** the bin under a finger, looking through the card it is dragging */
  const binAt = (x: number, y: number): HTMLButtonElement | null => {
    for (const n of document.elementsFromPoint(x, y)) {
      const b = n.closest('.bn-bin');
      if (b instanceof HTMLButtonElement && board.contains(b)) return b;
    }
    return null;
  };

  /** let a card be dragged onto a bin: `dropped` with the bin it was let go
      over, `tapped` when it was only tapped. Safari can send the lift as a
      click on the bin underneath too, so for a moment after a drop the bins
      ignore a tap (`justDropped`) */
  let justDropped = false;
  function draggable(c: HTMLElement, open: () => boolean, dropped: (bin: HTMLButtonElement) => void, tapped: () => void): void {
    let over: HTMLButtonElement | null = null;
    const putBack = (): void => {
      over?.classList.remove('over');
      over = null;
      c.classList.remove('dragging');
      c.style.transform = '';
    };
    drag(c, {
      press: () => open(),
      move: (e, dragging, from) => {
        if (!dragging) return;
        c.classList.add('dragging');
        c.style.transform = `translate(${e.clientX - from.x}px, ${e.clientY - from.y}px)`;
        const now = binAt(e.clientX, e.clientY);
        if (now !== over) { over?.classList.remove('over'); now?.classList.add('over'); over = now; }
      },
      release: (e, dragging) => {
        const under = dragging ? over ?? binAt(e.clientX, e.clientY) : null;
        putBack();
        if (!dragging) { tapped(); return; }
        if (under && !under.disabled) {
          justDropped = true;
          kit.life.later(() => { justDropped = false; }, 0);
          dropped(under);
        }
      },
      cancel: putBack,
    });
  }

  /** one thing into one bin: true if it went in the right one */
  function intoBin(q: BinQuestion): Promise<boolean> {
    const t = q.thing!;
    return new Promise((resolve) => {
      let open = true;
      const thingCard = el('div', { class: 'bn-thing', role: 'img', 'aria-label': cap(t.name), dataset: { pic: t.pic } }, card(t));
      const choose = (bin: Bin, b: HTMLButtonElement): void => {
        if (!open) return;
        open = false;
        for (const other of bins.querySelectorAll<HTMLButtonElement>('.bn-bin')) other.disabled = true;
        const right = bins.querySelector<HTMLButtonElement>(`.bn-bin[data-bin="${t.bin}"]`)!;
        right.classList.add('right');
        if (bin !== t.bin) b.classList.add('wrong');
        /* it lands in the bin it belongs in, wherever he put it */
        thingCard.classList.add('gone');
        right.querySelector('.bn-in')!.append(el('span', { class: 'bn-chip', text: t.pic, 'aria-hidden': 'true' }));
        void finish(bin === t.bin, q.why).then(resolve);
      };
      const bins = binRow(q.bins!, (bin, b) => { if (!justDropped) choose(bin, b); });
      draggable(thingCard, () => open, (b) => choose(b.dataset.bin as Bin, b), () => say(cap(t.name)));
      board.replaceChildren(thingCard, bins);
    });
  }

  /** bin night: every thing in the pile into its bin; true if none went in
      the wrong one first */
  function binNight(q: BinQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      let clean = true;
      let left = q.pile!.length;
      let picked: HTMLButtonElement | null = null;
      const pick = (c: HTMLButtonElement | null): void => {
        picked?.classList.remove('picked');
        picked = c;
        c?.classList.add('picked');
      };
      const put = (c: HTMLButtonElement, b: HTMLButtonElement): void => {
        const t = q.pile!.find((x) => x.pic === c.dataset.pic)!;
        if (b.dataset.bin !== t.bin) {
          clean = false;
          sfx.wrong();
          for (const x of [b, c]) { x.classList.remove('nope'); void x.offsetWidth; x.classList.add('nope'); }
          kit.note(NIGHT.wrong, false);
          say(NIGHT.wrong);
          return;
        }
        sfx.tap();
        pick(null);
        c.remove();
        b.querySelector('.bn-in')!.append(el('span', { class: 'bn-chip', text: t.pic, title: cap(t.name), 'aria-hidden': 'true' }));
        b.classList.remove('nope');
        kit.note('', true);
        left -= 1;
        if (left === 0) {
          for (const x of bins.querySelectorAll<HTMLButtonElement>('.bn-bin')) x.disabled = true;
          void finish(clean, NIGHT.ok).then(resolve);
        }
      };
      const bins = binRow(q.bins!, (_bin, b) => {
        if (justDropped) return;
        if (picked) { put(picked, b); return; }
        kit.note(NIGHT.how, false);
      });
      const pile = el('div', { class: 'bn-pile' }, ...q.pile!.map((t) => {
        const c = el('button', { class: 'bn-thing small', type: 'button', dataset: { pic: t.pic }, 'aria-label': cap(t.name) }, card(t)) as HTMLButtonElement;
        draggable(c, () => left > 0, (b) => { pick(null); put(c, b); }, () => {
          if (picked === c) { pick(null); return; }
          sfx.tap();
          pick(c);
          say(cap(t.name));
        });
        return c;
      }));
      board.replaceChildren(pile, bins);
      kit.note(NIGHT.how, false);
    });
  }

  return {
    node,
    ask: async (step: BinStep): Promise<boolean> => {
      const key = (x: BinQuestion): string => x.ask + x.answer + (x.thing?.pic ?? '') + (x.picture ?? '');
      let q = binQuestion(step.task);
      for (let i = 0; i < 20 && key(q) === last; i += 1) q = binQuestion(step.task);
      last = key(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      say(q.caption ? `${q.caption}. ${q.ask}` : q.ask);
      if (q.pile) {
        node.insertBefore(ask, board);
        return binNight(q);
      }
      node.insertBefore(board, ask);
      if (q.thing) return intoBin(q);
      board.replaceChildren(
        ...(q.bin ? [el('div', { class: 'bn-show', vars: { '--lid': BIN[q.bin].lid } }, binArt(q.bin), el('span', { class: 'bn-bin-name', text: BIN[q.bin].name }))] : []),
        ...(q.picture ? [el('div', { class: 'bn-picture', text: q.picture, 'aria-hidden': 'true' })] : []),
        ...(q.caption ? [el('p', { class: 'bn-caption', text: q.caption })] : []),
      );
      const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
      kit.choices.revealWord(q.answer, picked);
      return finish(picked === q.answer, q.why);
    },
  };
}
