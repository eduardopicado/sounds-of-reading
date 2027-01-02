/* Times Table Sprint — the times tables to 12 × 12, by heart.
 *
 * Working a fact out and knowing it are different jobs. The other maths
 * games teach the working out (Training Drills' equal groups, Flash Count's
 * rows of dots); this one is for the knowing, which is what Years 3 and 4
 * ask for. So he types the answer on a number pad rather than picking it from
 * four, and only a quick answer counts: a bar runs down while he thinks. A
 * slow right answer is still right and is praised, but the fact comes back.
 * There is no ✓ to find: the answer counts as soon as it is typed. A number
 * that can no longer become the answer is not a miss until the bar has run
 * out, so he has all of his time to see it and put it right; the start of the
 * answer ("4" for 42) waits for the rest as long as he likes.
 *
 * Every fact is remembered on its own, in boxes (see timesQuestion in
 * src/content/maths.ts): a quick right answer moves it up a box, a wrong one
 * sends it back to the start, and the facts in the low boxes come up most.
 * A fact he misses also comes back a few questions later in the same round.
 * He moves up to the next table only when he knows every fact in this one,
 * not after three lucky ones in a row.
 *
 * A wrong answer is never just a buzz: it shows the fact built from ones he
 * knows — 7 lots of 6 is 5 lots and 2 more — on rows of dots, split in two.
 *
 * The flags switch the sums and what is said about them between English and
 * Portuguese ("7 vezes 6"), in the middle of a question too. */

import { el, replay } from '../lib/dom';
import { sfx } from '../lib/sfx';
import type { Utterance } from '../lib/speech';
import { read, write } from '../lib/storage';
import {
  SPRINT_MS, TIMES_STEPS, askAgain, knowsStep, nextBox, spokenSum, spokenSumPt, sprintSays, timesHelp, timesQuestion,
  type Climb, type SprintPace, type TimesQuestion, type TimesStep,
} from '../content/maths';
import type { Both } from '../content/pt';
import { langSwitch, speak } from './lang-kit';
import { mountMaths, type Kit } from './maths-kit';
import { svg } from '../ui/writing';

const FACTS_KEY = 'times-facts';
const PACE_KEY = 'sprint-pace';
/** the language of the sums, its own choice, apart from the other games' */
const LANG_KEY = 'times-lang';
/** a fact he got wrong or slow comes back this many questions later */
const AGAIN_AFTER = 3;
/** none of the last few facts comes straight back */
const RECENT = 4;
/** with the bar run out, how long after his last key a number that cannot be
    the answer still waits to be put right */
const SLIP_MS = 1500;
/** the longest answer: 12 × 12 is 144 */
const DIGITS = 3;

/** what he knows, as saved: a box for each fact, anything else dropped */
function savedBoxes(): Record<string, number> {
  const raw = read<Record<string, unknown>>(FACTS_KEY, {});
  const out: Record<string, number> = {};
  for (const [fact, box] of Object.entries(raw)) {
    if (typeof box === 'number' && Number.isInteger(box) && box >= 0 && box <= 4) out[fact] = box;
  }
  return out;
}

/** the fact on rows of dots, the rows of its two easier parts in two colours */
function rows(q: TimesQuestion, parts: [number, number]): SVGSVGElement {
  const gap = 40;
  const cols = q.table;
  const a = svg('svg', { class: 'mx-array ts-array', viewBox: `0 0 ${cols * gap} ${q.lots * gap}`, role: 'img',
    'aria-label': `${q.lots} rows of ${q.table}` });
  a.style.setProperty('--aspect', String(cols / q.lots));
  for (let r = 0; r < q.lots; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      a.append(svg('circle', { cx: gap / 2 + c * gap, cy: gap / 2 + r * gap, r: 13, class: r < parts[0] ? 'mx-dot' : 'mx-dot ts-more' }));
    }
  }
  return a;
}

export function mount(root: HTMLElement): () => void {
  /* he moves up a table when he knows it, and never down: a table he has
     not got yet keeps coming, and the earlier ones come back as review */
  const climbWhenKnown = (c: Climb, ok: boolean, steps: number): Climb => {
    const right = ok ? c.right + 1 : 0;
    if (ok && c.step < steps - 1 && knowsStep(TIMES_STEPS[c.step], savedBoxes())) return { step: c.step + 1, right: 0, wrong: 0 };
    return { step: c.step, right, wrong: ok ? 0 : c.wrong + 1 };
  };
  return mountMaths<TimesStep>({
    id: 'times-table-sprint',
    title: 'Times Table',
    swash: 'Sprint',
    tagline: 'How fast can you say it? Type the answer before the bar runs out.',
    steps: TIMES_STEPS,
    face: '⏱️',
    lengths: [12, 20],
    counts: 'Quick and right',
    cheer: 'Good sprinting!',
    climb: climbWhenKnown,
    build,
  }, root);
}

function build(kit: Kit) {
  const sum = el('p', { class: 'mx-sum ts-sum', 'aria-live': 'polite' });
  const entry = el('span', { class: 'ts-entry', text: '?' });
  const fill = el('div', { class: 'ts-fill' });
  const bar = el('div', { class: 'ts-bar', role: 'presentation' }, fill);
  const help = el('div', { class: 'ts-help' });
  const pad = el('div', { class: 'ts-pad' });
  const langs = langSwitch(LANG_KEY);
  const node = el('div', { class: 'mx-stage ts-stage' }, langs.node, sum, bar, pad, help);
  /** say something with a sum in it, in his language */
  const saySum = (text: Both): Utterance => speak({ en: spokenSum(text.en), pt: spokenSumPt(text.pt) }, langs.lang());
  /* switched in the middle: the sum is said again, or, once answered, the
     note under it is written in the other language */
  let retell: () => void = () => undefined;
  langs.onChange(() => retell());

  /* the grown-up's pace, remembered */
  const paceSel = el('select', { 'aria-label': 'Time to answer' },
    el('option', { value: 'relaxed', text: 'Time: relaxed (12 s)' }),
    el('option', { value: 'steady', text: 'Time: steady (8 s)' }),
    el('option', { value: 'quick', text: 'Time: quick (5 s)' }),
  );
  const savedPace = read<string>(PACE_KEY, 'steady');
  paceSel.value = savedPace === 'relaxed' || savedPace === 'steady' || savedPace === 'quick' ? savedPace : 'steady';
  paceSel.addEventListener('change', () => write(PACE_KEY, paceSel.value));

  /* what he has typed, the answer, and who is waiting for it */
  let typed = '';
  let wanted = 0;
  let waiting: ((n: number) => void) | null = null;
  /* when the bar runs out, and the wait of a number that is not the answer */
  let barOut = 0;
  let notSlip: () => void = () => undefined;
  const showTyped = (): void => { entry.textContent = typed || '?'; };
  const press = (key: string): void => {
    if (!waiting) return;
    if (key !== 'del' && typed.length >= DIGITS) return;
    typed = key === 'del' ? typed.slice(0, -1) : typed === '0' ? key : typed + key;
    sfx.tap();
    showTyped();
    const answerIt = (): void => {
      const done = waiting;
      waiting = null;
      done?.(Number(typed));
    };
    notSlip();
    if (Number(typed) === wanted) answerIt();
    else if (!String(wanted).startsWith(typed)) notSlip = kit.life.later(answerIt, Math.max(SLIP_MS, barOut - performance.now()));
  };
  const key = (k: string, text: string, label: string, cls = ''): HTMLElement => el('button', {
    class: `ts-key ${cls}`.trim(), type: 'button', text, 'aria-label': label, on: { click: () => press(k) },
  });
  pad.append(
    ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, d, d)),
    key('0', '0', '0', 'ts-zero'), key('del', '⌫', 'Delete', 'ts-del'),
  );
  /* a keyboard works too, for a grown-up or a tablet with one; it listens only
     while this game is on screen and a question is waiting */
  const onKey = (e: KeyboardEvent): void => {
    if (!node.isConnected) { window.removeEventListener('keydown', onKey); return; }
    if (!waiting || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  let boxes = savedBoxes();
  const recent: string[] = [];
  /* facts to ask again later this round: the question, and how many more
     questions until it comes back */
  const again: { q: TimesQuestion; in: number }[] = [];

  function next(step: TimesStep): TimesQuestion {
    for (const a of again) a.in -= 1;
    const due = again.findIndex((a) => a.in <= 0 && a.q.op === (step.divide ? '÷' : '×'));
    if (due >= 0) return askAgain(again.splice(due, 1)[0].q);
    return timesQuestion(step, boxes, recent);
  }

  function remember(q: TimesQuestion, right: boolean, quick: boolean): void {
    boxes = savedBoxes();
    boxes[q.fact] = nextBox(boxes[q.fact] ?? 0, right, quick);
    write(FACTS_KEY, boxes);
    recent.push(q.fact);
    if (recent.length > RECENT) recent.shift();
    if (!right || !quick) again.push({ q, in: AGAIN_AFTER });
  }

  return {
    node,
    setup: paceSel,
    ask: async (step: TimesStep): Promise<boolean> => {
      const q = next(step);
      const ms = SPRINT_MS[paceSel.value as SprintPace] ?? SPRINT_MS.steady;
      typed = '';
      wanted = q.answer;
      showTyped();
      entry.classList.remove('right', 'wrong');
      help.replaceChildren();
      sum.replaceChildren(`${q.a} ${q.op} ${q.b} = `, entry);
      sum.dataset.answer = String(q.answer);
      bar.style.setProperty('--ms', `${ms}ms`);
      bar.classList.remove('late');
      fill.classList.remove('stopped');
      replay(fill, 'run');
      const late = kit.life.later(() => bar.classList.add('late'), ms);
      const asking = `${q.a} ${q.op} ${q.b}`;
      retell = () => { saySum({ en: asking, pt: asking }); };
      retell();

      const started = performance.now();
      barOut = started + ms;
      const answer = await new Promise<number>((resolve) => { waiting = resolve; });
      const quick = performance.now() - started <= ms;
      late();
      /* the bar stops where it got to, so he can see how quick he was */
      fill.classList.add('stopped');
      const right = answer === q.answer;
      remember(q, right, quick);
      const says = sprintSays(q, right, quick);
      retell = () => kit.note(says[langs.lang()], right);
      retell();

      if (right) {
        sfx.right();
        entry.classList.add('right');
        const fact = `${q.a} ${q.op} ${q.b} = ${q.answer}`;
        if (quick) {
          await kit.heard(saySum({ en: fact, pt: fact }), 900);
          return true;
        }
        await kit.heard(saySum({ en: `Right! ${fact}.`, pt: `Certo! ${fact}.` }), 1800);
        return false;
      }

      sfx.wrong();
      entry.classList.add('wrong');
      entry.textContent = String(q.answer);
      help.replaceChildren(rows(q, timesHelp(q).parts));
      await kit.heard(saySum(says), 5200);
      return false;
    },
  };
}
