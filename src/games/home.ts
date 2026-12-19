/* The home screen: today's picks, the game tiles, and the sticker book.
 *
 * The child can read simple words, so each tile says what it is as well as
 * showing a picture. Nothing here needs an adult to explain it. The settings
 * live on their own page (src/games/grown-ups.ts), behind a button that has
 * to be held for three seconds, so a tap about cannot change his week. */

import { childName } from '../lib/name';
import { el } from '../lib/dom';
import { lifetime, type Life } from '../lib/life';
import { press } from '../lib/press';
import { pick } from '../lib/random';
import { go } from '../lib/router';
import { saySoundThen } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { PRACTICE_SOUNDS, sound, type Sound } from '../content/index';
import { confetti } from '../ui/components';
import { stickers } from '../lib/stickers';
import { MEDAL_FACE, MEDAL_NAME, allMedals, bestMedal } from '../lib/medals';
import { played } from '../lib/played';
import { favourites, isFavourite, toggleFavourite } from '../lib/favourites';
import { settings } from '../lib/settings';
import { read, write } from '../lib/storage';
import { current as currentProfile, label as profileLabel, several } from '../lib/profiles';
import { closeMove, maybeLevelUp, undoMove, unseenMove, weakSounds } from '../lib/coach';
import { begin as beginWarmUp, nameOf as warmUpName, state as warmUpState } from '../lib/warm-up';
import { GAMES, SECTIONS, type Game, type Section } from './catalog';

export type { Section } from './catalog';

/** a sound's label, or nothing much for one that has since been removed */
const soundLabel = (id: string | undefined): string => {
  try { return id ? sound(id).label : 'A'; } catch { return 'A'; }
};

/* ── the coach's picks ────────────────────────────────────────────────── */

export interface Pick { tile: Game; why: string }

/** a number for today, the same all day, so the picks do not reshuffle every
    time he comes back to the home screen */
function today(): number {
  const d = new Date();
  return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
}

const nth = <T>(list: T[], seed: number): T => list[((seed % list.length) + list.length) % list.length];

/**
 * Three games for today, so the tiles are not a wall to choose from: a reading
 * game (aimed at the sounds that need practice, which the coach steers the
 * words towards), a maths or jiu-jitsu game he has not finished a round of
 * yet — or has not played for longest — and something different, a
 * handwriting game. Only what the app already keeps is used: the coach's
 * notes and the sticker book.
 */
export function coachPicks(seed = today()): Pick[] {
  const of = (section: Section): Game[] => GAMES.filter((t) => t.section === section);
  const labels = (ids: string[]): string => ids.map((id) => { try { return sound(id).label; } catch { return id; } }).join(', ');

  const weak = weakSounds();
  const reading: Pick = {
    tile: nth(of('reading'), seed),
    why: weak.length ? `Practise ${labels(weak.slice(0, 3))}` : "This week's sounds",
  };

  /* when he last finished a round of each one, whatever the score */
  const last = played();
  const numbers = [...of('maths'), ...of('bjj')];
  const fresh = numbers.filter((t) => !(t.path in last));
  const maths: Pick = fresh.length
    ? { tile: nth(fresh, seed * 7 + 3), why: 'Not tried yet' }
    : { tile: [...numbers].sort((a, b) => (last[a.path] ?? 0) - (last[b.path] ?? 0))[0], why: 'Not played for a while' };

  const writing: Pick = { tile: nth(of('writing'), seed * 3 + 1), why: 'Something different' };
  return [reading, maths, writing];
}

/* ── hold to open ─────────────────────────────────────────────────────── */

const HOLD_MS = 3000;

/** a button that only works when held down for three seconds, with a bar
    that fills while it is held; a tap just says what to do. A grown-up's
    finger drifts over three seconds, so it may slide further than a tile's */
function holdButton(life: Life, label: string, onDone: () => void, rest = 'Hold for 3 seconds', cls = ''): HTMLButtonElement {
  const hint = el('span', { class: 'hold-hint', text: rest });
  const node = el('button', { class: `hold-btn${cls ? ` ${cls}` : ''}`, type: 'button', vars: { '--hold': `${HOLD_MS}ms` } },
    el('span', { class: 'hold-fill', 'aria-hidden': 'true' }), el('span', { class: 'hold-label', text: label }), hint) as HTMLButtonElement;
  press(node, {
    life, ms: HOLD_MS, slide: 30, keepDown: true,
    onFire: onDone,
    onChange: (now) => {
      node.classList.toggle('holding', now.kind === 'pressing');
      node.dataset.press = now.kind;
      hint.textContent = now.kind === 'pressing' ? 'Keep holding…' : rest;
    },
  });
  return node;
}

/** the game's picture where it has one, and its emoji otherwise */
export const tileArt = (tile: Game): HTMLElement => (tile.art
  ? el('img', { class: 'emoji art', src: tile.art, alt: '', 'aria-hidden': 'true' })
  : el('span', { class: 'emoji', text: tile.emoji, 'aria-hidden': 'true' }));

/* ── hold a tile to star it ───────────────────────────────────────────── */

const STAR_MS = 700;

export function mount(root: HTMLElement): () => void {
  /* the holds' timers, stopped if he leaves home mid-hold */
  const life = lifetime();

  /** held for a moment, a tile is starred into My games, or out again; the
      tap that ends the hold does not open the game. A finger that moves is
      scrolling, not holding (src/lib/press.ts) */
  const holdToStar = (link: HTMLElement, tile: Game): void => {
    press(link, {
      life, ms: STAR_MS,
      onFire: () => starred(tile, toggleFavourite(tile.path)),
      onChange: (now) => {
        link.classList.toggle('starring', now.kind === 'pressing');
        link.dataset.press = now.kind;
      },
      onKeyTap: () => link.click(),
    });
  };

  const tileLink = (tile: Game, cls = 'tile-link'): HTMLElement => {
    const link = el('a', {
      class: isFavourite(tile.path) ? `${cls} fav` : cls, href: '#/' + tile.path, vars: { '--tone': tile.tone },
      /* never lifted out to drag on an iPad (app.css) */
      draggable: 'false',
      dataset: { game: tile.path },
      on: { click: () => sfx.tap() },
    },
      tileArt(tile),
      el('span', { class: 'name', text: tile.name }),
      el('span', { class: 'what', text: tile.what }),
    );
    /* the best medal he has won in it, in the corner the star is not in */
    const medal = bestMedal(tile.path);
    if (medal) link.append(el('span', { class: 'tile-medal', text: MEDAL_FACE[medal], 'aria-label': `${MEDAL_NAME[medal]} medal` }));
    holdToStar(link, tile);
    return link;
  };

  /* ── the sections, each folded to its first row ─────────────────────── */

  /* With ninety games, home was a long scroll. Each section shows one row
     (two tiles on a phone, three on an iPad upright, four on its side: the
     CSS knows the columns), and "Show all" opens the rest. What he opens
     stays open, for each profile. My games and the coach's picks above are
     always open. */
  const opened = new Set(read<unknown[]>('home-open', []).filter((id): id is string => typeof id === 'string'));
  const sections = SECTIONS.flatMap((section) => {
    const games = GAMES.filter((t) => t.section === section.id);
    const head = el('h2', { class: 'tiles-head', text: section.title });
    const tiles = el('div', { class: 'tiles', id: `tiles-${section.id}`, dataset: { section: section.id } },
      ...games.map((t) => tileLink(t)));
    /* hidden by the CSS when the section fits in one row */
    const more = el('button', {
      class: 'btn ghost small fold-btn', type: 'button', 'aria-controls': tiles.id, dataset: { n: String(Math.min(games.length, 5)) },
    }) as HTMLButtonElement;
    const draw = (): void => {
      const open = opened.has(section.id);
      tiles.classList.toggle('folded', !open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Show fewer ▴' : `Show all ${games.length} games ▾`;
    };
    more.addEventListener('click', () => {
      sfx.tap();
      const open = !opened.has(section.id);
      if (open) opened.add(section.id); else opened.delete(section.id);
      write('home-open', [...opened]);
      draw();
      /* folded up from far down the list, back to its heading */
      if (!open && head.getBoundingClientRect().top < 0) head.scrollIntoView({ block: 'start' });
    });
    draw();
    return [head, tiles, el('div', { class: 'fold-row' }, more)];
  });

  /* ── my games ───────────────────────────────────────────────────────── */

  /* laid out like the tiles below, but not one of them: home's sections are .tiles */
  const mineTiles = el('div', { class: 'mine-tiles', dataset: { section: 'mine' } });
  const mineNote = el('p', { class: 'mine-note', role: 'status' });
  /** his starred games, or how to star one */
  const drawMine = (): void => {
    const mine = favourites().map((p) => GAMES.find((g) => g.path === p)).filter((g): g is Game => !!g);
    mineTiles.replaceChildren(...mine.map((t) => tileLink(t, 'mine-link')));
    mineTiles.hidden = !mine.length;
    if (!mine.length && !mineNote.dataset.said) mineNote.textContent = 'Hold a game for a moment to add it here.';
  };
  /** a tile held: the star on every copy of it, My games drawn again, and what happened */
  function starred(tile: Game, result: 'added' | 'removed' | 'full'): void {
    if (result === 'full') { sfx.wrong(); } else { sfx.tap(); }
    for (const link of node.querySelectorAll<HTMLElement>(`.tile-link[data-game="${tile.path}"]`)) link.classList.toggle('fav', result === 'added');
    mineNote.dataset.said = 'yes';
    mineNote.textContent = result === 'added' ? `⭐ ${tile.name} is in My games.`
      : result === 'removed' ? `${tile.name} is out of My games.` : 'My games is full. Hold one there to take it out.';
    drawMine();
  }

  /* ── the warm-up ────────────────────────────────────────────────────── */

  /* about three minutes of what he has found hardest lately, in the games
     themselves (src/lib/warm-up.ts) */
  const warm = warmUpState();
  const warmWhy = warm.kind === 'going'
    ? `${warm.at + 1} of ${warm.stops.length}: ${warmUpName(warm.stops[warm.at].path)}`
    : warm.kind === 'done'
      ? 'Done today! Tap to go again.'
      : `About 3 minutes: ${warm.stops.map((s) => warmUpName(s.path)).join(', ')}`;
  const warmUp = el('button', {
    class: 'warm-up', type: 'button', dataset: { state: warm.kind },
    on: { click: () => { sfx.tap(); beginWarmUp(); } },
  },
  el('span', { class: 'emoji', text: warm.kind === 'done' ? '✅' : '🔥', 'aria-hidden': 'true' }),
  el('span', { class: 'warm-text' },
    el('span', { class: 'name', text: warm.kind === 'going' ? 'Carry on the warm-up' : 'Warm-up' }),
    el('span', { class: 'why', text: warmWhy })));

  /* ── today's picks ──────────────────────────────────────────────────── */

  const picks = el('div', { class: 'picks' },
    ...coachPicks().map(({ tile, why }) => el('a', {
      class: 'pick-link', href: '#/' + tile.path, vars: { '--tone': tile.tone },
      draggable: 'false',
      dataset: { game: tile.path },
      on: { click: () => sfx.tap() },
    },
      tileArt(tile),
      el('span', { class: 'name', text: tile.name }),
      el('span', { class: 'why', text: why }),
    )));

  /* a small piece of fun: one sound gets to be today's, and says hello */
  const levels = settings().levels;
  const pool: Sound[] = levels.length ? PRACTICE_SOUNDS.filter((s) => levels.includes(s.level)) : PRACTICE_SOUNDS;
  const star = pool.length ? pick(pool) : PRACTICE_SOUNDS[0];
  const starBtn = el('button', {
    class: 'btn', type: 'button',
    vars: { '--mustard': star.tones.light, '--mustard-dark': star.tones.deep },
  }, `Today's sound: ${star.label} · ${star.asIn}`);
  starBtn.addEventListener('click', () => {
    /* the sound itself where it is recorded, then a word with it: sh … ship */
    saySoundThen(star.phoneme, star.asIn);
    sfx.right();
    confetti(14);
  });

  /* when the coach has moved the week up, say so where the parent will see
     it first, and make it one tap to put back */
  const moved = maybeLevelUp() ?? unseenMove();
  const moveNote = el('div', { class: 'coach-move', role: 'status', hidden: 'hidden' });
  function drawMove(): void {
    const m = unseenMove();
    moveNote.hidden = !m;
    if (!m) return;
    const top = Math.max(...m.from);
    moveNote.replaceChildren(
      el('p', {}, `🎉 Level ${top} mastered! The coach has moved this week up to levels ${m.to.join(' and ')}.`),
      el('div', { class: 'row' },
        el('button', { class: 'btn small', type: 'button', text: 'Great, keep it', on: { click: () => { closeMove(); drawMove(); } } }),
        el('button', { class: 'btn ghost small', type: 'button', text: 'Undo', on: { click: () => { undoMove(); drawMove(); } } }),
      ),
    );
  }
  if (moved) drawMove();

  /* the sticker book: the one thing that joins the games together */
  const book = el('div', { class: 'sticker-book' });
  const earned = stickers();
  if (!earned.length) {
    book.append(el('span', { class: 'empty', text: 'Finish a round in any game to win your first sticker.' }));
  }
  /* newest last, so the one just won lands at the end */
  for (const sticker of earned.slice(-24)) {
    const label = sticker.game ? `${GAMES.find((t) => t.path === sticker.game)?.name ?? 'Game'}` : soundLabel(sticker.sound);
    book.append(el('span', { class: 'sticker', text: sticker.face, title: label, 'aria-label': `${label} sticker` }));
  }
  const bookTray = el('div', { class: 'tray' }, el('h2', {}, 'Your stickers'), book);

  /* the medals: gold first, each with its game's picture (src/lib/medals.ts) */
  const won = allMedals();
  const shelf = el('div', { class: 'medal-shelf' });
  if (!won.length) {
    shelf.append(el('span', { class: 'empty', text: 'Get every one right first time in a round to win a medal: 🥉 bronze, then 🥈 silver and 🥇 gold on harder steps.' }));
  }
  for (const m of won) {
    const game = GAMES.find((g) => g.path === m.game);
    if (!game) continue;
    const label = `${MEDAL_NAME[m.medal]} medal, ${game.name}`;
    shelf.append(el('span', { class: `medal ${m.medal}`, title: label, 'aria-label': label },
      el('span', { class: 'medal-face', text: MEDAL_FACE[m.medal], 'aria-hidden': 'true' }),
      el('span', { class: 'medal-game', text: game.emoji, 'aria-hidden': 'true' })));
  }
  const count = (medal: 'gold' | 'silver' | 'bronze'): number => won.filter((m) => m.medal === medal).length;
  const medalTray = el('div', { class: 'tray medals' },
    el('h2', {}, 'Your medals', won.length ? el('span', { class: 'medal-count', text: ` 🥇 ${count('gold')} · 🥈 ${count('silver')} · 🥉 ${count('bronze')}` }) : ''),
    shelf);

  const grownUps = holdButton(life, '⚙ Grown-ups', () => { sfx.tap(); go('grown-ups'); });

  /* with more than one profile, whose this is, always (src/lib/profiles.ts);
     held for three seconds it opens Grown-ups, where they are switched */
  const playing = several() ? currentProfile() : null;
  const badge = playing
    ? holdButton(life, `${playing.emoji} Playing as ${profileLabel(playing)}`, () => { sfx.tap(); go('grown-ups'); }, 'Hold to change', 'profile-badge')
    : null;
  const node = el('div', { class: 'wrap wide' },
    badge ? el('div', { class: 'profile-row' }, badge) : null,
    el('div', { style: { textAlign: 'center', marginBottom: '14px' } },
      el('h1', {}, 'Sounds of ', el('span', { class: 'swash', text: 'Reading' })),
      el('p', { class: 'tag', text: childName() ? `Olá, ${childName()}! Pick a game.` : 'Pick a game.' }),
    ),
    el('div', { style: { textAlign: 'center', marginBottom: '14px' } }, starBtn),
    moveNote,
    el('h2', { class: 'tiles-head', text: '⭐ My games' }),
    mineTiles,
    mineNote,
    el('h2', { class: 'tiles-head', text: "Coach's picks for today" }),
    warmUp,
    picks,
    ...sections,
    medalTray,
    bookTray,
    el('div', { class: 'grown-ups-row' }, grownUps),
  );

  drawMine();
  root.append(node);
  return () => life.end();
}
