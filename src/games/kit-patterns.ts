/* Kit Patterns: what comes next in a row of shirts? (src/content/patterns.ts)
 *
 * A row of football shirts hung on the line in a pattern: what comes next,
 * the one that is missing, the one that is wrong, the part that repeats,
 * and the row of balls or claps with the same pattern. Then patterns that
 * grow (balls in groups) and shirt numbers going up or down, and their rule.
 * The numbered shirts are in his own team's kit. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { PATTERN_STEPS, THING_NAMES, cap, patternQuestion, shirt, type PatternQuestion, type PatternStep } from '../content/patterns';
import { mountMaths, type Kit } from './maths-kit';
import { kit as kitPicture, type Team } from './teams';

export function mount(root: HTMLElement): () => void {
  return mountMaths<PatternStep>({
    id: 'kit-patterns',
    title: 'Kit',
    swash: 'Patterns',
    tagline: 'Red, blue, red, blue… what comes next?',
    steps: PATTERN_STEPS,
    face: '🎽',
    cheer: 'Pattern spotter!',
    build,
  }, root);
}

/** a pattern's shirt as a team, to be drawn like every other kit */
const asTeam = (id: string): Team => {
  const s = shirt(id);
  return { id: `pattern-${s.id}`, name: s.name, short: s.name, kind: 'club', colours: s.colours, pattern: s.look, shorts: s.colours[1] };
};

/** one shirt, named for a screen reader by how it looks */
const shirtPicture = (id: string, size: number): HTMLElement =>
  el('span', { class: 'kp-shirt', role: 'img', 'aria-label': cap(shirt(id).says), dataset: { shirt: id } }, kitPicture(asTeam(id), size));

/** a ball, a clap or a stamp, for the rows of other things */
const thing = (pic: string): HTMLElement => el('span', { class: 'kp-thing', role: 'img', 'aria-label': THING_NAMES[pic], text: pic });

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'kp-board' });
  const node = el('div', { class: 'mx-stage kp-stage' }, board, ask);
  let last = '';

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2600 : 4000);
    return ok;
  }

  /** the washing line: shirts pegged out, an empty peg where the answer goes */
  function line(q: PatternQuestion, size: number): HTMLElement {
    return el('ol', { class: 'kp-line', 'aria-label': 'The row of shirts' }, ...q.row!.map((id, i) =>
      el('li', { class: id ? 'kp-peg' : 'kp-peg gap', dataset: { i: String(i) } }, id ? shirtPicture(id, size) : el('span', { class: 'kp-q', text: '?', 'aria-label': 'Which shirt?' }))));
  }

  /** wait for a tap on one of these buttons; the others are shut once one is tapped */
  function tapOne(buttons: HTMLButtonElement[]): Promise<HTMLButtonElement> {
    return new Promise((resolve) => {
      for (const b of buttons) {
        b.addEventListener('click', () => {
          for (const o of buttons) o.disabled = true;
          sfx.tap();
          resolve(b);
        });
      }
    });
  }

  /** light the right one, cross the picked one if it is not */
  function mark(buttons: HTMLButtonElement[], answer: string, picked: string): void {
    for (const b of buttons) {
      b.classList.toggle('right', b.dataset.n === answer);
      b.classList.toggle('wrong', b.dataset.n === picked && picked !== answer);
    }
  }

  /** what comes next, or the one missing: a shirt from the choices */
  async function pickShirt(q: PatternQuestion): Promise<boolean> {
    const row = line(q, 60);
    const buttons = q.shirts!.map((id) => el('button', { class: 'kp-choice', type: 'button', dataset: { n: id }, 'aria-label': cap(shirt(id).name) },
      kitPicture(asTeam(id), 64), el('span', { class: 'kp-name', text: cap(shirt(id).name) })) as HTMLButtonElement);
    board.replaceChildren(row, el('div', { class: 'kp-choices' }, ...buttons));
    const picked = (await tapOne(buttons)).dataset.n!;
    mark(buttons, q.answer, picked);
    /* the right shirt goes up on the empty peg */
    const gap = row.querySelector('.kp-peg.gap')!;
    gap.classList.add(picked === q.answer ? 'right' : 'shown');
    gap.replaceChildren(shirtPicture(q.answer, 60));
    return finish(picked === q.answer, q.why);
  }

  /** the shirt that is wrong: tap it on the line */
  async function spotMistake(q: PatternQuestion): Promise<boolean> {
    const pegs = q.row!.map((id, i) => el('button', { class: 'kp-peg', type: 'button', dataset: { n: String(i) }, 'aria-label': `${cap(shirt(id!).name)}, number ${i + 1}` },
      kitPicture(asTeam(id!), 60)) as HTMLButtonElement);
    board.replaceChildren(el('div', { class: 'kp-line tap', role: 'group', 'aria-label': 'The row of shirts' }, ...pegs));
    const picked = (await tapOne(pegs)).dataset.n!;
    mark(pegs, q.answer, picked);
    /* the wrong shirt is changed for the right one */
    const wrong = pegs[Number(q.answer)];
    wrong.replaceChildren(kitPicture(asTeam(q.should!), 60));
    return finish(picked === q.answer, q.why);
  }

  /** the part that repeats, or the row with the same pattern: rows to choose from */
  async function pickRow(q: PatternQuestion): Promise<boolean> {
    const top = line(q, 52);
    const buttons = q.options.map((k) => el('button', { class: 'kp-choice row', type: 'button', dataset: { n: k }, 'aria-label': q.labels[k] },
      ...q.rows![k].map((x) => (THING_NAMES[x] ? thing(x) : shirtPicture(x, 40)))) as HTMLButtonElement);
    board.replaceChildren(top, el('div', { class: 'kp-choices rows' }, ...buttons));
    const picked = (await tapOne(buttons)).dataset.n!;
    mark(buttons, q.answer, picked);
    return finish(picked === q.answer, q.why);
  }

  /** a number pattern: balls in groups, or numbers on his team's shirts */
  async function pickNumber(q: PatternQuestion): Promise<boolean> {
    if (q.groups) {
      board.replaceChildren(el('div', { class: 'kp-groups' },
        ...q.groups.map((n) => el('div', { class: 'kp-group', role: 'img', 'aria-label': `${n} ${n === 1 ? 'ball' : 'balls'}` },
          ...Array.from({ length: n }, () => el('span', { class: 'kp-ball', text: '⚽', 'aria-hidden': 'true' })))),
        el('div', { class: 'kp-group gap' }, el('span', { class: 'kp-q', text: '?' }))));
    } else {
      board.replaceChildren(el('ol', { class: 'kp-line numbers', 'aria-label': 'The shirt numbers' }, ...q.numbers!.map((n) =>
        el('li', { class: n === null ? 'kp-peg gap' : 'kp-peg' }, kitPicture(kit.us(), 64), el('span', { class: 'kp-number', text: n === null ? '?' : String(n) })))));
    }
    if (q.task === 'rule') {
      const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
      kit.choices.revealWord(q.answer, picked);
      return finish(picked === q.answer, q.why);
    }
    const picked = await kit.choices.ask(q.options.map(Number));
    kit.choices.reveal(Number(q.answer), picked);
    const gap = board.querySelector('.gap');
    if (gap && q.groups) gap.replaceChildren(...Array.from({ length: Number(q.answer) }, () => el('span', { class: 'kp-ball', text: '⚽', 'aria-hidden': 'true' })));
    if (gap && q.numbers) gap.querySelector('.kp-number')!.textContent = q.answer;
    return finish(picked === Number(q.answer), q.why);
  }

  return {
    node,
    ask: async (step: PatternStep): Promise<boolean> => {
      const key = (x: PatternQuestion): string => x.ask + JSON.stringify(x.row ?? x.numbers ?? x.groups);
      let q = patternQuestion(step.task);
      for (let i = 0; i < 20 && key(q) === last; i += 1) q = patternQuestion(step.task);
      last = key(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      ask.textContent = q.ask;
      /* the row said as well as shown, up to the empty peg */
      const shown = q.task === 'next' || q.task === 'next2'
        ? `${cap(q.row!.filter((x): x is string => !!x).map((x) => shirt(x).name).join(', '))}. ` : '';
      say(`${shown}${q.ask}`);
      if (q.task === 'next' || q.task === 'next2' || q.task === 'missing') return pickShirt(q);
      if (q.task === 'mistake') return spotMistake(q);
      if (q.task === 'unit' || q.task === 'same') return pickRow(q);
      return pickNumber(q);
    },
  };
}
