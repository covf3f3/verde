import { describe, expect, it } from 'vitest';
import { KEEPS, POINTS, TIMES, keepScore, newTally, points, rowsOf, scoreOf, tallyUp, type Tally } from '../src/game/score';
import { RANKS, TIERS, riposteBout, startBout, strikeBout, type Rank } from '../src/game/arena';
import { Q } from '../src/math/rational';
import type { Outcome } from '../src/game/facts';

/** The drum jam's score (M5b) [Sean 12/31, 3:53 PM: "a cool readout with all the math added up for all the different combos, on beats, etc."]. */
const play = (lv: Rank, how: (k: number, foe: boolean) => Outcome): { t: Tally; top: number } => {
  let b = startBout(lv), t = newTally(); const turns = [...RANKS[lv - 1].lines.join('').replace(/s/g, 'mmM')];
  turns.forEach((c, k) => { const foe = c === 'f', out = how(k, foe); b = strikeBout(b, out, foe); t = tallyUp(t, out, { block: foe, power: c === 'M', run: b.run }); if (foe && (out === 'on' || out === 'off')) { const back = how(k, false); b = riposteBout(b, back); t = tallyUp(t, back, { back: true, run: b.run }); } }); // a riposte after every block (M5d)
  return { t, top: b.top };
};
describe('the score', () => {
  it('works out every line, adds them up, and multiplies by the rank, always to a whole number', () => {
    expect(TIMES).toHaveLength(TIERS.length);
    for (const n of [POINTS.fact, Object.values(POINTS).filter((x): x is Exclude<typeof x, readonly number[]> => typeof x === 'number')].flat()) expect(n % 10).toBe(0);
    for (const lv of [1, 2, 3, 4] as Rank[]) for (let s = 0; s < 300; s++) {
      const { t } = play(lv, (k) => (['on', 'on', 'off', 'flub', 'pass'] as const)[(s * 7 + k * k * 3 + k) % (s % 2 ? 5 : 3)]);
      for (let tier = 0; tier < TIMES.length; tier++) { const x = scoreOf({ ...t, won: !!(s % 2), clean: s % 3 === 0 }, lv, tier); expect(x.rows.every((r) => r.n * r.each === r.total && r.n > 0)).toBe(true); expect(x.rows.reduce((n, r) => n + r.total, 0)).toBe(x.sum); expect(TIMES[tier].mul(Q.int(x.sum)).eq(Q.int(x.total))).toBe(true); }
    }
  });
  it('everything on the beat at level 1 is 6,525, with nothing let through and the bout won', () => {
    const { t, top } = play(1, () => 'on'); expect(t).toEqual({ right: 8, on: 8, blocks: 2, back: 2, strings: 0, power: 1, run: 8, clean: false, won: false }); expect(top).toBe(4);
    const x = scoreOf({ ...t, clean: true, won: true }, 1, top); expect([x.sum, x.total, points(x.total)]).toEqual([2610, 6525, '6,525']);
    expect(x.rows.map((r) => `${r.n} × ${r.each} = ${r.total}`).slice(0, 4)).toEqual(['8 × 100 = 800', '8 × 50 = 400', '2 × 50 = 100', '2 × 100 = 200']);
  });
  it('lists only what was earned, and a harder level can always score more', () => {
    expect(rowsOf(newTally(), 1)).toEqual([]); expect(rowsOf(tallyUp(newTally(), 'off', { run: 0 }), 1).map((r) => r.label)).toEqual(['Facts right']);
    const best = ([1, 2, 3, 4] as Rank[]).map((lv) => { const { t, top } = play(lv, () => 'on'); return scoreOf({ ...t, clean: true, won: true }, lv, top).total; }); for (let k = 1; k < 4; k++) expect(best[k]).toBeGreaterThan(best[k - 1]);
  });
  it('keeps the student’s own top three, and nobody else’s', () => {
    expect(KEEPS).toBe(3); expect([500, 900, 700, 800, 100].reduce(keepScore, [] as number[])).toEqual([900, 800, 700]); expect(keepScore([900], 0)).toEqual([900]);
  });
});
