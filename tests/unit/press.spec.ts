/* A press held for a moment: Grown-ups' three seconds, and a tile held to
 * star it. One machine for both: a tap does nothing, a slide is a scroll,
 * the click that ends a hold is swallowed, and a key works as a finger.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import { nextPress, press, type PressEvent, type PressState } from '../../src/lib/press';

const after = (events: PressEvent[], from: PressState = { kind: 'idle' }): PressState =>
  events.reduce((s, e) => nextPress(s, e), from);
const down = (x = 0, y = 0): PressEvent => ({ type: 'down', x, y });
const move = (x: number, y: number): PressEvent => ({ type: 'move', x, y });

describe('a press, step by step', () => {
  it('fires only when held long enough', () => {
    expect(after([down(), { type: 'elapsed' }]).kind).toBe('fired');
    expect(after([down(), { type: 'up' }, { type: 'elapsed' }]).kind).toBe('idle');
  });

  it('a finger that slides is scrolling, not holding', () => {
    expect(after([down(100, 100), move(105, 106)]).kind).toBe('pressing');
    expect(after([down(100, 100), move(100, 115), { type: 'elapsed' }]).kind).toBe('idle');
    /* a wider allowance for the long hold */
    expect(nextPress({ kind: 'pressing', x: 0, y: 0 }, move(0, 20), 30).kind).toBe('pressing');
  });

  it('swallows the one click that ends a hold, and only that one', () => {
    const fired = after([down(), { type: 'elapsed' }, { type: 'up' }]);
    expect(fired.kind).toBe('fired');
    expect(after([{ type: 'click' }], fired).kind).toBe('idle');
    expect(after([{ type: 'click' }]).kind).toBe('idle');
  });

  it('a key let go ends a hold too, since no click follows a key', () => {
    expect(after([down(), { type: 'elapsed' }, { type: 'key-up' }]).kind).toBe('idle');
  });

  it('a second finger does not start it again', () => {
    const first = after([down(1, 1)]);
    expect(nextPress(first, down(50, 50))).toBe(first);
  });
});

/** an element in a test, and a life whose timer is run by hand */
function rig(extra: { onKeyTap?: () => void } = {}) {
  const node = new EventTarget() as EventTarget & { addEventListener: HTMLElement['addEventListener'] };
  let timer: (() => void) | null = null;
  const life = { later: (fn: () => void) => { timer = fn; return () => { timer = null; }; } };
  const fired: number[] = [];
  const seen: string[] = [];
  const p = press(node, {
    life, ms: 700, onFire: () => fired.push(1), onChange: (now) => seen.push(now.kind), ...extra,
  });
  const send = (type: string, props: Record<string, unknown> = {}): Event => {
    const e = Object.assign(new Event(type, { cancelable: true }), { button: 0, clientX: 0, clientY: 0 }, props);
    node.dispatchEvent(e);
    return e;
  };
  return { p, send, fired, seen, tick: () => timer?.() };
}

describe('a press on the page', () => {
  it('held: fires once, and the click after it is swallowed', () => {
    const { p, send, fired, tick } = rig();
    send('pointerdown');
    tick();
    expect(fired).toEqual([1]);
    send('pointerup');
    const click = send('click');
    expect(click.defaultPrevented).toBe(true);
    expect(p.state().kind).toBe('idle');
    /* the next tap goes through */
    send('pointerdown');
    send('pointerup');
    expect(send('click').defaultPrevented).toBe(false);
    tick();
    expect(fired).toEqual([1]);
  });

  it('let go too soon: nothing happens, and its timer is cancelled', () => {
    const { send, fired, seen, tick } = rig();
    send('pointerdown');
    send('pointerleave');
    tick();
    expect(fired).toEqual([]);
    expect(seen).toEqual(['pressing', 'idle']);
  });

  it('a key held fires it; a quick Enter is a tap, followed as one', () => {
    const taps: number[] = [];
    const { send, fired, tick } = rig({ onKeyTap: () => taps.push(1) });
    const first = send('keydown', { key: 'Enter' });
    expect(first.defaultPrevented).toBe(true);
    send('keyup', { key: 'Enter' });
    expect([fired.length, taps.length]).toEqual([0, 1]);
    send('keydown', { key: ' ' });
    send('keydown', { key: ' ', repeat: true });
    tick();
    send('keyup', { key: ' ' });
    expect([fired.length, taps.length]).toEqual([1, 1]);
  });

  it('a right-click, or another key, is not a press', () => {
    const { p, send } = rig();
    send('pointerdown', { button: 2 });
    send('keydown', { key: 'a' });
    expect(p.state().kind).toBe('idle');
  });

  it('stops when the page is left', () => {
    const { p, send, seen } = rig();
    send('pointerdown');
    p.stop();
    expect(p.state().kind).toBe('idle');
    expect(seen).toEqual(['pressing', 'idle']);
  });
});
