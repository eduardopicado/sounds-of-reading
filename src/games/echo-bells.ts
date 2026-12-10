/* Echo Bells: play the tune back on the xylophone (src/content/bells.ts).
 *
 * The bars light as a tune plays; then it is his turn, and each bar he taps
 * rings. A wrong bar and the tune plays again from the start; three times
 * wrong and it is shown, bar by bar. Then two tunes, the same or different,
 * and which of three tune shapes was heard. Every note is on the audio
 * clock (sfx.ts `music.bell`); the lights are timers through the game's
 * lifetime, so nothing rings or lights after he has left. */

import { el } from '../lib/dom';
import { music, sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { ASK, BAR, BELLS, BELL_STEPS, HZ, SAYS, bellQuestion, height, type Bell, type BellQuestion, type BellStep } from '../content/bells';
import { mountMaths, type Kit } from './maths-kit';
import { svg } from '../ui/writing';

/** the moment before the first note, the gap between notes, and how long a bar stays lit */
const LEAD_S = 0.25;
const GAP_S = 0.6;
const LIT_MS = 320;

export function mount(root: HTMLElement): () => void {
  return mountMaths<BellStep>({
    id: 'echo-bells',
    title: 'Echo',
    swash: 'Bells',
    tagline: 'Listen to the tune, then play it back on the bells.',
    steps: BELL_STEPS,
    face: '🔔',
    cheer: 'What an echo!',
    build,
  }, root);
}

/** a tune's shape as dots, low at the bottom and high at the top */
function shape(t: readonly Bell[]): SVGSVGElement {
  const w = 30 + (t.length - 1) * 40;
  const root = svg('svg', { class: 'eb-shape', viewBox: `0 0 ${w} 70`, 'aria-hidden': 'true' }) as SVGSVGElement;
  const y = (b: Bell): number => 60 - height(b) * 12;
  root.append(svg('polyline', { points: t.map((b, i) => `${15 + i * 40},${y(b)}`).join(' '), class: 'eb-shape-line' }));
  t.forEach((b, i) => root.append(svg('circle', { cx: 15 + i * 40, cy: y(b), r: 8, fill: BAR[b], class: 'eb-shape-dot' })));
  return root;
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'eb-board' });
  const again = el('button', { class: 'btn ghost eb-again', type: 'button', text: '🔊 Play it again' }) as HTMLButtonElement;
  const node = el('div', { class: 'mx-stage eb-stage' }, ask, board, again);
  let last = '';
  /** the tune or tunes the button plays again */
  let replay: () => Promise<void> = async () => undefined;
  again.addEventListener('click', () => { void replay(); });

  /** the xylophone: the bars out for this step, low to high, each its own length and name */
  let bars = new Map<Bell, HTMLButtonElement>();
  function xylophone(bells: readonly Bell[], tap: (b: Bell) => void): HTMLElement {
    bars = new Map();
    const row = el('div', { class: 'eb-xylo', role: 'group', 'aria-label': 'The bells' }, ...BELLS.filter((b) => bells.includes(b)).map((b) => {
      const bar = el('button', {
        class: 'eb-bar', type: 'button', dataset: { bell: b }, vars: { '--bar': BAR[b], '--len': String(1 - height(b) * 0.12) },
      }, el('span', { class: 'eb-name', text: b })) as HTMLButtonElement;
      bar.addEventListener('click', () => tap(b));
      bars.set(b, bar);
      return bar;
    }));
    return row;
  }

  /** light a bar for a moment */
  const light = (b: Bell): void => {
    const bar = bars.get(b);
    if (!bar) return;
    bar.classList.add('lit');
    kit.life.later(() => bar.classList.remove('lit'), LIT_MS);
  };

  /** play a tune, the bars lighting as it goes; resolves once it has been heard */
  async function perform(t: readonly Bell[]): Promise<void> {
    again.disabled = true;
    for (const bar of bars.values()) bar.disabled = true;
    const late = music.latency();
    t.forEach((b, i) => {
      const at = LEAD_S + i * GAP_S;
      music.bell(HZ[b], at);
      kit.life.later(() => light(b), (at + late) * 1000);
    });
    await kit.wait((LEAD_S + t.length * GAP_S + late) * 1000 + 250);
    again.disabled = false;
    for (const bar of bars.values()) bar.disabled = false;
  }

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `Yes! ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2200 : 3200);
    return ok;
  }

  /** the tune played back: true if no bar was wrong */
  function echo(q: BellQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      let at = 0;
      let wrong = 0;
      let busy = true;
      /** played back (right first time or not), or shown to him after three misses */
      const done = (ok: boolean, shown = false): void => {
        busy = true;
        for (const bar of bars.values()) bar.disabled = true;
        again.disabled = true;
        void finish(ok, shown ? SAYS.shown : SAYS.echoed).then(resolve);
      };
      const turn = (): void => { busy = false; at = 0; kit.note(ASK.turn, false); };
      board.replaceChildren(xylophone(q.bells, (b) => {
        if (busy) return;
        music.bell(HZ[b]);
        light(b);
        if (b === q.tune[at]) {
          at += 1;
          if (at === q.tune.length) done(wrong === 0);
          return;
        }
        wrong += 1;
        busy = true;
        bars.get(b)?.classList.add('miss');
        kit.life.later(() => bars.get(b)?.classList.remove('miss'), 500);
        if (wrong >= 3) {
          /* shown, bar by bar, and on to the next */
          kit.note(SAYS.shown, false);
          void kit.wait(600).then(() => perform(q.tune)).then(() => done(false, true));
          return;
        }
        kit.note(ASK.again, false);
        say(ASK.again);
        void kit.wait(900).then(() => perform(q.tune)).then(turn);
      }));
      replay = async () => { if (busy) return; busy = true; await perform(q.tune); turn(); };
      void perform(q.tune).then(turn);
    });
  }

  /** two tunes, the same or different; or which of three shapes was heard */
  async function listen(q: BellQuestion): Promise<boolean> {
    board.replaceChildren(xylophone(q.bells, () => undefined));
    for (const bar of bars.values()) bar.classList.add('still');
    const play = async (): Promise<void> => {
      await perform(q.tune);
      if (q.second) { await kit.wait(500); await perform(q.second); }
      for (const bar of bars.values()) bar.disabled = true;
    };
    replay = play;
    if (q.tunes) {
      /* shut until the tune has been heard once */
      const buttons = q.options.map((k) => el('button', {
        class: 'eb-choice', type: 'button', dataset: { n: k }, 'aria-label': q.labels[k], disabled: 'disabled',
      }, shape(q.tunes![k])) as HTMLButtonElement);
      const chosen = new Promise<string>((resolve) => {
        for (const b of buttons) {
          b.addEventListener('click', () => {
            for (const o of buttons) o.disabled = true;
            sfx.tap();
            resolve(b.dataset.n!);
          });
        }
      });
      board.append(el('div', { class: 'eb-choices' }, ...buttons));
      await play();
      for (const b of buttons) b.disabled = false;
      const picked = await chosen;
      for (const b of buttons) {
        b.classList.toggle('right', b.dataset.n === q.answer);
        b.classList.toggle('wrong', b.dataset.n === picked && picked !== q.answer);
      }
      return finish(picked === q.answer, q.why);
    }
    await play();
    const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
    kit.choices.revealWord(q.answer, picked);
    return finish(picked === q.answer, q.why);
  }

  return {
    node,
    ask: async (step: BellStep): Promise<boolean> => {
      const keyOf = (x: BellQuestion): string => x.task + x.tune.join('') + (x.second ?? []).join('');
      let q = bellQuestion(step.task);
      for (let i = 0; i < 20 && keyOf(q) === last; i += 1) q = bellQuestion(step.task);
      last = keyOf(q);
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      node.dataset.tune = q.tune.join(' ');
      ask.textContent = q.ask;
      /* the question said to the end before the first note */
      await kit.heard(say(q.ask), 600);
      if (q.task === 'same' || q.task === 'which') return listen(q);
      return echo(q);
    },
  };
}
