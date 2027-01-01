import { describe, expect, it } from 'vitest';
import { ENOUGH, blockBeats, blockCard, canBlock, newToBlocks, noteBlock } from '../src/game/block';
import { LATE, LEVELS, SOON, THINK, WINDUP, foesNote, hits, lastOf, lineBeats } from '../src/game/beat';
import { FACTS, factsProblem, newFacts, rule, type FactLine, type FactLog } from '../src/game/facts';
import { slotsFrom, UNITS } from '../src/game/army';
import { ANSWER, COVER, GUARDS, active, aiMove, alive, changeWords, comingAt, fighter, guardFrom, hitWords, startFight, timesOf, unhurt, type Fight } from '../src/game/fight';
import { hitMath } from '../src/game/hitmath';
import { Q } from '../src/math/rational';

/** The block (M5b) [Sean 12/31, 3:07 PM: "when enemy units attack you, it will do a similar rhythm thing for them with the factors of a problem"]. */
const line = (hidden: 0 | 1, run = 0, day = 1): FactLine => [hidden, run, 2, 0, 1, 0, day, 0, 0, 0, 0, 0, 0], HARD = FACTS.filter((k) => !rule(k));
const log = (n: number, over: Partial<FactLog> = {}, run = 0): FactLog => ({ ...newFacts(), by: Object.fromEntries(HARD.slice(0, n).map((k) => [k, line(1, run)])), ...over });

describe('the block', () => {
  it('waits until enough facts have had their answer hidden, and never asks for one that hasn’t', () => {
    expect(canBlock(newFacts())).toBe(false); expect(blockCard(log(ENOUGH - 1), 5)).toBeNull(); expect(blockCard(log(ENOUGH), 5)).not.toBeNull();
    const mixed: FactLog = { ...newFacts(), by: { ...Object.fromEntries(HARD.slice(0, 5).map((k) => [k, line(1)])), ...Object.fromEntries(HARD.slice(5, 12).map((k) => [k, line(0, 1)])), '1x4': line(1) } };
    for (let s = 1; s < 200; s++) { const c = blockCard(mixed, s)!; expect(HARD.slice(0, 5)).toContain(c.key); expect(c.mode).toBe('recall'); expect(new Set(c.last).size).toBe(3); expect(c.last[c.hits[2]]).toBe(c.nums[2]); }
  });
  it('lets a fact rest, and mixes the ones coming along with the ones the student has', () => {
    const l: FactLog = { ...newFacts(), last: [HARD[0], HARD[1]], by: Object.fromEntries(HARD.slice(0, 10).map((k, i) => [k, line(1, i < 5 ? 0 : 5)])) }, seen: Record<string, number> = {};
    for (let s = 1; s < 400; s++) { const k = blockCard(l, s)!.key; seen[k] = (seen[k] ?? 0) + 1; }
    expect(seen[HARD[0]]).toBeUndefined(); expect(seen[HARD[1]]).toBeUndefined();
    const coming = HARD.slice(0, 5).reduce((n, k) => n + (seen[k] ?? 0), 0) / 399; expect(coming).toBeGreaterThan(0.45); expect(coming).toBeLessThan(0.75);
  });
  it('the other side plays the numbers, and there’s a power fact’s pause to answer in, in every rhythm but the one with a close finish', () => {
    for (let level = 0; level < LEVELS.length; level++) for (let s = 1; s < 60; s++) {
      const c = blockCard(log(12), s)!, b = blockBeats({ level }, c, s), end = b.due.length - 1;
      expect(b.call).toEqual([]); expect(b.due[0]).toBe(SOON); expect(b.rhythm).not.toBe('snap'); expect(lastOf(b, end)).toBe(true); expect(b.big).toEqual([end]);
      expect(b.due[end] - b.due[end - 1]).toBeGreaterThanOrEqual(WINDUP); expect(WINDUP).toBeGreaterThan(THINK);
      expect(hits(b, end, b.hits[end])).toBe(true); expect([0, 1, 2].filter((d) => hits(b, end, d))).toHaveLength(1); expect(b.notes[end].say).toBe(String(c.nums[2]));
      expect(b.due[end] + LATE).toBeLessThan(7000); // short: it's their turn, not the student's
      expect(blockBeats({ level }, c, s, true).rhythm).toBe('three');
    }
  });
  it('shares a line with the student’s own facts, and the beat never stops: one rhythm, back and forth [Sean 12/31, 3:46 PM]', () => {
    for (let level = 0; level < LEVELS.length; level++) for (let s = 1; s < 60; s++) {
      const l = log(14), cards = [1, 2, 3].map((k) => blockCard({ ...l, last: [] }, s * 31 + k)!), b = lineBeats({ level }, [{ card: cards[0] }, { card: cards[1], theirs: true }, { card: cards[2], power: true }], s);
      const at = (i: number) => b.part.indexOf(i), notes = (i: number) => b.part.filter((p) => p === i).length; expect(new Set([0, 1, 2].map(notes)).size).toBe(1); // the same rhythm all the way
      expect(b.theirs).toEqual([false, true, false]); expect(b.call.length).toBeGreaterThan(1); expect(b.notes.map((_, k) => foesNote(b, k))).toEqual(b.part.map((p) => p === 1));
      for (const i of [1, 2]) { const u = b.rhythm === 'three' ? b.ms : Math.round(b.ms * 0.7), rest = b.due[at(i)] - b.due[at(i) - 1]; expect(rest % u, `${b.rhythm} ${b.ms}`).toBe(0); expect(rest).toBeGreaterThanOrEqual(950); expect(rest).toBeGreaterThan(LATE + 260); } // the next one starts on a beat, with time after a late block
      expect([...b.due].sort((x, y) => x - y)).toEqual(b.due); expect(b.big).toHaveLength(3);
    }
    const first = lineBeats({ level: 1 }, [{ card: blockCard(log(9), 4)!, theirs: true }, { card: blockCard(log(9), 5)! }], 7); expect([first.call, first.due[0]]).toEqual([[], SOON]); // theirs first: nobody counts it off
  });
  it('is never evidence: nothing about a fact changes but when it was last seen [the one place with a clock]', () => {
    const l = log(8, { level: 3, run: 2, recent: [1, 0, 1], beat: [5, 2, 1, 0] }), c = blockCard(l, 3)!;
    let n = l; for (const out of ['on', 'off', 'flub', 'pass', 'on'] as const) n = noteBlock(n, c, out);
    expect(n.guard).toEqual([2, 1, 1, 1]); expect([n.by, n.recent, n.beat, n.own, n.level, n.run, n.steps]).toEqual([l.by, l.recent, l.beat, l.own, l.level, l.run, l.steps]); expect(n.last.at(-1)).toBe(c.key);
    expect(newToBlocks(l)).toBe(true); expect(newToBlocks(n)).toBe(false); expect(factsProblem(JSON.parse(JSON.stringify(n)))).toBe(false); expect(factsProblem({ ...n, guard: [1, 2, 3] })).toBe(true); expect(factsProblem({ ...n, strings: -1 })).toBe(true);
  });
});

describe('what a block does in a battle', () => {
  const start = (army: Record<string, number>, unit: 'wolf' | 'bandit' | 'golem', count: number, seed: number): Fight => ({ ...startFight({ seed, army: slotsFrom(army).slots, monster: { id: 1, kind: 'lair', unit, count, x: 0, y: 0 }, fights: () => true }), luck: { good: 0, bad: 0 }, drums: true });
  /** The first moment an enemy is about to land a hit. */
  const about = (f0: Fight): Fight | null => { let f = f0; for (let k = 0; k < 80 && !f.over; k++) { if (comingAt(f)) return f; f = aiMove(f); } return null; };
  it('takes tenths off the hit, and one on the beat puts tenths on the hit back, worked out in words', () => {
    let hit = 0, back = 0;
    for (let s = 1; s < 60; s++) for (const unit of ['wolf', 'bandit', 'golem'] as const) {
      const f = about(start({ badger: 3, drone: 3 }, unit, 5, s)); if (!f) continue;
      const plain = aiMove(f).log.slice(f.log.length), on = aiMove(f, 0, GUARDS.on).log.slice(f.log.length), off = aiMove(f, 0, GUARDS.off).log.slice(f.log.length);
      expect(comingAt(f)).toEqual(plain[0]); expect(fighter(f, plain[0].on).side).toBe('army'); hit++;
      expect([on[0].block, on[0].counter, off[0].block]).toEqual([GUARDS.on.block, undefined, GUARDS.off.block]);
      expect(timesOf(plain[0]).sub(timesOf(on[0])).toDecimal(1)).toBe('0.2'); expect(timesOf(plain[0]).sub(timesOf(off[0])).toDecimal(1)).toBe('0.1');
      const next = aiMove(f, 0, GUARDS.on); expect(hitWords(next, on[0])).toMatch(/A perfect block, in step: 1 \+ 0\.1 − 0\.2 = 0\.9\./); expect(hitMath(next, on[0]).then[0].words).toMatch(/^🛡️ A perfect block/);
      const b = on.find((x) => x.kind === 'back'); if (b) { back++; expect(b.counter).toBe(GUARDS.on.counter); expect(changeWords(b)).toBe('⚔️ Riposte: 2 tenths harder'); expect(off.find((x) => x.kind === 'back')?.counter).toBe(GUARDS.off.counter); expect(plain[0].dmg > on[0].dmg || Q.dec(plain[0].dmg).gt(Q.dec(on[0].dmg))).toBe(true); }
    }
    expect(hit).toBeGreaterThan(100); expect(back).toBeGreaterThan(20);
    expect(changeWords({ luck: null, beat: 2 + ANSWER, answer: true })).toBe('⚔️ Right back, on the beat: 3 tenths harder'); // answered on the beat, after a block on the beat
    expect(changeWords({ luck: null, block: 1 })).toBe('🛡️ Blocked: a tenth off'); expect(changeWords({ luck: null, block: 2 })).toBe('🛡️ A perfect block: 2 tenths off');
    expect(timesOf({ luck: 'bad', block: 2, cover: COVER, skill: -2 }).toDecimal(1)).toBe('0.1'); expect(changeWords({ luck: 'bad', block: 2, cover: COVER, skill: -2 })).toMatch(/only a tenth gets through/); // never to nothing
  });
  it('settles the blow at the block, whatever comes of the riposte, so its equation can go up before the next fact does [Sean 12/31, 7:59 PM]', () => {
    let seen = 0;
    for (let s = 1; s < 60; s++) for (const unit of ['wolf', 'golem'] as const) for (const block of ['on', 'off'] as const) {
      const f = about(start({ badger: 3, drone: 3 }, unit, 5, s)); if (!f) continue;
      const shown = aiMove(f, 0, guardFrom(block)).log.slice(f.log.length), cut = shown.findIndex((x) => x.kind === 'back'); if (cut < 1) continue;
      for (const back of ['on', 'off', 'flub', 'pass']) { const all = aiMove(f, 0, guardFrom(block, back)).log.slice(f.log.length); expect(all.slice(0, cut)).toEqual(shown.slice(0, cut)); expect(all[cut].kind).toBe('back'); seen++; }
    }
    expect(seen).toBeGreaterThan(100);
  });
  it('is the targeted group’s alone when one blow lands on more of them: only it blocks, and only it hits back [Sean 12/31, 8:12 PM]', () => {
    let seen = 0;
    for (let s = 1; s < 400; s++) for (const unit of ['hydra', 'wyrm'] as const) {
      const f = about({ ...start({ badger: 4, drone: 4, beetle: 3, squirrel: 3 }, 'wolf', 2, s), fighters: start({ badger: 4, drone: 4, beetle: 3, squirrel: 3 }, unit as never, 2, s).fighters }); if (!f) continue;
      const next = aiMove(f, 0, guardFrom('on', 'on')), news = next.log.slice(f.log.length), also = news.filter((x) => x.kind === 'sweep' || x.kind === 'through'); if (!also.length) continue;
      seen++;
      expect(news[0].block).toBe(GUARDS.on.block); for (const x of also) { expect(x.block).toBeUndefined(); expect([x.count, x.each, x.total]).toEqual([news[0].count, news[0].each, news[0].total]); expect(x.on).not.toBe(news[0].on); }
      expect(news.slice(1, 1 + also.length)).toEqual(also); // right after it, so the screen can land them all at once
      const backs = news.filter((x) => x.kind === 'back'); expect(backs.every((x) => x.by === news[0].on && x.counter === GUARDS.on.counter)).toBe(true); expect(backs.length).toBeLessThanOrEqual(1);
    }
    expect(seen).toBeGreaterThan(15);
  });
  it('knows a battle that nobody on the student’s side was hit in', () => {
    const f = start({ badger: 3 }, 'wolf', 2, 4); expect(unhurt(f)).toBe(false); // nothing's happened
    let g: Fight = f; for (let k = 0; k < 400 && !g.over; k++) g = aiMove(g); expect(unhurt(g)).toBe(g.log.every((x) => fighter(g, x.on).side === 'foe')); expect(alive(g).length).toBeGreaterThan(0); expect(active(f)).toBeTruthy(); expect(UNITS.badger.name).toBeTruthy();
  });
});
