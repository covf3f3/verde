/** No answering without the math (M4f) [Sean 12/30: "it becomes a pattern where the correct answer is almost always the next whole number"]. */
import { describe, expect, it } from 'vitest';
import { pinLine } from '../src/game/pins';
import { generate, nineOf } from '../src/math/generators';
import { Q } from '../src/math/rational';

const rounding = (rung: number, n = 500) => Array.from({ length: n }, (_, i) => { const p = generate('round', rung, 31 + i * 104729), [v, k] = p.spec.args; return { p, v: Q.dec(v), k: Number(k), ans: Q.fromJSON(p.answer.value!) }; });
describe('rounding can’t be answered by a pattern (M4f)', () => {
  it('goes up about as often as down, on every step', () => {
    for (const rung of [1, 2, 3, 4]) { const up = rounding(rung).filter((x) => x.ans.gt(x.v)).length / 500; expect(up, `step ${rung}`).toBeGreaterThan(0.4); expect(up, `step ${rung}`).toBeLessThan(0.62); }
  });
  it('on step 4, the next whole number is right less than a third of the time, and every number has a 9 in it', () => {
    const all = rounding(4), kinds = new Map<string, number>();
    expect(all.filter((x) => x.ans.eq(Q.int(x.v.floor() + 1))).length / 500).toBeLessThan(0.33);
    for (const x of all) { const k = nineOf(x.p.spec.args[0], x.k); expect(k, x.p.ask).not.toBeNull(); kinds.set(k!, (kinds.get(k!) ?? 0) + 1); }
    for (const k of ['whole', 'next', 'stays', 'beside', 'apart']) expect(kinds.get(k), k).toBeGreaterThan(35);
    expect((kinds.get('whole')! + kinds.get('next')!) / 500).toBeGreaterThan(0.3); // still plenty that change the next place
  });
  it('names the 9 itself when a student lets it decide', () => {
    const p = rounding(4).find((x) => nineOf(x.p.spec.args[0], x.k) === 'stays')!;
    expect(p.p.traps!.some((t) => t.misconception === 'own-digit' && Q.fromJSON(t.value).gt(p.v))).toBe(true);
  });
  it('never writes the answer on an end of the number line', () => {
    for (const rung of [1, 2, 3, 4]) for (const x of rounding(rung, 300)) { const l = pinLine(x.p)!; expect(x.ans.eq(l.lo) || x.ans.eq(l.hi), `${x.p.ask} on ${l.ends}`).toBe(false); expect(x.v.lt(l.lo) || x.v.gt(l.hi)).toBe(false); }
  });
});
describe('nor can the other steps', () => {
  it('has no one typed answer that is right 3 times in 10', () => {
    for (const [skill, rung] of [['fadd', 1], ['fmul', 1], ['share', 1], ['udiv', 1]] as const) {
      const same = new Map<string, number>();
      for (let i = 0; i < 400; i++) { const a = generate(skill, rung, 31 + i * 104729).answer.display; same.set(a, (same.get(a) ?? 0) + 1); }
      expect(Math.max(...same.values()) / 400, `${skill} ${rung}`).toBeLessThan(0.3);
    }
  });
});
