/* Dress for the Weather — a science game on the shared frame (science-kit.ts),
 * its questions in src/content/science.ts. */

import { CHEERS, WEATHER_STEPS, weatherQuestion } from '../content/science';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'dress-for-the-weather',
    title: 'Dress for',
    swash: 'the Weather',
    tagline: 'Weather, what to wear, being sun smart, and the seasons.',
    steps: WEATHER_STEPS,
    face: '🌦️',
    cheer: CHEERS.weather,
    question: (task) => weatherQuestion(task),
  }, root);
}
