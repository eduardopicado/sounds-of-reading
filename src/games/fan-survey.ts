/* Fan Survey — counting votes, tallies, picture graphs and column graphs.
 *
 * The fans vote for their team, and he reads the results. Kindergarten
 * sorts and counts (how many are waving Brazil's flag?); Year 1 reads tally
 * marks in fives and a picture graph (which team got the most?); Year 2 reads
 * a column graph against its scale and compares two columns (how many more
 * voted for Brazil than for Portugal?).
 *
 * Years 3 and 4 read picture graphs where each picture is 2, 5 or 10 fans,
 * a column graph numbered every 10 with a line every 5 (so 35 is the line
 * with no number between 30 and 40), tallies turned into a table, and the
 * total of a table. The wrong choices are the slips made reading them:
 * counting the pictures and not the fans, a gate of five counted as one.
 *
 * Then something said about a column graph, true or false: Brazil got more
 * votes than Spain; Brazil got 3 more; Brazil and Spain together got 11;
 * Brazil got twice as many. A false one is near the truth, so the graph is
 * read and not guessed.
 *
 * The teams are countries with their flags, so every picture says which
 * team it is without a crest. */

import { el } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { say, sayInTurn } from '../lib/speech';
import { shuffle } from '../lib/random';
import {
  SURVEY_STEPS, TRUE_FALSE, choices, claimHow, claimSaid, claimText, countIn, surveyAsk, surveyChoices, surveyQuestion, surveySaid, tableHow,
  type SurveyQuestion, type SurveyStep,
} from '../content/maths';
import { mountMaths, type Kit } from './maths-kit';
import { flagCountries, strong, type Team } from './teams';
import { svg } from '../ui/writing';

export function mount(root: HTMLElement): () => void {
  return mountMaths<SurveyStep>({
    id: 'fan-survey',
    title: 'Fan',
    swash: 'Survey',
    tagline: 'The fans have voted. Count them, and read the graph.',
    steps: SURVEY_STEPS,
    face: '📊',
    build,
  }, root);
}

/** tally marks: a gate of five, then the rest */
function tally(n: number): SVGSVGElement {
  const gates = Math.floor(n / 5);
  const rest = n % 5;
  const width = gates * 70 + rest * 14 + 10;
  const marks = svg('svg', { class: 'fs-tally', viewBox: `0 0 ${Math.max(width, 20)} 50`, 'aria-hidden': 'true' });
  /* its width comes from its shape: Safari will not work it out from the height alone */
  marks.style.setProperty('--aspect', String(Math.max(width, 20) / 50));
  let x = 8;
  for (let g = 0; g < gates; g += 1) {
    for (let i = 0; i < 4; i += 1) marks.append(svg('line', { x1: x + i * 12, y1: 6, x2: x + i * 12, y2: 44 }));
    marks.append(svg('line', { x1: x - 6, y1: 38, x2: x + 42, y2: 12 }));
    x += 70;
  }
  for (let i = 0; i < rest; i += 1) marks.append(svg('line', { x1: x + i * 14, y1: 6, x2: x + i * 14, y2: 44 }));
  marks.style.width = `${Math.max(width, 20) * 0.9}px`;
  return marks;
}

function build(kit: Kit) {
  const ask = el('p', { class: 'mx-ask' });
  const board = el('div', { class: 'fs-board' });
  const node = el('div', { class: 'mx-stage' }, ask, board);
  let last: SurveyQuestion | undefined;

  const label = (t: Team): string => `${t.flag} ${t.name}`;

  /** a crowd of fans, each waving a flag, in no order */
  function crowd(q: SurveyQuestion, teams: Team[]): void {
    const fans = shuffle(q.votes.flatMap((v, i) => Array.from({ length: v }, () => teams[i])));
    board.replaceChildren(el('div', { class: 'fs-crowd' }, ...fans.map((t) =>
      el('span', { class: 'fs-fan', text: t.flag ?? '', 'aria-hidden': 'true', dataset: { team: t.id } }))));
  }

  function tallies(q: SurveyQuestion, teams: Team[]): void {
    board.replaceChildren(el('div', { class: 'fs-table' }, ...teams.map((t, i) =>
      el('div', { class: 'fs-row' }, el('span', { class: 'fs-team', text: label(t) }), tally(q.votes[i])))));
  }

  /** a picture graph: a ● for each fan, or for every `key` fans */
  function pictures(q: SurveyQuestion, teams: Team[], key = 1): void {
    board.replaceChildren(el('div', { class: 'fs-table' }, ...teams.map((t, i) =>
      el('div', { class: 'fs-row' }, el('span', { class: 'fs-team', text: label(t) }),
        el('span', { class: 'fs-pics' }, ...Array.from({ length: q.votes[i] / key }, () => {
          const f = el('span', { class: 'fs-pic', 'aria-hidden': 'true' });
          f.style.background = strong(t);
          return f;
        }))))),
    el('p', { class: `fs-key${key > 1 ? ' big' : ''}`, text: key === 1 ? 'Each ● is one fan' : `Each ● is ${key} fans` }));
  }

  /** a column graph with a scale up the side, a column for each team: a
      line every `every`, numbered every `numbered` */
  function columns(q: SurveyQuestion, teams: Team[], top: number, every = 1, numbered = 1): void {
    const W = 120 * teams.length + 70;
    const H = 330;
    const base = 280;
    const unit = 250 / top;
    const g = svg('svg', { class: 'fs-graph', viewBox: `0 0 ${W} ${H}`, role: 'img' });
    for (let v = 0; v <= top; v += every) {
      const y = base - v * unit;
      g.append(svg('line', { x1: 50, x2: W - 10, y1: y, y2: y, class: v ? 'fs-grid' : 'fs-axis' }));
      if (v % numbered) continue;
      const t = svg('text', { x: 38, y: y + 8, class: 'fs-scale' });
      t.textContent = String(v);
      g.append(t);
    }
    teams.forEach((team, i) => {
      const x = 70 + i * 120;
      g.append(svg('rect', { x, y: base - q.votes[i] * unit, width: 80, height: q.votes[i] * unit, class: 'fs-bar', fill: strong(team) }));
      const flag = svg('text', { x: x + 40, y: base + 40, class: 'fs-flag' });
      flag.textContent = team.flag ?? '';
      g.append(flag);
    });
    g.setAttribute('aria-label', teams.map((t, i) => `${t.name} ${q.votes[i]}`).join(', '));
    board.replaceChildren(g, el('div', { class: 'fs-legend' }, ...teams.map((t) => el('span', { text: label(t) }))));
  }

  /** a table: each team's tally and its number, one to fill in; or the
      numbers alone, with the total to find */
  function table(q: SurveyQuestion, teams: Team[], withTally: boolean): void {
    const cell = (text: string, cls = ''): HTMLElement => el('td', { class: cls, text });
    const head = el('tr', {}, el('th', { text: 'Team' }), ...(withTally ? [el('th', { text: 'Tally' })] : []), el('th', { text: 'Number' }));
    const rows = teams.map((t, i) => el('tr', {}, cell(label(t), 'fs-team'),
      ...(withTally ? [el('td', {}, tally(q.votes[i]))] : []),
      cell(withTally && i === q.team ? '?' : String(q.votes[i]), withTally && i === q.team ? 'fs-gap' : 'fs-n')));
    const total = withTally ? [] : [el('tr', { class: 'fs-total' }, cell('Total'), cell('?', 'fs-gap'))];
    board.replaceChildren(el('table', { class: 'fs-sheet' }, el('thead', {}, head), el('tbody', {}, ...rows, ...total)));
  }

  /** the working on the screen, and the part of it said (recorded for
      every team and number: surveyLines in src/content/maths.ts) */
  async function finish(ok: boolean, how: string, said: string[]): Promise<boolean> {
    if (ok) {
      sfx.cheer();
      kit.note(`Yes! ${how}`, true);
      await kit.heard(sayInTurn(['Yes!', ...said]), 2400);
      return true;
    }
    sfx.wrong();
    kit.note(how);
    await kit.heard(sayInTurn(said), 3600);
    return false;
  }

  return {
    node,
    ask: async (step: SurveyStep): Promise<boolean> => {
      const q = surveyQuestion(step, last);
      last = q;
      const teams = shuffle(flagCountries()).slice(0, step.teams);
      const team = teams[q.team];
      board.dataset.answer = step.task === 'most' ? label(teams[q.answer]) : String(q.answer);

      if (step.task === 'most') {
        pictures(q, teams);
        ask.textContent = surveyAsk(step, team.name);
        say(ask.textContent);
        const options = teams.map(label);
        const picked = await kit.choices.askWords(options);
        const answer = label(teams[q.answer]);
        kit.choices.revealWord(answer, picked);
        return finish(picked === answer, `${teams[q.answer].name} got the most: ${q.votes[q.answer]} votes.`, surveySaid(step, q, teams[q.answer].name));
      }

      if (q.claim) {
        /* true or false: the graph, and what is said about it */
        columns(q, teams, step.max);
        board.prepend(el('p', { class: 'fs-claim', text: claimText(q.claim, teams.map(label)) }));
        const answer = q.answer ? 'true' : 'false';
        board.dataset.answer = answer;
        ask.textContent = TRUE_FALSE.ask;
        const names = teams.map((t) => t.name);
        sayInTurn([...claimSaid(q.claim, names), TRUE_FALSE.ask]);
        const picked = await kit.choices.askWords(['true', 'false'], (k) => (k === 'true' ? '✅ True' : '❌ False'));
        kit.choices.revealWord(answer, picked);
        return finish(picked === answer, claimHow(q.claim, q.votes, names), surveySaid(step, q, team.name));
      }

      if (step.task === 'count') crowd(q, teams);
      else if (step.task === 'tally') tallies(q, teams);
      else if (step.task === 'key') pictures(q, teams, step.key);
      else if (step.task === 'scale') columns(q, teams, step.max, step.key, 10);
      else if (step.task === 'table' || step.task === 'total') table(q, teams, step.task === 'table');
      else columns(q, teams, step.max);

      ask.textContent = surveyAsk(step, team.name, teams[q.other].name);
      say(ask.textContent);
      /* every team got a vote, and "how many more" is never none */
      const big = ['key', 'scale', 'table', 'total'].includes(step.task);
      const picked = await kit.choices.ask(big ? surveyChoices(step, q) : choices(q.answer, 1, step.max));
      kit.choices.reveal(q.answer, picked);
      if (step.task === 'count') {
        /* light up his team's fans, to count again */
        board.querySelectorAll<HTMLElement>(`.fs-fan[data-team="${team.id}"]`).forEach((f) => f.classList.add('lit'));
      }
      const v = q.votes[q.team];
      const how = step.task === 'more'
        ? `${team.name} got ${q.votes[q.team]} and ${teams[q.other].name} got ${q.votes[q.other]}. That's ${q.answer} more.`
        : step.task === 'tally' ? `${q.answer} for ${team.name}: count the gate of five, then the rest.`
          : step.task === 'key' ? `${team.name} has ${v / step.key!} ●, and each ● is ${step.key} fans: ${countIn(step.key!, v / step.key!)}. That's ${v} fans.`
            : step.task === 'scale' ? `The column for ${team.name} stops on the line halfway between ${v - 5} and ${v + 5}: that's ${v}.`
              : step.task === 'table' ? tableHow(v)
                : step.task === 'total' ? `${q.votes.join(' + ')} = ${q.answer}.`
                  : `${q.answer} for ${team.name}.`;
      if (step.task === 'table' || step.task === 'total') {
        /* the number goes in the table */
        const gap = board.querySelector('.fs-gap');
        if (gap) { gap.textContent = String(q.answer); gap.classList.add('filled'); }
      }
      return finish(picked === q.answer, how, surveySaid(step, q, team.name));
    },
  };
}
