import { describe, expect, it } from 'vitest';
import { KEEPS, POINTS, TIMES, keepScore, newTally, points, rowsOf, scoreOf, tallyUp, type Tally } from '../src/game/score';
import { TIERS, riposteBout, strikeBout } from '../src/game/arena';
import { levelAt, meet, spell } from '../src/game/challengers';
import { Q } from '../src/math/rational';
import type { Outcome } from '../src/game/facts';

/** The drum jam's score (M5b) [Sean 12/31, 3:53 PM: "a cool readout with all the math added up for all the different combos, on beats, etc."]. */
const play = (n: number, how: (k: number, foe: boolean) => Outcome, from = newTally()): { t: Tally; top: number } => {
  const L = levelAt(n), turns = spell(L.lines); let b = meet(L), t = from;
  turns.forEach((c, k) => { const foe = c === 'f', out = how(k, foe); b = strikeBout(b, out, foe); t = tallyUp(t, out, { block: foe, power: c === 'M', run: b.run }); if (foe && (out === 'on' || out === 'off')) { const back = how(k, false); b = riposteBout(b, back); t = tallyUp(t, back, { back: true, run: b.run }); } }); // a riposte after every block (M5d)
  return { t, top: b.top };
};
describe('the score', () => {
  it('works out every line, adds them up, and multiplies by the rank, always to a whole number', () => {
    expect(TIMES).toHaveLength(TIERS.length);
    for (const n of Object.values(POINTS)) expect(n % 10).toBe(0);
    for (const lv of [1, 4, 9, 14]) for (let s = 0; s < 300; s++) {
      const { t } = play(lv, (k) => (['on', 'on', 'off', 'flub', 'pass'] as const)[(s * 7 + k * k * 3 + k) % (s % 2 ? 5 : 3)]);
      for (let tier = 0; tier < TIMES.length; tier++) { const x = scoreOf({ ...t, won: s % 4, clean: s % 3 }, tier); expect(x.rows.every((r) => r.n * r.each === r.total && r.n > 0)).toBe(true); expect(x.rows.reduce((n, r) => n + r.total, 0)).toBe(x.sum); expect(TIMES[tier].mul(Q.int(x.sum)).eq(Q.int(x.total))).toBe(true); }
    }
  });
  it('a first challenger beaten with everything on the beat is 1,850 before the rank', () => {
    const { t, top } = play(1, () => 'on'); expect(t).toEqual({ right: 5, on: 5, blocks: 1, back: 1, strings: 0, power: 1, run: 5, clean: 0, won: 0 });
    const x = scoreOf({ ...t, clean: 1, won: 1 }, top); expect(x.rows.map((r) => `${r.n} × ${r.each} = ${r.total}`).slice(0, 4)).toEqual(['5 × 100 = 500', '5 × 50 = 250', '1 × 50 = 50', '1 × 100 = 100']);
    expect([x.sum, top, points(x.total)]).toEqual([1850, 2, '2,775']);
  });
  it('one tally for the whole run: every level adds to it, and it only ever goes up', () => {
    let t = newTally(), was = 0; for (let n = 1; n <= 12; n++) { t = play(n, () => 'on', t).t; t = { ...t, won: t.won + 1 }; const now = scoreOf(t, 4).total; expect(now).toBeGreaterThan(was); was = now; } expect(t.won).toBe(12);
    expect(rowsOf(newTally())).toEqual([]); expect(rowsOf(tallyUp(newTally(), 'off', { run: 0 })).map((r) => r.label)).toEqual(['Facts right']); // only what was earned
    expect([1, 3].map((n) => rowsOf({ ...newTally(), won: n, clean: n }).map((r) => r.label))).toEqual([['Level without a hit', 'Challenger beaten'], ['Levels without a hit', 'Challengers beaten']]);
  });
  it('keeps the student’s own top three, and nobody else’s', () => {
    expect(KEEPS).toBe(3); expect([500, 900, 700, 800, 100].reduce(keepScore, [] as number[])).toEqual([900, 800, 700]); expect(keepScore([900], 0)).toEqual([900]);
  });
});
