/* The frame every maths game sits in.
 *
 * A maths game only says how to ask one question at a given step and how to
 * show it; this does the rest, once: the round of questions, the ladder up
 * and down the steps (src/content/maths.ts), remembering the step he reached,
 * the setup panel, the score line, the results and the sticker. It is the
 * "shared game frame" from the code review, started with the maths games so
 * they never grow four copies of the same round loop.
 *
 * A question is a promise: the game shows it, waits for his answer, explains
 * a wrong one, and resolves true if he got it right first time. */

import { spokenLabel } from '../lib/clip-id';
import { el } from '../lib/dom';
import { lifetime, type Life } from '../lib/life';
import { pro } from '../lib/settings';
import { read, write } from '../lib/storage';
import { hushSfx, sfx } from '../lib/sfx';
import { praise } from '../lib/name';
import { cancelSpeech, say, type SayOptions, type Utterance } from '../lib/speech';
import { awardFace } from '../lib/stickers';
import { MEDAL_CHEER, MEDAL_FACE, MEDAL_NAME, medalForStep, medalLine, medalsOf, winMedal } from '../lib/medals';
import { markPlayed } from '../lib/played';
import { markAnswer } from '../lib/practice';
import { here as warmUpHere } from '../lib/warm-up';
import { climb, signed, type Climb, type Step } from '../content/maths';
import { confetti, counter, offerWarmNext, scoreLine, topbar } from '../ui/components';
import { narrationSelect } from './narration';
import { ourTeam, rivalFor, type Team } from './teams';

/** the pause after something said before the next thing */
const SAID_GAP_MS = 400;

export interface Kit {
  life: Life;
  /** wait, cancelled if he leaves the game */
  wait: (ms: number) => Promise<void>;
  /**
   * wait until this has been said, however it ended, and at least `min`
   * ms, then a breath, so the next question never talks over the end of
   * this one's answer. Never resolves once he has left the game. How long a
   * voice that never says it has finished is waited for is speech.ts's.
   */
  heard: (line: Utterance, min: number) => Promise<void>;
  /** say one line and wait until it has been said, and at least `min` ms */
  say: (text: string, min: number, options?: SayOptions) => Promise<void>;
  /** the number buttons under the question */
  choices: ChoiceRow;
  /** a line of feedback under the stage */
  note: (text: string, good?: boolean) => void;
  /** his team and the other one, for the football games */
  us: () => Team;
  rival: () => Team;
}

export interface Question<S extends Step> {
  node: HTMLElement;
  /** ask one question at this step; true if right first time */
  ask: (step: S) => Promise<boolean>;
  /** a control of the game's own for the setup panel, such as Flash Count's speed */
  setup?: HTMLElement;
  /** called as each round starts, for a game whose questions build on each
      other through a round (Map Jigsaw's pieces make one puzzle) */
  begin?: () => void;
  /** how many questions a round has, for the step it starts on, where the
      game decides rather than the grown-up (Map Jigsaw: a puzzle's pieces,
      seven continents in English and eight in Portuguese) */
  size?: (step: S) => number;
  /** something of the game's own to play with on the Start screen, with no
      questions: Times Table Blocks' whole table */
  lobby?: Lobby;
}

export interface Lobby {
  node: HTMLElement;
  /** the button on the results that goes back to it */
  back: string;
  /** stop whatever it is doing: a round is starting, or the screen changed */
  reset: () => void;
}

export interface MathsGame<S extends Step> {
  id: string;
  title: string;
  swash: string;
  tagline: string;
  steps: S[];
  /** the sticker this game gives */
  face: string;
  /** a football game, with teams and the commentator */
  football?: boolean;
  /** said at full time when not every answer was right; a reading game
      using this frame says something other than "Good counting!" */
  cheer?: string;
  /** what one turn of the round is called, when it is not a question: Pawn
      Wars plays games ("Game 2 of 3") */
  unit?: string;
  /** how many questions a round can be, the first being the usual (8 or 12) */
  lengths?: number[];
  /** what a right answer counts as, for the score and the results:
      "Right first time" unless the game asks for more, such as speed */
  counts?: string;
  /** a ladder of its own, for a game that climbs by what he knows rather
      than by three in a row (Times Table Sprint) */
  climb?: (c: Climb, ok: boolean, steps: number) => Climb;
  /** a 🔊 beside each answer that is words, to hear it said: for the games
      whose answers are sentences he may not read yet (the science and health
      games), never a reading game, where reading it is the point */
  hearAnswers?: boolean;
  build: (kit: Kit) => Question<S>;
}

/* ── the number buttons ──────────────────────────────────────────────── */

export interface ChoiceRow {
  node: HTMLElement;
  /** show these numbers and wait for one tap */
  ask: (options: number[]) => Promise<number>;
  /** after the tap: light the right one, cross the one he picked if different */
  reveal: (answer: number, picked: number) => void;
  /** the same with words, for questions answered "Yes" or "a quarter"; with
      `label`, each button shows label(option) and still answers with the
      option, so a game in two languages can relabel them mid-question */
  askWords: (options: string[], label?: (option: string) => string) => Promise<string>;
  /** show every word button with a new label, keeping what it answers */
  relabel: (label: (option: string) => string) => void;
  revealWord: (answer: string, picked: string) => void;
  clear: () => void;
}

export function choiceRow(hear = false): ChoiceRow {
  const node = el('div', { class: 'mx-choices' });
  /** buttons for these answers, resolving with the one he taps; with `hear`,
      each answer that is words has a 🔊 beside it that says it */
  const offer = <T>(options: T[], word: boolean, label: (x: T) => string = String): Promise<T> => new Promise((resolve) => {
    node.replaceChildren(...options.map((x) => {
      const b = el('button', { class: word ? 'mx-choice word' : 'mx-choice', type: 'button', text: label(x), dataset: { n: String(x) } });
      b.addEventListener('click', () => {
        for (const other of node.querySelectorAll('button')) other.disabled = true;
        sfx.tap();
        resolve(x);
      });
      if (!word || !hear) return b;
      const words = spokenLabel(label(x));
      const listen = el('button', { class: 'mx-hear', type: 'button', text: '🔊', 'aria-label': `Hear it: ${words}` });
      listen.addEventListener('click', () => { say(spokenLabel(b.textContent ?? words)); });
      return el('span', { class: 'mx-pick' }, b, listen);
    }));
  });
  const mark = (answer: string, picked: string): void => {
    for (const b of node.querySelectorAll<HTMLButtonElement>('.mx-choice')) {
      const n = b.dataset.n ?? '';
      b.classList.toggle('right', n === answer);
      b.classList.toggle('wrong', n === picked && n !== answer);
    }
  };
  return {
    node,
    /* a number below zero shows with a true minus sign, −3 */
    ask: (options) => offer(options, false, signed),
    reveal: (answer, picked) => mark(String(answer), String(picked)),
    askWords: (options, label) => offer(options, true, label),
    relabel: (label) => {
      for (const b of node.querySelectorAll<HTMLButtonElement>('.mx-choice')) b.textContent = label(b.dataset.n ?? '');
    },
    revealWord: mark,
    clear: () => node.replaceChildren(),
  };
}

/* ── the frame ───────────────────────────────────────────────────────── */

export function mountMaths<S extends Step>(game: MathsGame<S>, root: HTMLElement): () => void {
  const life = lifetime();
  const key = `maths-step:${game.id}`;
  const saved = (): number => Math.min(game.steps.length - 1, Math.max(0, read<number>(key, 0) || 0));

  const lenSel = el('select', { 'aria-label': 'How many questions' },
    ...(game.lengths ?? [8, 12]).map((n) => el('option', { value: String(n), text: `${n} ${(game.unit ?? 'question').toLowerCase()}${n === 1 ? '' : 's'}` })),
  );
  /* each step with the medal a perfect round started on it wins (src/lib/medals.ts) */
  const medalAt = (i: number) => medalForStep(i, game.steps.length);
  const stepSel = el('select', { 'aria-label': 'Start at' },
    ...game.steps.map((s, i) => el('option', { value: String(i), text: `Start at: ${s.name} ${MEDAL_FACE[medalAt(i)]}` })));
  /* Pro starts a step above where he got to */
  stepSel.value = String(Math.min(game.steps.length - 1, saved() + (pro() ? 1 : 0)));
  /* a stop in the warm-up (src/lib/warm-up.ts): the step he has been
     missing, and a short round */
  const warm = warmUpHere(game.id);
  if (warm?.stop.step !== undefined) stepSel.value = String(Math.min(game.steps.length - 1, Math.max(0, warm.stop.step)));
  lenSel.addEventListener('change', () => ready());
  stepSel.addEventListener('change', () => { write(key, Number(stepSel.value)); ready(); });
  const panelRow = el('div', { class: 'row' }, el('span', { class: 'lbl', text: 'This game' }), stepSel, lenSel,
    game.football ? narrationSelect() : null);
  const panel = el('div', { class: 'panel', hidden: 'hidden' }, panelRow);

  const pos = counter(game.unit ?? 'Question');
  const totalEl = el('span', { text: '0' });
  const counts = game.counts ?? 'Right first time';
  const firsts = counter(counts);
  const stepEl = el('span', { class: 'mx-step' });
  const noteEl = el('p', { class: 'mx-note', 'aria-live': 'polite' });
  const choices = choiceRow(!!game.hearAnswers);

  let rivalTeam: Team = rivalFor(ourTeam());

  const kit: Kit = {
    life,
    wait: (ms) => new Promise((resolve) => life.later(resolve, ms)),
    heard: (line, min) => new Promise((resolve) => {
      let spoken = false;
      let waited = false;
      const check = (): void => { if (spoken && waited) resolve(); };
      life.later(() => { waited = true; check(); }, min);
      /* a breath after the last word before anything else is said; through
         the lifetime, so nothing carries on once he has left */
      void line.done.then(() => life.later(() => { spoken = true; check(); }, SAID_GAP_MS));
    }),
    say: (text, min, options = {}) => kit.heard(say(text, options), min),
    choices,
    note: (text, good = false) => { noteEl.textContent = text; noteEl.classList.toggle('good', good); },
    us: ourTeam,
    rival: () => rivalTeam,
  };
  const question = game.build(kit);
  if (question.setup) {
    panelRow.append(question.setup);
    question.setup.addEventListener('change', () => ready());
  }
  const board = el('div', { class: 'mx-board' }, question.node, noteEl, choices.node);

  const summary = el('p', {});
  const prize = el('span', { class: 'sticker fresh', hidden: 'hidden' });
  const medalEl = el('p', { class: 'medal-won', hidden: 'hidden' });
  /* not in a warm-up, whose stops are short */
  const lobby = warm ? undefined : question.lobby;
  const resultsRow = el('div', { class: 'row', style: { marginTop: '14px' } },
    el('button', { class: warm ? 'btn ghost' : 'btn', type: 'button', text: 'Play again', on: { click: () => start() } }),
    lobby && el('button', { class: 'btn ghost', type: 'button', text: lobby.back, on: { click: () => ready() } }));
  const results = el('div', { class: 'tray results', hidden: 'hidden' },
    el('h2', {}, 'Full time! ', prize), medalEl, summary, resultsRow);

  /* nothing is asked until he taps Start: a question that flashes up while
     the page is still settling, or before he has sat down, is not a fair one */
  const readyStep = el('p', { class: 'mx-ready-step' });
  /* the medal this step wins, or that he has it; not in a warm-up's short round */
  const readyMedal = el('p', { class: 'mx-ready-medal', hidden: warm ? 'hidden' : undefined });
  const startBtn = el('button', { class: 'btn mx-go', type: 'button', text: '▶ Start', on: { click: () => start() } });
  const readyEl = el('div', { class: 'tray mx-ready' },
    readyStep, readyMedal, el('p', { class: 'mx-ready-how', text: game.tagline }), startBtn);
  const readyScreen = lobby ? el('div', { class: 'mx-lobby' }, lobby.node, readyEl) : readyEl;

  const score = scoreLine(el('span', {}, pos.node, ' of ', totalEl), firsts.node, stepEl);

  /* which game, so one can be styled on its own (Futebol de Botão's status bar) */
  const node = el('div', { class: 'wrap', 'data-game': game.id },
    topbar({ title: game.title, swash: game.swash, tagline: game.tagline, onSetup: (open) => { panel.hidden = !open; } }),
    panel,
    score,
    readyScreen, board, results,
  );

  /* each start bumps the round, so an old round's loop stops where it is */
  let round = 0;

  /* One screen at a time: the Start screen, a round being played, or its
     results. What shows follows from the screen alone, rather than from four
     flags set in three places, and it is on the page as data-screen for the
     tests. Going back to the Start screen from a round or its results (a
     setup option changed) stops what they were saying and playing, as
     leaving the game does: a question still being read out, or a chant
     already scheduled, went on over the Start screen. */
  type Screen = 'ready' | 'playing' | 'results';
  let screen: Screen | null = null;
  function show(next: Screen): void {
    if (next === 'ready' && (screen === 'playing' || screen === 'results')) {
      cancelSpeech();
      hushSfx();
    }
    lobby?.reset();
    screen = next;
    node.dataset.screen = next;
    readyScreen.hidden = next !== 'ready';
    board.hidden = next !== 'playing';
    results.hidden = next !== 'results';
    score.hidden = next === 'ready';
  }

  async function play(me: number): Promise<void> {
    let c: Climb = { step: Number(stepSel.value), right: 0, wrong: 0 };
    const asked = question.size?.(game.steps[c.step]) ?? Number(lenSel.value);
    const n = warm ? Math.min(asked, warm.stop.questions) : asked;
    totalEl.textContent = String(n);
    let right = 0;
    const startStep = c.step;
    question.begin?.();
    for (let i = 0; i < n; i += 1) {
      pos.set(i + 1);
      stepEl.textContent = game.steps[c.step].name;
      kit.note('');
      choices.clear();
      const ok = await question.ask(game.steps[c.step]);
      if (me !== round || !life.alive()) return;
      /* for the warm-up: how this step is going lately */
      markAnswer(game.id, c.step, ok);
      if (ok) { right += 1; firsts.set(right); }
      c = (game.climb ?? climb)(c, ok, game.steps.length);
      write(key, c.step);
    }
    finish(right, n, startStep, c.step);
  }

  /** stop any round and wait for Start */
  function ready(): void {
    life.clear();
    round += 1;
    readyStep.textContent = game.steps[Number(stepSel.value)].name;
    const medal = medalAt(Number(stepSel.value));
    readyMedal.textContent = medalsOf(game.id).includes(medal)
      ? `${MEDAL_FACE[medal]} You have the ${MEDAL_NAME[medal]} medal from here`
      : `${MEDAL_FACE[medal]} Every one right first time wins ${MEDAL_NAME[medal]}`;
    show('ready');
  }

  function start(): void {
    life.clear();
    round += 1;
    rivalTeam = rivalFor(ourTeam());
    totalEl.textContent = lenSel.value;
    firsts.set(0);
    show('playing');
    void play(round);
  }

  function finish(right: number, n: number, from: number, to: number): void {
    const moved = to > from ? ` You went up to ${game.steps[to].name}!` : '';
    summary.textContent = `${right} of ${n} ${counts.toLowerCase()}.${moved}`;
    markPlayed(game.id);
    const sticker = right * 2 >= n ? awardFace(game.id, game.face) : null;
    prize.hidden = !sticker;
    prize.textContent = sticker?.face ?? '';
    /* every one right first time, a whole round: the medal of the step it started on */
    const medal = right === n && !warm ? winMedal(game.id, medalAt(from)) : null;
    medalEl.hidden = !medal;
    medalEl.textContent = medal ? medalLine(medal, 'step') : '';
    stepSel.value = String(to);
    stepEl.textContent = '';
    offerWarmNext(resultsRow);
    show('results');
    sfx.whistle();
    life.later(() => { sfx.win(); confetti(); }, 350);
    praise(medal?.fresh ? MEDAL_CHEER[medal.medal] : right === n ? 'Every one right!' : game.cheer ?? 'Good counting!');
  }

  root.append(node);
  ready();
  return life.end;
}
