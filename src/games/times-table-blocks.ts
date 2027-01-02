/* Times Table Blocks: a times table to play with, to 12 × 12.
 *
 * It opens on the whole table, with nothing to get right. He taps a square,
 * or slides a finger over them, and its row and column light up, each in its
 * number's colour, with the sum at the top; the blocks beside it are the
 * same sum built, 5 rows of 6, counted up a row at a time; and the other
 * squares with the same number are ringed. A tap on a number at the edge
 * counts its table along the row or down the column, and the × in the corner
 * counts the square numbers down the diagonal.
 *
 * ▶ Start asks questions on the same table (src/content/times-blocks.ts):
 * find a square, build 3 rows of 4, what is hidden, a square's twin, which
 * number is a square one, build any block of 24. He slides to a square and
 * taps Done, so a finger that lands one off costs nothing, which on a phone,
 * with squares as wide as a fingertip, it often does. Every answer is shown
 * as its block, on the table itself, from the corner: the numbers down the
 * block's last column are its rows counted up.
 *
 * Where it is, looking round or in a question, is one value each (Look,
 * Turn), and the table is drawn from it. */

import { drag } from '../lib/drag';
import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { cancelSpeech, say } from '../lib/speech';
import { TIMES_TOP, spokenSum } from '../content/maths';
import {
  BLOCKS_STEPS, alongLine, blockParts, blockShown, blocksQuestion, blocksWhy, colourOf, lineSaid, lineTitle, rightSquare, sameSquare,
  showsNumber, squareSaid, squareTold, twinOf, waysToMake,
  type BlocksQuestion, type BlocksStep, type Line, type Square,
} from '../content/times-blocks';
import { mountMaths, type Kit, type Lobby } from './maths-kit';

/** none of the last few questions comes straight back */
const RECENT = 6;
/** each number of a table stays lit at least this long as it is counted */
const COUNT_MS = 450;

export function mount(root: HTMLElement): () => void {
  return mountMaths<BlocksStep>({
    id: 'times-table-blocks',
    title: 'Times Table',
    swash: 'Blocks',
    tagline: 'Every sum makes a block.',
    steps: BLOCKS_STEPS,
    face: '🟦',
    cheer: 'Good building!',
    build,
  }, root);
}

/* ── the table ───────────────────────────────────────────────────────── */

/** how the table looks: what each square shows, and how it is lit */
interface Picture {
  /** what is written on a square; nothing for a covered one */
  text: (s: Square) => string;
  /** the row and column numbers lit at the edge */
  row?: number;
  col?: number;
  /** a square's colour, where its row, its column or its line is lit */
  lit?: (s: Square) => string | undefined;
  /** the square it is all about */
  at?: Square;
  /** the block from the corner to here: pale behind the numbers, or built,
      with its rows after `split` striped as the part added on */
  block?: { to: Square; built: boolean; split?: number };
  /** squares with a ring round them: the same number, or the twin */
  ring?: readonly Square[];
  /** the square he chose, if that was not it */
  wrong?: Square;
}

interface Table {
  node: HTMLElement;
  size: number;
  draw: (p: Picture) => void;
}

/** a finger on the table: row 0 is the numbers along the top, column 0 the
    ones down the side */
interface Touch {
  /** may he touch it now? */
  on: () => boolean;
  /** the finger is on this square, pressed or slid there */
  aim: (at: Square) => void;
  /** it lifted here */
  land?: (at: Square) => void;
  /** the edge can be tapped too */
  edge?: boolean;
}

let tables = 0;

function table(size: number, label: string, touch: Touch): Table {
  tables += 1;
  const id = `tt${tables}`;
  const cells: { at: Square; node: HTMLElement }[] = [];
  const first = touch.edge ? 0 : 1;
  const rows = Array.from({ length: size + 1 }, (_, r) => el('div', { role: 'row', class: 'tt-row' },
    ...Array.from({ length: size + 1 }, (__, c) => {
      const head = r === 0 || c === 0;
      const node = el('div', {
        class: head ? 'tt-head' : 'tt-cell', id: `${id}-${r}-${c}`,
        role: r === 0 ? 'columnheader' : c === 0 ? 'rowheader' : 'gridcell',
        text: head ? (r || c ? String(r || c) : '×') : '',
        dataset: { r: String(r), c: String(c) },
        vars: head && (r || c) ? { '--n': colourOf(r || c) } : undefined,
      });
      if (!head && r === c) node.dataset.square = '1';
      cells.push({ at: { r, c }, node });
      return node;
    })));
  const grid = el('div', { class: 'tt-grid', role: 'grid', tabindex: '0', 'aria-label': label, vars: { '--size': String(size + 1) } }, ...rows);

  /* ── a finger, sliding from square to square ── */

  let under: Square | null = null;
  const clamp = (x: number): number => Math.min(size, Math.max(first, x));
  const moveTo = (at: Square): void => {
    if (under && sameSquare(under, at)) return;
    under = at;
    sfx.tap();
    touch.aim(at);
  };
  const where = (e: PointerEvent): Square => {
    const box = grid.getBoundingClientRect();
    return {
      r: clamp(Math.floor(((e.clientY - box.top) / box.height) * (size + 1))),
      c: clamp(Math.floor(((e.clientX - box.left) / box.width) * (size + 1))),
    };
  };
  const lift = (): void => {
    if (under && touch.on()) touch.land?.(under);
    under = null;
  };
  drag(grid, {
    press: (e) => {
      if (!touch.on()) return false;
      moveTo(where(e));
      return true;
    },
    move: (e) => { if (touch.on()) moveTo(where(e)); },
    release: lift,
    cancel: () => { under = null; },
  });

  /* ── the arrow keys, for a keyboard ── */

  let cursor: Square = { r: 1, c: 1 };
  let keyed = false;
  const STEP: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  grid.addEventListener('keydown', (e) => {
    if (!touch.on()) return;
    const step = STEP[e.key];
    if (step) {
      /* the first arrow shows where it is, the next ones move it */
      if (keyed) cursor = { r: clamp(cursor.r + step[0]), c: clamp(cursor.c + step[1]) };
      keyed = true;
      under = null;
      moveTo(cursor);
      grid.setAttribute('aria-activedescendant', `${id}-${cursor.r}-${cursor.c}`);
    } else if ((e.key === 'Enter' || e.key === ' ') && keyed) {
      under = cursor;
      lift();
    } else return;
    e.preventDefault();
  });

  const flag = (node: HTMLElement, name: string, on: string | boolean | undefined): void => {
    if (on) node.dataset[name] = on === true ? '1' : on;
    else delete node.dataset[name];
  };

  return {
    node: el('div', { class: 'tt-card' }, grid),
    size,
    draw(p) {
      flag(grid, 'busy', !!(p.lit || p.block));
      for (const { at, node } of cells) {
        if (!at.r || !at.c) {
          flag(node, 'on', (!!at.r && at.r === p.row) || (!!at.c && at.c === p.col));
          continue;
        }
        const text = p.text(at);
        node.textContent = text;
        node.setAttribute('aria-label', `${at.r} × ${at.c}${text ? `: ${text === '?' ? 'hidden' : text}` : ''}`);
        const inside = !!p.block && at.r <= p.block.to.r && at.c <= p.block.to.c;
        const colour = p.block?.built ? (inside ? colourOf(p.block.to.c) : undefined) : p.lit?.(at);
        if (colour) node.style.setProperty('--n', colour);
        flag(node, 'lit', !!colour && !p.block?.built);
        flag(node, 'block', inside && (p.block!.built ? (at.r > (p.block!.split ?? size) ? 'more' : 'built') : 'pale'));
        flag(node, 'at', !!p.at && sameSquare(at, p.at));
        flag(node, 'ring', p.ring?.some((s) => sameSquare(s, at)));
        flag(node, 'wrong', !!p.wrong && sameSquare(at, p.wrong));
      }
    },
  };
}

const number = (s: Square): string => String(s.r * s.c);
/** the row and the column of a square, each in its own number's colour */
const cross = (at: Square) => (s: Square): string | undefined =>
  s.r === at.r ? colourOf(at.r) : s.c === at.c ? colourOf(at.c) : undefined;

/* ── looking round ───────────────────────────────────────────────────── */

/** what he is looking at on the whole table */
type Look =
  | { kind: 'rest' }
  /** a square, its row and column lit */
  | { kind: 'square'; at: Square }
  /** a table being counted: the first k of its squares lit */
  | { kind: 'counting'; line: Line; k: number }
  /** all of them lit, once it has been, or as his finger rests on the edge */
  | { kind: 'counted'; line: Line };

/** the sum at the top, each number on its own colour */
function sum(at: Square): HTMLElement {
  const n = (x: number): HTMLElement => el('span', { class: 'tt-n', text: String(x), vars: { '--n': colourOf(x) } });
  return el('span', { class: 'tt-sum-line' }, n(at.r), ' × ', n(at.c), ' = ', el('b', { text: number(at) }));
}

/** the sum as blocks: so many rows of so many, each row with the count so far */
function pile(at: Square): HTMLElement {
  return el('div', {
    class: 'tt-pile', role: 'img', 'aria-label': `${at.r} ${at.r === 1 ? 'row' : 'rows'} of ${at.c} blocks`,
    vars: { '--c': String(at.c), '--most': String(Math.max(at.r, at.c)), '--n': colourOf(at.c) },
  }, ...Array.from({ length: at.r }, (_, i) => [
    ...Array.from({ length: at.c }, () => el('i', { class: 'tt-cube' })),
    el('span', { class: 'tt-so-far', text: String((i + 1) * at.c) }),
  ]).flat());
}

function lookRound(kit: Kit): Lobby {
  const top = el('p', { class: 'tt-sum', 'aria-live': 'polite' });
  const blocks = el('div', { class: 'tt-blocks' });
  const told = el('p', { class: 'tt-told' });
  const swap = el('button', { class: 'btn ghost small', type: 'button', text: '🔁 Swap it round' });
  const squares = el('button', { class: 'btn ghost small', type: 'button', text: '🟨 Square numbers' });
  const again = el('button', { class: 'icon-btn', type: 'button', text: '🔊', 'aria-label': 'Say it again' });

  let look: Look = { kind: 'rest' };

  const board = table(TIMES_TOP, 'The times table to 12 × 12', {
    on: () => true,
    edge: true,
    aim: (at) => {
      cancelSpeech();
      if (at.r && at.c) to({ kind: 'square', at });
      else to({ kind: 'counted', line: lineAt(at) });
    },
    land: (at) => {
      if (at.r && at.c) say(squareSaid(at));
      else void count(lineAt(at));
    },
  });

  /** the line an edge number counts: 5 down the side is row 5 */
  const lineAt = (at: Square): Line => (at.r ? { way: 'row', n: at.r } : at.c ? { way: 'col', n: at.c } : { way: 'squares' });

  /** the square he is on, or the count has got to */
  function here(): Square | null {
    switch (look.kind) {
      case 'rest': return null;
      case 'square': return look.at;
      case 'counting': return look.k ? alongLine(look.line)[look.k - 1] : null;
      case 'counted': return alongLine(look.line)[TIMES_TOP - 1];
    }
  }

  function picture(): Picture {
    if (look.kind === 'rest') return { text: number };
    if (look.kind === 'square') {
      const { at } = look;
      return {
        text: number, row: at.r, col: at.c, lit: cross(at), at, block: { to: at, built: false },
        ring: waysToMake(at.r * at.c).filter((s) => !sameSquare(s, at)),
      };
    }
    const at = here() ?? undefined;
    const { line } = look;
    const done = alongLine(line).slice(0, look.kind === 'counting' ? look.k : TIMES_TOP);
    return {
      text: number, at,
      row: line.way === 'row' ? line.n : at?.r, col: line.way === 'col' ? line.n : at?.c,
      lit: (s) => (done.some((d) => sameSquare(d, s)) ? colourOf(line.way === 'squares' ? s.r : line.n) : undefined),
    };
  }

  function to(next: Look): void {
    look = next;
    node.dataset.look = next.kind;
    const at = here();
    board.draw(picture());
    /* as a count starts, what is about to be counted */
    top.replaceChildren(at ? sum(at) : next.kind === 'counting' ? lineTitle(next.line) : 'Tap a square!');
    blocks.replaceChildren(...(at ? [pile(at)] : []));
    const words = at && squareTold(at);
    told.textContent = next.kind === 'rest' ? 'See its blocks. Tap a number at the edge to count its table.'
      : !at ? '' : next.kind === 'square' ? `${words!.block} ${words!.also}` : words!.block;
    swap.disabled = next.kind !== 'square' || next.at.r === next.at.c;
    again.disabled = !at;
  }

  /** count a table, a square at a time, until he taps something else */
  async function count(line: Line): Promise<void> {
    to({ kind: 'counting', line, k: 0 });
    const going = (): boolean => look.kind === 'counting' && look.line === line;
    await kit.say(lineSaid(line), COUNT_MS);
    for (const [i, s] of alongLine(line).entries()) {
      if (!going()) return;
      to({ kind: 'counting', line, k: i + 1 });
      await kit.say(number(s), COUNT_MS);
    }
    if (going()) to({ kind: 'counted', line });
  }

  const land = (at: Square): void => { sfx.tap(); to({ kind: 'square', at }); say(squareSaid(at)); };
  swap.addEventListener('click', () => { if (look.kind === 'square') land(twinOf(look.at)); });
  squares.addEventListener('click', () => { sfx.tap(); void count({ way: 'squares' }); });
  again.addEventListener('click', () => {
    if (look.kind === 'square') say(squareSaid(look.at));
    else if (look.kind !== 'rest') void count(look.line);
  });

  const node = el('div', { class: 'tt-look' },
    el('div', { class: 'tt-top' }, top, again), board.node,
    el('div', { class: 'tt-side' }, blocks, told, el('div', { class: 'tt-buttons' }, swap, squares)));
  to({ kind: 'rest' });

  return {
    node,
    back: '🔢 The whole table',
    reset: () => {
      if (look.kind === 'rest') return;
      cancelSpeech();
      to({ kind: 'rest' });
    },
  };
}

/* ── the questions ───────────────────────────────────────────────────── */

/** how far a question has got */
type Turn =
  /** choosing from the numbers under the table */
  | { kind: 'numbers' }
  /** choosing a square of it, and Done once he is on one */
  | { kind: 'aiming'; on: Square | null }
  /** answered, and the block shown; the square he chose, if it was one */
  | { kind: 'answered'; chosen: Square | null };

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const place = el('div', { class: 'tt-place' });
  const done = el('button', { class: 'btn tt-done', type: 'button', text: '✔ Done' });
  const node = el('div', { class: 'mx-stage tt-stage' }, ask, place, done);

  let q: BlocksQuestion | null = null;
  let turn: Turn = { kind: 'numbers' };
  let board: Table | null = null;
  /** who is waiting for his square */
  let chosen: ((s: Square) => void) | null = null;
  const recent: string[] = [];

  function picture(now: BlocksQuestion): Picture {
    const shown = (s: Square): string => (showsNumber(now, s) ? number(s) : '');
    const blank = now.task === 'build' || now.task === 'make';
    if (turn.kind === 'numbers') {
      if (now.task === 'square') return { text: shown };
      return { text: (s) => (sameSquare(s, now.at) ? '?' : shown(s)), row: now.at.r, col: now.at.c, lit: cross(now.at), at: now.at };
    }
    if (turn.kind === 'aiming') {
      const { on } = turn;
      const ring = now.task === 'twin' ? [now.at] : undefined;
      if (!on) return { text: shown, ring };
      if (blank) return { text: shown, row: on.r, col: on.c, block: { to: on, built: true } };
      return { text: shown, row: on.r, col: on.c, lit: cross(on), at: on, ring };
    }
    /* the block, with its rows counted up down its last column; and for a
       number to build, every other way to make it */
    const to = blockShown(now, turn.chosen);
    const wrong = turn.chosen && !rightSquare(now, turn.chosen) ? turn.chosen : undefined;
    const others = now.task === 'make' ? waysToMake(now.n).filter((s) => !sameSquare(s, to)) : now.task === 'twin' ? [now.at] : [];
    return {
      text: (s) => (shown(s) || (s.c === to.c && s.r <= to.r) || others.some((o) => sameSquare(o, s)) ? number(s) : ''),
      row: to.r, col: to.c, at: to, ring: others, wrong,
      block: { to, built: true, split: blockParts(now)[1] ? blockParts(now)[0] : undefined },
    };
  }

  function to(next: Turn): void {
    turn = next;
    node.dataset.turn = next.kind;
    done.hidden = next.kind === 'numbers' || (next.kind === 'answered' && !next.chosen);
    done.disabled = next.kind !== 'aiming' || !next.on;
    if (q && board) board.draw(picture(q));
  }

  done.addEventListener('click', () => {
    if (turn.kind !== 'aiming' || !turn.on) return;
    sfx.tap();
    chosen?.(turn.on);
  });

  return {
    node,
    lobby: lookRound(kit),
    ask: async (step: BlocksStep): Promise<boolean> => {
      const now = blocksQuestion(step, recent);
      q = now;
      recent.push(now.key);
      if (recent.length > RECENT) recent.shift();
      Object.assign(node.dataset, { task: now.task, r: String(now.at.r), c: String(now.at.c), n: String(now.n) });
      if (board?.size !== now.size) {
        board = table(now.size, `The times table to ${now.size} × ${now.size}`, {
          on: () => turn.kind === 'aiming',
          aim: (on) => to({ kind: 'aiming', on }),
        });
        place.replaceChildren(board.node);
      }
      ask.textContent = now.ask;

      let right: boolean;
      let picked: Square | null = null;
      if (now.options) {
        to({ kind: 'numbers' });
        say(spokenSum(now.ask));
        const n = await kit.choices.ask(now.options);
        kit.choices.reveal(now.n, n);
        right = n === now.n;
      } else {
        to({ kind: 'aiming', on: null });
        say(spokenSum(now.ask));
        picked = await new Promise<Square>((resolve) => { chosen = resolve; });
        chosen = null;
        right = rightSquare(now, picked);
      }
      to({ kind: 'answered', chosen: picked });

      if (right) sfx.cheer(); else sfx.wrong();
      const why = `${right ? 'Yes! ' : ''}${blocksWhy(now, picked)}`;
      kit.note(why, right);
      await kit.say(spokenSum(why), right ? 2800 : 4200);
      return right;
    },
  };
}
