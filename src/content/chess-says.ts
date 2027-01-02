/* What the chess games say, in one place, so the games and the list of
 * recordings (tools/make-audio.ts) can never word a line differently.
 *
 * Board Squares is not here: it says a square's name in almost every line,
 * and 64 squares in every line are too many to record. */

import { BALL_STEPS, CAPTURE_STEPS, FILES, HOME_RULE, PIECES, PIECE_STEPS, VALUE, type Kind } from './chess';

const KINDS = Object.keys(PIECES) as Kind[];
const name = (k: Kind): string => PIECES[k].name;
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Meet the Pieces */
export const PIECES_SAY = {
  reach: (k: Kind): string => `Move the ${name(k)} to the ball.`,
  which: (k: Kind): string => `Tap every ball the ${name(k)} can reach in one move. Then tap Done.`,
  there: (k: Kind): string => `The ${name(k)} got there.`,
  missed: (k: Kind): string => `${PIECES[k].moves} It can go to every square with a dot.`,
  reached: (k: Kind, n: number, blocked: boolean): string =>
    `${PIECES[k].moves}${blocked ? ' It cannot go through its own pawns.' : ''} It can reach ${n} of the balls.`,
};

/** Collect the Balls */
export const BALLS_SAY = {
  ask: (k: Kind): string => `Collect every ball with the ${name(k)}.`,
  done: (used: number, best: number): string => (used <= best
    ? `Every ball in ${plural(used, 'move')}: the fewest there are!`
    : `Every ball in ${plural(used, 'move')}. It can be done in ${best}.`),
};

/** What Can It Take? */
export const TAKES_SAY = {
  take: (mine: Kind): string => `Which black piece can your ${name(mine)} take?`,
  free: (mine: Kind): string => `Your ${name(mine)} can take two pieces. One is guarded. Take the free one.`,
  best: (mine: Kind): string => `Your ${name(mine)} can take two pieces. Take the one worth more.`,
  took: (mine: Kind, it: Kind): string => `Your ${name(mine)} takes the ${name(it)}.`,
  only: (mine: Kind, it: Kind): string => `${PIECES[mine].moves} It can only land on the ${name(it)}.`,
  wasFree: (it: Kind, trap: Kind): string => `The ${name(it)} was free. The ${name(trap)} was guarded by a pawn.`,
  trapped: (mine: Kind, it: Kind, trap: Kind): string =>
    `The ${name(trap)} is guarded by the pawn: take it, and the pawn takes your ${name(mine)} back. The ${name(it)} was free.`,
  worth: (it: Kind, other: Kind): string => `A ${name(it)} is worth ${VALUE[it]}, a ${name(other)} ${VALUE[other]}: take the ${name(it)}.`,
};

/** Check! */
export const CHECK_SAYS = {
  is: 'Is the white king in check? Can a black piece take him?',
  which: 'The white king is in check. Tap the black piece giving check.',
  escape: 'The white king is in check. Move him to a safe square.',
  check: (by: Kind): string => `Check: the black ${name(by)} can take the king. Every dot is a square it attacks.`,
  none: 'No check: no black piece can reach the white king.',
  gives: (by: Kind): string => `The ${name(by)} gives check: it can reach the king.`,
  safe: 'The king is safe there.',
  attacked: 'That square is attacked too: the king would still be in check. The safe squares are ringed.',
  tooFar: 'The king moves one square. The safe squares are ringed.',
};

/** Mate in One */
export const MATE_SAYS = {
  ask: 'White to move. Find the move that checkmates the black king.',
  mate: (by: Kind): string => `Checkmate! The ${name(by)} gives check, and the black king has nowhere to go.`,
  notCheck: 'That is not check.',
  canLeave: (to?: string): string => `That is check, but the king can get out of it${to ? `, to ${to}` : ''}.`,
  was: (by: Kind, to: string): string => `The checkmate is the ${name(by)} to ${to}.`,
};

/** Pawn Wars */
export const PAWNS_SAY = {
  ask: 'Pawn Wars! Get one of your pawns to the other end before the computer does.',
  won: 'You win! Your pawn got to the end.',
  wonAll: 'You win! The computer has no pawns left to move.',
  lost: 'The computer\'s pawn got through. Watch for a pawn that nothing can stop.',
  lostAll: 'The computer wins: you have no pawn that can move.',
};

/** Set Up the Board: a piece by its colour and name, and its square by name */
export const SETUP_SAYS = {
  ask: (piece: string): string => `Where does the ${piece} go? Tap its square.`,
  why: (k: Kind, piece: string, square: string): string => `${HOME_RULE[k]} The ${piece} goes on ${square}.`,
};

/** where each piece starts, white on row 1 and black on row 8, pawns in front */
const HOME_ROW: Kind[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

/** every line the chess games can say, Board Squares' apart */
export function chessLines(): string[] {
  const out = new Set<string>();
  /** said on its own after a miss, and after "Yes!" when he is right */
  const both = (why: string): void => { out.add(why).add(`Yes! ${why}`); };

  for (const step of PIECE_STEPS) {
    for (const k of step.kinds) {
      if (step.task === 'reach') {
        out.add(`${PIECES_SAY.reach(k)} ${PIECES[k].moves}`).add(PIECES_SAY.missed(k));
        both(PIECES_SAY.there(k));
      } else {
        out.add(PIECES_SAY.which(k));
        /* two or three of the balls are ones it can reach */
        for (const n of [2, 3]) both(PIECES_SAY.reached(k, n, step.task === 'blocked'));
      }
    }
  }

  for (const step of BALL_STEPS) out.add(`${BALLS_SAY.ask(step.kind)} ${PIECES[step.kind].moves}`);
  /* the longest puzzle takes 9 moves, and nobody needs more than 20 */
  for (let used = 2; used <= 20; used += 1) for (let best = 2; best <= Math.min(used, 9); best += 1) out.add(BALLS_SAY.done(used, best));

  const taken = KINDS.filter((k) => k !== 'K');
  for (const step of CAPTURE_STEPS) {
    for (const mine of step.kinds) {
      out.add(TAKES_SAY[step.task](mine));
      for (const it of taken) {
        if (step.task === 'take') { both(TAKES_SAY.took(mine, it)); out.add(TAKES_SAY.only(mine, it)); }
        if (step.task === 'free') for (const trap of taken) out.add(TAKES_SAY.trapped(mine, it, trap));
      }
    }
  }
  for (const it of taken) {
    for (const other of taken) {
      both(TAKES_SAY.wasFree(it, other));
      if (VALUE[it] > VALUE[other]) both(TAKES_SAY.worth(it, other));
    }
  }

  out.add(CHECK_SAYS.is).add(CHECK_SAYS.which).add(CHECK_SAYS.escape).add(CHECK_SAYS.attacked).add(CHECK_SAYS.tooFar);
  for (const by of taken) { both(CHECK_SAYS.check(by)); both(CHECK_SAYS.gives(by)); }
  both(CHECK_SAYS.none);
  both(CHECK_SAYS.safe);

  /* every mate is a rook or a queen coming to the black king's back row, and
     he gets away along that row or the one in front of it */
  out.add(MATE_SAYS.ask);
  for (const by of ['R', 'Q'] as Kind[]) {
    out.add(MATE_SAYS.mate(by));
    for (const f of FILES) {
      const was = MATE_SAYS.was(by, `${f}8`);
      out.add(`${MATE_SAYS.notCheck} ${was}`);
      for (const r of [7, 8]) out.add(`${MATE_SAYS.canLeave(`${f}${r}`)} ${was}`);
    }
  }

  for (const line of Object.values(PAWNS_SAY)) out.add(line);

  for (const [colour, home, pawns] of [['white', 1, 2], ['black', 8, 7]] as const) {
    [...FILES].forEach((f, i) => {
      const piece = `${colour} ${name(HOME_ROW[i])}`;
      out.add(SETUP_SAYS.ask(piece)).add(SETUP_SAYS.ask(`${colour} pawn`));
      both(SETUP_SAYS.why(HOME_ROW[i], piece, `${f}${home}`));
      both(SETUP_SAYS.why('P', `${colour} pawn`, `${f}${pawns}`));
    });
  }
  return [...out];
}
