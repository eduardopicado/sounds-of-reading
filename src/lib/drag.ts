/* One finger at a time, on something he drags.
 *
 * A drag is a small state machine: idle; pressed, a finger down that has not
 * moved yet; dragging, once it has; and idle again when that finger lifts or
 * the system takes it away. The finger's id is part of the state, so a second
 * finger landing on the card — his other hand, or a thumb resting on the
 * glass — is ignored. Before this, each game kept a boolean and a start
 * point: a second finger restarted the drag from where it landed, and lifting
 * it dropped the card while the first was still holding it.
 *
 * The game says what a press, a move, a lift and a cancel do; this decides
 * which finger they belong to. */

export interface Point { x: number; y: number }

export type DragState =
  | { kind: 'idle' }
  | { kind: 'pressed'; id: number; x: number; y: number }
  | { kind: 'dragging'; id: number; x: number; y: number };

export interface DragOptions {
  /** a finger came down on it: return false to leave it alone (there is
      nothing to drag just now) */
  press?: (e: PointerEvent) => boolean | void;
  /** the finger moved; `dragging` once it has gone `slop` pixels from where
      it came down (`from`), false before */
  move?: (e: PointerEvent, dragging: boolean, from: Point) => void;
  /** the finger lifted; `dragging` false means it never moved far: a tap */
  release?: (e: PointerEvent, dragging: boolean, from: Point) => void;
  /** the system took the finger away (a swipe from the edge of the screen),
      or the thing being dragged went from the page */
  cancel?: () => void;
  /** how far, in CSS pixels, a finger moves before it is a drag (default 6) */
  slop?: number;
}

export interface Dragger {
  state: () => DragState;
  /** forget the finger without calling anything, for a game that moves on
      while he is still holding something */
  reset: () => void;
}

export function drag(el: Element, options: DragOptions): Dragger {
  let state: DragState = { kind: 'idle' };
  const slop = options.slop ?? 6;
  const mine = (e: PointerEvent): boolean => state.kind !== 'idle' && e.pointerId === state.id;

  /* The finger's lift normally comes to the element, which holds it. If the
     element left the page mid-drag, the lift goes elsewhere and the drag
     would wait for it for ever, refusing every new finger; so while a finger
     is down, the window watches for it too. */
  const elsewhere = (e: PointerEvent): void => {
    if (!mine(e)) return;
    end();
    options.cancel?.();
  };
  const end = (): void => {
    state = { kind: 'idle' };
    window.removeEventListener('pointerup', elsewhere);
    window.removeEventListener('pointercancel', elsewhere);
  };

  el.addEventListener('pointerdown', (event) => {
    const e = event as PointerEvent;
    /* a second finger while one is down: not this drag's */
    if (state.kind !== 'idle') return;
    if (options.press?.(e) === false) return;
    state = { kind: 'pressed', id: e.pointerId, x: e.clientX, y: e.clientY };
    try { el.setPointerCapture(e.pointerId); } catch { /* a pointer the page did not start, or an old browser */ }
    window.addEventListener('pointerup', elsewhere);
    window.addEventListener('pointercancel', elsewhere);
  });
  el.addEventListener('pointermove', (event) => {
    const e = event as PointerEvent;
    if (!mine(e) || state.kind === 'idle') return;
    if (state.kind === 'pressed' && Math.hypot(e.clientX - state.x, e.clientY - state.y) >= slop) {
      state = { kind: 'dragging', id: state.id, x: state.x, y: state.y };
    }
    options.move?.(e, state.kind === 'dragging', { x: state.x, y: state.y });
  });
  el.addEventListener('pointerup', (event) => {
    const e = event as PointerEvent;
    if (!mine(e) || state.kind === 'idle') return;
    const dragging = state.kind === 'dragging';
    const from = { x: state.x, y: state.y };
    end();
    options.release?.(e, dragging, from);
  });
  const cancelled = (event: Event): void => {
    if (!mine(event as PointerEvent)) return;
    end();
    options.cancel?.();
  };
  /* not lostpointercapture: it follows every ordinary lift, and a browser
     that sent it first would cancel every drop. The element leaving the page
     is what it would catch, and the window's watch above catches that */
  el.addEventListener('pointercancel', cancelled);

  return { state: () => state, reset: end };
}
