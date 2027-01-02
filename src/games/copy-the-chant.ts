/* Copy the Chant — music from the stands (src/content/music.ts).
 *
 * Two chants, which was louder or faster; two whistles, which was higher; a
 * tune, up or down; the drum to clap along with; a chant to copy, first with
 * its ta and ti-ti notes on show and then by ear; the notes to read; and a
 * chant of his own, which the crowd claps back. Every sound is made from
 * tones and placed on the audio clock (sfx.ts `music`), so the chant keeps
 * time; the lights that go with it are timers through the game's lifetime,
 * so nothing plays or lights up after he has left. */

import { el } from '../lib/dom';
import { music, sfx } from '../lib/sfx';
import { say } from '../lib/speech';
import { read, write } from '../lib/storage';
import {
  BPM, CELL_WORD, COPY_SAYS, MAX_CLAPS, MUSIC_STEPS, SAYS, chantWords, judgeBeat, judgeCopy, judgeMake, musicQuestion, onsets,
  type Cell, type MusicQuestion, type MusicStep, type Part,
} from '../content/music';
import { mountMaths, type Kit } from './maths-kit';
import { svg } from '../ui/writing';

/** where the chant he made last is kept, as when each clap came, in seconds */
const MINE = 'music:my-chant';
/** how long after his last clap his chant is over */
const DONE_MS = 1600;
/** a note on the whistle, and the gap before the next */
const NOTE_S = 0.5;
const NOTE_GAP_S = 0.65;
/** the moment between pressing play and the first sound, so none is clipped */
const LEAD_S = 0.2;

export function mount(root: HTMLElement): () => void {
  return mountMaths<MusicStep>({
    id: 'copy-the-chant',
    title: 'Copy the',
    swash: 'Chant',
    tagline: 'Loud or soft, fast or slow, high or low: listen, then clap it back.',
    steps: MUSIC_STEPS,
    face: '👏',
    cheer: 'Great listening!',
    build,
  }, root);
}

/** a chant written in stick notation: a stem for ta, two joined for ti-ti,
    the squiggle of a rest, each with its word under it */
function notation(cells: readonly Cell[]): { node: HTMLElement; claps: Element[] } {
  const claps: Element[] = [];
  const stem = (x: number): SVGLineElement => svg('line', { x1: x, y1: 8, x2: x, y2: 50, class: 'cc-stem' });
  const node = el('div', { class: 'cc-chant', role: 'img', 'aria-label': chantWords(cells) });
  for (const c of cells) {
    const pic = svg('svg', { viewBox: '0 0 40 56', class: 'cc-pic', 'aria-hidden': 'true' });
    if (c === 'ta') {
      const s = stem(20);
      pic.append(s);
      claps.push(s);
    } else if (c === 'titi') {
      const a = stem(10);
      const b = stem(30);
      pic.append(svg('rect', { x: 8, y: 6, width: 24, height: 6, class: 'cc-beam' }), a, b);
      claps.push(a, b);
    } else {
      pic.append(svg('path', { d: 'M16 8 L25 19 L16 29 L25 39 Q12 37 19 50', class: 'cc-rest' }));
    }
    node.append(el('span', { class: 'cc-cell', dataset: { cell: c } }, pic, el('span', { class: 'cc-word', text: CELL_WORD[c] })));
  }
  return { node, claps };
}

/** light something for a moment, as its sound plays */
function flash(kit: Kit, node: Element, ms = 160): void {
  node.classList.add('lit');
  kit.life.later(() => node.classList.remove('lit'), ms);
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'cc-board' });
  let replay: (() => Promise<void>) | null = null;
  const again = el('button', { class: 'btn ghost cc-again', type: 'button', text: '🔁 Hear it again', hidden: 'hidden' }) as HTMLButtonElement;
  again.addEventListener('click', () => {
    if (!replay || again.disabled) return;
    void replay();
  });
  const node = el('div', { class: 'mx-stage cc-stage' }, ask, board, again);
  let last = '';

  /* ── the pad he claps or drums on ─────────────────────────────────── */

  let onTap: ((at: number) => void) | null = null;
  const pad = el('button', { class: 'cc-pad', type: 'button', 'aria-label': 'Clap', disabled: 'disabled' }) as HTMLButtonElement;
  let padSound: () => void = () => music.clap();
  const tapped = (at: number): void => {
    if (!onTap) return;
    padSound();
    flash(kit, pad, 110);
    onTap(at);
  };
  /* the moment of the touch itself where the browser gives it, which is
     sooner than when the page gets round to it */
  const stamp = (e: Event): number => (e.timeStamp > 0 && Math.abs(performance.now() - e.timeStamp) < 1000 ? e.timeStamp : performance.now());
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); tapped(stamp(e)); });
  pad.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    tapped(stamp(e));
  });
  const padFor = (face: string, label: string, sound: () => void): HTMLButtonElement => {
    pad.textContent = face;
    pad.setAttribute('aria-label', label);
    padSound = sound;
    pad.disabled = true;
    pad.classList.remove('go');
    return pad;
  };
  const listen = (on: ((at: number) => void) | null): void => {
    onTap = on;
    pad.disabled = !on;
    pad.classList.toggle('go', !!on);
  };

  /**
   * His claps, in seconds from the first: until he has clapped `most`, or
   * stopped for a moment. `each` is told of every clap as it comes.
   */
  function claps(most: number, each: (n: number) => void = () => undefined): Promise<number[]> {
    return new Promise((resolve) => {
      const taps: number[] = [];
      let wait: () => void = () => undefined;
      const done = (): void => {
        listen(null);
        resolve(taps.map((t) => (t - taps[0]) / 1000));
      };
      listen((at) => {
        taps.push(at);
        each(taps.length);
        wait();
        if (taps.length >= most) done();
        else wait = kit.life.later(done, DONE_MS);
      });
      /* a nudge if nothing comes */
      kit.life.later(() => { if (!taps.length) kit.note(`${SAYS.turn} 👏`, false); }, 9000);
    });
  }

  /* ── playing ──────────────────────────────────────────────────────── */

  /** how long a part takes to play, in seconds */
  const length = (p: Part): number => (p.cells ? p.cells.length * (60 / (p.bpm ?? BPM)) : (p.notes?.length ?? 0) * NOTE_GAP_S);

  /** play a part, lighting `light(i)` as its i-th sound plays; resolves once it has been heard */
  async function perform(p: Part, light: (i: number) => void = () => undefined): Promise<void> {
    const at: number[] = [];
    if (p.cells) {
      const beat = 60 / (p.bpm ?? BPM);
      for (const b of onsets(p.cells)) at.push(LEAD_S + b * beat);
      for (const t of at) music.clap(t, p.loud ?? 1);
    } else if (p.notes) {
      p.notes.forEach((hz, i) => {
        at.push(LEAD_S + i * NOTE_GAP_S);
        music.note(hz, LEAD_S + i * NOTE_GAP_S, NOTE_S);
      });
    }
    const late = music.latency();
    at.forEach((t, i) => kit.life.later(() => light(i), (t + late) * 1000));
    await kit.wait((LEAD_S + length(p) + late) * 1000 + 200);
  }

  /** a part played again and again: the button off while it plays */
  const playing = async (run: () => Promise<void>): Promise<void> => {
    again.disabled = true;
    try { await run(); } finally { again.disabled = false; }
  };

  async function finish(ok: boolean, why: string): Promise<boolean> {
    const said = ok ? `${SAYS.yes} ${why}` : why;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(said, ok);
    await kit.say(said, ok ? 2000 : 3200);
    return ok;
  }

  /* ── which one: louder, faster, higher; up or down ────────────────── */

  async function which(q: MusicQuestion): Promise<boolean> {
    const tune = q.task === 'tune';
    const dots = tune ? (q.parts[0].notes ?? []).map(() => el('span', { class: 'cc-dot' })) : [];
    const parts = tune
      ? [el('div', { class: 'cc-part cc-tune' }, ...dots)]
      : q.parts.map((p, i) => el('div', { class: 'cc-part', dataset: { n: q.options[i] } },
        el('span', { class: 'cc-part-pic', text: p.notes ? '🎵' : '📣', 'aria-hidden': 'true' }),
        el('span', { class: 'cc-part-n', text: String(i + 1) })));
    board.replaceChildren(el('div', { class: 'cc-parts' }, ...parts));
    await kit.say(q.ask, 400);
    const all = async (): Promise<void> => {
      for (let i = 0; i < q.parts.length; i += 1) {
        const box = tune ? parts[0] : parts[i];
        box.classList.add('now');
        await perform(q.parts[i], (k) => flash(kit, tune ? dots[k] : box));
        box.classList.remove('now');
        if (i < q.parts.length - 1) await kit.wait(450);
      }
    };
    await playing(all);
    replay = () => playing(all);
    again.hidden = false;
    const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
    again.hidden = true;
    replay = null;
    kit.choices.revealWord(q.answer, picked);
    /* the answer shown: notes at their heights, the loud chant big and the soft one small */
    const heights = (notes: number[]): number[] => {
      const all2 = q.parts.flatMap((p) => p.notes ?? []);
      const lo = Math.min(...all2);
      const hi = Math.max(...all2);
      return notes.map((hz) => (hi === lo ? 0.5 : (hz - lo) / (hi - lo)));
    };
    if (tune) heights(q.parts[0].notes ?? []).forEach((h, i) => dots[i].style.setProperty('--h', String(h)));
    else if (q.task === 'high') q.parts.forEach((p, i) => parts[i].style.setProperty('--h', String(heights(p.notes ?? [])[0])));
    else if (q.task === 'loud') q.parts.forEach((p, i) => parts[i].classList.add((p.loud ?? 1) > 0.5 ? 'big' : 'small'));
    board.classList.add('shown');
    return finish(picked === q.answer, q.why);
  }

  /* ── keep the beat ────────────────────────────────────────────────── */

  async function beat(q: MusicQuestion): Promise<boolean> {
    const bpm = q.parts[0].bpm ?? BPM;
    const gap = 60 / bpm;
    const light = el('div', { class: 'cc-light', 'aria-hidden': 'true' });
    const meter = el('div', { class: 'cc-meter', hidden: 'hidden' },
      el('span', { class: 'cc-zone', text: 'early' }), el('span', { class: 'cc-zone on', text: 'on the beat' }), el('span', { class: 'cc-zone', text: 'late' }));
    /* he claps, as the crowd does, so his claps are never mistaken for the drum */
    board.replaceChildren(light, padFor('👏', 'Clap', () => music.clap()), meter);
    await kit.say(q.ask, 300);
    kit.note(SAYS.watch, false);
    /* four ticks to count him in, then eight beats of the drum to tap with */
    const count = 4;
    const beats = 8;
    const late = music.latency();
    const t0 = performance.now();
    const drums: number[] = [];
    for (let k = 0; k < count + beats; k += 1) {
      const at = LEAD_S + k * gap;
      if (k < count) music.tick(at); else { music.drum(at); drums.push(at + late); }
      kit.life.later(() => {
        light.textContent = k < count ? String(k + 1) : '🥁';
        light.classList.toggle('drum', k >= count);
        flash(kit, light, 180);
      }, (at + late) * 1000);
    }
    node.dataset.beats = drums.map((s) => Math.round(t0 + s * 1000)).join(',');
    const taps: number[] = [];
    listen((at) => taps.push((at - t0) / 1000));
    await kit.wait((LEAD_S + (count + beats) * gap + late) * 1000 + gap * 600);
    listen(null);
    const res = judgeBeat(drums, taps);
    /* each tap on the meter: early to the left, late to the right */
    meter.append(...res.marks.map((m) => el('span', {
      class: 'cc-mark', dataset: { mark: m.mark }, vars: { '--x': String(Math.max(-1, Math.min(1, m.off / 0.35))) },
    })));
    meter.hidden = false;
    node.dataset.hits = String(res.hits);
    return finish(res.ok, res.why);
  }

  /* ── copy, read, make ─────────────────────────────────────────────── */

  async function copy(q: MusicQuestion): Promise<boolean> {
    const part = q.parts[0];
    const cells = part.cells ?? [];
    const shown = q.task === 'copy';
    const chant = notation(cells);
    chant.node.classList.toggle('covered', !shown);
    const want = onsets(cells).length;
    const slots = el('div', { class: 'cc-slots', 'aria-hidden': 'true' }, ...Array.from({ length: want }, () => el('span', { class: 'cc-slot' })));
    slots.hidden = !shown;
    const crowd = el('div', { class: 'cc-crowd', text: '📣', 'aria-hidden': 'true' });
    board.replaceChildren(crowd, chant.node, slots, padFor('👏', 'Clap', () => music.clap()));
    node.dataset.chant = cells.join(' ');
    node.dataset.beat = String(60 / BPM);
    await kit.say(q.ask, 300);
    const crowdClaps = (): Promise<void> => perform(part, (i) => { flash(kit, crowd); flash(kit, chant.claps[i], 220); });
    for (let go = 0; go < 2; go += 1) {
      for (const s of slots.children) s.classList.remove('full');
      await crowdClaps();
      kit.note(SAYS.turn, true);
      say(SAYS.turn);
      node.dataset.turn = String(go + 1);
      const taps = await claps(want, (n) => slots.children[n - 1]?.classList.add('full'));
      delete node.dataset.turn;
      const res = judgeCopy(cells, 60 / BPM, taps);
      if (res.ok) {
        chant.node.classList.remove('covered');
        return (await finish(true, res.why)) && go === 0;
      }
      if (go === 0) {
        sfx.wrong();
        const said = `${res.why} ${COPY_SAYS.again}`;
        kit.note(said, false);
        await kit.say(said, 1200);
      } else {
        sfx.wrong();
        chant.node.classList.remove('covered');
        kit.note(COPY_SAYS.then, false);
        await kit.say(COPY_SAYS.then, 800);
        await crowdClaps();
      }
    }
    return false;
  }

  async function readIt(q: MusicQuestion): Promise<boolean> {
    const part = q.parts[0];
    const crowd = el('div', { class: 'cc-crowd', text: '📣', 'aria-hidden': 'true' });
    let pick: (k: string) => void = () => undefined;
    const picked = new Promise<string>((resolve) => { pick = resolve; });
    const cards = q.options.map((k) => {
      const b = el('button', { class: 'cc-card', type: 'button', dataset: { n: k }, disabled: 'disabled' },
        notation(q.cards?.[k] ?? []).node) as HTMLButtonElement;
      b.addEventListener('click', () => {
        for (const c of cards) c.disabled = true;
        sfx.tap();
        pick(k);
      });
      return b;
    });
    board.replaceChildren(crowd, el('div', { class: 'cc-cards' }, ...cards));
    await kit.say(q.ask, 300);
    const all = (): Promise<void> => perform(part, () => flash(kit, crowd));
    await playing(all);
    for (const c of cards) c.disabled = false;
    replay = () => playing(all);
    again.hidden = false;
    const k = await picked;
    again.hidden = true;
    replay = null;
    for (const c of cards) {
      c.classList.toggle('right', c.dataset.n === q.answer);
      c.classList.toggle('wrong', c.dataset.n === k && k !== q.answer);
    }
    return finish(k === q.answer, q.why);
  }

  async function make(q: MusicQuestion): Promise<boolean> {
    const rule = q.rule ?? { kind: 'count', n: 4 };
    const line = el('div', { class: 'cc-line', 'aria-hidden': 'true' });
    const count = el('p', { class: 'cc-count', 'aria-live': 'polite' });
    const saved = read<number[]>(MINE, []).filter((t) => typeof t === 'number' && t >= 0 && t < 20).slice(0, MAX_CLAPS);
    const mine = el('button', { class: 'btn ghost cc-mine', type: 'button', text: '⭐ My last chant', hidden: saved.length < 2 ? 'hidden' : undefined }) as HTMLButtonElement;
    mine.addEventListener('click', () => {
      mine.disabled = true;
      const end = Math.max(...saved);
      for (const t of saved) music.clap(LEAD_S + t);
      kit.life.later(() => { mine.disabled = false; }, (LEAD_S + end) * 1000 + 400);
    });
    board.replaceChildren(padFor('👏', 'Clap', () => music.clap()), count, line, mine);
    await kit.say(q.ask, 300);
    kit.note(SAYS.ready, false);
    const taps = await claps(MAX_CLAPS, (n) => { mine.hidden = true; count.textContent = '👏'.repeat(n); });
    const res = judgeMake(rule, taps);
    /* the crowd claps it back, his claps along a line as they come */
    const end = Math.max(0.5, taps[taps.length - 1] ?? 0);
    const marks = taps.map((t, i) => el('span', { class: 'cc-tap', text: String(i + 1), vars: { '--x': String(end ? t / end : 0) } }));
    line.replaceChildren(...marks);
    kit.note('');
    sfx.crowd(end + 1);
    const late = music.latency();
    taps.forEach((t, i) => {
      music.clap(LEAD_S + t);
      kit.life.later(() => flash(kit, marks[i], 220), (LEAD_S + t + late) * 1000);
    });
    await kit.wait((LEAD_S + end + late) * 1000 + 500);
    if (res.ok) write(MINE, taps.map((t) => Math.round(t * 1000) / 1000));
    return finish(res.ok, res.why);
  }

  return {
    node,
    ask: async (step: MusicStep): Promise<boolean> => {
      let q = musicQuestion(step.task);
      for (let i = 0; i < 20 && q.ask + q.answer === last; i += 1) q = musicQuestion(step.task);
      last = q.ask + q.answer;
      node.dataset.task = q.task;
      node.dataset.answer = q.answer;
      for (const k of ['beats', 'hits', 'chant', 'beat', 'turn']) delete node.dataset[k];
      board.classList.remove('shown');
      again.hidden = true;
      replay = null;
      listen(null);
      ask.textContent = q.ask;
      if (q.task === 'beat') return beat(q);
      if (q.task === 'copy' || q.task === 'ear') return copy(q);
      if (q.task === 'read') return readIt(q);
      if (q.task === 'make') return make(q);
      return which(q);
    },
  };
}
