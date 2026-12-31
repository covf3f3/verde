/** How many days a walk takes, for a hex that's too far for today (M3k). */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import type { RulerChoice } from '../src/game/data';
import { COLS, ROWS, distance, idx, packBits, reachable, type Hex } from '../src/game/island';
import { dayMoves, foundTown, islandOf, newRealm, trekTo, trekWords } from '../src/game/realm';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

describe('how long a walk takes (M3k) [Sean 12/24: "show you how many turns it would take for your ruler to get there"]', () => {
  const who: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'beloved', 'keen-eye'] };
  const all = packBits(new Set(Array.from({ length: COLS * ROWS }, (_, i) => i)));
  it('takes the fewest days on the real rules: a walker who goes that far each day gets there that day', () => {
    for (const k of [0, 1, 2]) {
      const r0 = foundTown(newRealm(who, 1766070000000 + k * 7919), who, 'Clover Hollow'), r = { ...r0, explored: all, monsters: [], movesLeft: 5 }, isl = islandOf(r), perDay = dayMoves(r, who);
      const blocked = (h: Hex) => (r.rivals ?? []).some((v) => v.towns.some((t) => t.x === h.x && t.y === h.y));
      // Work it out another way: every hex the walker could be on after each day, a day at a time.
      let on = new Map<number, number>([[idx(r.hero!), 0]]);
      const first = new Map<number, number>([[idx(r.hero!), 0]]);
      for (let day = 0; day < 4; day++) {
        const next = new Map<number, number>();
        for (const i of on.keys()) for (const j of reachable(isl, { x: i % COLS, y: Math.floor(i / COLS) }, day ? perDay : 5, blocked).keys()) next.set(j, day);
        for (const j of next.keys()) if (!first.has(j)) first.set(j, day);
        on = next;
      }
      const spots = [...first].filter(([, d]) => d > 0).filter((_, n) => n % 61 === k); // (fewer hexes within four days on the closed-off maps, M5d)
      expect(spots.length).toBeGreaterThan(5);
      for (const [i, d] of spots) {
        const t = trekTo(r, who, { x: i % COLS, y: Math.floor(i / COLS) })!;
        expect([t.days.length - 1, t.beside]).toEqual([d, false]);
        expect(t.days[0]).toBeLessThanOrEqual(5);
        for (const n of t.days.slice(1)) expect(n).toBeLessThanOrEqual(perDay);
        const words = trekWords(t, r.day, 'Your ruler').join('\n');
        expect(checkSums(words)).toEqual([]);
        expect(words).toContain(`day ${r.day + d}.`);
      }
    }
  });
  it('knows only ways the student has seen, stops beside what blocks the way, and says when a walk starts tomorrow', () => {
    const r = { ...foundTown(newRealm(who, 1766070000000), who, 'Clover Hollow'), movesLeft: 0 }, far = { x: r.hero!.x + 30, y: r.hero!.y };
    expect(trekTo(r, who, far)).toBeNull();
    const seenAll = { ...r, explored: all }, foe = seenAll.monsters.find((m) => distance(m, r.hero!) > 9)!, t = trekTo(seenAll, who, foe)!;
    expect(t.beside).toBe(true);
    expect(t.days[0]).toBe(0);
    expect(trekWords(t, 4, 'Your ruler')[0]).toMatch(/^🚶 It takes \d+ more days? to walk up to it: .*starting tomorrow\.$/);
    expect(trekWords({ today: { x: 0, y: 0 }, days: [8, 8, 5], beside: false }, 21, 'Your ruler')).toEqual(['🚶 It takes 2 more days to walk here: 8 + 8 + 5 = 21 moves.', '📅 Your ruler would get there on day 23.']);
  });
});
