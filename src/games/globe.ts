/* The globe the world map turns into: the same countries, oceans and seas
 * on a ball he turns with a finger (src/content/globe.ts has the sums).
 *
 * The flat map stays on the page, hidden, and is the globe's paint: each
 * shape on the ball is the colour the flat map's own shape is now, so a
 * continent lit up right, a wrong one greyed and the rest dimmed round a
 * glowing one all come from the same CSS as the flat map. The shapes are
 * painted once on a flat sheet of longitude by latitude, and the ball is
 * drawn from the sheet a pixel at a time: a little rough while it turns,
 * then sharp when he lets go.
 *
 * A drag turns it, two fingers bring it closer (lib/pinch.ts), and a tap is
 * a tap, handed to the map's own tap. Closer in, the canvas is a round window
 * on a ball bigger than itself, and the part that shows is painted again on a
 * sheet of its own, so its borders stay sharp. The names sit over their
 * places on the side facing him. Nothing here keeps going once the globe has
 * left the page. */

import { el } from '../lib/dom';
import { flight } from '../lib/fly';
import { pinch, type Point } from '../lib/pinch';
import { COUNTRIES, OCEANS, SEA_PARTS, fromScreen, toScreen, type Shape } from '../content/globe';
import { BALL_HOME, betweenBall, closeBall, keepBall, zoomBall, type BallView } from '../content/map-view';
import { unproject } from '../content/projection';
import { PLACES, nameIn, place, type PlaceId } from '../content/world';
import type { Lang } from '../content/pt';

/** the flat sheet the ball is drawn from, longitude across and latitude down */
const SHEET_W = 2048;
const SHEET_H = 1024;
/** the sheet for the part that shows, closer in, and how much more than that it holds */
const CLOSE_W = 2048;
const CLOSE_H = 1536;
const CLOSE_MARGIN = 1.25;
/** closer than this, the part that shows has its own sheet */
const CLOSE_FROM = 1.2;
/** how long turning to a place takes, looking at it on the whole world, and
    going closer: shared with the flat map, so both show a country alike */
export const SPIN_MS = 900;
export const WORLD_MS = 1300;
export const CLOSER_MS = 900;
/** and one tap of + or − */
export const ZOOM_MS = 250;

const RAD = Math.PI / 180;

export interface Globe {
  node: HTMLElement;
  /** paint the ball again from the flat map's colours */
  repaint: () => void;
  /** turn the ball to put a longitude and latitude in the middle; `whole`
      to see the whole ball again too */
  spinTo: (lon: number, lat: number, whole?: boolean) => void;
  /** show him a country: turn to it with the whole ball to see, then go closer */
  show: (country: Shape) => void;
  /** closer, or further, about the middle */
  zoomBy: (by: number) => void;
  /** the whole ball again, turned where it is */
  whole: () => void;
  zoom: () => number;
  /** the longitude and latitude under a point on the screen; null off the ball */
  at: (clientX: number, clientY: number) => [number, number] | null;
  /** where a place is, as parts of the way across and down; null out of sight */
  where: (lon: number, lat: number) => { x: number; y: number } | null;
  /** half the width of the round window, in pixels */
  radius: () => number;
  /** the names, in English or Portuguese */
  language: (lang: Lang) => void;
}

/** each shape's outlines on the flat sheet, worked out once */
type Sheeted = { shape: Shape; rings: Float32Array[]; x0: number; x1: number; y0: number; y1: number };
let sheeted: Sheeted[] | null = null;
function onSheet(): Sheeted[] {
  if (sheeted) return sheeted;
  const toSheet = (s: Shape): Sheeted => {
    const to: Sheeted = { shape: s, rings: [], x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    to.rings = s.rings.map((r) => {
      const out = new Float32Array(r.length);
      for (let i = 0; i < r.length; i += 2) {
        const [lon, lat] = unproject(r[i], r[i + 1]);
        const x = ((lon + 180) / 360) * SHEET_W;
        const y = ((90 - lat) / 180) * SHEET_H;
        out[i] = x;
        out[i + 1] = y;
        to.x0 = Math.min(to.x0, x); to.x1 = Math.max(to.x1, x);
        to.y0 = Math.min(to.y0, y); to.y1 = Math.max(to.y1, y);
      }
      return out;
    });
    return to;
  };
  sheeted = [...OCEANS, ...SEA_PARTS, ...COUNTRIES].map(toSheet);
  return sheeted;
}

export function globe(flat: SVGSVGElement, o: {
  onTap: (clientX: number, clientY: number) => void;
  /** it has been drawn again: turned, closer, or a new size */
  drawn: () => void;
}): Globe {
  const canvas = el('canvas', { class: 'wm-globe-ball', role: 'img', 'aria-label': 'A globe of the world. Drag to turn it, pinch to zoom.' });
  const labels = el('div', { class: 'wm-labels wm-globe-labels', 'aria-hidden': 'true' });
  const spots: { node: HTMLElement; lon: number; lat: number }[] = [];
  for (const p of PLACES) {
    for (const [lon, lat] of p.labels) {
      const node = el('span', { class: `wm-label ${p.kind}`, text: p.name, dataset: { place: p.id } });
      spots.push({ node, lon, lat });
      labels.append(node);
    }
  }
  const node = el('div', { class: 'wm-globe' }, canvas, labels);

  let view: BallView = BALL_HOME;
  const sheet = document.createElement('canvas');
  sheet.width = SHEET_W;
  sheet.height = SHEET_H;
  let pixels: Uint32Array | null = null;

  /** the colour a flat-map shape is now */
  const look = (s: Shape): CSSStyleDeclaration | null => {
    const sel = s.kind === 'country' ? `[data-country="${s.id}"]` : s.kind === 'sea' ? `[data-sea="${s.id}"]` : `.wm-ocean[data-place="${s.id}"]`;
    const n = flat.querySelector(sel);
    return n ? getComputedStyle(n) : null;
  };

  /** what each shape is painted with, read from the flat map at each repaint */
  interface Paint { fill: string; stroke: string | null; width: number }
  let paints: (Paint | null)[] = [];
  let water = '#A9D6F2';

  /** every shape on a sheet: `put` sets where the sheet's points go, and a
      line `width` wide on the big sheet is `line` times as wide on this one */
  function paint(g: CanvasRenderingContext2D, line: number, put: () => void, shows: (s: Sheeted) => boolean): void {
    onSheet().forEach((s, n) => {
      const p = paints[n];
      if (!p || !shows(s)) return;
      put();
      g.beginPath();
      for (const r of s.rings) {
        g.moveTo(r[0], r[1]);
        for (let i = 2; i < r.length; i += 2) g.lineTo(r[i], r[i + 1]);
        g.closePath();
      }
      /* the pen itself is not stretched with the shapes */
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = p.fill;
      g.fill('evenodd');
      if (p.stroke) {
        g.strokeStyle = p.stroke;
        g.lineWidth = p.width * line;
        g.stroke();
      }
    });
  }

  function repaint(): void {
    const g = sheet.getContext('2d');
    if (!g) return;
    const edge = flat.querySelector('.wm-edge');
    if (edge) water = getComputedStyle(edge).fill;
    paints = onSheet().map(({ shape }) => {
      const st = look(shape);
      if (!st) return null;
      const lined = shape.kind === 'country' && st.stroke && st.stroke !== 'none';
      return { fill: st.fill, stroke: lined ? st.stroke : null, width: Math.max(0.8, (parseFloat(st.strokeWidth) || 0.5) * 1.6) };
    });
    g.fillStyle = water;
    g.fillRect(0, 0, SHEET_W, SHEET_H);
    g.lineJoin = 'round';
    paint(g, 1, () => undefined, () => true);
    pixels = new Uint32Array(g.getImageData(0, 0, SHEET_W, SHEET_H).data.buffer);
    close = null;
    draw();
  }

  /* closer in, the big sheet is too coarse: the part that shows, painted
     again on a sheet of its own once the ball is still. While it moves, what
     is off that sheet comes from the big one until he lets go. */
  let close: { of: BallView; pixels: Uint32Array; kx: number; ky: number } | null = null;
  const closeSheet = document.createElement('canvas');
  function paintClose(): void {
    if (close?.of === view) return;
    closeSheet.width = CLOSE_W;
    closeSheet.height = CLOSE_H;
    const g = closeSheet.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    /* how far from the middle shows, in degrees, and how many of longitude
       that is this far north or south */
    const far = Math.min(90, (Math.asin(1 / view.zoom) / RAD) * CLOSE_MARGIN);
    const wide = Math.abs(view.lat) + far >= 89 ? 180
      : Math.min(180, Math.asin(Math.min(1, Math.sin(far * RAD) / Math.cos(view.lat * RAD))) / RAD);
    const kx = CLOSE_W / (2 * wide);
    const ky = CLOSE_H / (2 * far);
    g.fillStyle = water;
    g.fillRect(0, 0, CLOSE_W, CLOSE_H);
    g.lineJoin = 'round';
    const line = ((180 / SHEET_H) * ky) / view.zoom;
    const ax = (360 / SHEET_W) * kx;
    const ay = (180 / SHEET_H) * ky;
    const ey = CLOSE_H / 2 - (90 - view.lat) * ky;
    /* and again a turn of the world either side, for a view across the date line */
    for (const turn of [-360, 0, 360]) {
      const ex = CLOSE_W / 2 + (turn - 180 - view.lon) * kx;
      paint(g, line, () => g.setTransform(ax, 0, 0, ay, ex, ey),
        (s) => s.x1 * ax + ex > 0 && s.x0 * ax + ex < CLOSE_W && s.y1 * ay + ey > 0 && s.y0 * ay + ey < CLOSE_H);
    }
    close = { of: view, pixels: new Uint32Array(g.getImageData(0, 0, CLOSE_W, CLOSE_H).data.buffer), kx: kx / RAD, ky: ky / RAD };
  }

  /* the pixels of the ball, worked out again only when its size changes */
  let size = 0;
  let scale = 0;
  let cells: { idx: Uint32Array; u: Float32Array; v: Float32Array } | null = null;
  function layout(px: number): void {
    if (cells && size === px) return;
    size = px;
    const r = px / 2;
    const idx: number[] = []; const us: number[] = []; const vs: number[] = [];
    for (let j = 0; j < px; j += 1) {
      const v = (r - (j + 0.5)) / r;
      for (let i = 0; i < px; i += 1) {
        const u = (i + 0.5 - r) / r;
        if (u * u + v * v > 1) continue;
        idx.push(j * px + i); us.push(u); vs.push(v);
      }
    }
    cells = { idx: Uint32Array.from(idx), u: Float32Array.from(us), v: Float32Array.from(vs) };
  }

  /** draw the ball: rough while it moves, sharp when it is still */
  let moving = false;
  function draw(): void {
    if (!pixels || !canvas.isConnected) return;
    const box = node.getBoundingClientRect();
    const css = Math.floor(Math.min(box.width, box.height));
    if (css < 10) return;
    scale = moving ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const px = Math.floor(css * scale);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
    canvas.style.width = `${css}px`;
    canvas.style.height = `${css}px`;
    layout(px);
    if (view.zoom < CLOSE_FROM) close = null;
    else if (!moving) paintClose();
    const g = canvas.getContext('2d');
    if (!g || !cells) return;
    const img = g.createImageData(px, px);
    const out = new Uint32Array(img.data.buffer);
    const cl = Math.cos((view.lon * Math.PI) / 180); const sl = Math.sin((view.lon * Math.PI) / 180);
    const cp = Math.cos((view.lat * Math.PI) / 180); const sp = Math.sin((view.lat * Math.PI) / 180);
    const { idx, u, v } = cells;
    const kx = SHEET_W / (2 * Math.PI);
    const ky = SHEET_H / Math.PI;
    const near = 1 / view.zoom;
    const cLon = (close?.of.lon ?? 0) * RAD; const cLat = (close?.of.lat ?? 0) * RAD;
    for (let n = 0; n < idx.length; n += 1) {
      const un = u[n] * near;
      const vn = v[n] * near;
      const xn = Math.sqrt(1 - un * un - vn * vn);
      const x1 = xn * cp - vn * sp;
      const z1 = xn * sp + vn * cp;
      const x2 = x1 * cl - un * sl;
      const y2 = x1 * sl + un * cl;
      const lon = Math.atan2(y2, x2);
      const lat = Math.asin(z1 > 1 ? 1 : z1 < -1 ? -1 : z1);
      if (close) {
        let d = lon - cLon;
        if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
        const cx = d * close.kx + CLOSE_W / 2;
        const cy = (cLat - lat) * close.ky + CLOSE_H / 2;
        if (cx >= 0 && cx < CLOSE_W && cy >= 0 && cy < CLOSE_H) {
          out[idx[n]] = close.pixels[(cy | 0) * CLOSE_W + (cx | 0)];
          continue;
        }
      }
      let sx = ((lon + Math.PI) * kx) | 0;
      if (sx >= SHEET_W) sx = SHEET_W - 1;
      let sy = ((Math.PI / 2 - lat) * ky) | 0;
      if (sy >= SHEET_H) sy = SHEET_H - 1;
      out[idx[n]] = pixels[sy * SHEET_W + sx];
    }
    g.putImageData(img, 0, 0);
    /* light from the top left, and the rim */
    const r = px / 2;
    const shade = g.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
    shade.addColorStop(0, 'rgba(255, 255, 255, .16)');
    shade.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(1, 'rgba(7, 34, 32, .28)');
    g.fillStyle = shade;
    g.beginPath(); g.arc(r, r, r - 0.5, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = '#2B5F7F';
    g.lineWidth = 1.5 * scale;
    g.stroke();
    node.dataset.view = `${view.lon.toFixed(2)} ${view.lat.toFixed(2)}`;
    placeNames(css);
    o.drawn();
  }

  function placeNames(css: number): void {
    const r = css / 2;
    for (const s of spots) {
      const p = toScreen(s.lon, s.lat, view);
      const u = p.u * view.zoom;
      const v = p.v * view.zoom;
      const far = p.facing < 0.25 || Math.hypot(u, v) > 0.95;
      s.node.classList.toggle('far', far);
      if (far) continue;
      s.node.style.left = `${r + u * r}px`;
      s.node.style.top = `${r - v * r}px`;
    }
  }

  /* drawing again on the next frame, never twice in one */
  let queued = false;
  const later = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  };

  /* turning it: a drag turns the ball under the finger, two fingers bring it
     closer, and a still touch is a tap */
  const radius = (): number => canvas.getBoundingClientRect().width / 2;
  /** a point on the screen, on the round window: u right and v up, 1 at its edge */
  const onWindow = (p: Point): { u: number; v: number } => {
    const b = canvas.getBoundingClientRect();
    const r = Math.max(1, b.width / 2);
    return { u: (p.x - b.left - r) / r, v: (b.top + r - p.y) / r };
  };
  const turned = (to: BallView): void => {
    fly.stop();
    view = to;
    moving = true;
    later();
  };
  pinch(canvas, {
    tap: (p) => o.onTap(p.x, p.y),
    drag: (dx, dy) => {
      const deg = 180 / (Math.PI * Math.max(1, radius()) * view.zoom);
      turned(keepBall({ ...view, lon: view.lon - dx * deg, lat: view.lat + dy * deg }));
    },
    pinch: (by, from, to) => turned(zoomBall(view, by, onWindow(from), onWindow(to))),
    /* let go: sharp again */
    settled: () => { moving = false; later(); },
  });

  const fly = flight<BallView>({
    get: () => view,
    set: (v, on) => { view = v; moving = on; draw(); },
    between: betweenBall,
    alive: () => canvas.isConnected,
  });

  /* drawn again when it changes size: turning the iPad, or the page laid out */
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => later()).observe(node);

  return {
    node,
    repaint,
    spinTo: (lon, lat, whole = false) => fly.go([{ to: keepBall({ lon, lat, zoom: whole ? 1 : view.zoom }), ms: SPIN_MS }]),
    show: (country) => {
      const close = closeBall(country);
      fly.go([
        { to: { ...close, zoom: 1 }, ms: SPIN_MS },
        ...(close.zoom > 1 ? [{ ms: WORLD_MS }, { to: close, ms: CLOSER_MS }] : []),
      ]);
    },
    zoomBy: (by) => fly.go([{ to: zoomBall(fly.goal(), by, { u: 0, v: 0 }), ms: ZOOM_MS }]),
    whole: () => { fly.stop(); view = { ...view, zoom: 1 }; moving = false; draw(); },
    zoom: () => view.zoom,
    where: (lon, lat) => {
      const p = toScreen(lon, lat, view);
      const u = p.u * view.zoom;
      const v = p.v * view.zoom;
      return p.facing < 0.1 || Math.hypot(u, v) > 1 ? null : { x: (1 + u) / 2, y: (1 - v) / 2 };
    },
    radius,
    at: (clientX, clientY) => {
      if (radius() <= 0) return null;
      const { u, v } = onWindow({ x: clientX, y: clientY });
      /* closer in, the ball is bigger than the round window it is seen through */
      return Math.hypot(u, v) > 1 ? null : fromScreen(u / view.zoom, v / view.zoom, view);
    },
    language: (lang) => {
      for (const s of spots) s.node.textContent = nameIn(place(s.node.dataset.place as PlaceId), lang);
    },
  };
}
