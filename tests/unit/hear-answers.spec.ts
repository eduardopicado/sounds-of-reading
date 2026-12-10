/* Hear the answers: the 🔊 says an answer without its picture, and every
 * answer it can say is in the list to record.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { spokenLabel } from '../../src/lib/clip-id';
import { HEARD, heardAnswers, seeded } from '../../tools/answer-lines';

describe('hear the answers', () => {
  it('says the words, not the picture in front', () => {
    expect(spokenLabel('😄 Happy')).toBe('Happy');
    expect(spokenLabel('⬅️ Left')).toBe('Left');
    expect(spokenLabel('✅ Fair play')).toBe('Fair play');
    expect(spokenLabel('🧑‍🍳 A chef')).toBe('A chef');
    expect(spokenLabel('"Good try! Next time."')).toBe('"Good try! Next time."');
    expect(spokenLabel('Take turns')).toBe('Take turns');
  });

  it('every answer the games can show is in the list to record', () => {
    const listed = new Set(heardAnswers());
    expect(listed.size).toBeGreaterThan(100);
    for (const { game, tasks, ask } of HEARD) {
      for (const task of tasks) {
        const r = seeded(977);
        for (let i = 0; i < 1500; i += 1) {
          const q = ask(task, r);
          if (!q) continue;
          for (const o of q.options) expect(listed.has(spokenLabel(q.labels[o] ?? o)), `${game} ${task}: ${q.labels[o]}`).toBe(true);
        }
      }
    }
  });
});
