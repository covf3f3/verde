import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { generate, type Problem, type SkillId } from '../src/math';
import { compareWith } from '../src/math/generators';
import { Q } from '../src/math/rational';
import { speakable } from '../src/math/words';
import { modelFor } from '../src/game/models';
import { noteTried } from '../src/game/mathmove';
import { PIN_STEPS, allClose, averageMiss, averageOf, pinAsk, pinClose, pinLine, pinLines, pinMiss, pinValue, settlePins, wholeLineAsOne, wrongOrder, type PinLine } from '../src/game/pins';
import { foundTown, goldOf, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import type { RulerChoice, TalentId } from '../src/game/data';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (talents: TalentId[] = ['wayfinder', 'sage', 'beloved']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (): Realm => foundTown(newRealm(ruler(), 1766070000000), ruler(), 'Clover Hollow');
const LINED: [SkillId, number][] = [['cmp', 5], ['round', 4], ['fest', 4]];
const each = (f: (p: Problem, l: PinLine | null) => void, n = 60) => { for (const [s, top] of LINED) for (let r = 1; r <= top; r++) for (let i = 0; i < n; i++) { const p = generate(s, r, i * 977 + r); f(p, pinLine(p)); } };
/** The pin nearest a number's real spot. */
const spot = (l: PinLine, k = 0) => Array.from({ length: PIN_STEPS + 1 }, (_, a) => a).reduce((a, b) => (pinMiss(l, k, b).lt(pinMiss(l, k, a)) ? b : a));
const line = (p: Problem) => pinLine(p)!;

describe('“Where does it live?” (M2o) [Sean 12/22: the number line]', () => {
  it('comparing, rounding and estimating get a line, and nothing else does', () => {
    let some = 0, none = 0;
    each((_, l) => { if (l) some++; else none++; });
    expect(none / (some + none)).toBeLessThan(0.02);
    for (const s of ['pv', 'p10', 'read', 'addsub', 'mulw', 'divd', 'fadd'] as SkillId[]) expect(pinLine(generate(s, 1, 5))).toBeNull();
  });

  it('labels only the ends, and never asks in words that lean on the answer', () => {
    each((p, l) => {
      if (!l) return;
      expect(pinAsk(l)).not.toMatch(/greater|less|round|more|halfway/);
      expect(speakable(pinAsk(l))).not.toMatch(/\d/);
      if (p.skill !== 'round') return;
      const { lo, hi } = p.model.data as { lo: string; hi: string };
      expect([l.ends[0], l.ends[1]], p.ask).not.toEqual([Q.dec(lo).toDecimal(), Q.dec(hi).toDecimal()]); // the two numbers to choose between
    });
    const l = line(generate('round', 2, 978));
    expect(l.hi.sub(l.lo).eq(Q.int(1))).toBe(true); // nearest tenth: a line one whole long
  });

  it('knows how far off a pin is, exactly, and counts a tenth of the line as close', () => {
    const l = line(compareWith('4.13', '4.3', 'greater', 3, 1));
    expect([l.ends, l.targets.map((t) => t.label)]).toEqual([['4', '5'], ['4.13', '4.3']]);
    expect(pinValue(l, 23).toDecimal()).toBe('4.23');
    expect(pinMiss(l, 0, 23).toJSON()).toBe('1/10');
    expect([pinClose(l, 0, 23), pinClose(l, 0, 24), pinClose(l, 0, 3), pinClose(l, 0, 2)]).toEqual([true, false, true, false]);
    expect([allClose(l, [13, 30]), allClose(l, [13, 45])]).toEqual([true, false]);
  });

  it('works out the distance on screen, and every sum it writes is true', () => {
    const l = line(compareWith('4.13', '4.3', 'greater', 3, 1));
    expect(pinLines(l, [20, 26])).toEqual(['Farther right is greater: 4.3 is to the right of 4.13.', 'Your pin for 4.13 was at 4.2: 4.2 − 4.13 = 0.07 away.', 'Your pin for 4.3 was at 4.26: 4.3 − 4.26 = 0.04 away.']);
    expect(pinLines(l, [13, 30]).at(-1)).toBe('Both pins were right on their spots.');
    let i = 0;
    each((_, x) => { if (!x) return; i += 7; const said = pinLines(x, x.targets.map((_t, k) => (i * (k + 3)) % 101)).join(' '); expect(checkSums(said), said).toEqual([]); expect(speakable(said)).not.toMatch(/\d/); expect(said).not.toMatch(/−\d|-\d/); });
  });

  it('a pin finer than the problem’s own numbers gets words, not a longer decimal', () => {
    const l = line(compareWith('6.9', '6.91', 'greater', 4, 1)); // a line from 6.9 to 7, so pins fall on thousandths
    expect(l.ends).toEqual(['6.9', '7']);
    expect(pinLines(l, [9, 15]).slice(1)).toEqual(['Your pin for 6.9 was close.', 'Your pin for 6.91 was close.']);
  });

  it('two numbers in the wrong order earn nothing, even when both are close', () => {
    const l = line(compareWith('6.9', '6.91', 'greater', 4, 1)), r = founded();
    expect([allClose(l, [9, 0]), wrongOrder(l, [9, 0]), wrongOrder(l, [0, 9]), wrongOrder(l, [5, 5])]).toEqual([true, true, false, true]);
    const x = settlePins(r, ruler(), l, [9, 0]);
    expect(goldOf(x.realm).eq(goldOf(r))).toBe(true);
    expect(x.line).toBe('Land both pins in the green, in the right order, for a silver.');
    const same = line(compareWith2('0.5', '0.50'));
    expect([wrongOrder(same, [50, 53]), wrongOrder(same, [50, 60])]).toEqual([false, true]);
  });

  it('sees a sum placed as if the whole 0-to-2 line were 1 (Illustrative Mathematics, KY.3.NF.2)', () => {
    const p = Array.from({ length: 400 }, (_, i) => generate('fest', 2, i * 31 + 7)).find((x) => { const v = line(x).targets[0].v; return v.lt(Q.int(1)) && v.gt(Q.of(1, 2)); })!, l = line(p), v = l.targets[0].v;
    const whole = Math.round((100 * v.n) / v.d); // as if the line ended at 1
    expect(wholeLineAsOne(l, [whole])).toBe(true);
    expect(pinLines(l, [whole]).at(-1)).toBe('This line goes to 2, so 1 is in the middle.');
    expect(wholeLineAsOne(l, [spot(l)])).toBe(false);
  });

  it('pays a silver for close pins, two with Keen Eye, and shows the sum', () => {
    const l = line(generate('round', 2, 978)), r = founded(), at = spot(l) + (spot(l) > 50 ? -5 : 5); // close, and not a bull's-eye (trail.test.ts)
    const one = settlePins(r, ruler(), l, [at]), eye = settlePins(r, ruler(['keen-eye', 'sage', 'beloved']), l, [at]), off = settlePins(r, ruler(), l, [at > 50 ? 0 : 100]);
    expect(goldOf(one.realm).sub(goldOf(r)).toDecimal()).toBe('0.1');
    expect(goldOf(eye.realm).sub(goldOf(r)).toDecimal()).toBe('0.2');
    expect(goldOf(off.realm).eq(goldOf(r))).toBe(true);
    expect(eye.line).toContain('Keen Eye doubles it: 2 × 0.1 = 0.2.');
    for (const x of [one, eye]) expect(checkSums(x.line)).toEqual([]);
    expect(off.line).toBe('Land your pin in the green for a silver.');
  });

  it('counts every pin: the first ten, the latest ten, by skill, and comparisons in the wrong order', () => {
    let r = founded();
    const l = line(generate('round', 2, 978)), two = line(compareWith('4.13', '4.3', 'greater', 3, 1)), at = spot(l);
    for (let k = 0; k < 12; k++) r = settlePins({ ...r, day: k + 1 }, ruler(), l, [at > 50 ? at - 20 + k : at + 20 - k]).realm;
    r = settlePins(r, ruler(), two, [40, 30]).realm;
    const c = r.pins!;
    expect([c.day, c.n, c.early.length, c.late.length, c.recent.length, c.order]).toEqual([1, 14, 10, 10, 10, [1, 1]]);
    expect([c.by.round![0], c.by.cmp![0]]).toEqual([12, 2]);
    expect(c.early[0]).toBeGreaterThan(c.late[0]);
    expect(c.recent.at(-1)).toMatchObject({ s: 'cmp', t: '4.3', lo: '4', hi: '5', at: 30, miss: 0 });
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect([averageOf([100, 50]), averageMiss(251, 2), averageMiss(0, 0)]).toEqual(['7.5', '12.6', '—']);
  });

  it('saves from before the number line open as they are, and a changed save code is refused', () => {
    const r = founded(), old = JSON.parse(JSON.stringify(r)) as Realm;
    expect(old.pins).toBeUndefined();
    expect(realmProblem(old)).toBeNull();
    const now = settlePins(upgradeRealm(old), ruler(), line(generate('fest', 1, 3)), [50]).realm;
    expect(now.pins!.n).toBe(1);
    const left = noteTried(now, 'a', { misses: 1, helped: false, pins: [50], shown: true });
    expect(realmProblem(JSON.parse(JSON.stringify(left)))).toBeNull();
    const break1 = (f: (x: Realm) => void) => { const x = JSON.parse(JSON.stringify(left)) as Realm; f(x); return realmProblem(x); };
    expect(break1((x) => { x.pins!.early = [2000]; })).toBe('tally');
    expect(break1((x) => { x.pins!.recent[0].t = '<b>'; })).toBe('tally');
    expect(break1((x) => { x.tried!.cards.a.pins = [101]; })).toBe('tally');
    expect(break1((x) => { (x.teacher as { noPins: unknown }).noPins = 'yes'; })).toBe('teacher');
  });
});

/** Equal numbers written differently: compareWith wants two different strings, which these are. */
const compareWith2 = (a: string, b: string) => compareWith(a, b, 'greater', 4, 1);

describe('💡 pictures never mark the answer (M2o)', () => {
  it('a sum to estimate shows its parts, not the sum; one fraction shows its equal parts to count', () => {
    for (let i = 0; i < 80; i++) {
      const three = generate('fest', 3, i * 977 + 3), sum = Q.parse(three.spec.args[0])!.add(Q.parse(three.spec.args[1])!);
      const dots = (svg: string) => (svg.match(/<circle/g) ?? []).length;
      expect(dots(modelFor(three, true)!.svg)).toBe(2); // the two parts
      expect(dots(modelFor(three)!.svg)).toBe(1); // worked out: the sum
      const tops = (svg: string) => [...svg.matchAll(/mlabel red">(\d+)</g)].map((m) => m[1]);
      if (sum.d > 12) expect(tops(modelFor(three, true)!.svg)).not.toContain(String(sum.d));
      const one = generate('fest', 1, i * 977 + 1), m = modelFor(one, true)!;
      expect(dots(m.svg)).toBe(0);
      expect(m.caption).toContain(`Count ${one.spec.args[0].split('/')[0]} part`);
    }
  });
});
