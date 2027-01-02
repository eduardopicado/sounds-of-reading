/* Zooming the world map: which part of it shows, flat or on the globe, and
 * how close to go to show him a country. Only sums, so the tests can check
 * them; games/world-kit.ts and games/globe.ts draw them. */

import { HOME, MAX_LAT, homeBox, wrapLon, fromScreen, type Shape, type View } from './globe';
import { MAP_H, MAP_UNITS_PER_RADIAN, MAP_W, unproject } from './projection';

/** how much closer one tap of + goes, and − goes back */
export const ZOOM_STEP = 2;
/** the closest each goes: the globe is bigger on the screen to begin with */
export const FLAT_MAX = 8;
export const BALL_MAX = 6;

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
/** from one size to another evenly: twice as big takes as long wherever it starts */
const grow = (a: number, b: number, t: number): number => a * (b / a) ** t;

/* ── the flat map ───────────────────────────────────────────────────────── */

/** how many times bigger than the whole map, and the middle, in map units */
export interface FlatView { zoom: number; x: number; y: number }

export const WHOLE: FlatView = { zoom: 1, x: MAP_W / 2, y: MAP_H / 2 };

/** the same view, no closer or further than allowed and never off the edge */
export function keepOn(v: FlatView): FlatView {
  const zoom = clamp(v.zoom, 1, FLAT_MAX);
  const w = MAP_W / zoom / 2;
  const h = MAP_H / zoom / 2;
  return { zoom, x: clamp(v.x, w, MAP_W - w), y: clamp(v.y, h, MAP_H - h) };
}

/** closer by `by`, with the place at (x, y) on the map staying where it is on the screen */
export function zoomFlat(v: FlatView, by: number, x = v.x, y = v.y): FlatView {
  const zoom = clamp(v.zoom * by, 1, FLAT_MAX);
  const k = v.zoom / zoom;
  return keepOn({ zoom, x: x + (v.x - x) * k, y: y + (v.y - y) * k });
}

/** the part of the map that shows: its top left corner and its size */
export const windowOf = (v: FlatView): { x: number; y: number; w: number; h: number } => {
  const w = MAP_W / v.zoom;
  const h = MAP_H / v.zoom;
  return { x: v.x - w / 2, y: v.y - h / 2, w, h };
};

/** part of the way from one view to another: the window's edges move in
    straight lines, so it never leaves the map on the way */
export function betweenFlat(a: FlatView, b: FlatView, t: number): FlatView {
  const zoom = grow(a.zoom, b.zoom, t);
  const wa = 1 / a.zoom;
  const wb = 1 / b.zoom;
  const s = Math.abs(wa - wb) < 1e-6 ? t : (wa - 1 / zoom) / (wa - wb);
  return { zoom, x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s };
}

/* ── the globe ──────────────────────────────────────────────────────────── */

/** where the ball is turned to, and how many times bigger it is */
export interface BallView extends View { zoom: number }

export const BALL_HOME: BallView = { ...HOME, zoom: 1 };

export const keepBall = (v: BallView): BallView => ({
  lon: wrapLon(v.lon), lat: clamp(v.lat, -MAX_LAT, MAX_LAT), zoom: clamp(v.zoom, 1, BALL_MAX),
});

/** closer by `by`, the place under (from) now under (to): points on the
    round window, u right and v up, 1 at its edge */
export function zoomBall(v: BallView, by: number, from: { u: number; v: number }, to = from): BallView {
  const held = fromScreen(from.u / v.zoom, from.v / v.zoom, v);
  let next = keepBall({ ...v, zoom: v.zoom * by });
  if (!held) return next;
  /* turning by what it is out by gets nearer each time; three are plenty */
  for (let i = 0; i < 3; i += 1) {
    const now = fromScreen(to.u / next.zoom, to.v / next.zoom, next);
    if (!now) break;
    next = keepBall({ ...next, lon: next.lon + wrapLon(held[0] - now[0]), lat: next.lat + held[1] - now[1] });
  }
  return next;
}

/** part of the way, turning the short way round */
export const betweenBall = (a: BallView, b: BallView, t: number): BallView => ({
  lon: wrapLon(a.lon + wrapLon(b.lon - a.lon) * t), lat: a.lat + (b.lat - a.lat) * t, zoom: grow(a.zoom, b.zoom, t),
});

/* ── showing him a country ──────────────────────────────────────────────── */

/** a country shown is about this much of the way across, its neighbours round it */
const ACROSS = 1 / 4;
/** and never as close as he can go himself, so there is always some world round it */
const CLOSEST = 0.75;
/** a country that needs less zoom than this is big enough already */
const WORTH_IT = 1.4;
const worth = (zoom: number): number => (zoom < WORTH_IT ? 1 : zoom);

/** the flat map, close enough to see a country: the whole map for a big one */
export function closeFlat(s: Shape): FlatView {
  const b = homeBox(s);
  const zoom = worth(Math.min(FLAT_MAX * CLOSEST, (MAP_W * ACROSS) / (b.x1 - b.x0), (MAP_H * ACROSS) / (b.y1 - b.y0)));
  return keepOn({ zoom, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
}

/** how big a country is, in radians of the Earth, the longer way */
export const spanOf = (s: Shape): number => {
  const b = homeBox(s);
  return Math.max(b.x1 - b.x0, b.y1 - b.y0) / MAP_UNITS_PER_RADIAN;
};

/** the longitude and latitude in the middle of a country and its islands */
export const centreOf = (s: Shape): [number, number] => {
  const b = homeBox(s);
  return unproject((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
};

/** the globe, turned to a country and close enough to see it */
export function closeBall(s: Shape): BallView {
  const [lon, lat] = centreOf(s);
  return keepBall({ lon, lat, zoom: worth(Math.min(BALL_MAX * CLOSEST, (2 * ACROSS) / spanOf(s))) });
}
