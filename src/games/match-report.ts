/* Match Report — the doing words that break the -ed rule
 * (src/content/verbs.ts).
 *
 * Yesterday's match, written up. Today I run, yesterday I ran: which word
 * for yesterday, with the mistake a child makes (runned) among the choices;
 * does it follow the rule or break it; the pairs; which changes the same way
 * (sing, sang; ring, rang); the wrong word in the report; and the word for
 * yesterday spelt from letters, the mistake's letters among them. The
 * letters that change are marked once he has answered. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say, sayInTurn } from '../lib/speech';
import { settings } from '../lib/settings';
import { shuffle } from '../lib/random';
import { marked } from '../lib/highlight';
import { tonesFor } from '../lib/colour';
import { TOP_LEVEL } from '../content/index';
import {
  ASK, SAYS, VERB_STEPS, WHY, changed, pairSaid, verbQuestion, type Pair, type VerbQuestion, type VerbStep,
} from '../content/verbs';
import { mountMaths, type Kit } from './maths-kit';

export function mount(root: HTMLElement): () => void {
  return mountMaths<VerbStep>({
    id: 'match-report',
    title: 'Match',
    swash: 'Report',
    tagline: 'Today I run, yesterday I ran: the doing words that break the rule.',
    steps: VERB_STEPS,
    face: '📰',
    cheer: 'What a match report!',
    build,
  }, root);
}

const topLevel = (): number => (settings().levels.length ? Math.max(...settings().levels) : TOP_LEVEL);

/* the letters that change, an underline and a wash behind dark letters */
const CHANGE_TONES = tonesFor(350);

/** a word with the letters that change marked */
const markedWord = (p: Pair, which: 0 | 1): HTMLElement =>
  el('span', { class: 'mr-word' }, marked(which ? p.past : p.present, changed(p)[which], { tones: CHANGE_TONES }));

/** run → ran, the change marked */
const pairNode = (p: Pair): HTMLElement => el('span', { class: 'mr-pair' },
  markedWord(p, 0), el('span', { class: 'mr-arrow', text: '→', 'aria-hidden': 'true' }), markedWord(p, 1));

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const card = el('div', { class: 'mr-card' });
  const again = el('button', { class: 'btn ghost small', type: 'button', text: '🔊 Say it again' });
  const node = el('div', { class: 'mx-stage mr-stage' }, ask, card, again);
  let recent: string[] = [];

  /** the report paper, its masthead and what is on it */
  const paper = (...lines: (HTMLElement | string)[]): void => {
    card.replaceChildren(el('p', { class: 'mr-mast', text: '📰 Match Report' }), ...lines);
  };
  const line = (...parts: (HTMLElement | string)[]): HTMLElement => el('p', { class: 'mr-line' }, ...parts);

  /** said and shown once he has answered: yes and why when he got there,
      why when not; true if it counts as right first time (`counts`) */
  async function finish(ok: boolean, why: string, counts = ok): Promise<boolean> {
    again.hidden = true;
    if (ok) sfx.cheer(); else sfx.wrong();
    kit.note(ok ? `${SAYS.yes} ${why}` : why, ok);
    await kit.heard(ok ? sayInTurn([SAYS.yes, why]) : say(why), ok ? 2400 : 3800);
    return counts;
  }

  /** Today and yesterday: the word for yesterday */
  async function pick(q: VerbQuestion): Promise<boolean> {
    const p = q.pair!;
    const blank = el('span', { class: 'mr-blank', text: '?' });
    paper(line('Today I ', el('b', { class: 'mr-now', text: p.present }), '.'), line('Yesterday I ', blank, '.'));
    const picked = await kit.choices.askWords(q.options);
    kit.choices.revealWord(q.answer, picked);
    blank.replaceWith(markedWord(p, 1));
    return finish(picked === q.answer, q.why);
  }

  /** Follow or break the rule */
  async function sort(q: VerbQuestion): Promise<boolean> {
    const p = q.pair!;
    paper(el('p', { class: 'mr-big', text: p.present }));
    const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
    kit.choices.revealWord(q.answer, picked);
    paper(el('p', { class: 'mr-big' }, pairNode(p)));
    return finish(picked === q.answer, q.why);
  }

  /** Families: the one that changes the same way */
  async function family(q: VerbQuestion): Promise<boolean> {
    paper(el('p', { class: 'mr-big' }, pairNode(q.example!)));
    const picked = await kit.choices.askWords(q.options, (k) => q.labels[k] ?? k);
    kit.choices.revealWord(q.answer, picked);
    paper(el('p', { class: 'mr-big' }, pairNode(q.example!)), el('p', { class: 'mr-big' }, pairNode(q.pair!)));
    return finish(picked === q.answer, q.why);
  }

  /** Fix the report: tap the wrong word */
  function fix(q: VerbQuestion): Promise<boolean> {
    const { words, wrongAt } = q.report!;
    return new Promise((resolve) => {
      let taken = false;
      const buttons = words.map((w, i) => {
        const b = el('button', { class: 'mr-w', type: 'button', text: w, dataset: { i: String(i) } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (taken) return;
          taken = true;
          for (const x of buttons) x.disabled = true;
          if (i !== wrongAt) {
            b.classList.remove('nope');
            void b.offsetWidth;
            b.classList.add('nope');
          }
          /* the mistake crossed out and the right word written in */
          const wrong = buttons[wrongAt];
          wrong.classList.add('fixed');
          wrong.replaceChildren(el('s', { class: 'mr-struck', text: wrong.textContent ?? '' }), ' ',
            el('span', { class: 'mr-pen' }, markedWord(q.pair!, 1)));
          void finish(i === wrongAt, q.why).then(resolve);
        });
        return b;
      });
      const sentence: (HTMLElement | string)[] = [];
      buttons.forEach((b, i) => { if (i) sentence.push(' '); sentence.push(b); });
      sentence.push(el('span', { class: 'mr-end', text: q.report!.end }));
      paper(el('p', { class: 'mr-line mr-report' }, ...sentence));
    });
  }

  /** Write it: the word for yesterday from letters, two tries */
  function write(q: VerbQuestion): Promise<boolean> {
    const p = q.pair!;
    const { word, tiles } = q.spell!;
    return new Promise((resolve) => {
      let tries = 0;
      let checking = false;
      /* which tile is in each slot */
      const filled: (number | null)[] = word.split('').map(() => null);
      const locked = new Set<number>();
      const slots = filled.map((_, i) => {
        const s = el('button', { class: 'mr-slot', type: 'button', 'aria-label': `Letter ${i + 1}` }) as HTMLButtonElement;
        s.addEventListener('click', () => {
          if (checking || locked.has(i) || filled[i] === null) return;
          sfx.tap();
          tileButtons[filled[i]!].hidden = false;
          filled[i] = null;
          draw();
        });
        return s;
      });
      const tileButtons = tiles.map((t, n) => {
        const b = el('button', { class: 'mr-tile', type: 'button', text: t, dataset: { letter: t } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (checking) return;
          const at = filled.indexOf(null);
          if (at < 0) return;
          sfx.tap();
          filled[at] = n;
          b.hidden = true;
          draw();
          if (!filled.includes(null)) void check();
        });
        return b;
      });
      const draw = (): void => {
        slots.forEach((s, i) => {
          s.textContent = filled[i] === null ? '' : tiles[filled[i]!];
          s.classList.toggle('filled', filled[i] !== null);
          s.classList.toggle('locked', locked.has(i));
        });
      };
      async function check(): Promise<void> {
        checking = true;
        const spelt = filled.map((n) => tiles[n!]).join('');
        if (spelt === word) {
          slotRow.classList.add('done');
          /* spelt right on the second try: yes, though not first time */
          resolve(await finish(true, q.why, tries === 0));
          return;
        }
        tries += 1;
        if (tries >= 2) {
          /* the right word shown, and said */
          filled.forEach((_, i) => locked.add(i));
          slots.forEach((s, i) => { s.textContent = word[i]; s.classList.add('filled', 'locked'); });
          for (const b of tileButtons) b.hidden = true;
          resolve(await finish(false, q.why));
          return;
        }
        sfx.wrong();
        /* the right letters stay, the wrong ones go back */
        filled.forEach((n, i) => {
          if (tiles[n!] === word[i]) { locked.add(i); return; }
          slots[i].classList.remove('nope');
          void slots[i].offsetWidth;
          slots[i].classList.add('nope');
        });
        kit.note(SAYS.again, false);
        await kit.say(SAYS.again, 900);
        filled.forEach((n, i) => {
          if (locked.has(i)) return;
          tileButtons[n!].hidden = false;
          filled[i] = null;
        });
        draw();
        checking = false;
      }
      const slotRow = el('span', { class: 'mr-slots', vars: { '--n': String(word.length) } }, ...slots);
      paper(line('Today I ', el('b', { class: 'mr-now', text: p.present }), '.'), line('Yesterday I ', slotRow, '.'),
        el('div', { class: 'mr-tray' }, ...tileButtons));
      draw();
    });
  }

  /** Pairs: a word for today and its word for yesterday, three times */
  function pairs(q: VerbQuestion): Promise<boolean> {
    const board = q.board!;
    return new Promise((resolve) => {
      let misses = 0;
      let found = 0;
      let busy = false;
      let today: HTMLButtonElement | null = null;
      let yesterday: HTMLButtonElement | null = null;
      const shake = (b: HTMLElement): void => { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); };
      const column = (side: 'today' | 'yesterday', words: string[]): HTMLButtonElement[] => words.map((w) => {
        const b = el('button', { class: `mr-card-word mr-${side}`, type: 'button', text: w, dataset: { word: w } }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          if (busy || b.disabled) return;
          sfx.tap();
          if (side === 'today') { today?.classList.remove('picked'); today = b; } else { yesterday?.classList.remove('picked'); yesterday = b; }
          b.classList.add('picked');
          if (today && yesterday) void match(today, yesterday);
        });
        return b;
      });
      async function match(a: HTMLButtonElement, b: HTMLButtonElement): Promise<void> {
        today = null;
        yesterday = null;
        a.classList.remove('picked');
        b.classList.remove('picked');
        const p = board.find((x) => x.present === a.dataset.word && x.past === b.dataset.word);
        if (!p) {
          misses += 1;
          sfx.wrong();
          shake(a);
          shake(b);
          return;
        }
        found += 1;
        a.disabled = true;
        b.disabled = true;
        a.classList.add('found');
        b.classList.add('found');
        a.replaceChildren(markedWord(p, 0));
        b.replaceChildren(markedWord(p, 1));
        if (found < board.length) {
          sfx.right();
          say(pairSaid(p));
          return;
        }
        busy = true;
        resolve(await finish(misses <= 1, misses ? WHY.pairsSlow : WHY.pairs));
      }
      const left = column('today', shuffle(board.map((p) => p.present)));
      const right = column('yesterday', shuffle(board.map((p) => p.past)));
      paper(el('div', { class: 'mr-columns', dataset: { pairs: q.answer } },
        el('div', { class: 'mr-col' }, el('p', { class: 'mr-head', text: 'Today' }), ...left),
        el('div', { class: 'mr-col' }, el('p', { class: 'mr-head', text: 'Yesterday' }), ...right)));
    });
  }

  return {
    node,
    ask: async (step: VerbStep): Promise<boolean> => {
      let q = verbQuestion(step.task, topLevel());
      const key = (x: VerbQuestion): string => x.answer + (x.shown ?? '');
      for (let i = 0; i < 20 && recent.includes(key(q)); i += 1) q = verbQuestion(step.task, topLevel());
      recent = [...recent, key(q)].slice(-4);
      node.dataset.task = q.task;
      card.dataset.answer = q.answer;
      ask.textContent = q.task === 'pick' ? '' : q.task === 'write' ? ASK.write : q.ask;
      ask.hidden = !ask.textContent;
      kit.note('');
      again.hidden = false;
      again.onclick = () => { sfx.tap(); sayInTurn(q.said); };
      sayInTurn(q.said);
      if (q.task === 'pick') return pick(q);
      if (q.task === 'sort') return sort(q);
      if (q.task === 'family') return family(q);
      if (q.task === 'fix') return fix(q);
      if (q.task === 'write') return write(q);
      return pairs(q);
    },
  };
}
