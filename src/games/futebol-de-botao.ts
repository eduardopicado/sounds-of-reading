/* Futebol de Botão — hit the ball at an angle.
 *
 * One ball, always in the same place, on the line along the bottom of half a
 * dial painted on the felt; one button behind it, in his team's colours with
 * its flag or crest on. He is told an angle, turns the arrow to it, and hits
 * the ball. The button swings round behind the ball as the arrow turns, since
 * the ball goes off away from where it is hit.
 *
 * The arrow starts on the line every time, at 0°, and the angle opens behind
 * it as he turns: an angle is how far he has turned. A finger anywhere on the
 * table turns it, and nothing is hit until he taps Hit it, so a finger lifted
 * by accident is never a shot.
 *
 * A goal opens where the ball should go once it has been hit, not before, or
 * he would aim at the goal and not at the angle. After a miss both shots are
 * on the table, his own thin and white and the right one gold, each with its
 * degrees, and they stay while it is said and a little longer. The questions,
 * and what is said after them, are in src/content/angles.ts. */

import { crestOf } from '../lib/crests';
import { drag } from '../lib/drag';
import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { sayInTurn } from '../lib/speech';
import { read, write } from '../lib/storage';
import { svg } from '../ui/writing';
import { ANGLE_STEPS, afterShot, angleQuestion, rightAngle, saidAfter, spokenAngle, type AngleQuestion, type AngleStep } from '../content/angles';
import { mountMaths, type Kit } from './maths-kit';
import { narrate } from './narration';
import type { Team } from './teams';

const ID = 'futebol-de-botao';
/** which steps the saved place is on: until 2027 it was a place on the steps
    of the old table game, which are not these */
const LADDER_KEY = 'botao-steps';
const LADDER = 'angles';

export function mount(root: HTMLElement): () => void {
  if (read<string>(LADDER_KEY, '') !== LADDER) {
    write(LADDER_KEY, LADDER);
    write(`maths-step:${ID}`, 0);
  }
  return mountMaths<AngleStep>({
    id: ID,
    title: 'Futebol de',
    swash: 'Botão',
    tagline: 'Turn the arrow to the angle, then hit the ball.',
    steps: ANGLE_STEPS,
    face: '🔘',
    football: true,
    cheer: 'Good game!',
    counts: 'Goals',
    unit: 'Shot',
    build,
  }, root);
}

/* ── the table ─────────────────────────────────────────────────────────── */

/* in table units, with the ball at 0, 0: the dial's rim is 100 from it */
const RIM = 100;
const VIEW = { x: -134, y: -126, w: 268, h: 174 } as const;
/** the button, the ball, and the gap between them before it is hit */
const R = 13;
const BALL = 5.5;
const GAP = 6;
const BACK = R + BALL + GAP;
/** how long the button takes to reach the ball, and the ball the rim */
const SWING_MS = 160;
const FLY_MS = 620;
/** how long the answer stays up at least, and after the last word of a miss */
const LOOK_MS = 2500;
/** the last few questions, none of which comes straight back */
const RECENT = 3;

interface Point { x: number; y: number }
/** the point this far from the ball, at this angle */
const at = (angle: number, r: number): Point => {
  const a = (angle * Math.PI) / 180;
  return { x: r * Math.cos(a), y: -r * Math.sin(a) };
};
const xy = (p: Point): string => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;

function text(p: Point, words: string, cls: string, size: number): SVGElement {
  const t = svg('text', { class: cls, x: p.x.toFixed(2), y: p.y.toFixed(2), 'font-size': size, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
  t.textContent = words;
  return t;
}

/** the turn from the line to this angle: a wedge, or for a right angle the
    square mark that means one */
function wedge(angle: number, r: number, cls = ''): SVGElement | null {
  if (angle <= 0) return null;
  const k = r * 0.72;
  const d = angle === 90
    ? `M0 0 L${k} 0 L${k} ${-k} L0 ${-k} Z`
    : `M0 0 L${r} 0 A${r} ${r} 0 0 0 ${xy(at(angle, r))} Z`;
  return svg('path', { class: `bo-wedge ${cls}`.trim(), d });
}

/** degrees on a tag, so they can be read over anything, at a point on the
    table but never over its wooden edge */
function tag(angle: number, where: Point, cls = ''): SVGElement {
  const w = angle >= 100 ? 29 : 23;
  const most = VIEW.w / 2 - 8 - w / 2;
  const p = { x: Math.min(most, Math.max(-most, where.x)), y: where.y };
  return svg('g', { class: `bo-tag ${cls}`.trim() },
    svg('rect', { x: (p.x - w / 2).toFixed(2), y: (p.y - 7.5).toFixed(2), width: w, height: 15, rx: 5 }),
    text(p, `${angle}°`, '', 11));
}

/** the numbers and marks this step has round the rim */
function dial(step: AngleStep): SVGElement[] {
  const out: SVGElement[] = [];
  for (let a = 0; step.marks && a <= 180; a += step.marks) {
    const numbered = a % step.numbers === 0;
    const [p, q] = [at(a, RIM), at(a, numbered ? RIM - 11 : RIM - 6)];
    out.push(svg('line', { class: numbered ? 'bo-mark big' : 'bo-mark', x1: p.x, y1: p.y, x2: q.x, y2: q.y }));
    /* the two on the line sit just above it, off the edge of the wood */
    if (numbered) out.push(text(a % 180 === 0 ? { x: p.x * 1.11, y: -6 } : at(a, RIM + 11), `${a}°`, 'bo-number', 10));
  }
  return out;
}

/** a goal on the rim, facing the ball, drawn at 0° and turned to where it is */
function goal(angle: number): SVGElement {
  const net = Array.from({ length: 5 }, (_, i) => -12 + i * 6);
  return svg('g', { class: 'bo-goal', transform: `rotate(${-angle})` },
    svg('rect', { class: 'bo-net', x: RIM - 13, y: -15, width: 13, height: 30 }),
    ...net.map((y) => svg('line', { class: 'bo-mesh', x1: RIM - 13, y1: y, x2: RIM, y2: y })),
    ...[RIM - 8, RIM - 4].map((x) => svg('line', { class: 'bo-mesh', x1: x, y1: -15, x2: x, y2: 15 })),
    svg('path', { class: 'bo-posts', d: `M${RIM} -15 L${RIM - 13} -15 M${RIM - 13} 15 L${RIM} 15 M${RIM} -15 L${RIM} 15` }));
}

/** his button: his team's colours, with its crest or its flag */
function button(team: Team): SVGGElement {
  const crest = crestOf(team.id);
  const face = R * 0.74;
  const g = svg('g', { class: 'bo-btn us' },
    svg('circle', { r: R, cx: 1.2, cy: 2.2, class: 'bo-shadow' }),
    svg('circle', { r: R, fill: team.colours[1], class: 'bo-rim' }),
    svg('circle', { r: face, fill: team.colours[0] }),
    crest ? svg('image', { href: crest, x: -face, y: -face, width: 2 * face, height: 2 * face, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#bo-crest-clip)', class: 'bo-crest' }) : null);
  if (!crest && team.flag) g.append(text({ x: 0, y: 0 }, team.flag, 'bo-flag', 12));
  g.append(svg('circle', { r: face, class: 'bo-shine' }));
  return g;
}

/** the felt in its wooden rim, and the dial's half circle on it */
function table(): SVGElement[] {
  const { x, y, w, h } = VIEW;
  const stops = (...s: [number, string, number][]): SVGElement[] => s.map(([o, c, a]) => svg('stop', { offset: `${o}%`, 'stop-color': c, 'stop-opacity': a }));
  return [
    svg('defs', {},
      svg('radialGradient', { id: 'bo-shine', cx: '35%', cy: '30%', r: '75%' }, ...stops([0, '#fff', 0.5], [35, '#fff', 0.1], [65, '#fff', 0], [100, '#000', 0.25])),
      svg('clipPath', { id: 'bo-crest-clip' }, svg('circle', { r: R * 0.74 }))),
    svg('rect', { class: 'bo-wood', x: x + 1, y: y + 1, width: w - 2, height: h - 2, rx: 10 }),
    svg('rect', { class: 'bo-felt', x: x + 5, y: y + 5, width: w - 10, height: h - 10, rx: 6 }),
    svg('path', { class: 'bo-half', d: `M${-RIM} 0 A${RIM} ${RIM} 0 0 1 ${RIM} 0 Z` }),
    svg('line', { class: 'bo-line', x1: -RIM, y1: 0, x2: RIM, y2: 0 }),
  ];
}

/* ── the game ──────────────────────────────────────────────────────────── */

/** what is happening on the table: he is aiming, the ball is going, or it
    has gone and the answer is up */
type Turn = 'aiming' | 'going' | 'answered';

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const marks = svg('g', {});
  /* under the arrow: the shot already there, the turn so far, the answer */
  const under = svg('g', {});
  const shaft = svg('line', { class: 'bo-shaft' });
  const head = svg('path', { class: 'bo-head', d: 'M-9 -9 L13 0 L-9 9 L-4 0 Z' });
  const live = svg('g', {});
  const aim = svg('g', {
    class: 'bo-aim', role: 'slider', tabindex: 0, 'aria-label': 'Which way to hit the ball',
    'aria-valuemin': 0, 'aria-valuemax': 180, 'aria-valuenow': 0,
  }, shaft, svg('circle', { class: 'bo-grip', r: 15 }), head);
  const ball = svg('circle', { class: 'bo-ball', r: BALL });
  const buttonAt = svg('g', {});
  const over = svg('g', {});
  const board = svg('svg', {
    class: 'bo-table', viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`, role: 'group',
    'aria-label': 'The table: the ball on the line, your button behind it, and half a dial above',
  }, ...table(), marks, under, aim, live, buttonAt, ball, over);
  const hit = el('button', { class: 'btn bo-hit', type: 'button', text: '⚽ Hit it!' }) as HTMLButtonElement;
  const wrap = el('div', { class: 'bo-wrap', vars: { '--bo-shape': String(VIEW.w / VIEW.h) } }, board);
  const node = el('div', { class: 'mx-stage bo-stage' }, ask, wrap, hit);

  let step: AngleStep = ANGLE_STEPS[0];
  let turn: Turn = 'answered';
  let angle = 0;
  let recent: string[] = [];

  const place = (thing: SVGElement, p: Point): void => thing.setAttribute('transform', `translate(${xy(p)})`);
  const grip = aim.querySelector('.bo-grip')!;

  function to(next: Turn): void {
    turn = next;
    node.dataset.turn = next;
    aim.toggleAttribute('hidden', next !== 'aiming');
    aim.setAttribute('tabindex', next === 'aiming' ? '0' : '-1');
    hit.hidden = next !== 'aiming' || step.task === 'read';
  }

  /** the arrow at this angle, his button behind the ball, and the turn so far */
  function point(a: number): void {
    angle = a;
    const [end, tip] = [at(a, 62), at(a, 72)];
    shaft.setAttribute('x2', end.x.toFixed(2));
    shaft.setAttribute('y2', end.y.toFixed(2));
    place(grip as SVGElement, tip);
    head.setAttribute('transform', `translate(${xy(tip)}) rotate(${-a})`);
    place(buttonAt, at(a + 180, BACK));
    aim.setAttribute('aria-valuenow', String(a));
    aim.setAttribute('aria-valuetext', `${a} degrees`);
    node.dataset.angle = String(a);
    /* nothing to hit until he has turned it */
    hit.disabled = a === 0;
    const turned = wedge(a, 34);
    live.replaceChildren(...(turned ? [turned] : []), ...(step.task === 'live' && a > 0 ? [tag(a, at(a / 2, 54))] : []));
  }

  /** the arrow to where his finger is, clicked to the nearest stop */
  function follow(e: PointerEvent): void {
    const box = board.getBoundingClientRect();
    const x = VIEW.x + ((e.clientX - box.left) / box.width) * VIEW.w;
    const y = VIEW.y + ((e.clientY - box.top) / box.height) * VIEW.h;
    /* right on the ball there is no way to point */
    if (Math.hypot(x, y) < 8) return;
    /* below the line is the nearer end of it */
    const raw = y > 0 ? (x < 0 ? 180 : 0) : (Math.atan2(-y, x) * 180) / Math.PI;
    const a = Math.round(raw / step.snap) * step.snap;
    if (a !== angle) { aim.classList.remove('hint'); point(a); }
  }
  drag(board, {
    press: (e) => { if (turn !== 'aiming' || step.task === 'read') return false; e.preventDefault(); follow(e); },
    move: (e) => { if (turn === 'aiming') follow(e); },
  });
  aim.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    const by = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
    if (!by || turn !== 'aiming') return;
    e.preventDefault();
    aim.classList.remove('hint');
    point(Math.min(180, Math.max(0, angle + by * step.snap)));
  });

  /** the button hits the ball, and the ball rolls to the rim */
  function shoot(a: number): Promise<void> {
    to('going');
    live.replaceChildren();
    return new Promise((done) => {
      const start = performance.now();
      let struck = false;
      const tick = (): void => {
        const t = performance.now() - start;
        const back = BACK - GAP * Math.min(1, t / SWING_MS);
        place(buttonAt, at(a + 180, back));
        if (t >= SWING_MS) {
          if (!struck) { struck = true; sfx.clack(); }
          /* slowing down, as a ball does on felt */
          const k = Math.min(1, (t - SWING_MS) / FLY_MS);
          place(ball, at(a, (RIM - 8) * (1 - (1 - k) ** 2)));
          if (k >= 1) { done(); return; }
        }
        kit.life.later(tick, 16);
      };
      tick();
    });
  }

  /** a shot that has gone, or that should have: its turn, its way, and its
      degrees along it at `tagAt`, if they go there */
  function way(a: number, cls: string, r: number, tagAt?: number): SVGElement[] {
    const end = at(a, RIM - 13);
    const turned = wedge(a, r, cls);
    return [...(turned ? [turned] : []), svg('line', { class: `bo-way ${cls}`, x1: 0, y1: 0, x2: end.x, y2: end.y }),
      ...(tagAt === undefined ? [] : [tag(a, at(a, tagAt), cls)])];
  }

  function setUp(q: AngleQuestion): void {
    ask.textContent = q.ask.join(' ');
    Object.assign(node.dataset, { task: q.task, target: String(q.target), kind: q.kind ?? '', result: '' });
    marks.replaceChildren(...dial(step));
    over.replaceChildren();
    buttonAt.replaceChildren(button(kit.us()));
    place(ball, { x: 0, y: 0 });
    /* smaller or wider than a right angle: the right angle is there to see */
    const beside = q.kind && q.kind !== 'right'
      ? [svg('line', { class: 'bo-beside', x1: 0, y1: 0, x2: 0, y2: -RIM }), svg('path', { class: 'bo-corner', d: 'M14 0 L14 -14 L0 -14' })] : [];
    under.replaceChildren(...beside, ...(q.first === undefined ? [] : way(q.first, 'first', 46, 66)));
    to('aiming');
    point(0);
  }

  return {
    node,
    begin: () => { recent = []; },
    ask: async (s: AngleStep): Promise<boolean> => {
      step = s;
      const q = angleQuestion(step, recent);
      recent = [...recent, q.key].slice(-RECENT);
      setUp(q);
      sayInTurn(q.ask.map(spokenAngle));

      let made: number;
      if (q.options) {
        /* this one the table hits, and he says how it went */
        aim.setAttribute('hidden', '');
        await kit.wait(500);
        await shoot(q.target);
        under.replaceChildren(svg('line', { class: 'bo-way', x1: 0, y1: 0, x2: at(q.target, RIM - 13).x, y2: at(q.target, RIM - 13).y }));
        made = Number(await kit.choices.askWords(q.options.map(String), (o) => `${o}°`));
        kit.choices.revealWord(String(q.target), String(made));
      } else {
        aim.classList.add('hint');
        await new Promise<void>((resolve) => { hit.onclick = () => { if (turn === 'aiming' && angle > 0) resolve(); }; });
        hit.onclick = null;
        made = angle;
        await shoot(made);
      }

      const ok = rightAngle(q, made);
      to('answered');
      node.dataset.result = ok ? 'goal' : 'miss';
      /* a dial to read it by, on the steps without one */
      if (!step.marks) marks.replaceChildren(...dial({ ...step, numbers: 90, marks: 15 }));
      /* an acute or obtuse angle of his own is as right as any, and so is a near one */
      const shown = ok && !q.options ? made : q.target;
      const his = made !== shown && !q.options ? way(made, 'his', 26, 66) : [];
      under.replaceChildren(...way(shown, 'answer', 44), ...his);
      /* its degrees over the goal, which reaches them near the line */
      over.replaceChildren(goal(shown), tag(shown, at(shown, RIM + 11), 'answer'));

      kit.note(`${ok ? 'GOL! ' : ''}${afterShot(q, made).join(' ')}`, ok);
      const tell = () => sayInTurn(saidAfter(q, made).map(spokenAngle));
      if (ok) {
        sfx.goal();
        await kit.heard(narrate('goal', kit.us(), tell, kit.life.later), 3000);
        return true;
      }
      sfx.wrong();
      await kit.heard(tell(), 3000);
      await kit.wait(LOOK_MS);
      return false;
    },
  };
}
