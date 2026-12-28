/** Simplest form as a step of its own (M3v) [Sean 12/28, 10:30 AM]. Everything here is worked out again apart from the game's own fractions. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { amountBars, askFor, needOf, notSame, shared, simplestOf, startOn, workedOutOf, written } from '../src/math/simplest';
import { evaluate } from '../src/math/problem';
import { generate } from '../src/math/generators';
import { SKILLS } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const divides = (k: number, n: number) => n % k === 0;
/** The simplest way to write it, by trying every bottom number from 1 up. */
function plainly(w: number, n: number, d: number): string {
  const top = w * d + n, whole = Math.floor(top / d), left = top - whole * d;
  if (!left) return String(whole);
  for (let b = 1; b <= d; b++) if (divides(d, left * b)) return `${whole ? `${whole} ` : ''}${(left * b) / d}/${b}`;
  throw new Error('no');
}
const all: string[] = [];
for (const w of [0, 1, 3]) for (let d = 2; d <= 24; d++) for (let n = 0; n <= 3 * d; n++) if (w || n) all.push(`${w ? `${w} ` : ''}${n}/${d}`);
const parts = (t: string): [number, number, number] => { const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(t)!; return [Number(m[1] ?? 0), Number(m[2]), Number(m[3])]; };

describe('simplest form', () => {
  it('knows when an answer is already as simple as it gets, and what it should be', () => {
    for (const t of all) { const best = plainly(...parts(t)); expect(simplestOf(t), t).toBe(best); expect(needOf(t) === null, t).toBe(t === best); }
    for (const t of ['3', '12', '1/2', '2 3/4']) expect(needOf(t)).toBeNull();
    expect(written('1 2/8')).toEqual({ w: 1, n: 2, d: 8 });
    expect([written('x'), written('1/0'), written('')]).toEqual([null, null, null]);
  });
  it('asks for the one thing that comes next', () => {
    expect(askFor('10/12')).toBe('10/12 is right. One more step: write it in simplest form. A number goes into both 10 and 12.');
    expect(askFor('10/8')).toBe('10/8 is right. One more step: it’s more than 1, so write it as a mixed number.');
    expect(askFor('12/4')).toBe('12/4 is right. One more step: write it as a whole number.');
    expect(askFor('1 2/8', true)).toBe('1 2/8 is closer, and still right. A number still goes into both 2 and 8.');
    expect(askFor('1 5/4')).toMatch(/5\/4 is more than 1, so take out the whole/);
  });
  it('starts the student off with true steps, and never says the answer', () => {
    for (const t of all.filter((x) => needOf(x))) {
      const says = startOn(t).join(' '), best = plainly(...parts(t)), [, n, d] = parts(t);
      if (best.includes('/')) expect(new RegExp(`(^|[^\\d/])${best.replace('/', '\\/')}([^\\d/]|$)`).test(says.replace(/1\/\d+ /g, '')), `${t}: ${says}`).toBe(false);
      if (needOf(t) === 'simplest') { const k = Number(/by (\d+)\. The pieces/.exec(says)![1]); expect(k > 1 && divides(k, n) && divides(k, d), says).toBe(true); expect(shared(n, d)).toBe(k); if (/both even/.test(says)) expect(k).toBe(2); if (/end in 0 or 5/.test(says)) expect([n % 5, d % 5]).toEqual([0, 0]); }
      expect(says).not.toMatch(/reduce|cancel|flip/i);
    }
  });
  it('works the whole step out, after two misses, with every sum true and the answer last', () => {
    for (const t of all.filter((x) => needOf(x))) {
      const says = workedOutOf(t);
      expect(checkSums(says), `${t}: ${says}`).toEqual([]);
      expect(says.endsWith(`= ${plainly(...parts(t))}.`), `${t}: ${says}`).toBe(true);
    }
    expect(workedOutOf('10/8')).toBe('10 ÷ 8 is 1, with 2 left over, so 10/8 = 1 2/8. Then 2 ÷ 2 = 1, 8 ÷ 2 = 4, so 1 2/8 = 1 1/4.');
    expect(workedOutOf('10/12')).toBe('10 ÷ 2 = 5, 12 ÷ 2 = 6, so 10/12 = 5/6.');
  });
  it('says what a try did that changed the amount, only when that’s what it did', () => {
    expect(notSame('10/12', '8/10')).toMatch(/takes 2 away from the top and the bottom/);
    expect(notSame('10/12', '5/12')).toMatch(/Only the top changed/);
    expect(notSame('10/12', '10/6')).toMatch(/Only the bottom changed/);
    expect(notSame('10/12', '3/4')).toBe('3/4 isn’t the same amount as 10/12. Divide the top and the bottom by the same number.');
    expect(notSame('10/8', '1 3/8')).toMatch(/8\/8 makes 1 whole/);
  });
  it('draws the amount itself: as many pieces shaded as the top number says', () => {
    for (const t of all.filter((x) => needOf(x))) { const pic = amountBars(t), [, n, d] = parts(t); if (!pic) continue; expect((pic.match(/#4fc1b8/g) ?? []).length, t).toBe(n); expect((pic.match(/<rect/g) ?? []).length % (d + 1), t).toBe(0); }
  });
  it('leaves the grading alone: the same amount in any form is right, and every fraction answer the game shows is in simplest form', () => {
    let seen = 0;
    for (const s of Object.keys(SKILLS) as SkillId[]) SKILLS[s].rungs.forEach((_, k) => {
      for (let seed = 1; seed <= 40; seed++) {
        const p = generate(s, k + 1, seed);
        if (p.entry !== 'fraction') continue;
        seen++;
        const [n, d] = p.answer.value!.split('/').map(Number);
        for (const t of [`${n}/${d}`, `${n * 3}/${d * 3}`]) expect(evaluate(p, { text: t }).correct, `${p.ask} ${t}`).toBe(true);
        expect(needOf(p.answer.display), `${p.ask} ${p.answer.display}`).toBeNull();
      }
    });
    expect(seen).toBeGreaterThan(800);
  });
});
