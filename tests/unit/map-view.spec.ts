/* Zooming the world map: the sums, the fingers, and the flight to a country.
 *
 *   npm run test:unit */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUNTRIES, fromScreen, homeBox, toScreen, wrapLon, type Shape } from '../../src/content/globe';
import {
  BALL_HOME, BALL_MAX, FLAT_MAX, WHOLE, betweenBall, betweenFlat, centreOf, closeBall, closeFlat, keepOn, windowOf, zoomBall, zoomFlat,
} from '../../src/content/map-view';
import { MAP_H, MAP_W } from '../../src/content/projection';
import { COUNTRIES as FLAGS } from '../../src/content/flags';

const shape = (id: string): Shape => COUNTRIES.find((c) => c.id === id)!;
const onTheMap = (v: { zoom: number; x: number; y: number }): boolean => {
  const w = windowOf(v);
  return w.x >= -1e-6 && w.y >= -1e-6 && w.x + w.w <= MAP_W + 1e-6 && w.y + w.h <= MAP_H + 1e-6;
};

describe('the flat map, zoomed', () => {
  it('is the whole map to begin with', () => {
    expect(windowOf(WHOLE)).toEqual({ x: 0, y: 0, w: MAP_W, h: MAP_H });
  });

  it('keeps the place under his fingers where it is', () => {
    const across = (v: typeof WHOLE, x: number): number => (x - windowOf(v).x) / windowOf(v).w;
    const v = zoomFlat(WHOLE, 2, 480, 130);
    expect(v.zoom).toBe(2);
    expect(across(v, 480)).toBeCloseTo(across(WHOLE, 480), 9);
    const closer = zoomFlat(v, 1.7, 470, 140);
    expect(across(closer, 470)).toBeCloseTo(across(v, 470), 9);
  });

  it('never goes off the edge, or further in or out than allowed', () => {
    expect(onTheMap(zoomFlat(WHOLE, 8, 0, 0))).toBe(true);
    expect(onTheMap(keepOn({ zoom: 3, x: -500, y: 9999 }))).toBe(true);
    expect(zoomFlat(WHOLE, 100).zoom).toBe(FLAT_MAX);
    expect(zoomFlat(zoomFlat(WHOLE, 4, 100, 100), 0.01)).toEqual(WHOLE);
  });

  it('glides from one view to another without leaving the map', () => {
    for (const id of ['NZL', 'PRT', 'JPN', 'URY']) {
      const to = closeFlat(shape(id));
      for (let t = 0; t <= 1.0001; t += 0.1) expect(onTheMap(betweenFlat(WHOLE, to, Math.min(1, t))), id).toBe(true);
      expect(betweenFlat(WHOLE, to, 1).x).toBeCloseTo(to.x, 6);
    }
  });
});

describe('the globe, zoomed', () => {
  it('keeps the place under his fingers where it is', () => {
    for (const at of [{ u: 0, v: 0 }, { u: 0.4, v: 0.3 }, { u: -0.5, v: -0.2 }]) {
      const held = fromScreen(at.u, at.v, BALL_HOME)!;
      const v = zoomBall(BALL_HOME, 2, at);
      expect(v.zoom).toBe(2);
      const p = toScreen(held[0], held[1], v);
      expect(p.u * v.zoom).toBeCloseTo(at.u, 1);
      expect(p.v * v.zoom).toBeCloseTo(at.v, 1);
    }
    expect(zoomBall(BALL_HOME, 100, { u: 0, v: 0 }).zoom).toBe(BALL_MAX);
    expect(zoomBall(BALL_HOME, 0.1, { u: 0, v: 0 })).toEqual(BALL_HOME);
  });

  it('turns the short way round', () => {
    const half = betweenBall({ lon: 170, lat: 0, zoom: 1 }, { lon: -170, lat: 10, zoom: 4 }, 0.5);
    expect(Math.abs(wrapLon(half.lon - 180))).toBeLessThan(1e-9);
    expect(half.lat).toBe(5);
    expect(half.zoom).toBeCloseTo(2, 9);
  });
});

describe('showing him a country', () => {
  it('a country is its biggest part and the islands near it: both of New Zealand, not Alaska', () => {
    const wide = (id: string): number => homeBox(shape(id)).x1 - homeBox(shape(id)).x0;
    expect(homeBox(shape('NZL'))).toEqual(shape('NZL').box);
    expect(homeBox(shape('IDN'))).toEqual(shape('IDN').box);
    expect(wide('USA')).toBeLessThan((shape('USA').box.x1 - shape('USA').box.x0) * 0.7);
  });

  it('every country on the map he is asked for is all in view, flat and on the globe', () => {
    for (const c of FLAGS) {
      const s = shape(c.id);
      const b = homeBox(s);
      const w = windowOf(closeFlat(s));
      expect(b.x0 >= w.x && b.x1 <= w.x + w.w && b.y0 >= w.y && b.y1 <= w.y + w.h, c.id).toBe(true);
      /* and no small one is shown smaller than it need be */
      if (b.x1 - b.x0 < 50 && b.y1 - b.y0 < 50) expect(closeFlat(s).zoom, c.id).toBeGreaterThan(2);
      const ball = closeBall(s);
      const p = toScreen(...centreOf(s), ball);
      expect(Math.hypot(p.u, p.v), c.id).toBeLessThan(0.01);
    }
  });
});

/* ── the fingers ─────────────────────────────────────────────────────────── */

type Listener = (e: unknown) => void;
class Target {
  listeners = new Map<string, Set<Listener>>();
  addEventListener(type: string, fn: Listener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: Listener): void { this.listeners.get(type)?.delete(fn); }
  setPointerCapture(): void { /* held */ }
  send(type: string, e: unknown): void { for (const fn of [...(this.listeners.get(type) ?? [])]) fn(e); }
}

describe('one finger or two', () => {
  let win: Target;
  let el: Target;
  let calls: string[];
  const finger = (type: string, id: number, x = 0, y = 0): void => {
    const e = { type, pointerId: id, clientX: x, clientY: y };
    el.send(type, e);
    win.send(type, e);
  };
  beforeEach(async () => {
    vi.resetModules();
    win = new Target();
    el = new Target();
    calls = [];
    vi.stubGlobal('window', win);
    const { pinch } = await import('../../src/lib/pinch');
    pinch(el as unknown as Element, {
      tap: (p) => calls.push(`tap ${p.x},${p.y}`),
      drag: (dx, dy) => calls.push(`drag ${dx},${dy}`),
      pinch: (by, from, to) => calls.push(`pinch ${by} ${from.x},${from.y} ${to.x},${to.y}`),
      settled: () => calls.push('settled'),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('a still finger is a tap, and a slip of a few pixels still is', () => {
    finger('pointerdown', 1, 100, 100);
    finger('pointermove', 1, 104, 103);
    finger('pointerup', 1, 104, 103);
    expect(calls).toEqual(['tap 104,103']);
  });

  it('a moving finger drags, all the way from where it came down, and is no tap', () => {
    finger('pointerdown', 1, 100, 100);
    finger('pointermove', 1, 120, 100);
    finger('pointermove', 1, 125, 90);
    finger('pointerup', 1, 125, 90);
    expect(calls).toEqual(['drag 20,0', 'drag 5,-10', 'settled']);
  });

  it('two fingers pinch; lifting them one at a time is never a tap', () => {
    finger('pointerdown', 1, 100, 100);
    finger('pointerdown', 2, 200, 100);
    finger('pointermove', 2, 300, 100);
    expect(calls).toEqual(['pinch 2 150,100 200,100']);
    finger('pointerup', 1, 100, 100);
    finger('pointerup', 2, 300, 100);
    expect(calls.slice(1)).toEqual(['settled']);
  });

  it('a third finger is ignored, and a finger the system takes away is no tap', () => {
    finger('pointerdown', 1, 100, 100);
    finger('pointerdown', 2, 200, 100);
    finger('pointerdown', 3, 0, 0);
    finger('pointermove', 3, 50, 50);
    finger('pointerup', 3, 50, 50);
    expect(calls).toEqual([]);
    finger('pointerup', 2, 200, 100);
    finger('pointerup', 1, 100, 100);
    finger('pointerdown', 4, 10, 10);
    finger('pointercancel', 4, 10, 10);
    expect(calls).toEqual(['settled']);
  });

  it('a mouse let go without a word, as Safari can, has let go: it does not take the map with it', () => {
    const mouse = (type: string, x: number, buttons: number): void => {
      el.send(type, { type, pointerId: 1, pointerType: 'mouse', buttons, clientX: x, clientY: 0 });
    };
    mouse('pointerdown', 100, 1);
    mouse('pointermove', 150, 1);
    mouse('pointermove', 300, 0);
    mouse('pointermove', 400, 0);
    expect(calls).toEqual(['drag 50,0', 'settled']);
    /* and the next press is a new one */
    mouse('pointerdown', 10, 1);
    mouse('pointermove', 30, 1);
    expect(calls.slice(2)).toEqual(['drag 20,0']);
  });
});

/* ── the flight ──────────────────────────────────────────────────────────── */

describe('a flight', () => {
  let frames: ((now: number) => void)[];
  let now: number;
  let on: boolean;
  let reduced: boolean;
  const run = (ms: number): void => {
    for (const end = now + ms; now < end;) { now += 10; const f = frames; frames = []; for (const fn of f) fn(now); }
  };
  async function make(at = 0) {
    const { flight } = await import('../../src/lib/fly');
    const seen = { at, moving: false };
    const f = flight<number>({
      get: () => seen.at, set: (v, moving) => { seen.at = v; seen.moving = moving; },
      between: (a, b, t) => a + (b - a) * t, alive: () => on,
    });
    return { f, seen };
  }
  beforeEach(() => {
    vi.resetModules();
    frames = []; now = 0; on = true; reduced = false;
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => { frames.push(fn); return frames.length; });
    vi.stubGlobal('performance', { now: () => now });
    vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('goes leg by leg, with a pause between, and comes to rest', async () => {
    const { f, seen } = await make(5);
    f.go([{ to: 0, ms: 100 }, { ms: 200 }, { to: 10, ms: 100 }]);
    expect(f.goal()).toBe(10);
    run(50);
    expect(seen.at).toBeGreaterThan(0);
    expect(seen.moving).toBe(true);
    run(150);
    expect(seen).toEqual({ at: 0, moving: false });
    run(400);
    expect(seen).toEqual({ at: 10, moving: false });
    expect(frames).toEqual([]);
  });

  it('a new one takes over, a stop stops it, and it ends when the map has gone', async () => {
    const { f, seen } = await make();
    f.go([{ to: 100, ms: 100 }]);
    run(50);
    f.go([{ to: -10, ms: 100 }]);
    run(200);
    expect(seen.at).toBe(-10);
    f.go([{ to: 50, ms: 100 }]);
    run(50);
    f.stop();
    const stopped = seen.at;
    run(200);
    expect(seen.at).toBe(stopped);
    expect(f.goal()).toBe(stopped);
    f.go([{ to: 50, ms: 100 }]);
    on = false;
    run(50);
    expect(frames).toEqual([]);
    expect(seen.at).toBe(stopped);
  });

  it('with reduced motion asked for, it is there at once', async () => {
    reduced = true;
    const { f, seen } = await make();
    f.go([{ to: 3, ms: 900 }, { ms: 900 }, { to: 8, ms: 900 }]);
    expect(seen).toEqual({ at: 8, moving: false });
    expect(frames).toEqual([]);
  });
});
