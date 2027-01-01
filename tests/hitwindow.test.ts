import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { slotsFrom, type UnitId } from '../src/game/army';
import { GUARDS, active, aiMove, startFight, type Fight } from '../src/game/fight';
import { battleStory, hitWindow, windowSums } from '../src/game/hitmath';
import { Q } from '../src/math/rational';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums(t: string): string[] };

describe('the small windows a battle’s math comes in (M5d) [Sean 12/31, 8:24 PM]', () => {
  const armies: Record<string, number>[] = [{ drone: 6, beetle: 3 }, { squirrel: 7, badger: 3 }, { hydra: 1, drone: 4 }, { wyrm: 1, squirrel: 5 }, { hornet: 4, marauder: 2 }, { conjurer: 3, iron: 1 }];
  const fights = (): Fight[] => armies.flatMap((a, i) => (['wolf', 'golem', 'fairy', 'bandit', 'hydra', 'wyrm'] as UnitId[]).map((unit, j) => {
    let f: Fight = { ...startFight({ seed: 31 * i + j + 1, army: slotsFrom(a).slots, monster: { id: 1, kind: 'lair', unit, count: unit === 'hydra' || unit === 'wyrm' ? 2 : 6, x: 0, y: 0 }, fights: () => true }), luck: { good: 2, bad: 2 }, drums: true }, n = 0;
    while (!f.over && n < 220) { const mine = active(f)?.side === 'army'; f = aiMove(f, mine ? [2, 1, 0, -1, 3][n % 5] : 0, mine ? undefined : [GUARDS.on, GUARDS.off, undefined][n % 3]); n++; }
    return f;
  }));
  it('say two short equations at most, both true, and end on what the hit really did', () => {
    let hits = 0, over = 0, steps = 0, singles = 0;
    for (const f of fights()) for (const h of f.log) {
      const w = hitWindow(f, h), sums = windowSums(w); hits++; steps += w.steps.length; if (!w.start.length) singles++;
      expect(sums.length).toBeLessThanOrEqual(2); for (const s of sums) { expect(checkSums(s), s).toEqual([]); expect(s.length, s).toBeLessThan(34); expect(s).not.toMatch(/undefined|NaN|-/); }
      expect(Q.dec(w.steps.at(-1)?.to ?? w.total).eq(Q.dec(h.dmg)), JSON.stringify([w, h])).toBe(true);
      if (w.health.includes('>')) { over++; expect(Q.dec(h.dmg).gt(Q.dec(h.before))).toBe(true); expect(w.health).toBe(`${h.dmg} > ${h.before}`); expect(h.left).toBe(0); } else expect(w.health).toBe(`${h.before} − ${h.dmg} = ${Q.dec(h.before).sub(Q.dec(h.dmg)).toDecimal(1)}`);
      expect(w.out === '').toBe(h.ko === 0); expect(w.steps.every((x) => /^\p{Extended_Pictographic}/u.test(x.icon))).toBe(true);
    }
    expect(hits).toBeGreaterThan(300); expect(over).toBeGreaterThan(20); expect(steps).toBeGreaterThan(200); expect(singles).toBe(0);
  });
  it('leave the line under the field short, with all of it a tap away and in the record after the fight', () => {
    for (const f of fights().slice(0, 12)) for (const x of battleStory(f)) { expect(x.brief).not.toMatch(/[×=]/); expect(x.brief).toMatch(/: [\d.]+\. /); expect(x.text).toMatch(/ = /); expect(x.brief.length).toBeLessThan(110); }
  });
});
