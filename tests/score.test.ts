import { describe, expect, it } from 'vitest';
import { KEEPS, POINTS, TIMES, flashOf, keepScore, newTally, points, rowsOf, scoreOf, tallyUp, type Tally } from '../src/game/score';
import { TIERS, riposteBout, strikeBout, tierOf } from '../src/game/arena';
import { levelAt, meet, spell } from '../src/game/challengers';
import type { Outcome } from '../src/game/facts';

/** The drum jam's score (M5b) [Sean 12/31, 3:53 PM: "a cool readout with all the math added up for all the different combos, on beats, etc."]. */
const play = (n: number, how: (k: number, foe: boolean) => Outcome, from = newTally()): { t: Tally; top: number; shown: string[]; live: number } => {
  const L = levelAt(n), turns = spell(L.lines), shown: string[] = []; let b = meet(L), t = from, live = 0;
  const flash = (out: Outcome, x: Parameters<typeof flashOf>[1]) => { if (out !== 'on' && out !== 'off') return; const f = flashOf(out, x); live += f.total; shown.push(`${f.from}${f.by ? ` ${f.by}` : ''} = ${f.total}`); };
  turns.forEach((c, k) => { const foe = c === 'f', out = how(k, foe); b = strikeBout(b, out, foe); const x = { block: foe, power: c === 'M', tier: tierOf(b.heat) }; t = tallyUp(t, out, x); flash(out, x); if (foe && (out === 'on' || out === 'off')) { const back = how(k, false); b = riposteBout(b, back); const y = { back: true, tier: tierOf(b.heat) }; t = tallyUp(t, back, y); flash(back, y); } }); // a riposte after every block (M5d)
  return { t, top: b.top, shown, live };
};
describe('the score', () => {
  it('works out every line, and what each multiplier added, and it comes to what was on the stage, hit by hit', () => {
    expect(TIMES).toHaveLength(TIERS.length); expect(TIMES.every((n, k) => n === k + 1)).toBe(true); // ×2 at A, up to ×5 at SSS
    for (const n of Object.values(POINTS)) expect(n % 10).toBe(0);
    for (const lv of [1, 4, 9, 14]) for (let s = 0; s < 300; s++) {
      const { t, live } = play(lv, (k) => (['on', 'on', 'off', 'flub', 'pass'] as const)[(s * 7 + k * k * 3 + k) % (s % 2 ? 5 : 3)]), won = s % 4, clean = s % 3, x = scoreOf({ ...t, won, clean });
      expect(x.rows.every((r) => r.n * r.each === r.total && r.n > 0)).toBe(true); expect(x.rows.reduce((n, r) => n + r.total, 0)).toBe(x.sum); expect(x.sum + x.more.reduce((n, m) => n + m.n, 0)).toBe(x.total);
      expect(x.total, `${lv} ${s}`).toBe(live + won * POINTS.won + clean * POINTS.clean);
    }
  });
  it('a hit’s math is true: what it’s made of at first, and then the multiplier [Sean 1/1, 9:12 AM]', () => {
    expect(flashOf('off', { tier: 0 })).toEqual({ from: '', by: '', total: 100 }); expect(flashOf('on', { tier: 0 })).toEqual({ from: '100 + 50', by: '', total: 150 }); expect(flashOf('on', { tier: 3 })).toEqual({ from: '150', by: '× 4', total: 600 });
    expect(flashOf('on', { power: true, tier: 4 })).toEqual({ from: '300', by: '× 5', total: 1500 }); expect(flashOf('on', { back: true, tier: 1 })).toEqual({ from: '100', by: '× 2', total: 200 });
    for (const lv of [1, 6, 9, 12]) for (const line of play(lv, () => 'on').shown) { const [l, t] = line.split(' = '); if (l) expect(l.split(' + ').map((p) => p.split(' × ').map(Number).reduce((x, y) => x * y, 1)).reduce((x, y) => x + y, 0), line).toBe(Number(t)); }
  });
  it('a first challenger beaten with everything on the beat, all of it worked out', () => {
    const { t, top, shown } = play(1, () => 'on'); expect(t).toEqual({ right: 5, on: 5, blocks: 1, back: 1, strings: 0, power: 1, clean: 0, won: 0, more: [0, 200, 1100, 0, 0] });
    expect(shown).toEqual(['100 + 50 = 150', '100 + 50 = 150', '200 × 2 = 400', '100 × 3 = 300', '150 × 3 = 450', '300 × 3 = 900']);
    const x = scoreOf({ ...t, clean: 1, won: 1 }); expect(x.rows.map((r) => `${r.n} × ${r.each} = ${r.total}`).slice(0, 4)).toEqual(['5 × 100 = 500', '5 × 50 = 250', '1 × 50 = 50', '1 × 100 = 100']);
    expect([x.sum, top, x.more.map((m) => [m.times, m.n]), points(x.total)]).toEqual([1750, 2, [[2, 200], [3, 1100]], '3,050']);
  });
  it('one tally for the whole run: every level adds to it, and it only ever goes up', () => {
    let t = newTally(), was = 0; for (let n = 1; n <= 12; n++) { t = play(n, () => 'on', t).t; t = { ...t, won: t.won + 1 }; const now = scoreOf(t).total; expect(now).toBeGreaterThan(was); was = now; } expect(t.won).toBe(12);
    expect(rowsOf(newTally())).toEqual([]); expect(rowsOf(tallyUp(newTally(), 'off', { tier: 0 })).map((r) => r.label)).toEqual(['Facts right']); // only what was earned
    expect([1, 3].map((n) => rowsOf({ ...newTally(), won: n, clean: n }).map((r) => r.label))).toEqual([['Level without a hit', 'Challenger beaten'], ['Levels without a hit', 'Challengers beaten']]);
  });
  it('keeps the student’s own top three, and nobody else’s', () => {
    expect(KEEPS).toBe(3); expect([500, 900, 700, 800, 100].reduce(keepScore, [] as number[])).toEqual([900, 800, 700]); expect(keepScore([900], 0)).toEqual([900]);
  });
});
