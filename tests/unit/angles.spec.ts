/* Futebol de Botão's angles: every question can be answered with the arrow
 * as it clicks round on that step, and what is said after it is true. */

import { describe, expect, it } from 'vitest';
import { clipId } from '../../src/lib/clip-id';
import {
  ANGLE_STEPS, BY, afterShot, angleLines, angleQuestion, beside90, kindOf, rightAngle, saidAfter, spokenAngle, targetsFor,
  type AngleQuestion, type AngleStep,
} from '../../src/content/angles';

const byTask = (task: string): AngleStep => ANGLE_STEPS.find((s) => s.task === task)!;
const many = (step: AngleStep, n = 400): AngleQuestion[] => Array.from({ length: n }, () => angleQuestion(step, ['none']));
const stops = (step: AngleStep): number[] => Array.from({ length: 180 / step.snap + 1 }, (_, i) => i * step.snap);

describe('the questions', () => {
  it.each(ANGLE_STEPS.map((s) => [s.name, s] as const))('%s: the arrow can stop at every angle asked for, never on the line', (_, step) => {
    for (const q of many(step)) {
      expect(q.target).toBeGreaterThan(0);
      expect(q.target).toBeLessThan(180);
      expect(stops(step)).toContain(q.target);
      expect(rightAngle(q, q.target)).toBe(true);
      expect(stops(step).some((a) => !rightAngle(q, a))).toBe(true);
      /* the arrow's start is never an answer */
      expect(rightAngle(q, 0)).toBe(false);
    }
  });

  it('on a dial, every angle asked for is on a mark', () => {
    for (const task of ['dial', 'read', 'ticks', 'wider']) {
      const step = byTask(task);
      for (const t of targetsFor(step.task)) expect(t % step.marks, `${task} ${t}`).toBe(0);
    }
    /* counting the marks: never one with its number on */
    expect(targetsFor('ticks')).not.toContain(90);
  });

  it('the first two steps begin with the right angle, and none comes straight back', () => {
    for (const task of ['kind', 'live']) expect(angleQuestion(byTask(task), []).target).toBe(90);
    for (const step of ANGLE_STEPS) {
      let recent: string[] = [];
      for (let i = 0; i < 60; i += 1) {
        const q = angleQuestion(step, recent);
        if (step.task === 'kind') expect(q.key).not.toBe(recent.at(-1));
        else expect(recent).not.toContain(q.key);
        recent = [...recent, q.key].slice(-3);
      }
    }
  });

  it('a right angle is only 90°; an acute or an obtuse one is any of its kind', () => {
    const kinds = Object.fromEntries(many(byTask('kind')).map((q) => [q.kind, q]));
    const fits = (kind: string): number[] => stops(byTask('kind')).filter((a) => rightAngle(kinds[kind], a));
    expect(fits('right')).toEqual([90]);
    expect(fits('acute')).toEqual([15, 30, 45, 60, 75]);
    expect(fits('obtuse')).toEqual([105, 120, 135, 150, 165]);
    expect([0, 180].map(kindOf)).toEqual([null, null]);
  });

  it('wider and narrower: the sum in the question is the angle', () => {
    const seen = new Set<number>();
    for (const q of many(byTask('wider'), 800)) {
      expect(q.first! + q.by!).toBe(q.target);
      expect(q.first).toBeGreaterThan(0);
      expect(q.first).toBeLessThan(180);
      expect(q.ask).toEqual([`That one went at ${q.first}°.`, `Hit yours ${Math.abs(q.by!)}° ${q.by! > 0 ? 'wider' : 'narrower'}.`]);
      seen.add(q.by!);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([...BY.map((b) => -b).reverse(), ...BY]);
  });

  it('reading an angle: four different answers, the right one and the one read from the wrong end among them', () => {
    for (const q of many(byTask('read'))) {
      expect(q.options).toHaveLength(new Set(q.options).size);
      expect(q.options!.length).toBe(4);
      expect(q.options).toContain(q.target);
      expect(q.options).toContain(180 - q.target);
      for (const o of q.options!) { expect(o).toBeGreaterThan(0); expect(o).toBeLessThan(180); }
    }
  });

  it('with no dial, close is right, and the angles asked for are further apart than that', () => {
    const step = byTask('guess');
    const q: AngleQuestion = { task: 'guess', ask: [], target: 45, near: step.near, key: '45' };
    expect([30, 35, 40, 45, 50, 55, 60].map((a) => rightAngle(q, a))).toEqual([false, true, true, true, true, true, false]);
    /* and close is the only step that is: a miss by one click elsewhere is a miss */
    for (const other of ANGLE_STEPS) if (other.task !== 'guess') expect(other.near).toBe(0);
  });
});

describe('what he is told', () => {
  it('every angle against the right angle', () => {
    expect(beside90(90)).toBe('a right angle, a square corner');
    expect(beside90(45)).toBe('half of a right angle');
    expect(beside90(60)).toBe('30° less than a right angle');
    expect(beside90(120)).toBe('30° more than a right angle');
  });

  it('a goal says what it was; a miss says his angle first, then the right one', () => {
    const q: AngleQuestion = { task: 'live', ask: [], target: 45, near: 0, key: '45' };
    expect(afterShot(q, 45)).toEqual(['This is 45°: half of a right angle.']);
    expect(afterShot(q, 70)).toEqual(['You hit it at 70°.', 'This is 45°: half of a right angle.']);
    const wider: AngleQuestion = { ...q, task: 'wider', target: 60, first: 40, by: 20 };
    expect(afterShot(wider, 60)).toEqual(['40° and 20° more is 60°.']);
    expect(afterShot({ ...wider, target: 20, by: -20 }, 50)).toEqual(['You hit it at 50°.', '40° take away 20° is 20°.']);
    const kind: AngleQuestion = { ...q, task: 'kind', kind: 'acute' };
    expect(afterShot(kind, 30)).toEqual(['That was 30°, less than 90°: an acute angle.']);
    expect(afterShot(kind, 180)).toEqual(['That is a straight line.', 'An acute angle is smaller than a right angle.']);
    /* near enough with no dial: what it really was is said too */
    expect(afterShot({ ...q, task: 'guess', near: 10 }, 50)).toEqual(['You hit it at 50°.', 'This is 45°: half of a right angle.']);
  });

  it('says what is written, but for the sum: that stays on the screen, and the voice says the answer', () => {
    const wider: AngleQuestion = { task: 'wider', ask: [], target: 60, first: 40, by: 20, near: 0, key: '60' };
    expect(saidAfter(wider, 60)).toEqual(['You hit it at 60°.']);
    expect(saidAfter(wider, 50)).toEqual(['You hit it at 50°.', 'The answer is 60°.']);
    for (const step of ANGLE_STEPS.filter((s) => s.task !== 'wider')) {
      for (const q of many(step, 50)) for (const a of [q.target, 15]) expect(saidAfter(q, a)).toEqual(afterShot(q, a));
    }
  });

  it('the list for the recordings has every line the game can say', () => {
    const lines = new Set(angleLines());
    for (const step of ANGLE_STEPS) {
      for (const q of many(step, 600)) {
        for (const line of q.ask) expect(lines, line).toContain(spokenAngle(line));
        for (const a of q.options ?? stops(step).slice(1)) {
          for (const line of saidAfter(q, a)) expect(lines, line).toContain(spokenAngle(line));
        }
      }
    }
    for (const l of lines) expect(l).not.toContain('°');
    expect(new Set([...lines].map(clipId)).size).toBe(lines.size);
  });
});
