/* Who Can Help? — asking for help and staying safe, on the science games'
 * frame (science-kit.ts: a picture, its words, the question, the answers);
 * its questions, and where their answers come from, in
 * src/content/safety.ts. */

import { SAFETY_STEPS, safetyQuestion } from '../content/safety';
import { mountScience } from './science-kit';

export function mount(root: HTMLElement): () => void {
  return mountScience({
    id: 'who-can-help',
    title: 'Who Can',
    swash: 'Help?',
    tagline: 'Who to ask, what to do, and when to call 000.',
    steps: SAFETY_STEPS,
    face: '🆘',
    cheer: 'Good safe thinking!',
    question: (task) => safetyQuestion(task),
  }, root);
}
