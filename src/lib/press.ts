/* A press held for a moment does something; a tap does not.
 *
 * Home has two of them: Grown-ups (and the profile badge), held for three
 * seconds so he does not wander in, and a tile held for a moment to star it
 * into My games. Both are this one machine:
 *
 *   idle ──finger down──▶ pressing ──held long enough──▶ fired
 *                          │                              │
 *           up, left, slid, or stopped                 the click that ends
 *                          ▼                           the press is swallowed
 *                         idle ◀──────────────────────────┘
 *
 * A finger that slides is scrolling, not holding, on either. A key works
 * as a finger: Enter or Space held down. On a link, an Enter let go before
 * the time is a tap, and follows the link (onKeyTap). */

import type { Life } from './life';

export type PressState =
  | { kind: 'idle' }
  /** held down, from here; the timer is running */
  | { kind: 'pressing'; x: number; y: number }
  /** held long enough: it has happened, and the click that ends it does nothing */
  | { kind: 'fired' };

export type PressEvent =
  | { type: 'down'; x: number; y: number }
  | { type: 'move'; x: number; y: number }
  /** the finger lifted, left, or the browser took it over */
  | { type: 'up' }
  /** the key let go: no click follows a key */
  | { type: 'key-up' }
  | { type: 'elapsed' }
  | { type: 'click' }
  /** leaving the page */
  | { type: 'stop' };

/** how far a finger can move and still be holding: further is scrolling */
export const SLIDE_PX = 10;

const IDLE: PressState = { kind: 'idle' };

export function nextPress(s: PressState, e: PressEvent, slide = SLIDE_PX): PressState {
  switch (e.type) {
    case 'down': return s.kind === 'pressing' ? s : { kind: 'pressing', x: e.x, y: e.y };
    case 'move': return s.kind === 'pressing' && Math.hypot(e.x - s.x, e.y - s.y) > slide ? IDLE : s;
    case 'up': return s.kind === 'pressing' ? IDLE : s;
    case 'elapsed': return s.kind === 'pressing' ? { kind: 'fired' } : s;
    case 'click': return s.kind === 'fired' ? IDLE : s;
    case 'key-up':
    case 'stop': return s.kind === 'idle' ? s : IDLE;
  }
}

/** the parts of an element a press listens to, so the unit tests can stand one in */
export type Pressable = Pick<HTMLElement, 'addEventListener'>;

export interface PressOptions {
  /** its timer, so leaving the page ends it */
  life: Pick<Life, 'later'>;
  /** how long to hold */
  ms: number;
  onFire: () => void;
  /** every change, to draw it */
  onChange?: (now: PressState, was: PressState) => void;
  /** a key let go before the time: a link follows itself */
  onKeyTap?: () => void;
  /** how far a finger can slide and still be holding */
  slide?: number;
  /** a button keeps the finger's press from selecting or focusing; a link
      lets it through, so the page still scrolls */
  keepDown?: boolean;
}

const isPressKey = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';

export function press(node: Pressable, o: PressOptions): { state: () => PressState; stop: () => void } {
  let state: PressState = IDLE;
  let cancel = (): void => undefined;
  const go = (e: PressEvent): void => {
    const was = state;
    const now = nextPress(was, e, o.slide);
    if (now === was) return;
    state = now;
    cancel();
    if (now.kind === 'pressing') cancel = o.life.later(() => go({ type: 'elapsed' }), o.ms);
    o.onChange?.(now, was);
    if (now.kind === 'fired') o.onFire();
  };
  node.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (o.keepDown) e.preventDefault();
    go({ type: 'down', x: e.clientX, y: e.clientY });
  });
  node.addEventListener('pointermove', (e) => go({ type: 'move', x: e.clientX, y: e.clientY }));
  for (const type of ['pointerup', 'pointerleave', 'pointercancel'] as const) node.addEventListener(type, () => go({ type: 'up' }));
  node.addEventListener('click', (e) => {
    if (state.kind !== 'fired') return;
    e.preventDefault();
    go({ type: 'click' });
  });
  node.addEventListener('keydown', (e) => {
    if (!isPressKey(e)) return;
    /* a link would follow itself on Enter going down, and a held key repeats */
    e.preventDefault();
    if (!e.repeat) go({ type: 'down', x: 0, y: 0 });
  });
  node.addEventListener('keyup', (e) => {
    if (!isPressKey(e)) return;
    const tapped = state.kind === 'pressing';
    go({ type: 'key-up' });
    if (tapped && e.key === 'Enter') o.onKeyTap?.();
  });
  /* iOS opens its own menu, or a link's preview, on a long press; this one is ours */
  node.addEventListener('contextmenu', (e) => e.preventDefault());
  return { state: () => state, stop: () => go({ type: 'stop' }) };
}
