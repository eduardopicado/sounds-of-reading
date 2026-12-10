/* Mirror Kit: every picture matches itself in its mirror, the colours are
 * only blue and yellow, "which" has exactly one picture that matches, and
 * the bug is one square on the right that no longer does.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  BIG, KITS, MIRROR_STEPS, SMALL, ASK, flipped, matchesAcross, matchesDown, mirrorLines, mirrorQuestion, nextPaint, onItsSide,
} from '../../src/content/mirror';

const all = [...SMALL, ...BIG, ...KITS];

describe('Mirror Kit pictures', () => {
  it('each matches itself in a mirror down the middle, in rows of one even width', () => {
    for (const p of all) {
      expect(matchesDown(p.rows), p.name).toBe(true);
      expect(new Set(p.rows.map((r) => r.length)).size, p.name).toBe(1);
      expect(p.rows[0].length % 2, p.name).toBe(0);
      expect(p.rows.join(''), p.name).toMatch(/^[.by]+$/);
    }
  });

  it('small ones are 4 wide, the rest 6; only the two-colour kits have yellow, and they all do', () => {
    for (const p of SMALL) expect(p.rows[0].length).toBe(4);
    for (const p of [...BIG, ...KITS]) expect(p.rows[0].length).toBe(6);
    for (const p of [...SMALL, ...BIG]) expect(p.rows.join(''), p.name).not.toContain('y');
    for (const p of KITS) expect(p.rows.join(''), p.name).toContain('y');
  });

  it('none is blank on one side, and every name is its own', () => {
    for (const p of all) expect(p.rows.join('').replace(/\./g, '').length, p.name).toBeGreaterThan(2);
    expect(new Set(SMALL.map((p) => p.name)).size).toBe(SMALL.length);
    expect(new Set(BIG.map((p) => p.name)).size).toBe(BIG.length);
    expect(new Set(KITS.map((p) => p.name)).size).toBe(KITS.length);
  });

  it('turned on its side, a picture matches above and below instead', () => {
    for (const p of BIG) {
      const side = onItsSide(p.rows);
      expect(matchesAcross(side), p.name).toBe(true);
      expect(side.length % 2).toBe(0);
    }
    expect(flipped(['b..y'])).toEqual(['y..b']);
  });

  it('a tap goes white, blue, then yellow where there is yellow, and round again', () => {
    expect(['.', 'b', 'y'].map((p) => nextPaint(p as '.', true))).toEqual(['b', 'y', '.']);
    expect(['.', 'b'].map((p) => nextPaint(p as '.', false))).toEqual(['b', '.']);
  });
});

describe('Mirror Kit questions', () => {
  it('has a step for each kind of question', () => {
    expect(MIRROR_STEPS.map((s) => s.task)).toEqual(['small', 'half', 'which', 'colours', 'bug', 'sideways']);
  });

  it('"which": exactly one of the three matches itself', () => {
    for (let i = 0; i < 300; i += 1) {
      const q = mirrorQuestion('which');
      expect(q.options).toHaveLength(3);
      const matching = q.options.filter((k) => matchesDown(q.pictures[k]));
      expect(matching).toEqual([q.answer]);
      expect(new Set(q.options.map((k) => q.labels[k])).size).toBe(3);
    }
  });

  it('"bug": one square changed, on the right, and it no longer matches its mirror square', () => {
    for (let i = 0; i < 300; i += 1) {
      const q = mirrorQuestion('bug');
      const changed: [number, number][] = [];
      q.painted!.forEach((row, r) => [...row].forEach((p, c) => { if (p !== q.picture.rows[r][c]) changed.push([r, c]); }));
      expect(changed).toEqual([[q.bug!.r, q.bug!.c]]);
      const w = q.picture.rows[0].length;
      expect(q.bug!.c).toBeGreaterThanOrEqual(w / 2);
      expect(q.painted![q.bug!.r][q.bug!.c]).not.toBe(q.painted![q.bug!.r][w - 1 - q.bug!.c]);
    }
  });

  it('the painting questions give the right picture for the step, and the line where it should be', () => {
    for (let i = 0; i < 100; i += 1) {
      expect(SMALL).toContainEqual(mirrorQuestion('small').picture);
      expect(BIG).toContainEqual(mirrorQuestion('half').picture);
      const c = mirrorQuestion('colours');
      expect(KITS).toContainEqual(c.picture);
      expect(c.colours).toBe(true);
      const s = mirrorQuestion('sideways');
      expect(s.axis).toBe('across');
      expect(matchesAcross(s.picture.rows)).toBe(true);
    }
  });

  it('everything it says is on the list to record', () => {
    const lines = new Set(mirrorLines());
    for (const a of Object.values(ASK)) expect(lines.has(a)).toBe(true);
    for (const task of ['small', 'half', 'colours', 'which', 'bug', 'sideways'] as const) {
      for (let i = 0; i < 50; i += 1) {
        const q = mirrorQuestion(task);
        expect(lines.has(q.why), q.why).toBe(true);
        expect(lines.has(`Yes! ${q.why}`), q.why).toBe(true);
      }
    }
  });
});
