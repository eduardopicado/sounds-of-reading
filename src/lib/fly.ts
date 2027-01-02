/* Moving a view smoothly from one place to another, in legs: out to the whole
 * world, a pause there, and in again. The flat map and the globe both fly
 * this way, to show him where a country is (games/world-kit.ts).
 *
 * A new flight takes over from the one before, from wherever it had got to,
 * and a finger on the map stops it. It draws on the browser's own frames, so
 * nothing keeps going once the map has left the page. With reduced motion
 * asked for, it goes straight to the end. */

export interface Leg<V> {
  /** where to; none is a pause where it is */
  to?: V;
  ms: number;
}

export interface Flight<V> {
  go: (legs: Leg<V>[]) => void;
  stop: () => void;
  /** where it will end up: where it is, when it is not flying */
  goal: () => V;
}

/** slow, fast, slow */
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export function flight<V>(o: {
  get: () => V;
  /** draw this view; `moving` is false when it has come to rest */
  set: (v: V, moving: boolean) => void;
  /** the view this far (0 to 1) from one to the other */
  between: (a: V, b: V, t: number) => V;
  /** whether the map is still on the page */
  alive: () => boolean;
}): Flight<V> {
  let flying: { goal: V } | null = null;
  return {
    go: (legs) => {
      const goal = legs.reduce((v, l) => l.to ?? v, o.get());
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        flying = null;
        o.set(goal, false);
        return;
      }
      const me = { goal };
      flying = me;
      let i = 0;
      let from = o.get();
      let began = performance.now();
      const frame = (now: number): void => {
        if (flying !== me) return;
        if (!o.alive()) { flying = null; return; }
        const leg = legs[i];
        const t = leg.ms > 0 ? Math.min(1, Math.max(0, (now - began) / leg.ms)) : 1;
        if (leg.to !== undefined) o.set(t < 1 ? o.between(from, leg.to, ease(t)) : leg.to, t < 1);
        if (t >= 1) {
          i += 1;
          if (i >= legs.length) { flying = null; return; }
          from = o.get();
          began = now;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    stop: () => { flying = null; },
    goal: () => flying?.goal ?? o.get(),
  };
}
