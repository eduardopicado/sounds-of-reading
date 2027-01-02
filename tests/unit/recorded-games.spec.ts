/* The games whose every line is recorded: whatever question comes up and
 * however it is answered, there is a recording to say it, whole or a
 * sentence at a time. With one missing, the voice changes in the middle of
 * the game.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { recordings } from '../../tools/make-audio';
import { clipId, sentencesOf } from '../../src/lib/clip-id';
import { STORY_STEPS, WORDS_STEPS, WORD_STEPS, storyQuestion, wordQuestion, wordsQuestion } from '../../src/content/english';
import {
  FORCE_STEPS, LIFE_STEPS, MATERIAL_STEPS, WEATHER_STEPS, forceQuestion, lifeQuestion, materialQuestion, questionSaid, weatherQuestion,
  type SciQuestion, type SciStep,
} from '../../src/content/science';
import { SAFETY_STEPS, safetyQuestion } from '../../src/content/safety';
import { SPORT_STEPS, sportQuestion } from '../../src/content/feelings';
import { DAY_STEPS, dayQuestion } from '../../src/content/celebrations';
import { FORMATION_STEPS, asSaid, formationQuestion } from '../../src/content/formations';
import { PIXEL_STEPS, pixelQuestion } from '../../src/content/pixels';
import { BLOCKS_STEPS, blocksQuestion, blocksWhy, rightSquare } from '../../src/content/times-blocks';
import { BOARD_STEPS, CLOCK_STEPS, DAYS, MONTHS, SHAPE_STEPS, TIMES_STEPS, askAgain, boardQuestion, clockQuestion, partsWhy, seasonOf, shapeQuestion, sidesOf, spokenSum, sprintFact, sprintSays, timeWords, timesQuestion, type Shape3D } from '../../src/content/maths';
import { BOARD_SAYS, CALENDAR_SAYS, SHAPES_SAY, SHIRT_NOT, SHIRT_SAME } from '../../src/content/maths-says';
import {
  BALL_STEPS, CAPTURE_STEPS, CHECK_STEPS, MATE_STEPS, PIECES, PIECE_STEPS, SETUP_STEPS, ballQuestion, captureQuestion, checkQuestion, inCheck,
  kingOf, legalAll, pieceQuestion, play, setupQuestion, squareName, type Kind,
} from '../../src/content/chess';
import { BALLS_SAY, CHECK_SAYS, MATE_SAYS, PAWNS_SAY, PIECES_SAY, SETUP_SAYS, TAKES_SAY } from '../../src/content/chess-says';
import { MAX_CLAPS, judgeMake } from '../../src/content/music';
import { HELP_SAYS, THEMES } from '../../src/content/word-search';
import { CUTS, SPELL_SAYS } from '../../src/content/foosball';
import { END_OR_INSIDE } from '../../src/content/sort-sets';

const MANY = 300;
const ids = new Set(recordings().map((c) => clipId(c.text)));
/** the sentences of these lines that nothing says: a line needs its own recording, or one for each of its sentences */
const silent = (lines: Iterable<string>): string[] => [...new Set(lines)]
  .filter((l) => !ids.has(clipId(l)))
  .flatMap((l) => sentencesOf(l).filter((s) => !ids.has(clipId(s))));
/** asks each step many times and gathers what is said */
const gather = <S>(steps: readonly S[], said: (step: S) => string[], many = MANY): string[] =>
  steps.flatMap((s) => Array.from({ length: many }, () => said(s)).flat());
/** a reason after a miss, and the one line with "Yes!" when he is right */
const either = (why: string): string[] => [why, `Yes! ${why}`];

describe('every line these games say is recorded', () => {
  it('Word Positions, Opposites and Same, Story Order', () => {
    expect(silent(gather(WORD_STEPS, (s) => { const q = wordQuestion(s.task); return ['Yes!', q.ask, q.why]; }))).toEqual([]);
    expect(silent(gather(WORDS_STEPS, (s) => { const q = wordsQuestion(s.task); return [q.ask, ...either(q.why)]; }))).toEqual([]);
    expect(silent(gather(STORY_STEPS, (s) => { const q = storyQuestion(s.task); return [q.ask, ...either(q.why)]; }))).toEqual([]);
  });

  it('the games in the science frame: science, safety, feelings and special days', () => {
    const games: [SciStep[], (task: string) => SciQuestion][] = [
      [FORCE_STEPS, forceQuestion], [LIFE_STEPS, lifeQuestion], [MATERIAL_STEPS, materialQuestion], [WEATHER_STEPS, weatherQuestion],
      [SAFETY_STEPS, safetyQuestion], [SPORT_STEPS, sportQuestion], [DAY_STEPS, dayQuestion],
    ];
    for (const [steps, question] of games) {
      expect(silent(gather(steps, (s) => { const q = question(s.task); return ['Yes!', questionSaid(q), q.why]; }))).toEqual([]);
    }
  });

  it('Formation Coach, Pixel Code and a chant of his own', () => {
    expect(silent(gather(FORMATION_STEPS, (s) => {
      const q = formationQuestion(s.task);
      return [asSaid(q.caption ? `${q.caption}. ${q.ask}` : q.ask), ...either(asSaid(q.why))];
    }))).toEqual([]);
    expect(silent(gather(PIXEL_STEPS, (s) => { const q = pixelQuestion(s.task); return [q.ask, ...either(q.why)]; }))).toEqual([]);
    const claps = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 0.5);
    expect(silent([3, 4, 5, 6].flatMap((n) => Array.from({ length: MAX_CLAPS }, (_, i) => {
      const { ok, why } = judgeMake({ kind: 'count', n }, claps(i + 1));
      return ok ? `Yes! ${why}` : why;
    })))).toEqual([]);
  });

  it('says a hidden line of a formation as a blank and a sum with its plus, and leaves a whole one as it is written', () => {
    expect(asSaid('4 + 3 is 7, and 3 more makes 10.')).toBe('4 plus 3 is 7, and 3 more makes 10.');
    expect(asSaid('There are 10 outfield players in 4-?-3. How many midfielders?')).toBe('There are 10 outfield players in 4, blank, 3. How many midfielders?');
    expect(asSaid('In 4-3-3, how many forwards are there?')).toBe('In 4-3-3, how many forwards are there?');
  });

  it('Times Table Sprint in English, and Times Table Blocks', () => {
    expect(silent(gather(TIMES_STEPS, (s) => {
      const asked = timesQuestion(s, {});
      return [asked, askAgain(asked)].flatMap((q) => [`${q.a} ${q.op} ${q.b}`, sprintFact(q), sprintSays(q, 'late').en, sprintSays(q, 'wrong').en].map(spokenSum));
    }))).toEqual([]);
    expect(silent(gather(BLOCKS_STEPS, (s) => {
      const q = blocksQuestion(s);
      const any = (): number => 1 + Math.floor(Math.random() * s.size);
      const his = { r: any(), c: any() };
      const answers = q.options ? either(blocksWhy(q))
        : [`Yes! ${blocksWhy(q, q.task === 'twin' ? { r: q.at.c, c: q.at.r } : q.at)}`, `${rightSquare(q, his) ? 'Yes! ' : ''}${blocksWhy(q, his)}`];
      return [q.ask, ...answers].map(spokenSum);
    }))).toEqual([]);
  });

  it('Kit and Ball Shapes, the whiteboard without its grid, and the days, months and seasons', () => {
    expect(silent(gather(SHAPE_STEPS, (s) => {
      const q = shapeQuestion(s);
      switch (s.task) {
        case 'name': return [SHAPES_SAY.name, ...either(SHAPES_SAY.isFlat(q.shape))];
        case 'sides': return [SHAPES_SAY.howMany(q.shape, q.corners), ...either(SHAPES_SAY.both(q.shape))];
        case 'which': return [SHAPES_SAY.which(sidesOf(q.shape)), ...either(SHAPES_SAY.has(q.shape))];
        case 'solid': return [SHAPES_SAY.solid, ...either(SHAPES_SAY.isSolid(q.shape as Shape3D))];
        case 'parts': return either(partsWhy(q.shape as Shape3D, q.part!));
        case 'move': return [q.move!.ask, ...either(q.move!.why)];
        default: return [SHAPES_SAY.shirt, ...Object.values(SHIRT_SAME).flatMap((w) => either(SHAPES_SAY.matches(w))),
          ...Object.values(SHIRT_NOT).flatMap((w) => either(SHAPES_SAY.differs(w)))];
      }
    }))).toEqual([]);
    expect(silent(gather(BOARD_STEPS, (s) => {
      const q = boardQuestion(s);
      switch (s.task) {
        case 'side': return [BOARD_SAYS.side, ...either(BOARD_SAYS.isOn(q.answer))];
        case 'turn': return [BOARD_SAYS.turn(q.facing, q.turn, !!s.compass), ...either(BOARD_SAYS.turned(q.facing, q.turn, !!s.compass))];
        case 'angle': return [BOARD_SAYS.angle, ...either(BOARD_SAYS.isAngle[q.answer])];
        case 'transform': return [BOARD_SAYS.moved, ...either(BOARD_SAYS.isMove[q.done])];
        default: return [];
      }
    }))).toEqual([]);
    expect(silent(gather(CLOCK_STEPS, (s) => {
      if (s.task === 'seasons') { const i = clockQuestion(s).index; return [CALENDAR_SAYS.season(MONTHS[i]), ...either(CALENDAR_SAYS.isSeason(MONTHS[i], seasonOf(i)))]; }
      if (s.task !== 'days' && s.task !== 'months') return [];
      const q = clockQuestion(s);
      const given = (s.task === 'days' ? DAYS : MONTHS)[q.index];
      return [s.task === 'days' ? CALENDAR_SAYS.day(given, q.after) : CALENDAR_SAYS.month(given, q.after),
        ...either(q.after ? CALENDAR_SAYS.inOrder(given, q.answer) : CALENDAR_SAYS.inOrder(q.answer, given))];
    }))).toEqual([]);
  });

  it('the times Short Hand, Long Hand says, with the long hand on a number', () => {
    expect(silent(Array.from({ length: 288 }, (_, i) => timeWords(Math.floor(i / 12), (i % 12) * 5)))).toEqual([]);
  });

  it('chess: the pieces, the balls, taking, setting up and Pawn Wars', () => {
    expect(silent(gather(PIECE_STEPS, (s) => {
      const { kind, reach } = pieceQuestion(s);
      return s.task === 'reach' ? [`${PIECES_SAY.reach(kind)} ${PIECES[kind].moves}`, `Yes! ${PIECES_SAY.there(kind)}`, PIECES_SAY.missed(kind)]
        : [PIECES_SAY.which(kind), ...either(PIECES_SAY.reached(kind, reach.length, s.task === 'blocked'))];
    }))).toEqual([]);
    expect(silent(gather(BALL_STEPS, (s) => {
      const { kind, best } = ballQuestion(s);
      return [`${BALLS_SAY.ask(kind)} ${PIECES[kind].moves}`, ...[0, 1, 5].map((more) => BALLS_SAY.done(best + more, best))];
    }, 30))).toEqual([]);
    expect(silent(gather(CAPTURE_STEPS, (s) => {
      const q = captureQuestion(s);
      const at = (sq: number): Kind => q.board.get(sq)!.kind;
      const other = at(q.takes.find((t) => t !== q.answer) ?? q.answer);
      const why = s.task === 'take' ? [`Yes! ${TAKES_SAY.took(q.kind, at(q.answer))}`, TAKES_SAY.only(q.kind, at(q.answer))]
        : s.task === 'free' ? [`Yes! ${TAKES_SAY.wasFree(at(q.answer), other)}`, TAKES_SAY.trapped(q.kind, at(q.answer), other)]
          : either(TAKES_SAY.worth(at(q.answer), other));
      return [TAKES_SAY[s.task](q.kind), ...why];
    }))).toEqual([]);
    expect(silent(gather(SETUP_STEPS, (s) => {
      const { man, answer } = setupQuestion(s);
      const piece = `${man.colour === 'w' ? 'white' : 'black'} ${PIECES[man.kind].name}`;
      return [SETUP_SAYS.ask(piece), ...either(SETUP_SAYS.why(man.kind, piece, squareName(answer)))];
    }, 100))).toEqual([]);
    expect(silent(Object.values(PAWNS_SAY))).toEqual([]);
  });

  it('chess: check and mate, whatever he plays', () => {
    expect(silent(gather(CHECK_STEPS, (s) => {
      const q = checkQuestion(s);
      if (s.task === 'escape') return [CHECK_SAYS.escape, ...either(CHECK_SAYS.safe), CHECK_SAYS.attacked, CHECK_SAYS.tooFar];
      const by = q.answer.length ? q.board.get(q.answer[0])!.kind : null;
      if (s.task === 'which') return [CHECK_SAYS.which, ...either(CHECK_SAYS.gives(by!))];
      return [CHECK_SAYS.is, ...either(by ? CHECK_SAYS.check(by) : CHECK_SAYS.none)];
    }, 60))).toEqual([]);
    expect(silent(gather(MATE_STEPS, (s) => {
      const q = checkQuestion(s);
      const was = MATE_SAYS.was(q.board.get(q.mates[0].from)!.kind, squareName(q.mates[0].to));
      return [MATE_SAYS.ask, ...legalAll('w', q.board).map((m) => {
        if (q.mates.some((x) => x.from === m.from && x.to === m.to)) return MATE_SAYS.mate(q.board.get(m.from)!.kind);
        const after = play(q.board, m);
        const out = legalAll('b', after).find((x) => x.from === kingOf('b', after));
        return `${inCheck('b', after) ? MATE_SAYS.canLeave(out && squareName(out.to)) : MATE_SAYS.notCheck} ${was}`;
      })];
    }, 40))).toEqual([]);
  });

  it('the hints of Word Search, Foosball Words and Sound Sort, and every word said in them', () => {
    expect(silent([...Object.values(HELP_SAYS), ...Object.values(SPELL_SAYS), END_OR_INSIDE,
      ...THEMES.flatMap((t) => t.words.map((w) => w.shown)), ...CUTS.map((c) => c.word.text)])).toEqual([]);
  });
});
