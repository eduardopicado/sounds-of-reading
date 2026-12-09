/* Mix the Kit: mixing paint for a team's colours (src/content/paint.ts).
 *
 * Two pots of paint and a bowl: what do they make? Which two make green?
 * White to make a colour lighter, black to make it darker, and the colours
 * no paints mix to make. Then a team's kit to paint: tap the pots to put
 * paint in the bowl, watch it mix, and paint the shirt. Every colour has
 * its name beside it, and is said. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import {
  COLOUR, KIT_SAYS, PAINT_STEPS, POTS, bowlColour, cap, mixOf, paintQuestion, recipe, type PaintQuestion, type PaintStep, type Pot,
} from '../content/paint';
import { mountMaths, type Kit } from './maths-kit';
import { kit as kitPicture, type Team } from './teams';

export function mount(root: HTMLElement): () => void {
  return mountMaths<PaintStep>({
    id: 'mix-the-kit',
    title: 'Mix the',
    swash: 'Kit',
    tagline: 'Red and yellow make… ? Mix paint for a team\'s colours.',
    steps: PAINT_STEPS,
    face: '🎨',
    cheer: 'What a painter!',
    build,
  }, root);
}

/** a blob of paint with its name under it */
const blob = (colour: string, name = colour): HTMLElement => el('span', { class: 'mk-paint-blob' },
  el('span', { class: 'mk-blob', vars: { '--paint': COLOUR[colour] ?? colour }, 'aria-hidden': 'true' }),
  el('span', { class: 'mk-name', text: cap(name) }));

/** a plain shirt in one colour, to paint */
const shirt = (colour: string): SVGSVGElement => {
  const team: Team = { id: 'paint', name: 'paint', short: 'paint', kind: 'club', colours: [colour, '#FFFFFF'], pattern: 'plain', shorts: '#FFFFFF' };
  return kitPicture(team, 120);
};

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'mk-board' });
  const node = el('div', { class: 'mx-stage mk-stage' }, board, ask);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2400 : 3800);
    return ok;
  }

  /** paints going into a bowl: red + yellow = ?, or for what to add, red + ? */
  const sum = (pots: readonly Pot[]): HTMLElement => el('div', { class: 'mk-sum', role: 'img', 'aria-label': `${pots.join(' and ')} paint, mixed` },
    ...pots.flatMap((p, i) => [...(i ? [el('span', { class: 'mk-op', text: '+', 'aria-hidden': 'true' })] : []), blob(p)]),
    el('span', { class: 'mk-op', text: pots.length === 1 ? '+' : '=', 'aria-hidden': 'true' }),
    el('span', { class: 'mk-paint-blob' }, el('span', { class: 'mk-blob mk-unknown', text: '?', 'aria-hidden': 'true' }), el('span', { class: 'mk-name', text: ' ' })));

  /** the choices, each with its paint beside its name; true if the right one was tapped */
  function choose(q: PaintQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const buttons = q.options.map((o) => {
        /* a pair is two blobs; a colour is one */
        const paints = q.task === 'which' ? o.split('+') : [o];
        return el('button', { class: 'mk-choice', type: 'button', dataset: { n: o }, 'aria-label': q.labels[o] },
          ...paints.map((p) => el('span', { class: 'mk-blob small', vars: { '--paint': COLOUR[p] }, 'aria-hidden': 'true' })),
          el('span', { class: 'mk-name', text: q.labels[o] })) as HTMLButtonElement;
      });
      for (const b of buttons) {
        b.addEventListener('click', () => {
          for (const o of buttons) o.disabled = true;
          sfx.tap();
          const picked = b.dataset.n!;
          for (const o of buttons) {
            o.classList.toggle('right', o.dataset.n === q.answer);
            o.classList.toggle('wrong', o === b && picked !== q.answer);
          }
          /* the bowl fills with what they make */
          const unknown = board.querySelector<HTMLElement>('.mk-unknown');
          if (unknown && q.pots) {
            /* what they make; or, for what to add, the paint that is added */
            const shown = q.pots.length === 1 ? q.answer : mixOf(q.pots) ?? '';
            unknown.textContent = '';
            unknown.style.setProperty('--paint', q.pots.length === 1 ? COLOUR[q.answer] : bowlColour(q.pots));
            unknown.classList.remove('mk-unknown');
            unknown.nextElementSibling!.textContent = cap(shown);
          }
          void finish(picked === q.answer, q.why).then(resolve);
        });
      }
      board.append(el('div', { class: 'mk-choices' }, ...buttons));
    });
  }

  /** the kit to paint: pots into the bowl, then paint the shirt; true if
      right the first time it was painted */
  function paintKit(q: PaintQuestion): Promise<boolean> {
    const job = q.kit!;
    const want = recipe(job.colour);
    return new Promise((resolve) => {
      const chosen = new Set<Pot>();
      let tries = 0;
      const picture = el('div', { class: 'mk-shirt', role: 'img', 'aria-label': `${cap(job.team)}'s shirt, not painted yet` }, shirt('#FFFDF8'));
      const bowl = el('span', { class: 'mk-blob mk-bowl', 'aria-hidden': 'true' });
      const bowlName = el('span', { class: 'mk-name', text: 'Empty' });
      const paint = el('button', { class: 'btn mk-go', type: 'button', text: '🖌️ Paint it', disabled: 'disabled' }) as HTMLButtonElement;
      const pots = POTS.map((p) => {
        const b = el('button', { class: 'mk-pot', type: 'button', dataset: { pot: p }, 'aria-pressed': 'false', 'aria-label': `${cap(p)} paint` },
          el('span', { class: 'mk-blob', vars: { '--paint': COLOUR[p] }, 'aria-hidden': 'true' }), el('span', { class: 'mk-name', text: cap(p) })) as HTMLButtonElement;
        b.addEventListener('click', () => {
          sfx.tap();
          if (chosen.has(p)) chosen.delete(p); else chosen.add(p);
          show();
        });
        return b;
      });
      /** the bowl, the pots pressed, and the button, from what is in the bowl */
      const show = (): void => {
        const inBowl = [...chosen];
        bowl.style.setProperty('--paint', bowlColour(inBowl));
        bowlName.textContent = !inBowl.length ? 'Empty' : inBowl.length === 1 ? cap(inBowl[0]) : cap(mixOf(inBowl) ?? 'muddy');
        for (const b of pots) b.setAttribute('aria-pressed', String(chosen.has(b.dataset.pot as Pot)));
        paint.disabled = !inBowl.length;
      };
      paint.addEventListener('click', () => {
        const inBowl = [...chosen];
        picture.replaceChildren(shirt(bowlColour(inBowl)));
        const made = inBowl.length === 1 ? inBowl[0] : mixOf(inBowl);
        if (made === job.colour) {
          for (const b of [...pots, paint]) b.disabled = true;
          picture.setAttribute('aria-label', `${cap(job.team)}'s shirt, painted ${job.colour}`);
          void finish(tries === 0, q.why).then(resolve);
          return;
        }
        tries += 1;
        sfx.wrong();
        /* the second time, the paints it takes light up */
        const line = tries >= 2 ? KIT_SAYS.shown(job.colour) : made ? KIT_SAYS.notYet(made, job.colour) : KIT_SAYS.muddy(job.colour);
        if (tries >= 2) for (const b of pots) b.classList.toggle('hint', want.includes(b.dataset.pot as Pot));
        kit.note(line, false);
        say(line);
        chosen.clear();
        show();
      });
      board.replaceChildren(
        el('div', { class: 'mk-job' }, el('span', { class: 'mk-team', text: job.pic, 'aria-hidden': 'true' }), picture),
        el('div', { class: 'mk-table' }, el('div', { class: 'mk-pots' }, ...pots),
          el('div', { class: 'mk-mixing' }, el('span', { class: 'mk-paint-blob' }, bowl, bowlName), paint)),
      );
      kit.note(KIT_SAYS.how, false);
      show();
    });
  }

  return {
    node,
    ask: async (step: PaintStep): Promise<boolean> => {
      const keyOf = (x: PaintQuestion): string => x.ask + x.answer;
      let q = paintQuestion(step.task);
      for (let i = 0; i < 20 && keyOf(q) === last; i += 1) q = paintQuestion(step.task);
      last = keyOf(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      say(q.ask);
      if (q.kit) {
        node.insertBefore(ask, board);
        return paintKit(q);
      }
      node.insertBefore(board, ask);
      board.replaceChildren(...(q.pots ? [sum(q.pots)] : []), ...(q.colour ? [blob(q.colour)] : []));
      return choose(q);
    },
  };
}
