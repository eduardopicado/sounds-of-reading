/* A new version, said out loud.
 *
 * Added to the home screen, the iPad keeps running the version it has until
 * the app is closed and opened again, sometimes twice. So the offline worker
 * looks for a new version when the app opens, when it comes back to the
 * front, and every hour, and when there is one a button says so; a tap
 * swaps it in and reloads. Nothing is swapped mid-game without the tap: the
 * button waits at the bottom of the screen until he, or a grown-up, taps it.
 *
 * The swap does not always reload: the iPad can keep the old worker in
 * charge. So a tap that has not reloaded by UPDATE_WAIT gives the button back,
 * saying so, rather than leaving it greyed out for good. */

import { registerSW } from 'virtual:pwa-register';
import { el } from './dom';

const HOUR = 60 * 60 * 1000;

/** how long a tap has to reload before the button says it did not */
export const UPDATE_WAIT = 10_000;

/** where the new-version button is */
export type UpdateState =
  /** no new version: no button */
  | 'none'
  /** a new version is waiting for a tap */
  | 'available'
  /** tapped: swapping it in, and the page reloads when it is */
  | 'applying'
  /** tapped, and it has not reloaded: tap again, or close the app */
  | 'stuck';

/** what moves the button on */
export type UpdateEvent = 'found' | 'tap' | 'failed' | 'timeout';

export function nextUpdate(s: UpdateState, e: UpdateEvent): UpdateState {
  switch (e) {
    case 'found': return s === 'none' ? 'available' : s;
    case 'tap': return s === 'available' || s === 'stuck' ? 'applying' : s;
    case 'failed':
    case 'timeout': return s === 'applying' ? 'stuck' : s;
  }
}

/** what the button says, and whether it can be tapped */
export function updateView(s: UpdateState): { shown: boolean; text: string; live: boolean } {
  switch (s) {
    case 'none': return { shown: false, text: '', live: false };
    case 'available': return { shown: true, text: '✨ New version! Tap to update', live: true };
    case 'applying': return { shown: true, text: 'Updating…', live: false };
    case 'stuck': return { shown: true, text: 'Not updated yet. Tap to try again, or close the app and open it again', live: true };
  }
}

export function watchForUpdates(): void {
  try {
    let state: UpdateState = 'none';
    let button: HTMLButtonElement | null = null;
    let waiting = 0;
    const go = (e: UpdateEvent): void => {
      const next = nextUpdate(state, e);
      if (next === state) return;
      state = next;
      const v = updateView(state);
      if (!button && v.shown) {
        button = el('button', { class: 'btn update', type: 'button' }) as HTMLButtonElement;
        button.addEventListener('click', () => go('tap'));
        document.body.append(button);
      }
      if (!button) return;
      button.dataset.state = state;
      button.textContent = v.text;
      button.disabled = !v.live;
      window.clearTimeout(waiting);
      if (state === 'applying') {
        waiting = window.setTimeout(() => go('timeout'), UPDATE_WAIT);
        update(true).catch(() => go('failed'));
      }
    };
    const update = registerSW({
      onNeedRefresh() { go('found'); },
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        const check = (): void => { registration.update().catch(() => undefined); };
        window.setInterval(check, HOUR);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      },
    });
  } catch {
    /* no offline worker here: the app still works, it just does not update itself */
  }
}
