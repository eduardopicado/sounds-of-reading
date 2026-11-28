/* Made for the Job — a science game on the shared frame (science-kit.ts),
 * its questions in src/content/science.ts. */

import { CHEERS, MATERIAL_STEPS, materialQuestion } from '../content/science';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'made-for-the-job',
    title: 'Made for',
    swash: 'the Job',
    tagline: 'What things are made of, and the best material for the job.',
    steps: MATERIAL_STEPS,
    face: '🧥',
    cheer: CHEERS.material,
    question: (task) => materialQuestion(task),
  }, root);
}
