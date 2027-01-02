/* What the maths games say that is always the same words: the flat shapes
 * and shirts of Kit and Ball Shapes, the sides, turns, corners and flips of
 * Coach's Whiteboard, the days, months and seasons of Match Clock, and the
 * times Short Hand, Long Hand reads out. The games and the list of
 * recordings (tools/make-audio.ts) both take their words from here, so a
 * line can never be worded one way and recorded another.
 *
 * Whiteboard's moves and Match Clock's times are not here: they put two or
 * three numbers in one line, and that is too many lines to record. */

import {
  DAYS, DIRS, MONTHS, NORTH_OF, SHAPES_3D, SHAPE_STEPS, TURN_NAME, clockHour, seasonOf, sidesOf, timeWords, turnWhy, turned,
  type Dir, type Shape3D, type Turn,
} from './maths';

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const article = (name: string): string => (/^[aeiou]/.test(name) ? `an ${name}` : `a ${name}`);

/** every line once, and again after "Yes!" where it follows a right answer */
class Lines {
  readonly out = new Set<string>();
  ask(...lines: string[]): void { for (const l of lines) this.out.add(l); }
  why(...lines: string[]): void { for (const l of lines) this.out.add(l).add(`Yes! ${l}`); }
}

/* ── Kit and Ball Shapes ──────────────────────────────────────────────── */

const LIKE: Record<Shape3D, string> = {
  sphere: 'like a ball', cube: 'like a dice', cylinder: 'like a drink can', cone: 'like a training cone', 'rectangular prism': 'like a boot box',
};

/** the shirts: what each design has that makes its two halves the same, or not */
export const SHIRT_SAME = { stripe: 'a stripe down the middle', sleeves: 'both sleeves the same', band: 'a band across', star: 'a star in the middle' };
export const SHIRT_NOT = {
  badge: 'the badge is only on one side', sleeve: 'one sleeve is a different colour',
  sash: 'the sash goes across one way', stripe: 'the stripe is only on one side',
};

export const SHAPES_SAY = {
  name: 'What shape is this?',
  isFlat: (shape: string): string => (sidesOf(shape) ? `It's ${article(shape)}: ${sidesOf(shape)} sides.` : 'It\'s a circle: round, with no corners.'),
  howMany: (shape: string, corners: boolean): string => `How many ${corners ? 'corners' : 'sides'} has this ${shape}?`,
  both: (shape: string): string => `${cap(article(shape))} has ${sidesOf(shape)} sides and ${sidesOf(shape)} corners.`,
  which: (sides: number): string => `Which shape has ${sides} sides?`,
  has: (shape: string): string => `${cap(article(shape))} has ${sidesOf(shape)} sides.`,
  solid: 'What is this solid shape called?',
  isSolid: (shape: Shape3D): string => `It's ${article(shape)}, ${LIKE[shape]}.`,
  shirt: 'Is this shirt the same on both sides of the line?',
  matches: (why: string): string => `Yes: ${why}, so both halves match, like a mirror.`,
  differs: (why: string): string => `No: ${why}.`,
};

export function shapeLines(): string[] {
  const l = new Lines();
  l.ask(SHAPES_SAY.name, SHAPES_SAY.solid, SHAPES_SAY.shirt);
  for (const step of SHAPE_STEPS) {
    for (const shape of step.shapes) {
      if (step.task === 'name') l.why(SHAPES_SAY.isFlat(shape));
      if (step.task === 'sides') { l.ask(SHAPES_SAY.howMany(shape, false), SHAPES_SAY.howMany(shape, true)); l.why(SHAPES_SAY.both(shape)); }
      if (step.task === 'which') { l.ask(SHAPES_SAY.which(sidesOf(shape))); l.why(SHAPES_SAY.has(shape)); }
    }
  }
  for (const shape of SHAPES_3D) l.why(SHAPES_SAY.isSolid(shape));
  for (const why of Object.values(SHIRT_SAME)) l.why(SHAPES_SAY.matches(why));
  for (const why of Object.values(SHIRT_NOT)) l.why(SHAPES_SAY.differs(why));
  return [...l.out];
}

/* ── Coach's Whiteboard ───────────────────────────────────────────────── */

/** Year 2's turns, by the way a clock goes; Years 3 and 4 have TURN_NAME */
const TURN_WORDS: Partial<Record<Turn, string>> = {
  'quarter-clockwise': 'a quarter turn clockwise, the way a clock goes',
  'quarter-anticlockwise': 'a quarter turn anticlockwise, the other way',
  half: 'a half turn',
};

export const BOARD_SAYS = {
  side: 'Is the ball on the left or the right of the keeper?',
  isOn: (side: string): string => `The ball is on the ${side} of the keeper.`,
  turn: (from: Dir, turn: Turn, compass: boolean): string =>
    `He is facing ${compass ? NORTH_OF[from] : from}. He makes ${compass ? TURN_NAME[turn] : TURN_WORDS[turn]}. Which way is he facing now?`,
  turned: (from: Dir, turn: Turn, compass: boolean): string => (compass ? turnWhy(from, turn)
    : `From ${from}, ${TURN_NAME[turn]} leaves him facing ${turned(from, turn)}.`),
  angle: 'Is this corner a right angle? Or is it smaller, or bigger?',
  isAngle: {
    right: 'A right angle: a square corner, like the corner of a page.',
    smaller: 'Smaller than a right angle: it is sharper than the square corner of a page.',
    bigger: 'Bigger than a right angle: it opens wider than the square corner of a page.',
  } as Record<string, string>,
  moved: 'The coach moved the shape. Was it a flip, a slide or a turn?',
  isMove: {
    slide: 'A slide: it moved along but still faces the same way.',
    flip: 'A flip: it is the other way round, like in a mirror.',
    turn: 'A turn: it spun round, like the hands of a clock.',
  },
};

export function whiteboardLines(): string[] {
  const l = new Lines();
  l.ask(BOARD_SAYS.side, BOARD_SAYS.angle, BOARD_SAYS.moved);
  l.why(BOARD_SAYS.isOn('left'), BOARD_SAYS.isOn('right'), ...Object.values(BOARD_SAYS.isAngle), ...Object.values(BOARD_SAYS.isMove));
  for (const from of DIRS) {
    for (const turn of Object.keys(TURN_NAME) as Turn[]) {
      for (const compass of turn in TURN_WORDS ? [false, true] : [true]) {
        l.ask(BOARD_SAYS.turn(from, turn, compass));
        l.why(BOARD_SAYS.turned(from, turn, compass));
      }
    }
  }
  return [...l.out];
}

/* ── Match Clock: the days, the months and the seasons ────────────────── */

/** the three months of a season, in the order they come: summer runs over new year */
export const monthsOf = (season: string): string[] =>
  (season === 'Summer' ? ['December', 'January', 'February'] : MONTHS.filter((_, i) => seasonOf(i) === season));

export const CALENDAR_SAYS = {
  day: (given: string, after: boolean): string => `Training is on ${given}. The match is the day ${after ? 'after' : 'before'}. What day is the match?`,
  month: (given: string, after: boolean): string => `It's ${given}. What month comes ${after ? 'next' : 'before'}?`,
  inOrder: (first: string, second: string): string => `${first}, then ${second}.`,
  season: (month: string): string => `The match is in ${month}. Which season is it in Australia?`,
  isSeason: (month: string, season: string): string => `${month} is in ${season}. ${season} is ${monthsOf(season).join(', ')}.`,
};

export function dayAndMonthLines(): string[] {
  const l = new Lines();
  for (const names of [DAYS, MONTHS]) {
    names.forEach((name, i) => {
      for (const after of [true, false]) l.ask(names === DAYS ? CALENDAR_SAYS.day(name, after) : CALENDAR_SAYS.month(name, after));
      l.why(CALENDAR_SAYS.inOrder(name, names[(i + 1) % names.length]));
    });
  }
  MONTHS.forEach((month, i) => { l.ask(CALENDAR_SAYS.season(month)); l.why(CALENDAR_SAYS.isSeason(month, seasonOf(i))); });
  return [...l.out];
}

/* ── Short Hand, Long Hand: the time it reads out ─────────────────────── */

/** every time the long hand is on a number; the minutes between are the device voice's */
export const timeLines = (): string[] =>
  Array.from({ length: 12 * 12 }, (_, i) => timeWords(clockHour(Math.floor(i / 12)), (i % 12) * 5));
