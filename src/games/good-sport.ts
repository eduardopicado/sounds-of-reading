/* Good Sport — feelings, teammates and fair play, on the science games'
 * frame (science-kit.ts: a picture, its words, the question, the answers);
 * its questions in src/content/feelings.ts. */

import { SPORT_STEPS, sportQuestion } from '../content/feelings';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'good-sport',
    title: 'Good',
    swash: 'Sport',
    tagline: 'Feelings, being a good teammate, and fair play.',
    steps: SPORT_STEPS,
    face: '🤝',
    cheer: 'What a good sport!',
    question: (task) => sportQuestion(task),
  }, root);
}
