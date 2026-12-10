/* Special Days — celebrations and days of remembering, on the science games'
 * frame (science-kit.ts); its questions in src/content/celebrations.ts. */

import { DAY_STEPS, dayQuestion } from '../content/celebrations';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'special-days',
    title: 'Special',
    swash: 'Days',
    tagline: 'Celebrations and days we remember, here and around the world.',
    steps: DAY_STEPS,
    face: '🎉',
    cheer: 'Happy special days!',
    question: (task) => dayQuestion(task),
  }, root);
}
