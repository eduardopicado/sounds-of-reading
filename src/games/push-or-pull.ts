/* Push or Pull — a science game on the shared frame (science-kit.ts),
 * its questions in src/content/science.ts. */

import { CHEERS, FORCE_STEPS, forceQuestion } from '../content/science';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'push-or-pull',
    title: 'Push or',
    swash: 'Pull',
    tagline: 'Push, pull, and what a push or a pull can do.',
    steps: FORCE_STEPS,
    face: '🫸',
    cheer: CHEERS.force,
    question: (task) => forceQuestion(task),
  }, root);
}
