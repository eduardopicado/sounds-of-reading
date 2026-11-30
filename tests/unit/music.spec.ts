/* Copy the Chant: the chants, the questions with one right answer each, and
 * the judging of his taps, which forgives a little but not everything.
 *
 *   npm run test:unit */

import { describe, expect, it } from 'vitest';
import {
  BEAT_SAYS, BPM, COPY_SAYS, FAST_GAP, LOUD, MAKE_SAYS, MUSIC_STEPS, NOTES, SLOW_GAP, SOFT, chantFor, chantWords, judgeBeat, judgeCopy,
  judgeMake, musicLines, musicQuestion, onsets, type Cell, type Task,
} from '../../src/content/music';

/** a repeatable random */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const TASKS = MUSIC_STEPS.map((s) => s.task);
const BEAT = 60 / BPM;
/** when the claps of a chant come, in seconds, at the crowd's speed or another */
const clapsOf = (cells: Cell[], beat = BEAT): number[] => onsets(cells).map((b) => b * beat);

describe('the steps', () => {
  it('climb through every kind of question once', () => {
    expect(new Set(TASKS).size).toBe(TASKS.length);
    expect(TASKS[0]).toBe('loud');
    expect(TASKS.at(-1)).toBe('make');
  });
});

describe('chants', () => {
  it('say where each clap comes, a ti-ti being two in one beat and a rest none', () => {
    expect(onsets(['ta', 'titi', 'rest', 'ta'])).toEqual([0, 1, 1.5, 3]);
    expect(chantWords(['ta', 'titi', 'rest', 'ta'])).toBe('ta ti-ti sh ta');
  });

  it('are four beats, with quick gaps and long ones, a rest only inside and only by ear or reading', () => {
    for (const task of ['copy', 'ear', 'read'] as Task[]) {
      const r = seeded(7);
      for (let i = 0; i < 400; i += 1) {
        const c = chantFor(task, r);
        expect(c).toHaveLength(4);
        expect(c[0]).not.toBe('rest');
        expect(c[3]).not.toBe('rest');
        expect(c.filter((x) => x === 'rest').length).toBeLessThanOrEqual(task === 'copy' ? 0 : 1);
        expect(c).toContain('titi');
        /* quick gaps and long ones between the claps */
        const at = onsets(c);
        expect(new Set(at.slice(1).map((t, j) => t - at[j])).size, chantWords(c)).toBeGreaterThan(1);
      }
    }
  });
});

describe('questions', () => {
  it('every step makes questions with its answer among the choices', () => {
    for (const task of TASKS) {
      const r = seeded(11);
      for (let i = 0; i < 200; i += 1) {
        const q = musicQuestion(task, r);
        expect(q.task).toBe(task);
        expect(q.ask).toMatch(/[.?]$/);
        if (q.options.length) {
          expect(q.options).toContain(q.answer);
          for (const o of q.options) expect(q.labels[o], o).toBeTruthy();
        }
      }
    }
  });

  it('louder or softer: the same chant twice, and the one asked about is the loud or the soft one', () => {
    const r = seeded(3);
    for (let i = 0; i < 200; i += 1) {
      const q = musicQuestion('loud', r);
      const [a, b] = q.parts;
      expect(a.cells).toEqual(b.cells);
      expect(a.bpm).toBe(b.bpm);
      const it = q.parts[q.answer === 'first' ? 0 : 1];
      const other = q.parts[q.answer === 'first' ? 1 : 0];
      expect(it.loud).toBe(q.ask.includes('louder') ? LOUD : SOFT);
      expect(other.loud).toBe(q.ask.includes('louder') ? SOFT : LOUD);
      expect(q.why).toContain(q.answer);
    }
  });

  it('faster or slower: the same chant, only the speed differs', () => {
    const r = seeded(5);
    for (let i = 0; i < 200; i += 1) {
      const q = musicQuestion('fast', r);
      const [a, b] = q.parts;
      expect(a.cells).toEqual(b.cells);
      expect(a.loud).toBe(b.loud);
      const it = q.parts[q.answer === 'first' ? 0 : 1].bpm!;
      const other = q.parts[q.answer === 'first' ? 1 : 0].bpm!;
      expect(q.ask.includes('faster') ? it > other : it < other).toBe(true);
    }
  });

  it('higher or lower: two notes far enough apart to tell', () => {
    const r = seeded(9);
    for (let i = 0; i < 300; i += 1) {
      const q = musicQuestion('high', r);
      const [a, b] = q.parts.map((p) => p.notes![0]);
      expect(Math.abs(NOTES.indexOf(a) - NOTES.indexOf(b))).toBeGreaterThanOrEqual(2);
      const it = q.answer === 'first' ? a : b;
      const other = q.answer === 'first' ? b : a;
      expect(q.ask.includes('higher') ? it > other : it < other).toBe(true);
    }
  });

  it('a tune goes up, down or stays the same, all the way', () => {
    const r = seeded(13);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const q = musicQuestion('tune', r);
      const n = q.parts[0].notes!;
      expect(n).toHaveLength(3);
      for (const hz of n) expect(NOTES).toContain(hz);
      const way = n[0] < n[1] && n[1] < n[2] ? 'up' : n[0] > n[1] && n[1] > n[2] ? 'down' : n[0] === n[1] && n[1] === n[2] ? 'same' : 'mixed';
      expect(way).toBe(q.answer);
      seen.add(way);
    }
    expect(seen).toEqual(new Set(['up', 'down', 'same']));
  });

  it('reading: three different cards, the one played among them, the others a beat or two off', () => {
    const r = seeded(17);
    for (let i = 0; i < 300; i += 1) {
      const q = musicQuestion('read', r);
      const cards = q.options.map((k) => q.cards![k].join(' '));
      expect(new Set(cards).size).toBe(3);
      expect(q.cards![q.answer]).toEqual(q.parts[0].cells);
      for (const k of q.options) {
        if (k === q.answer) continue;
        const d = q.cards![k].filter((c, j) => c !== q.parts[0].cells![j]).length;
        expect(d).toBeGreaterThanOrEqual(1);
        expect(d).toBeLessThanOrEqual(2);
      }
    }
  });

  it('making a chant always comes with a rule to keep', () => {
    const r = seeded(19);
    const kinds = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      const q = musicQuestion('make', r);
      expect(q.rule).toBeTruthy();
      kinds.add(q.rule!.kind);
    }
    expect(kinds).toEqual(new Set(['count', 'slow', 'fast', 'speed-up']));
  });
});

describe('keeping the beat', () => {
  const beats = Array.from({ length: 8 }, (_, k) => 1 + k * 0.65);

  it('right on every drum is keeping it', () => {
    const res = judgeBeat(beats, beats);
    expect(res.ok).toBe(true);
    expect(res.hits).toBe(8);
    expect(res.why).toBe(BEAT_SAYS.ok);
  });

  it('steadily a little late, as a touch screen is, still keeps it', () => {
    const res = judgeBeat(beats, beats.map((b) => b + 0.17));
    expect(res.ok).toBe(true);
    expect(res.marks.every((m) => m.mark === 'on')).toBe(true);
  });

  it('a little wobbly either side of the drum keeps it', () => {
    const wobble = [0.05, -0.07, 0.1, -0.03, 0.08, 0, -0.09, 0.06];
    expect(judgeBeat(beats, beats.map((b, i) => b + wobble[i])).ok).toBe(true);
  });

  it('tapping in between the drums does not', () => {
    const res = judgeBeat(beats, beats.map((b) => b + 0.325));
    expect(res.ok).toBe(false);
  });

  it('stopping halfway is too few taps', () => {
    const res = judgeBeat(beats, beats.slice(0, 4));
    expect(res.ok).toBe(false);
    expect(res.why).toBe(BEAT_SAYS.few);
  });

  it('tapping twice for every drum is too many', () => {
    const res = judgeBeat(beats, beats.flatMap((b) => [b, b + 0.325]));
    expect(res.ok).toBe(false);
    expect(res.why).toBe(BEAT_SAYS.many);
  });

  it('rushing ahead of the drum says so', () => {
    /* getting earlier and earlier, as a child who rushes does */
    const res = judgeBeat(beats, beats.map((b, i) => b - 0.04 * i));
    expect(res.ok).toBe(false);
    expect(res.why).toBe(BEAT_SAYS.early);
  });

  it('taps at random do not keep the beat', () => {
    const r = seeded(23);
    let kept = 0;
    for (let i = 0; i < 200; i += 1) {
      const taps = Array.from({ length: 8 }, () => 0.8 + r() * 5).sort((a, b) => a - b);
      if (judgeBeat(beats, taps).ok) kept += 1;
    }
    expect(kept).toBeLessThan(4);
  });
});

describe('copying a chant', () => {
  const chant: Cell[] = ['ta', 'titi', 'ta', 'ta'];

  it('the same claps are a copy, at the crowd\'s speed or a little off it', () => {
    expect(judgeCopy(chant, BEAT, clapsOf(chant))).toEqual({ ok: true, why: COPY_SAYS.ok });
    expect(judgeCopy(chant, BEAT, clapsOf(chant, BEAT * 1.3)).ok).toBe(true);
    expect(judgeCopy(chant, BEAT, clapsOf(chant, BEAT * 0.8)).ok).toBe(true);
  });

  it('a copy may wobble a little', () => {
    const wobble = [0, 0.04, -0.03, 0.05, -0.02];
    expect(judgeCopy(chant, BEAT, clapsOf(chant).map((t, i) => t + wobble[i])).ok).toBe(true);
  });

  it('steady claps are not a rhythm with quick ones in it', () => {
    const steady = [0, 1, 2, 3, 4].map((k) => k * 0.55);
    expect(judgeCopy(chant, BEAT, steady)).toEqual({ ok: false, why: COPY_SAYS.rhythm });
  });

  it('every chant at every step: steady claps never pass for it', () => {
    for (const task of ['copy', 'ear'] as Task[]) {
      const r = seeded(29);
      for (let i = 0; i < 300; i += 1) {
        const c = chantFor(task, r);
        const n = onsets(c).length;
        const steady = Array.from({ length: n }, (_, k) => k * 0.5);
        expect(judgeCopy(c, BEAT, steady).ok, chantWords(c)).toBe(false);
        expect(judgeCopy(c, BEAT, clapsOf(c)).ok, chantWords(c)).toBe(true);
      }
    }
  });

  it('too few claps, far too slow, far too fast', () => {
    expect(judgeCopy(chant, BEAT, clapsOf(chant).slice(0, 3)).why).toBe(COPY_SAYS.few);
    expect(judgeCopy(chant, BEAT, clapsOf(chant, BEAT * 2.5)).why).toBe(COPY_SAYS.slow);
    expect(judgeCopy(chant, BEAT, clapsOf(chant, BEAT * 0.4)).why).toBe(COPY_SAYS.fast);
  });
});

describe('making a chant', () => {
  const even = (n: number, gap: number): number[] => Array.from({ length: n }, (_, k) => k * gap);

  it('so many claps: just the count', () => {
    expect(judgeMake({ kind: 'count', n: 5 }, [0, 0.3, 0.5, 1.2, 1.4])).toEqual({ ok: true, why: 'That was 5 claps.' });
    expect(judgeMake({ kind: 'count', n: 5 }, even(4, 0.4))).toEqual({ ok: false, why: 'That was 4 claps. The chant needed 5.' });
    expect(judgeMake({ kind: 'count', n: 3 }, [0])).toEqual({ ok: false, why: 'That was 1 clap. The chant needed 3.' });
  });

  it('slow: steady and taking their time', () => {
    expect(judgeMake({ kind: 'slow', n: 4 }, even(4, SLOW_GAP + 0.2))).toEqual({ ok: true, why: MAKE_SAYS.slow });
    expect(judgeMake({ kind: 'slow', n: 4 }, even(4, 0.3)).why).toBe(MAKE_SAYS.tooQuick);
    expect(judgeMake({ kind: 'slow', n: 4 }, [0, 0.6, 2.2, 2.8]).why).toBe(MAKE_SAYS.steady);
  });

  it('fast: steady and quick', () => {
    expect(judgeMake({ kind: 'fast', n: 5 }, even(5, FAST_GAP - 0.1))).toEqual({ ok: true, why: MAKE_SAYS.fast });
    expect(judgeMake({ kind: 'fast', n: 5 }, even(5, 0.6)).why).toBe(MAKE_SAYS.tooSlow);
  });

  it('starting slow and getting faster', () => {
    expect(judgeMake({ kind: 'speed-up' }, [0, 0.8, 1.5, 1.8, 2.0, 2.15]).ok).toBe(true);
    expect(judgeMake({ kind: 'speed-up' }, even(6, 0.4)).why).toBe(MAKE_SAYS.speedUpNot);
    expect(judgeMake({ kind: 'speed-up' }, [0, 0.2, 0.9, 1.8]).ok).toBe(false);
    expect(judgeMake({ kind: 'speed-up' }, [0, 1]).why).toBe(MAKE_SAYS.speedUpFew);
  });
});

describe('what it says', () => {
  const lines = new Set(musicLines());

  it('is every line the game can say, ready to record', () => {
    const said: string[] = [];
    for (const task of TASKS) {
      const r = seeded(31);
      for (let i = 0; i < 200; i += 1) {
        const q = musicQuestion(task, r);
        said.push(q.ask);
        if (q.why) said.push(q.why, `Yes! ${q.why}`);
      }
    }
    const beats = [0, 0.65, 1.3, 1.95, 2.6, 3.25, 3.9, 4.55];
    for (const taps of [beats, beats.slice(0, 3), beats.flatMap((b) => [b, b + 0.32]), beats.map((b, i) => b - 0.04 * i), beats.map((b, i) => b + 0.04 * i)]) {
      const res = judgeBeat(beats, taps);
      said.push(res.ok ? `Yes! ${res.why}` : res.why);
    }
    for (const why of [COPY_SAYS.few, COPY_SAYS.rhythm, COPY_SAYS.slow, COPY_SAYS.fast]) said.push(`${why} ${COPY_SAYS.again}`);
    said.push(`Yes! ${COPY_SAYS.ok}`, COPY_SAYS.then);
    for (let n = 3; n <= 6; n += 1) {
      for (let k = 1; k <= 12; k += 1) {
        for (const rule of [{ kind: 'count', n }, { kind: 'slow', n }, { kind: 'fast', n }] as const) {
          for (const gap of [0.2, 0.7]) {
            const res = judgeMake(rule, Array.from({ length: k }, (_, j) => j * gap));
            said.push(res.ok ? `Yes! ${res.why}` : res.why);
          }
        }
      }
    }
    expect(said.filter((s) => !lines.has(s))).toEqual([]);
  });

  it('every line is a sentence', () => {
    for (const l of lines) expect(l, l).toMatch(/^[A-Z].*[.!?]$/);
  });
});
