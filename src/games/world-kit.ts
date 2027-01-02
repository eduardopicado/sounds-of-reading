/* The world map the geography games share: every country drawn and
 * coloured by its continent, the oceans in blues, and the names of the
 * continents and oceans ready to show (src/content/world.ts). World Map asks
 * for a continent or an ocean; Flags asks for a country.
 *
 * A tap just off a coast counts for what is asked for there, if it is that
 * near: on a phone, Europe is about a finger wide, and New Zealand less.
 * Small islands let a tap through to the ocean round them when an ocean is
 * asked for, so tapping Fiji still finds the Pacific.
 *
 * Belgium is smaller than a finger on any screen, so both the map and the
 * globe zoom: two fingers, or the − and + in the corner, and a finger moves
 * it about (src/content/map-view.ts has the sums). `show` is the other way
 * round: the game zooming in to a country, to show him where it is. */

import { el } from '../lib/dom';
import { read, write } from '../lib/storage';
import { svg } from '../ui/writing';
import { MAP_W, project } from '../content/projection';
import { COUNTRY_SHAPES, OCEAN_SHAPES, OUTLINE, SEA_SHAPES } from '../content/world-shapes';
import { CENTRAL_AMERICA, PLACES, SEAS, nameIn, place, type Continents, type MapStep, type PlaceId, type SeaId } from '../content/world';
import type { Lang } from '../content/pt';
import { dirName, type Dir } from '../content/treasure';
import { COUNTRIES, SEA_PARTS, homeBox, isIsland, middle, middleOf, placeAt, type Shape } from '../content/globe';
import {
  BALL_MAX, FLAT_MAX, WHOLE, ZOOM_STEP, betweenFlat, centreOf, closeFlat, keepOn, spanOf, windowOf, zoomFlat, type FlatView,
} from '../content/map-view';
import { flight } from '../lib/fly';
import { pinch, type Point } from '../lib/pinch';
import { CLOSER_MS, SPIN_MS, WORLD_MS, ZOOM_MS, globe as makeGlobe, type Globe } from './globe';

export const isPlace = (id: string): id is PlaceId => PLACES.some((p) => p.id === id);
export const isSea = (id: string): id is SeaId => SEAS.some((s) => s.id === id);
const kindOf = (id: string): 'continent' | 'ocean' | 'sea' | 'country' =>
  (isPlace(id) ? place(id).kind : isSea(id) ? 'sea' : 'country');

/** a shown country this many pixels across is plain to see without a ring */
const RING_TO = 80;

export type WorldMap = ReturnType<typeof worldMap>;

/** the map, with a name for each continent and ocean that can be shown or hidden */
export function worldMap() {
  const map = svg('svg', {
    class: 'wm-map', role: 'img', 'aria-label': 'A map of the world',
  });
  map.append(svg('path', { class: 'wm-edge', d: OUTLINE }));
  for (const o of OCEAN_SHAPES) map.append(svg('path', { class: 'wm-ocean', d: o.d, 'data-place': o.id }));
  for (const s of SEA_SHAPES) map.append(svg('path', { class: 'wm-sea', d: s.d, 'data-sea': s.id }));
  const lands = new Map<string, SVGGElement>();
  const land = (continent: string): SVGGElement => {
    let g = lands.get(continent);
    if (!g) {
      g = svg('g', continent ? { class: 'wm-land', 'data-place': continent } : { class: 'wm-land wm-nowhere' });
      lands.set(continent, g);
      map.append(g);
    }
    return g;
  };
  for (const c of COUNTRY_SHAPES) land(c.continent).append(svg('path', { d: c.d, 'data-country': c.id }));
  /* Central America, its own continent when counting eight (in Portuguese):
     its countries move into it from North America, and back */
  const central = land('central-america');
  const middleAmericas = [...map.querySelectorAll<SVGPathElement>('[data-country]')].filter((n) => CENTRAL_AMERICA.has(n.dataset.country ?? ''));
  map.append(svg('path', { class: 'wm-rim', d: OUTLINE }));

  const labels = el('div', { class: 'wm-labels', 'aria-hidden': 'true' });
  const spots: { label: HTMLElement; x: number; y: number }[] = [];
  for (const p of PLACES) {
    for (const [lon, lat] of p.labels) {
      const [x, y] = project(lon, lat);
      const label = el('span', { class: `wm-label ${p.kind}`, text: p.name, dataset: { place: p.id } });
      spots.push({ label, x, y });
      labels.append(label);
    }
  }
  /* north, south, east and west, in the corner of the map, in his language */
  const rose = el('div', { class: 'tm-compass wm-compass', hidden: 'hidden', 'aria-hidden': 'true' });
  const drawRose = (lang: Lang): void => {
    const n = (d: Dir): string => dirName(d, lang)[0];
    rose.replaceChildren(
      el('span', { class: 'tm-n', text: n('north') }), el('span', { class: 'tm-w', text: n('west') }),
      el('span', { class: 'tm-rose', text: '✦' }), el('span', { class: 'tm-e', text: n('east') }),
      el('span', { class: 'tm-s', text: n('south') }),
    );
  };
  drawRose('en');
  /* the country being shown: a ring round it while it is small on the screen, and its name */
  const tag = el('span', { class: 'wm-tag' });
  const here = el('div', { class: 'wm-here', hidden: 'hidden', 'aria-hidden': 'true' }, el('i', { class: 'wm-ring' }), tag);
  const node = el('div', { class: 'wm-wrap', dataset: { continents: '7' } }, map, labels, here, rose);
  let continents: Continents = 7;

  /* a country smaller than this, in map units, is an island a tap goes
     through when an ocean is asked for (the sum is the globe's, so it is
     the same on both, and needs no drawn map) */
  let marked = false;
  const markIslands = (): void => {
    if (marked) return;
    marked = true;
    const small = new Set(COUNTRIES.filter(isIsland).map((c) => c.id));
    for (const path of map.querySelectorAll<SVGPathElement>('[data-country]')) {
      if (small.has(path.dataset.country ?? '')) path.classList.add('wm-island');
    }
  };

  /* ── the part of the map that shows ── */

  let flat: FlatView = WHOLE;
  function setFlat(v: FlatView): void {
    flat = v;
    const w = windowOf(v);
    map.setAttribute('viewBox', `${w.x} ${w.y} ${w.w} ${w.h}`);
    /* borders as thin as on the whole map: the lines are divided by this */
    map.style.setProperty('--zoom', String(v.zoom));
    for (const s of spots) {
      const x = (s.x - w.x) / w.w;
      const y = (s.y - w.y) / w.h;
      s.label.classList.toggle('away', x < 0 || x > 1 || y < 0 || y > 1);
      s.label.style.left = `${100 * x}%`;
      s.label.style.top = `clamp(16px, ${100 * y}%, calc(100% - 16px))`;
    }
    drawn();
  }
  const fly = flight<FlatView>({ get: () => flat, set: setFlat, between: betweenFlat, alive: () => map.isConnected });
  /** map units in a pixel, as it is now */
  const perPixel = (): number => MAP_W / flat.zoom / Math.max(1, map.getBoundingClientRect().width);
  const onMap = (p: Point): Point => {
    const box = map.getBoundingClientRect();
    const w = windowOf(flat);
    return { x: w.x + (p.x - box.left) * perPixel(), y: w.y + (p.y - box.top) * perPixel() };
  };
  pinch(map, {
    tap: (p) => tapAt(p.x, p.y),
    drag: (dx, dy) => {
      fly.stop();
      setFlat(keepOn({ ...flat, x: flat.x - dx * perPixel(), y: flat.y - dy * perPixel() }));
    },
    pinch: (by, from, to) => {
      fly.stop();
      const held = onMap(from);
      setFlat(zoomFlat(flat, by, held.x, held.y));
      setFlat(keepOn({ ...flat, x: flat.x - (to.x - from.x) * perPixel(), y: flat.y - (to.y - from.y) * perPixel() }));
    },
  });

  const zoomNow = (): number => (onGlobe && ball ? ball.zoom() : flat.zoom);
  const zoomBy = (by: number): void => {
    if (onGlobe && ball) ball.zoomBy(by);
    else fly.go([{ to: zoomFlat(fly.goal(), by), ms: ZOOM_MS }]);
  };
  const zoomBtn = (text: string, label: string, by: number): HTMLButtonElement => el('button', {
    type: 'button', text, 'aria-label': label, on: { click: () => zoomBy(by) },
  }) as HTMLButtonElement;
  const further = zoomBtn('−', 'Zoom out', 1 / ZOOM_STEP);
  const closer = zoomBtn('+', 'Zoom in', ZOOM_STEP);
  node.append(el('div', { class: 'wm-zoom' }, further, closer));

  /** the country being shown, if one is */
  let shown: Shape | null = null;
  /** the map or the globe has been drawn again: what sits on top follows it */
  function drawn(): void {
    const zoom = zoomNow();
    node.dataset.zoom = zoom.toFixed(2);
    further.disabled = zoom < 1.01;
    closer.disabled = zoom > (onGlobe ? BALL_MAX : FLAT_MAX) - 0.01;
    here.hidden = !shown;
    if (!shown) return;
    /* where its middle is, as parts of the way across and down, and how big it looks */
    const b = homeBox(shown);
    let at: Point | null;
    let size: number;
    if (onGlobe && ball) {
      at = ball.where(...centreOf(shown));
      size = spanOf(shown) * ball.radius() * zoom;
    } else {
      const w = windowOf(flat);
      at = { x: ((b.x0 + b.x1) / 2 - w.x) / w.w, y: ((b.y0 + b.y1) / 2 - w.y) / w.h };
      if (at.x < 0 || at.x > 1 || at.y < 0 || at.y > 1) at = null;
      size = Math.max(b.x1 - b.x0, b.y1 - b.y0) / perPixel();
    }
    here.hidden = !at;
    if (!at) return;
    here.style.left = `${100 * at.x}%`;
    here.style.top = `${100 * at.y}%`;
    /* its name goes under it, or on it when it is big enough on the whole
       world that there was no need to go closer */
    const ringed = size <= RING_TO;
    const ring = Math.max(44, size * 1.3 + 12);
    here.classList.toggle('plain', !ringed);
    here.classList.toggle('big', !ringed && closeFlat(shown).zoom === 1);
    here.style.setProperty('--ring', `${ring}px`);
    here.style.setProperty('--under', `${ringed ? ring / 2 + 8 : (size * (b.y1 - b.y0)) / Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2 + 10}px`);
  }

  /** show him the country: on the whole world first, then closer if it is small */
  const showing = (): void => {
    if (!shown) return;
    if (onGlobe && ball) { ball.show(shown); return; }
    const close = closeFlat(shown);
    fly.go([
      { to: WHOLE, ms: flat.zoom > 1 ? SPIN_MS : 0 },
      ...(close.zoom > 1 ? [{ ms: WORLD_MS }, { to: close, ms: CLOSER_MS }] : []),
    ]);
  };
  /** the whole world again, at once: a new question, or the other view */
  const wholeWorld = (): void => {
    fly.stop();
    setFlat(WHOLE);
    ball?.whole();
  };

  /* the globe: made the first time it is asked for, and remembered */
  let ball: Globe | null = null;
  const globeBtn = el('button', {
    class: 'wm-globe-btn', type: 'button', 'aria-label': 'Globe', 'aria-pressed': 'false', text: '🌍',
    on: { click: () => setGlobe(!onGlobe) },
  });
  node.append(globeBtn);
  let onGlobe = false;
  function setGlobe(on: boolean): void {
    onGlobe = on;
    write('world-globe', on);
    globeBtn.setAttribute('aria-pressed', String(on));
    globeBtn.textContent = on ? '🗺️' : '🌍';
    node.classList.toggle('globe', on);
    if (on && !ball) {
      ball = makeGlobe(map, { onTap: (x, y) => tapAt(x, y), drawn });
      ball.language(lang);
      node.insertBefore(ball.node, rose);
    }
    wholeWorld();
    if (on) repaint();
    if (shown) showing(); else focus();
  }
  let lang: Lang = 'en';
  /* the globe painted again from the map's colours, once for a run of changes */
  let painting = false;
  const repaint = (): void => {
    if (!ball || !onGlobe || painting) return;
    painting = true;
    requestAnimationFrame(() => { painting = false; ball?.repaint(); });
  };
  /** where a place is, to turn the globe to */
  const whereIs = (id: string): [number, number] | null => {
    if (isPlace(id)) return place(id).labels[0];
    const shape = COUNTRIES.find((c) => c.id === id) ?? SEA_PARTS.find((x) => x.id === id);
    return shape ? middle(shape) : null;
  };
  /* the places the question is about, to turn the globe to them. A continent
     or an ocean is seen on the whole world, zoomed in or not; a country he
     has found stays as close as he had it */
  let about: string[] = [];
  const focus = (): void => {
    if (!about.length) return;
    const whole = about.some((id) => kindOf(id) !== 'country');
    if (!onGlobe) {
      if (whole && flat.zoom > 1) fly.go([{ to: WHOLE, ms: SPIN_MS }]);
      return;
    }
    const at = about.map(whereIs).filter((p): p is [number, number] => !!p);
    if (ball && at.length) ball.spinTo(...middleOf(at), whole);
  };

  const region = (id: string): Element[] => [
    ...map.querySelectorAll(`[data-place="${id}"], [data-sea="${id}"], [data-country="${id}"]`),
    ...node.querySelectorAll(`.wm-label[data-place="${id}"]`),
  ];

  /** what is under a point on the screen: a country when looking for one,
      and otherwise its continent; or the ocean or sea */
  let byCountry = false;
  const idAt = (x: number, y: number): string | null => {
    if (onGlobe && ball) {
      const at = ball.at(x, y);
      return at ? placeAt(at[0], at[1], { byCountry, wantsOcean: want !== null && kindOf(want) === 'ocean', continents }) : null;
    }
    const hit = document.elementFromPoint(x, y);
    if (!hit || !map.contains(hit)) return null;
    const country = byCountry ? hit.closest('[data-country]') : null;
    if (country) return country.getAttribute('data-country');
    const at = hit.closest('[data-place], [data-sea]');
    return at ? at.getAttribute('data-place') ?? at.getAttribute('data-sea') : null;
  };

  let waiting: ((id: string) => void) | null = null;
  let want: string | null = null;
  let missed: ((id: string) => void) | null = null;
  /** a tap on the map or the globe, at a point on the screen */
  function tapAt(clientX: number, clientY: number): void {
    if (!waiting || !want) return;
    let id = idAt(clientX, clientY);
    if (!id) return;
    /* Antarctica has a country's code on the map, but is no country */
    if (id === 'ATA') id = 'antarctica';
    const looking = kindOf(want);
    if ((looking === 'continent' || looking === 'country') && id !== want && kindOf(id) !== looking) {
      /* just off a coast: what was asked for if it is that near, and
         otherwise the nearest land of the kind asked for round about */
      const near: string[] = [];
      for (const r of [9, 18]) {
        for (let i = 0; i < 8; i += 1) {
          const a = (i * Math.PI) / 4;
          const n = idAt(clientX + r * Math.cos(a), clientY + r * Math.sin(a));
          if (n && kindOf(n) === looking) near.push(n);
        }
      }
      /* water is water when a tap on it costs nothing (`miss`), rather than
         the nearest country he did not mean */
      if (near.includes(want)) id = want;
      else if (near.length && !missed) id = near[0];
    }
    if (missed && kindOf(id) !== looking) { missed(id); return; }
    const done = waiting;
    waiting = null;
    map.classList.remove('wants-ocean', 'wants-land');
    done(id);
  }

  if (read<boolean>('world-globe', false) === true) setGlobe(true); else setFlat(WHOLE);

  return {
    node,
    /** the names on the map in English or Portuguese */
    language: (to: Lang) => {
      lang = to;
      for (const n of labels.querySelectorAll<HTMLElement>('[data-place]')) n.textContent = nameIn(place(n.dataset.place as PlaceId), to);
      ball?.language(to);
      drawRose(to);
    },
    /** seven continents, as in English, or eight, as in Portuguese: Central
        America's countries go into a continent of their own, and its name
        is on the map with the others */
    continents: (n: Continents) => {
      if (n === continents) return;
      continents = n;
      node.dataset.continents = String(n);
      const to = n === 8 ? central : land('north-america');
      for (const path of middleAmericas) to.append(path);
      repaint();
    },
    /** the compass on the map, or not */
    compass: (on: boolean) => { rose.hidden = !on; },
    /** the names of the continents, or the oceans, or both, on the map; or none */
    names: (of: MapStep['of'] | null) => {
      if (of) node.dataset.names = of;
      else delete node.dataset.names;
    },
    /** every place back to plain */
    reset: () => {
      for (const n of node.querySelectorAll('.right, .wrong, .glow, .shown, .given')) n.classList.remove('right', 'wrong', 'glow', 'shown', 'given');
      about = [];
      shown = null;
      wholeWorld();
      repaint();
    },
    /** wait for a tap on the map, looking for a continent, an ocean, or a
        country by its code; it resolves with what was tapped. With `miss`, a
        tap on something of another kind (the sea, when it is a country) is
        handed to that, and it goes on waiting */
    tap: (looking: string, miss?: (id: string) => void): Promise<string> => {
      markIslands();
      want = looking;
      missed = miss ?? null;
      byCountry = kindOf(looking) === 'country';
      map.classList.toggle('wants-ocean', kindOf(looking) === 'ocean');
      map.classList.toggle('wants-land', kindOf(looking) !== 'ocean');
      return new Promise((resolve) => { waiting = resolve; });
    },
    /** a place's name on the map, for the places a question is about */
    give: (id: PlaceId) => {
      for (const n of node.querySelectorAll(`.wm-label[data-place="${id}"]`)) n.classList.add('given');
      about = [...about, id];
      focus();
    },
    /** light a place or a country up: the answer, a wrong tap, or the one to name */
    mark: (id: string, how: 'right' | 'wrong' | 'glow') => {
      for (const n of region(id)) {
        n.classList.add(how);
        if (how !== 'glow' && n.classList.contains('wm-label')) n.classList.add('shown');
      }
      repaint();
      /* the globe turns to show the answer, or the place to name */
      if (how !== 'wrong') { about = [id]; focus(); }
    },
    /** show him where a country is: ringed and named on the whole world, then closer */
    show: (id: string, name: string) => {
      shown = COUNTRIES.find((c) => c.id === id) ?? null;
      tag.textContent = name;
      drawn();
      showing();
    },
    /** the shown country's name, in the other language */
    rename: (name: string) => { tag.textContent = name; },
    /** whether the globe is showing */
    globe: () => onGlobe,
  };
}
