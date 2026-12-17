/* Medals: bronze, silver and gold, won by a perfect round.
 *
 * A sticker is for finishing a round; a medal is for every answer right
 * first time, and which one says how hard the round was, the same way every
 * time:
 * - a game with a ladder of steps (the maths frame's games): the step the
 *   round started on, the first third of the ladder bronze, the last third
 *   gold, silver between (the first step is always bronze, the top always
 *   gold). By the step it started on, not where it ended: a perfect round
 *   climbs, and would otherwise jump straight past bronze;
 * - a reading game that plays the week's sounds or words: the school's
 *   reading level of the hardest of them, levels 1 to 3 bronze, 4 to 6
 *   silver, 7 and up gold.
 *
 * Each game's medals are kept for good, one of each, with when it was won;
 * a second perfect round at the same medal wins nothing new. Kept through
 * storage.ts, so each profile has its own and they are in the backup. */

import { read, write } from './storage';

export type Medal = 'bronze' | 'silver' | 'gold';
export const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
export const MEDAL_FACE: Record<Medal, string> = { bronze: '🥉', silver: '🥈', gold: '🥇' };
export const MEDAL_NAME: Record<Medal, string> = { bronze: 'bronze', silver: 'silver', gold: 'gold' };
/** what is said when one is won (recorded: tools/make-audio.ts) */
export const MEDAL_CHEER: Record<Medal, string> = { bronze: 'Bronze medal!', silver: 'Silver medal!', gold: 'Gold medal!' };

/** the medal a perfect round started on this step of a ladder wins */
export function medalForStep(step: number, steps: number): Medal {
  const bronze = Math.ceil(steps / 3);
  const gold = Math.max(1, Math.floor(steps / 3));
  if (step < bronze) return 'bronze';
  if (step >= steps - gold) return 'gold';
  return 'silver';
}

/** the medal a perfect round of sounds or words at this reading level wins */
export const medalForLevel = (level: number): Medal => (level >= 7 ? 'gold' : level >= 4 ? 'silver' : 'bronze');

/** where each medal is, said under a game's Start screen and results */
export const WHERE: Record<'step' | 'level', Record<Medal, string>> = {
  step: { bronze: 'the first steps', silver: 'the middle steps', gold: 'the top steps' },
  level: { bronze: 'levels 1 to 3', silver: 'levels 4 to 6', gold: 'levels 7 and up' },
};

type Shelf = Record<string, Partial<Record<Medal, number>>>;

/** every game's medals as saved, keeping only what makes sense */
function shelf(): Shelf {
  const raw = read<unknown>('medals', {});
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Shelf = {};
  for (const [game, won] of Object.entries(raw as Record<string, unknown>)) {
    if (!won || typeof won !== 'object') continue;
    const kept: Partial<Record<Medal, number>> = {};
    for (const m of MEDALS) {
      const at = (won as Record<string, unknown>)[m];
      if (typeof at === 'number') kept[m] = at;
    }
    if (Object.keys(kept).length) out[game] = kept;
  }
  return out;
}

export interface MedalWin {
  game: string;
  medal: Medal;
  /** won for the first time just now */
  fresh: boolean;
}

/** a perfect round: the medal is his, kept from the first time */
export function winMedal(game: string, medal: Medal, now = Date.now()): MedalWin {
  const all = shelf();
  const fresh = !all[game]?.[medal];
  if (fresh) {
    all[game] = { ...all[game], [medal]: now };
    write('medals', all);
  }
  return { game, medal, fresh };
}

/** a reading game's round: a medal if every one was right first time, by
    the hardest reading level in it; none in a warm-up's short round */
export function roundMedal(game: string, perfect: boolean, levels: (number | null | undefined)[], warm = false): MedalWin | null {
  const known = levels.filter((l): l is number => typeof l === 'number');
  if (!perfect || warm || !known.length) return null;
  return winMedal(game, medalForLevel(Math.max(...known)));
}

/** a game's medals, bronze first */
export const medalsOf = (game: string): Medal[] => {
  const won = shelf()[game] ?? {};
  return MEDALS.filter((m) => won[m] !== undefined);
};

/** a game's best medal, for its tile on home */
export const bestMedal = (game: string): Medal | null => medalsOf(game).at(-1) ?? null;

/** every medal won: gold first, then silver, then bronze, newest first within each */
export function allMedals(): { game: string; medal: Medal; at: number }[] {
  const out = Object.entries(shelf()).flatMap(([game, won]) =>
    MEDALS.filter((m) => won[m] !== undefined).map((medal) => ({ game, medal, at: won[medal]! })));
  return out.sort((a, b) => MEDALS.indexOf(b.medal) - MEDALS.indexOf(a.medal) || b.at - a.at);
}

/**
 * What a round's medal says under the results: the medal and that it is
 * new, or that he has it; and where the next one up is, while there is one
 * he has not won.
 */
export function medalLine(win: MedalWin, by: 'step' | 'level'): string {
  const { medal } = win;
  const got = `${MEDAL_FACE[medal]} ${MEDAL_CHEER[medal]}`;
  const said = win.fresh ? `${got} Every one right first time.` : `Every one right first time. You have the ${MEDAL_FACE[medal]} ${MEDAL_NAME[medal]} medal for this already.`;
  const next = MEDALS.slice(MEDALS.indexOf(medal) + 1).find((m) => !medalsOf(win.game).includes(m));
  return next ? `${said} ${MEDAL_FACE[next]} ${MEDAL_NAME[next][0].toUpperCase()}${MEDAL_NAME[next].slice(1)} is for ${WHERE[by][next]}.` : said;
}
