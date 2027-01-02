/* One finger or two, on something he moves about: a map.
 *
 * One finger still and lifted is a tap; one finger moving drags; two fingers
 * pinch. drag.ts is for a thing with one place to be, where a second finger
 * is a mistake; here it is half of a pinch. Lifting one finger of a pinch
 * leaves the other dragging, and never a tap, so letting go of a pinch a
 * finger at a time does not answer the question. A third finger is ignored. */

export interface Point { x: number; y: number }
export interface Finger extends Point { id: number }

export type PinchState =
  | { kind: 'idle' }
  /** one finger down that has not moved: a tap if it lifts now */
  | { kind: 'pressed'; finger: Finger }
  | { kind: 'dragging'; finger: Finger }
  | { kind: 'pinching'; fingers: [Finger, Finger] };

export interface PinchOptions {
  /** one finger came down and lifted again, about where it was */
  tap: (at: Point) => void;
  /** one finger moved by this much since the last time */
  drag: (dx: number, dy: number) => void;
  /** two fingers moved: how many times further apart they are, and the
      point between them before and now */
  pinch: (by: number, from: Point, to: Point) => void;
  /** everything lifted, after a drag or a pinch */
  settled?: () => void;
  /** how far, in CSS pixels, a finger moves before it is a drag */
  slop?: number;
}

/** two fingers nearer than this count as this far apart, so a pinch that
    starts with them touching does not leap */
const NEAREST = 24;
const apart = ([a, b]: [Finger, Finger]): number => Math.max(NEAREST, Math.hypot(a.x - b.x, a.y - b.y));
const between = ([a, b]: [Finger, Finger]): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function pinch(el: Element, options: PinchOptions): { state: () => PinchState } {
  let state: PinchState = { kind: 'idle' };
  const slop = options.slop ?? 8;
  const finger = (e: PointerEvent): Finger => ({ id: e.pointerId, x: e.clientX, y: e.clientY });
  const mine = (e: PointerEvent): boolean => (state.kind === 'pinching'
    ? state.fingers.some((f) => f.id === e.pointerId)
    : state.kind !== 'idle' && state.finger.id === e.pointerId);

  const to = (next: PinchState): void => {
    if (state.kind === 'idle' && next.kind !== 'idle') {
      /* the map can leave the page, or hide, under a finger: its lift then
         goes to the window */
      window.addEventListener('pointerup', lift);
      window.addEventListener('pointercancel', lift);
    } else if (next.kind === 'idle') {
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
    }
    state = next;
  };

  /* with a mouse, Safari can take a press here as the start of dragging
     whatever text is selected, and then never says the button was let go */
  el.addEventListener('mousedown', (e) => e.preventDefault());

  el.addEventListener('pointerdown', (event) => {
    const e = event as PointerEvent;
    if (state.kind === 'pinching' || mine(e)) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* a pointer the page did not start, or an old browser */ }
    to(state.kind === 'idle' ? { kind: 'pressed', finger: finger(e) } : { kind: 'pinching', fingers: [state.finger, finger(e)] });
  });

  el.addEventListener('pointermove', (event) => {
    const e = event as PointerEvent;
    if (!mine(e) || state.kind === 'idle') return;
    /* a mouse moving with no button held was let go somewhere unheard */
    if (e.pointerType === 'mouse' && e.buttons === 0) { lift(e); return; }
    const now = finger(e);
    if (state.kind === 'pinching') {
      const was = state.fingers;
      const is = was.map((f) => (f.id === now.id ? now : f)) as [Finger, Finger];
      state = { kind: 'pinching', fingers: is };
      options.pinch(apart(is) / apart(was), between(was), between(is));
      return;
    }
    const { x, y } = state.finger;
    if (state.kind === 'pressed' && Math.hypot(now.x - x, now.y - y) < slop) return;
    state = { kind: 'dragging', finger: now };
    options.drag(now.x - x, now.y - y);
  });

  /** a finger lifted, or was taken away by the system, which is never a tap */
  function lift(event: Event): void {
    const e = event as PointerEvent;
    if (!mine(e) || state.kind === 'idle') return;
    if (state.kind === 'pinching') {
      to({ kind: 'dragging', finger: state.fingers.find((f) => f.id !== e.pointerId)! });
      return;
    }
    const tapped = state.kind === 'pressed' && e.type === 'pointerup';
    const moved = state.kind === 'dragging';
    to({ kind: 'idle' });
    if (tapped) options.tap({ x: e.clientX, y: e.clientY });
    if (moved) options.settled?.();
  }

  return { state: () => state };
}
