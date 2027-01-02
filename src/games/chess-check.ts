/* Check! — when the king is attacked.
 *
 * The rule every chess game turns on: a king may never be left where it
 * could be taken. First, is the white king in check — can a black piece
 * reach it? Then which piece gives the check. Then get him out of it: tap a
 * square the king can go to where nothing attacks him. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import {
  CHECK_STEPS, attacks, checkQuestion, kingOf, moves, squareName, type CheckQuestion, type CheckStep, type Kind,
} from '../content/chess';
import { CHECK_SAYS } from '../content/chess-says';
import { mountMaths, type Kit } from './maths-kit';
import { boardView } from './chess-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<CheckStep>({
    id: 'chess-check',
    title: '',
    swash: 'Check!',
    tagline: 'Is the king attacked? Then get him out of it.',
    steps: CHECK_STEPS,
    face: '👑',
    cheer: 'Good looking!',
    build,
  }, root);
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = boardView();
  const node = el('div', { class: 'mx-stage' }, ask, board.node);
  let last: CheckQuestion | undefined;

  async function finish(ok: boolean, how: string): Promise<boolean> {
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(`${ok ? 'Yes! ' : ''}${how}`, ok);
    await kit.say(`${ok ? 'Yes! ' : ''}${how}`, ok ? 2200 : 4200);
    return ok;
  }

  const kindAt = (q: CheckQuestion, sq: number): Kind => q.board.get(sq)!.kind;

  return {
    node,
    ask: async (step: CheckStep): Promise<boolean> => {
      const q = checkQuestion(step, last);
      last = q;
      const king = kingOf('w', q.board)!;
      board.dots([]);
      for (const cls of ['hit', 'miss', 'picked']) board.mark(cls, []);
      board.draw(q.board);
      node.dataset.answer = q.answer.map(squareName).join(' ');
      node.dataset.king = squareName(king);

      if (step.task === 'is') {
        ask.textContent = CHECK_SAYS.is;
        say(ask.textContent);
        const answer = q.check ? 'Yes' : 'No';
        node.dataset.answer = answer;
        const picked = await kit.choices.askWords(['Yes', 'No']);
        kit.choices.revealWord(answer, picked);
        board.mark('picked', [king]);
        if (q.check) {
          board.mark('hit', q.answer);
          board.dots(attacks(q.answer[0], q.board));
        }
        return finish(picked === answer, q.check
          ? CHECK_SAYS.check(kindAt(q, q.answer[0]))
          : CHECK_SAYS.none);
      }

      if (step.task === 'which') {
        ask.textContent = CHECK_SAYS.which;
        say(ask.textContent);
        return new Promise((resolve) => {
          board.onTap(async (sq) => {
            if (q.board.get(sq)?.colour !== 'b') return;
            board.onTap(() => undefined);
            const ok = q.answer.includes(sq);
            board.mark('hit', q.answer);
            board.mark('picked', [king]);
            board.dots(attacks(q.answer[0], q.board));
            if (!ok) board.mark('miss', [sq]);
            resolve(await finish(ok, CHECK_SAYS.gives(kindAt(q, q.answer[0]))));
          });
        });
      }

      /* escape: a square the king can go to that nothing attacks */
      ask.textContent = CHECK_SAYS.escape;
      say(ask.textContent);
      board.mark('picked', [king]);
      return new Promise((resolve) => {
        board.onTap(async (sq) => {
          if (sq === king || q.board.get(sq)?.colour === 'w') return;
          board.onTap(() => undefined);
          const ok = q.answer.includes(sq);
          const step1 = moves(king, q.board).includes(sq);
          if (ok) {
            const after = new Map(q.board);
            after.set(sq, after.get(king)!);
            after.delete(king);
            board.draw(after);
          } else board.mark('miss', [sq]);
          board.mark('hit', q.answer);
          resolve(await finish(ok, ok ? CHECK_SAYS.safe : step1 ? CHECK_SAYS.attacked : CHECK_SAYS.tooFar));
        });
      });
    },
  };
}
