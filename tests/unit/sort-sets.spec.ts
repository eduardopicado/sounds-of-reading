/* Sound Sort, listen first: which sets can be sorted by ear, which by a
 * spelling rule, and which only by seeing the word.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { SORT_SETS, hearable, sortBy } from '../../src/content/sort-sets';
import { realWords, sound } from '../../src/content/index';

const binsOf = (id: string) => SORT_SETS.find((s) => s.id === id)!.sounds.map(sound);

describe('sorting by ear', () => {
  it('listens where every bin is a different sound', () => {
    for (const id of ['sh-ch', 'th', 'oo', 'digraphs', 'ch-ch', 'silent', 'ea-ea', 'y-vowel', 'o-o']) expect(sortBy(binsOf(id)), id).toBe('listen');
  });

  it('uses the rule where one sound is spelt two ways with a rule between them', () => {
    for (const id of ['ai-ay', 'long-o', 'oi-oy']) expect(sortBy(binsOf(id)), id).toBe('rule');
  });

  it('shows the word where one sound is spelt two ways with no rule between them', () => {
    for (const id of ['ee-ea', 'long-i', 'er-ir-ur', 'aw-au', 'vowel-teams', 'long-a', 'ou-ow', 'l8']) expect(sortBy(binsOf(id)), id).toBe('look');
  });

  it('leaves out the words that break the rule: crayon is not heard as ai or ay', () => {
    const bins = binsOf('ai-ay');
    const word = (text: string) => realWords().find((w) => w.text === text && bins.some((b) => b.id === w.sound))!;
    expect(hearable(word('day'), bins)).toBe(true);
    expect(hearable(word('rain'), bins)).toBe(true);
    const crayon = realWords().find((w) => w.text === 'crayon');
    if (crayon) expect(hearable(crayon, bins)).toBe(false);
    /* a word whose sound has no twin among the bins is always fine */
    const sh = binsOf('sh-ch');
    for (const w of realWords({ sounds: ['sh'] }).slice(0, 10)) expect(hearable(w, sh)).toBe(true);
  });

  it('every set that can be heard still has words for each bin', () => {
    for (const set of SORT_SETS) {
      const bins = set.sounds.map(sound);
      if (sortBy(bins) === 'look') continue;
      for (const b of bins) {
        const words = realWords({ sounds: [b.id] }).filter((w) => hearable(w, bins));
        expect(words.length, `${set.id}: ${b.id}`).toBeGreaterThanOrEqual(4);
      }
    }
  });
});
