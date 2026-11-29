/* Life Cycles — a science game on the shared frame (science-kit.ts),
 * its questions in src/content/science.ts. */

import { CHEERS, LIFE_STEPS, lifeQuestion } from '../content/science';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'life-cycles',
    title: 'Life',
    swash: 'Cycles',
    tagline: 'Living or not, growing up, and life cycles in order.',
    steps: LIFE_STEPS,
    face: '🐣',
    cheer: CHEERS.life,
    question: (task) => lifeQuestion(task),
  }, root);
}
