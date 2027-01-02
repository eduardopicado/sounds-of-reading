/* Capture! — taking the other side's pieces.
 *
 * Once he knows how the pieces move: the same moves take a piece, by
 * landing on it. First which black piece his can take (only one can); then
 * the knight, the king and the pawn, which take differently — the pawn on
 * the slant, never straight ahead. Then two he could take, one guarded by
 * a pawn: take the free one, or lose your piece. Then two free ones: take
 * the one worth more (a pawn 1, a knight or bishop 3, a rook 5, a queen 9). */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import {
  CAPTURE_STEPS, attacks, captureQuestion, moves, squareName, type CaptureQuestion, type CaptureStep, type Kind,
} from '../content/chess';
import { TAKES_SAY } from '../content/chess-says';
import { mountMaths, type Kit } from './maths-kit';
import { boardView } from './chess-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<CaptureStep>({
    id: 'chess-capture',
    title: '',
    swash: 'Capture!',
    tagline: 'Take a black piece by landing on it. Which one can you take?',
    steps: CAPTURE_STEPS,
    face: '⚔️',
    cheer: 'Good taking!',
    build,
  }, root);
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = boardView();
  const node = el('div', { class: 'mx-stage' }, ask, board.node);
  let last: CaptureQuestion | undefined;

  return {
    node,
    ask: (step: CaptureStep): Promise<boolean> => new Promise((resolve) => {
      const q = captureQuestion(step, last);
      last = q;
      const kindAt = (sq: number): Kind => q.board.get(sq)!.kind;
      board.dots([]);
      for (const cls of ['hit', 'miss', 'picked']) board.mark(cls, []);
      board.draw(q.board);
      node.dataset.answer = squareName(q.answer);
      node.dataset.takes = q.takes.map(squareName).join(' ');
      ask.textContent = TAKES_SAY[step.task](q.kind);
      say(ask.textContent);

      board.onTap(async (sq) => {
        if (q.board.get(sq)?.colour !== 'b') return;
        board.onTap(() => undefined);
        const ok = sq === q.answer;
        if (q.takes.includes(sq)) {
          /* it takes what he chose, right or not */
          const after = new Map(q.board);
          after.set(sq, after.get(q.from)!);
          after.delete(q.from);
          board.draw(after);
          sfx.take();
        }
        board.mark('hit', [q.answer]);
        if (!ok) board.mark('miss', [sq]);
        let how: string;
        if (step.task === 'take') {
          board.dots(moves(q.from, q.board));
          how = ok ? TAKES_SAY.took(q.kind, kindAt(sq)) : TAKES_SAY.only(q.kind, kindAt(q.answer));
        } else if (step.task === 'free') {
          board.mark('picked', [q.guard!]);
          how = ok ? TAKES_SAY.wasFree(kindAt(q.answer), kindAt(q.trap!)) : TAKES_SAY.trapped(q.kind, kindAt(q.answer), kindAt(q.trap!));
          if (!ok) board.dots(attacks(q.guard!, q.board));
        } else {
          const other = q.takes.find((t) => t !== q.answer)!;
          how = TAKES_SAY.worth(kindAt(q.answer), kindAt(other));
        }
        if (ok) sfx.cheer(); else sfx.wrong();
        kit.note(`${ok ? 'Yes! ' : ''}${how}`, ok);
        await kit.say(`${ok ? 'Yes! ' : ''}${how}`, ok ? 2400 : 4200);
        resolve(ok);
      });
    }),
  };
}
