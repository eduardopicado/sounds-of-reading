/* The new-version button: shown when there is one, greyed out while it is
 * swapped in, and given back if the swap has not reloaded the page, rather
 * than left greyed out for good.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { nextUpdate, updateView, type UpdateEvent, type UpdateState } from '../../src/lib/update';

const after = (events: UpdateEvent[], from: UpdateState = 'none'): UpdateState =>
  events.reduce(nextUpdate, from);

describe('the new-version button', () => {
  it('is there only once a new version is', () => {
    expect(updateView('none').shown).toBe(false);
    expect(after(['tap', 'timeout'])).toBe('none');
    expect(after(['found'])).toBe('available');
    expect(updateView('available')).toEqual({ shown: true, text: '✨ New version! Tap to update', live: true });
  });

  it('cannot be tapped twice while the new version goes in', () => {
    expect(after(['found', 'tap'])).toBe('applying');
    expect(updateView('applying').live).toBe(false);
    expect(after(['found', 'tap', 'tap', 'found'])).toBe('applying');
  });

  it('is given back, saying so, when the page has not reloaded', () => {
    expect(after(['found', 'tap', 'timeout'])).toBe('stuck');
    expect(after(['found', 'tap', 'failed'])).toBe('stuck');
    const stuck = updateView('stuck');
    expect(stuck.live).toBe(true);
    expect(stuck.text).toMatch(/try again.*close the app/);
    /* and a tap tries again */
    expect(after(['found', 'tap', 'timeout', 'tap'])).toBe('applying');
  });

  it('a late timeout or failure from an earlier tap changes nothing', () => {
    expect(after(['found', 'timeout'])).toBe('available');
    expect(after(['found', 'tap', 'timeout', 'failed'])).toBe('stuck');
  });
});
