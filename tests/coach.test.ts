/** The cricket teaches the drums, and a block goes into a riposte (M5d) [Sean 12/31, 6:32 PM]. */
import { describe, expect, it } from 'vitest';
import { SHOWS, WAITS, coachFor, noteTaught } from '../src/game/coach';
import { FACTS, factsProblem, newFacts, type FactLog } from '../src/game/facts';
import { backCard, blockBeats, blockCard, noteBack, noteBlock } from '../src/game/block';
import { ANSWER, LATE, LEVELS, RIPOSTE, backNote, foesNote, firstOf, hits, judge, lastOf, lineBeats } from '../src/game/beat';
import { lineUp } from '../src/game/lineup';
import { levelAt } from '../src/game/challengers';
import { GUARDS, guardFrom } from '../src/game/fight';

const met = (n: number, over: Partial<FactLog> = {}): FactLog => ({ ...newFacts(), by: Object.fromEntries(FACTS.filter((k) => !/^[01]x/.test(k)).slice(0, n).map((k, i) => [k, [1, 5, 2, 0, 5, 0, i, i % 2, 0, 0, 0, 1, 0]])) as FactLog['by'], ...over });

describe('the cricket’s lessons', () => {
  it('shows a student’s first three facts at the ring, then only a rhythm that’s new', () => {
    let l = newFacts(); const said: string[] = [];
    for (let k = 0; k < SHOWS; k++) { const c = coachFor(l, { own: false, level: 0 }); expect(c.show, `play ${k}`).toBe(true); said.push(c.listen!, c.yours!); l = noteTaught(l, { shown: true, waited: false, level: 0 }); }
    expect(said[0]).toMatch(/^Watch me first!/); expect(said[1]).toMatch(/^Your turn!/); expect(new Set(said).size).toBeGreaterThan(2);
    expect(coachFor(l, { own: false, level: 0 })).toMatchObject({ show: false }); expect(coachFor(l, { own: false, level: 0 }).listen).toBeUndefined();
    const up = coachFor(l, { own: false, level: 1 }); expect(up.show).toBe(true); expect(up.listen).toMatch(/New rhythm/);
    expect(coachFor(noteTaught(l, { shown: true, waited: false, level: 1 }), { own: false, level: 1 }).show).toBe(false);
    expect(coachFor(l, { own: false, level: 6, string: true }).show).toBe(false); // a string is three rhythms at once: each was shown on its own
  });
  it('says that a note waits, and a right answer still lands, the first times one really is waiting', () => {
    let l = newFacts(); for (let k = 0; k < WAITS; k++) { expect(coachFor(l, { own: false, level: 0 }).waits).toMatch(/It waits for you!.*still lands/); l = noteTaught(l, { shown: false, waited: true, level: 0 }); }
    expect(coachFor(l, { own: false, level: 0 }).waits).toBeUndefined();
  });
  it('walks a student through their first block and first riposte, and never again', () => {
    const l = met(8), first = coachFor(l, { own: false, level: 0, foes: true }); expect(first.show).toBe(false); expect([first.theirs, first.block, first.back].every(Boolean)).toBe(true);
    const c = blockCard(l, 3)!, later = noteBack(noteBlock(l, c, 'on'), c, 'on'), next = coachFor(later, { own: false, level: 0, foes: true }); expect([next.theirs, next.block, next.back]).toEqual([undefined, undefined, undefined]);
  });
  it('never speaks of combo strings on a fact by itself: the last rhythm is the one before it, with strings (M5e)', () => {
    const taught = (hard: number) => ({ ...newFacts(), taught: [9, 9, hard] as [number, number, number] });
    expect(LEVELS[6]).toMatchObject({ ms: LEVELS[5].ms, strings: true }); expect(coachFor(taught(3), { own: false, level: 6 })).toMatchObject({ show: true, listen: LEVELS[5].says }); expect(coachFor(taught(5), { own: false, level: 6 }).show).toBe(false); expect(coachFor(taught(3), { own: false, level: 6, string: true }).show).toBe(false);
  });
  it('has nothing to show at a pace the teacher set, because there’s no beat, and says what to do once', () => {
    const c = coachFor(newFacts(), { own: true, level: 0 }); expect(c.show).toBe(false); expect(c.yours).toMatch(/in order/); expect(coachFor(noteTaught(newFacts(), { shown: true, waited: false, level: 0 }), { own: true, level: 0 }).yours).toBeUndefined();
  });
  it('never says more than 20 words, and never puts a student down', () => {
    for (const l of [newFacts(), met(8), met(8, { taught: [3, 4, 0] })]) for (const own of [true, false]) for (let level = 0; level < 7; level++) for (const foes of [true, false]) for (const t of Object.values(coachFor(l, { own, level, foes })).filter((x): x is string => typeof x === 'string')) { expect(t.split(/\s+/).length, t).toBeLessThanOrEqual(20); expect(t).not.toMatch(/wrong|slow|easy|perfect|excellent|amazing/i); }
  });
  it('is kept in the save, and a broken one is turned away', () => {
    const l = noteTaught(met(6), { shown: true, waited: true, level: 2 }); expect(l.taught).toEqual([1, 1, 2]); expect(factsProblem(JSON.parse(JSON.stringify(l)))).toBe(false);
    expect(factsProblem({ ...l, taught: [1, 2] })).toBe(true); expect(factsProblem({ ...l, back: [1, 2, 3] })).toBe(false); expect(factsProblem({ ...l, back: [1, -2, 3] })).toBe(true);
    expect(noteTaught(l, { shown: false, waited: false, level: 6 })).toBe(l);
  });
});

describe('the riposte [Sean: "the product of a different equation… hiding processing time for the player within the game mechanic"]', () => {
  it('is a different fact, one whose answer they’ve had hidden, with three answers to pick from', () => {
    for (let s = 1; s < 300; s++) {
      const l = met(4 + (s % 9)), c = blockCard(l, s)!, b = backCard(l, s * 31, [c.key])!; expect(b.key).not.toBe(c.key); expect(l.by[b.key][0]).toBe(1); expect(b.mode).toBe('recall'); expect(new Set(b.last).size).toBe(3); expect(b.last).toContain(b.nums[2]);
    }
    expect(backCard(met(4), 1, Object.keys(met(4).by))).toBeNull();
  });
  it('comes after the block on the same line, one note long, with time to think before it', () => {
    for (let s = 1; s < 200; s++) for (const level of [0, 1, 2, 3, 4, 5, 6]) {
      const l = met(9), c = blockCard(l, s)!, r = backCard(l, s, [c.key])!, b = blockBeats({ level }, c, s, false, r), end = b.due.length - 1;
      expect([b.back, b.theirs]).toEqual([[false, true], [true, false]]); expect(backNote(b, end)).toBe(true); expect(backNote(b, end - 1)).toBe(false); expect(foesNote(b, end)).toBe(false); expect([firstOf(b, end), lastOf(b, end)]).toEqual([true, true]);
      expect(b.due[end] - b.due[end - 1]).toBeGreaterThanOrEqual(RIPOSTE); expect(b.due[end] - b.due[end - 1]).toBeGreaterThan(LATE + 1200); expect(b.big).toEqual([end - 1, end]);
      expect(b.shows[end].filter((x) => x === String(r.nums[2]))).toHaveLength(1); expect(hits(b, end, b.hits[end])).toBe(true); expect(b.notes[end].say).toBe(String(r.nums[2]));
      const taps = b.due.map((at, k) => ({ drum: b.hits[k], at })); expect(judge(b, taps, 0, false, 1).out).toBe('on'); expect(judge(b, taps.map((t, k) => (k === end ? { ...t, at: t.at + ANSWER + 40 } : t)), 0, false, 1).out).toBe('off'); expect(judge(b, taps.map((t, k) => (k === end ? { ...t, drum: (t.drum + 1) % 3 } : t)), 0, false, 1).out).toBe('flub');
    }
  });
  it('follows every block in the arena, and none in a song, and what comes after it starts on the beat', () => {
    for (let s = 1; s < 60; s++) for (const L of [1, 3, 6, 8, 9, 10, 13, 16, 18, 20].map((n) => levelAt(n))) for (const letters of L.lines) {
      const { line, mixed } = lineUp(met(12), letters, s * 7919, false, true); line.forEach((x, i) => { if (x.theirs) { expect(line[i + 1].back).toBe(true); expect(line[i + 1].card.key).not.toBe(x.card.key); } if (x.back) expect(line[i - 1].theirs).toBe(true); });
      const b = lineBeats({ level: L.beat }, line, s, { mixed }); expect([...b.due].sort((p, q) => p - q)).toEqual(b.due); expect(b.big).toHaveLength(line.length); expect(b.part.at(-1)).toBe(line.length - 1);
      expect(lineUp(met(12), letters, s * 7919, false).line.some((x) => x.back)).toBe(false);
    }
  });
  it('pays for itself: the block takes off the hit, the riposte adds to the hit back, and a wrong one costs nothing', () => {
    expect(guardFrom('on', 'on')).toEqual({ block: GUARDS.on.block, counter: GUARDS.on.counter }); expect(guardFrom('off', 'on')).toEqual({ block: 1, counter: 2 }); expect(guardFrom('on', 'off')).toEqual({ block: 2, counter: 1 }); for (const x of ['flub', 'pass', undefined]) expect(guardFrom('on', x).counter).toBe(0);
  });
  it('is never evidence, like the block, until Sean says so', () => {
    const l = met(8, { level: 3, run: 2, recent: [1, 0, 1], beat: [5, 2, 1, 0] }), c = backCard(l, 3, [])!; let n = l; for (const out of ['on', 'off', 'flub', 'pass', 'on'] as const) n = noteBack(n, c, out);
    expect(n.back).toEqual([2, 1, 1]); expect([n.by, n.recent, n.beat, n.own, n.level, n.run, n.steps, n.guard]).toEqual([l.by, l.recent, l.beat, l.own, l.level, l.run, l.steps, l.guard]);
  });
});
