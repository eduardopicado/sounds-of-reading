/* Formation Coach: who plays where, and the sums in a formation
 * (src/content/formations.ts).
 *
 * Whose job a thing is; where on the pitch a position plays (the pitch
 * drawn with his goal at the bottom, the other team's at the top, and the
 * zones named only once he has answered); the sums in a formation (4-4-2 is
 * 10 outfield players and the goalkeeper makes 11); and a formation to set
 * up, a line at a time, in his own team's colours. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import {
  FORMATION_STEPS, MAKE_SAYS, ZONES, ZONE_LABEL, asSaid, formationQuestion, written, type FormationQuestion, type FormationStep, type Zone,
} from '../content/formations';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<FormationStep>({
    id: 'formation-coach',
    title: 'Formation',
    swash: 'Coach',
    tagline: 'Who plays where, and the sums in 4-4-2.',
    steps: FORMATION_STEPS,
    face: '🏃',
    cheer: 'Great coaching!',
    build,
  }, root);
}

/** where a zone is, said without its name, for a screen reader before he answers */
const ZONE_WHERE: Record<Zone, string> = { attack: "Near their goal", midfield: 'In the middle', defence: 'Near our goal', goal: 'In our goal' };

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'fc-board' });
  const node = el('div', { class: 'mx-stage fc-stage' }, board, ask);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(asSaid(said), ok ? 2400 : 3600);
    return ok;
  }

  /** a player as a dot in his team's colours */
  const dot = (): HTMLElement => el('span', { class: 'fc-dot', vars: { '--kit': kit.us().colours[0], '--trim': kit.us().colours[1] } });

  /** the pitch as zones to tap, his goal at the bottom */
  function pitch(q: FormationQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      const zones = ZONES.map((z) => el('button', { class: `fc-zone ${z}`, type: 'button', dataset: { n: z }, 'aria-label': ZONE_WHERE[z] },
        el('span', { class: 'fc-zone-name', text: '' })) as HTMLButtonElement);
      for (const b of zones) {
        b.addEventListener('click', () => {
          for (const o of zones) o.disabled = true;
          sfx.tap();
          for (const o of zones) {
            o.querySelector('.fc-zone-name')!.textContent = ZONE_LABEL[o.dataset.n as Zone];
            o.classList.toggle('right', o.dataset.n === q.answer);
            o.classList.toggle('wrong', o === b && b.dataset.n !== q.answer);
          }
          void finish(b.dataset.n === q.answer, q.why).then(resolve);
        });
      }
      board.replaceChildren(el('div', { class: 'fc-pitch' },
        el('span', { class: 'fc-end top', text: "⬆ Their goal" }), ...zones, el('span', { class: 'fc-end', text: '⬇ Our goal' })));
    });
  }

  /** a formation as lines of dots, forwards at the top; a hidden line as ? */
  const lines = (f: readonly number[], hidden?: number): HTMLElement => el('div', { class: 'fc-lines', role: 'img', 'aria-label': f.map((n, i) => (i === hidden ? '?' : String(n))).join('-') },
    ...[2, 1, 0].map((i) => el('div', { class: 'fc-line' }, ...(i === hidden ? [el('span', { class: 'fc-q', text: '?' })] : Array.from({ length: f[i] }, dot)))),
    el('div', { class: 'fc-line keeper' }, dot()));

  /** set up the formation a line at a time: true if right the first time Done was tapped */
  function makeIt(q: FormationQuestion): Promise<boolean> {
    const want = q.formation!;
    return new Promise((resolve) => {
      const counts = [0, 0, 0];
      let clean = true;
      const names = ['Defenders', 'Midfielders', 'Forwards'];
      const rows = [2, 1, 0].map((i) => {
        const dots = el('span', { class: 'fc-line-dots' });
        const shown = el('span', { class: 'fc-count', text: '0' });
        const draw = (): void => { dots.replaceChildren(...Array.from({ length: counts[i] }, dot)); shown.textContent = String(counts[i]); };
        const less = el('button', { class: 'fc-step', type: 'button', text: '−', 'aria-label': `One fewer ${names[i].toLowerCase()}` });
        const more = el('button', { class: 'fc-step', type: 'button', text: '+', 'aria-label': `One more ${names[i].toLowerCase()}` });
        less.addEventListener('click', () => { if (counts[i] > 0) { counts[i] -= 1; sfx.tap(); draw(); } });
        more.addEventListener('click', () => { if (counts[i] < 6) { counts[i] += 1; sfx.tap(); draw(); } });
        return el('div', { class: 'fc-make-row', dataset: { line: String(i) } }, el('span', { class: 'fc-make-name', text: names[i] }), less, shown, more, dots);
      });
      const done = el('button', { class: 'btn fc-done', type: 'button', text: '✔ Done' }) as HTMLButtonElement;
      done.addEventListener('click', () => {
        if (counts.every((n, i) => n === want[i])) {
          done.disabled = true;
          for (const b of board.querySelectorAll<HTMLButtonElement>('.fc-step')) b.disabled = true;
          void finish(clean, q.why).then(resolve);
          return;
        }
        clean = false;
        sfx.wrong();
        kit.note(MAKE_SAYS.fix, false);
        say(MAKE_SAYS.fix);
      });
      board.replaceChildren(el('p', { class: 'fc-target', text: written(want) }),
        el('div', { class: 'fc-make' }, ...rows, el('div', { class: 'fc-make-row keeper' }, el('span', { class: 'fc-make-name', text: 'Goalkeeper' }), dot())), done);
    });
  }

  return {
    node,
    ask: async (step: FormationStep): Promise<boolean> => {
      const keyOf = (x: FormationQuestion): string => x.ask + x.answer;
      let q = formationQuestion(step.task);
      for (let i = 0; i < 20 && keyOf(q) === last; i += 1) q = formationQuestion(step.task);
      last = keyOf(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      /* a formation never broken over two lines on screen: 3‑?‑2 */
      ask.textContent = q.ask.replace(/([\d?])-(?=[\d?])/g, '$1\u2011');
      say(asSaid(q.caption ? `${q.caption}. ${q.ask}` : q.ask));
      if (q.task === 'zone') return pitch(q);
      if (q.task === 'make') {
        node.insertBefore(ask, board);
        return makeIt(q);
      }
      node.insertBefore(board, ask);
      if (q.task === 'job') {
        board.replaceChildren(el('p', { class: 'fc-job', text: q.caption! }));
        const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
        kit.choices.revealWord(q.answer, picked);
        return finish(picked === q.answer, q.why);
      }
      board.replaceChildren(lines(q.formation!, q.hidden));
      const picked = await kit.choices.ask(q.options.map(Number));
      kit.choices.reveal(Number(q.answer), picked);
      return finish(picked === Number(q.answer), q.why);
    },
  };
}
