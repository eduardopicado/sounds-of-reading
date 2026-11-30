/* One finger at a time: a drag's press, move, lift and cancel, and a second
 * finger that lands while the first is holding on, which is ignored.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (e: unknown) => void;

/** something that takes listeners and can be sent events */
class Target {
  listeners = new Map<string, Set<Listener>>();
  captured: number[] = [];
  addEventListener(type: string, fn: Listener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: Listener): void { this.listeners.get(type)?.delete(fn); }
  setPointerCapture(id: number): void { this.captured.push(id); }
  send(type: string, e: unknown): void { for (const fn of [...(this.listeners.get(type) ?? [])]) fn(e); }
}

let win: Target;
let el: Target;

/** a finger's event, sent to the element and then, as it bubbles, to the window */
const finger = (type: string, id: number, x = 0, y = 0, to: 'both' | 'window' = 'both') => {
  const e = { type, pointerId: id, clientX: x, clientY: y };
  if (to === 'both') el.send(type, e);
  win.send(type, e);
  return e;
};

async function setUp(options: Record<string, unknown> = {}) {
  const { drag } = await import('../../src/lib/drag');
  const calls: string[] = [];
  const handle = drag(el as unknown as Element, {
    press: (e) => { calls.push(`press ${e.pointerId}`); },
    move: (e, dragging) => { calls.push(`move ${e.pointerId} ${dragging ? 'dragging' : 'pressed'}`); },
    release: (e, dragging, from) => { calls.push(`release ${e.pointerId} ${dragging ? 'drop' : 'tap'} from ${from.x},${from.y}`); },
    cancel: () => { calls.push('cancel'); },
    ...options,
  });
  return { handle, calls };
}

describe('a drag', () => {
  beforeEach(() => {
    vi.resetModules();
    win = new Target();
    el = new Target();
    vi.stubGlobal('window', win);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('is pressed, then dragging once it has moved far enough, then dropped', async () => {
    const { handle, calls } = await setUp();
    finger('pointerdown', 1, 100, 100);
    expect(handle.state()).toEqual({ kind: 'pressed', id: 1, x: 100, y: 100 });
    expect(el.captured).toEqual([1]);
    finger('pointermove', 1, 102, 101);
    expect(handle.state().kind).toBe('pressed');
    finger('pointermove', 1, 140, 130);
    expect(handle.state().kind).toBe('dragging');
    finger('pointerup', 1, 140, 130);
    expect(handle.state().kind).toBe('idle');
    expect(calls).toEqual(['press 1', 'move 1 pressed', 'move 1 dragging', 'release 1 drop from 100,100']);
  });

  it('lifted without moving far is a tap', async () => {
    const { calls } = await setUp();
    finger('pointerdown', 1, 10, 10);
    finger('pointermove', 1, 12, 11);
    finger('pointerup', 1, 12, 11);
    expect(calls.at(-1)).toBe('release 1 tap from 10,10');
  });

  it('ignores a second finger that lands, moves and lifts while the first holds on', async () => {
    const { handle, calls } = await setUp();
    finger('pointerdown', 1, 100, 100);
    finger('pointermove', 1, 140, 140);
    finger('pointerdown', 2, 300, 100);
    finger('pointermove', 2, 320, 100);
    finger('pointerup', 2, 320, 100);
    expect(handle.state()).toEqual({ kind: 'dragging', id: 1, x: 100, y: 100 });
    finger('pointermove', 1, 160, 160);
    finger('pointerup', 1, 160, 160);
    expect(calls).toEqual(['press 1', 'move 1 dragging', 'move 1 dragging', 'release 1 drop from 100,100']);
    expect(el.captured).toEqual([1]);
  });

  it('a press the game refuses leaves it idle, and the next one is taken', async () => {
    let open = false;
    const { handle } = await setUp({ press: () => open });
    finger('pointerdown', 1);
    expect(handle.state().kind).toBe('idle');
    open = true;
    finger('pointerdown', 2, 5, 5);
    expect(handle.state()).toEqual({ kind: 'pressed', id: 2, x: 5, y: 5 });
  });

  it('a cancelled finger calls cancel, not release', async () => {
    const { handle, calls } = await setUp();
    finger('pointerdown', 1, 0, 0);
    finger('pointermove', 1, 50, 0);
    finger('pointercancel', 2);
    expect(handle.state().kind).toBe('dragging');
    finger('pointercancel', 1);
    expect(handle.state().kind).toBe('idle');
    expect(calls.at(-1)).toBe('cancel');
  });

  it('a lift that never reaches the element, because it has left the page, cancels the drag rather than holding it for ever', async () => {
    const { handle, calls } = await setUp();
    finger('pointerdown', 1, 0, 0);
    finger('pointerup', 1, 0, 0, 'window');
    expect(handle.state().kind).toBe('idle');
    expect(calls.at(-1)).toBe('cancel');
    finger('pointerdown', 3, 1, 1);
    expect(handle.state().kind).toBe('pressed');
  });

  it('stops watching the window once the finger has lifted', async () => {
    await setUp();
    finger('pointerdown', 1);
    expect(win.listeners.get('pointerup')?.size).toBe(1);
    finger('pointerup', 1);
    expect(win.listeners.get('pointerup')?.size).toBe(0);
    expect(win.listeners.get('pointercancel')?.size).toBe(0);
  });

  it('with no slop, the first move is already a drag', async () => {
    const { calls } = await setUp({ slop: 0 });
    finger('pointerdown', 1, 0, 0);
    finger('pointermove', 1, 0, 0);
    expect(calls.at(-1)).toBe('move 1 dragging');
  });

  it('reset forgets the finger without a word to the game', async () => {
    const { handle, calls } = await setUp();
    finger('pointerdown', 1);
    handle.reset();
    expect(handle.state().kind).toBe('idle');
    finger('pointerup', 1);
    expect(calls).toEqual(['press 1']);
  });
});
