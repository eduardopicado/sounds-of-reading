/* The answers the 🔊 beside them says, for the recordings: every answer that
 * is words in the games that turn on hearAnswers (the science-kit games,
 * Bin Sort, Fuel for the Match), as spokenLabel says it.
 *
 * Their questions are made at random from small banks, so each game's
 * question maker is asked many times with a fixed seed: the same list every
 * run, and every answer in it (tests/unit/hear-answers.spec.ts asks again
 * with another seed and finds nothing missing). */

import { spokenLabel } from '../src/lib/clip-id';
import { FORCE_STEPS, LIFE_STEPS, MATERIAL_STEPS, WEATHER_STEPS, forceQuestion, lifeQuestion, materialQuestion, weatherQuestion } from '../src/content/science';
import { SPORT_STEPS, sportQuestion } from '../src/content/feelings';
import { SAFETY_STEPS, safetyQuestion } from '../src/content/safety';
import { BIN_STEPS, binQuestion, type Task as BinTask } from '../src/content/bins';
import { FOOD_STEPS, foodQuestion, type Task as FoodTask } from '../src/content/food';
import { DAY_STEPS, dayQuestion } from '../src/content/celebrations';

type Rand = () => number;
/** what a question needs to show its answers as words */
interface Asked { options: string[]; labels: Record<string, string> }

/** each game that hears its answers: its steps, and its questions, with
    nothing for a question answered some other way (bins, a lunchbox, cards in order) */
export const HEARD: { game: string; tasks: string[]; ask: (task: string, r: Rand) => Asked | null }[] = [
  { game: 'push-or-pull', tasks: FORCE_STEPS.map((s) => s.task), ask: (t, r) => forceQuestion(t, r) },
  { game: 'life-cycles', tasks: LIFE_STEPS.map((s) => s.task), ask: (t, r) => { const q = lifeQuestion(t, r); return q.order ? null : q; } },
  { game: 'made-for-the-job', tasks: MATERIAL_STEPS.map((s) => s.task), ask: (t, r) => materialQuestion(t, r) },
  { game: 'dress-for-the-weather', tasks: WEATHER_STEPS.map((s) => s.task), ask: (t, r) => weatherQuestion(t, r) },
  { game: 'good-sport', tasks: SPORT_STEPS.map((s) => s.task), ask: (t, r) => sportQuestion(t, r) },
  { game: 'who-can-help', tasks: SAFETY_STEPS.map((s) => s.task), ask: (t, r) => safetyQuestion(t, r) },
  { game: 'bin-sort', tasks: BIN_STEPS.map((s) => s.task), ask: (t, r) => { const q = binQuestion(t as BinTask, r); return q.thing || q.pile ? null : q; } },
  { game: 'fuel-for-the-match', tasks: FOOD_STEPS.map((s) => s.task), ask: (t, r) => (t === 'lunchbox' ? null : foodQuestion(t as FoodTask, r)) },
  { game: 'special-days', tasks: DAY_STEPS.map((s) => s.task), ask: (t, r) => { const q = dayQuestion(t, r); return q.order ? null : q; } },
];

/** a repeatable random */
export function seeded(seed: number): Rand {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** every answer said aloud, asking each step `times` times */
export function heardAnswers(seed = 1, times = 4000): string[] {
  const out = new Set<string>();
  for (const { tasks, ask } of HEARD) {
    for (const task of tasks) {
      const r = seeded(seed);
      for (let i = 0; i < times; i += 1) {
        const q = ask(task, r);
        if (!q) continue;
        for (const o of q.options) out.add(spokenLabel(q.labels[o] ?? o));
      }
    }
  }
  return [...out].filter(Boolean).sort();
}
