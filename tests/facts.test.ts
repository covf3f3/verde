import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { ECHOES, FACTS, FACT_GROUPS, FACT_STEPS, TABLE, factState, rule, squares, choices, factCard, factHelp, factsGot, markSteps, stepFacts, factText, factsProblem, helper, quick, struggling, steadyBoth, shares, keyOf, newFacts, recordFact, steady, type FactLog, type Outcome } from '../src/game/facts';
import { LEVELS, RHYTHMS, TENTHS, THINK, WINDOW, beatsFor, judge, settleTempo } from '../src/game/beat';
import { rng } from '../src/math/rng';
import { STEPS } from '../src/game/steps';
import { collectGift, collectKeepsake, giftsWaiting, keepsakeWaiting } from '../src/game/rewards';
import { award } from '../src/game/trophies';
import { foundTown, newRealm, realmProblem } from '../src/game/realm';
import { ruler } from '../tools/launcher/fake_google';

/** Math facts and the rhythm they're played in (M5) [Sean 12/30, 10:28 PM]. */
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
/** Play n facts, answering with `how`. */
function play(n: number, how: (c: ReturnType<typeof factCard>, k: number) => { out: Outcome; at?: number }, log: FactLog = newFacts()) {
  const cards = []; for (let k = 0; k < n; k++) { const c = factCard(log, 7919 * k + 13); cards.push(c); const r = how(c, k); log = recordFact(log, c, r.out, { at: r.at, day: 1 + Math.floor(k / 10) }); } return { log, cards };
}

describe('the facts', () => {
  it('are all of them from 0 × 0 to 10 × 10, each once, the helpers first [Sean 12/31]', () => {
    const all = []; for (let a = 0; a <= 10; a++) for (let b = a; b <= 10; b++) all.push(`${a}x${b}`);
    expect([...FACTS].sort()).toEqual(all.sort()); expect(new Set(FACTS).size).toBe(66);
    expect(FACT_GROUPS.map((g) => [g.name, g.keys.length])).toEqual([['2s', 9], ['5s and 10s', 15], ['0s and 1s', 21], ['3s and 4s', 9], ['9s', 6], ['6s, 7s and 8s', 6]]);
    expect(TABLE).toBe(121); expect(FACTS.reduce((n, k) => n + squares(k), 0)).toBe(121); expect(FACTS.at(-1)).toBe('8x8');
  });
  it('a fact with a 0 or a 1 is a rule: hidden from the start, and one right is enough; nothing is ever divided by 0', () => {
    const { cards, log } = play(700, () => ({ out: 'on' }));
    for (const k of FACTS.filter(rule)) { const mine = cards.filter((c) => c.key === k); expect(mine[0]?.mode, k).toBe('recall'); expect(steady(log.by[k]), k).toBe(true); }
    for (const c of cards.filter((c) => c.op === '÷')) expect(c.a, JSON.stringify(c)).toBeGreaterThan(0);
    expect(cards.some((c) => c.op === '÷' && c.product === 0)).toBe(true); // 0 ÷ 7 = 0 is fine
    let one = recordFact(newFacts(), { ...factCard(newFacts(), 1), key: '0x0', a: 0, b: 0, product: 0, op: '×', mode: 'recall', nums: [0, 0, 0] }, 'on', { day: 1 });
    expect(factState(one, '0x0')).toBe('both'); // no partner to wait for
    one = recordFact(newFacts(), { ...factCard(newFacts(), 1), key: '0x7', a: 0, b: 7, product: 0, op: '×', mode: 'recall', nums: [0, 7, 0] }, 'flub', { at: 2, day: 1 });
    expect(factState(one, '0x7')).toBe('echo'); // a miss brings the whole fact, like any other
  });
  it('each card is right: the drums hold what its beats need, three different numbers each', () => {
    for (const c of play(1200, (_c, k) => ({ out: k % 7 ? 'on' : 'flub', at: 2 })).cards) {
      expect(c.product).toBe(c.a * c.b); expect(checkSums(factText(c)), factText(c)).toEqual([]); expect(c.key).toBe(keyOf(c.a, c.b));
      expect(new Set(c.first).size, JSON.stringify(c)).toBe(3); expect(new Set(c.last).size, JSON.stringify(c)).toBe(3);
      expect([c.first[c.hits[0]], c.first[c.hits[1]], c.last[c.hits[2]]]).toEqual(c.nums); expect(c.nums).toEqual(c.op === '×' ? [c.a, c.b, c.product] : [c.product, c.a, c.b]);
      expect([...c.first, ...c.last].every((n) => Number.isInteger(n) && n >= 0), JSON.stringify(c)).toBe(true);
      if (!rule(c.key)) expect([...c.first, ...c.last], JSON.stringify(c)).not.toContain(0);
      if (c.mode === 'recall' && !c.nums.slice(0, 2).includes(c.nums[2])) expect(c.first, JSON.stringify(c)).not.toContain(c.nums[2]); // the answer isn't on a drum before it's asked for
      if (c.mode === 'echo') expect(c.last).toEqual(c.first);
    }
  });
  it('no shortcut finds a hidden product: not the biggest, the smallest, the middle, or a favorite drum', () => {
    const recalls = Array.from({ length: 9 }, (_, s) => play(400, () => ({ out: 'on' }), { ...newFacts(), last: [FACTS[s]] }).cards).flat().filter((c) => c.mode === 'recall'), n = recalls.length;
    const sorted = (c: (typeof recalls)[0]) => [...c.last].sort((a, b) => a - b);
    expect(n).toBeGreaterThan(2000);
    for (const op of ['×', '÷'] as const) {
      const mine = recalls.filter((c) => c.op === op), share = (ok: (c: (typeof recalls)[0]) => boolean) => mine.filter(ok).length / mine.length;
      expect(mine.length, op).toBeGreaterThan(400);
      for (const k of [0, 1, 2]) { expect(share((c) => sorted(c)[k] === c.nums[2]), `${op} place ${k}`).toBeLessThan(0.44); expect(share((c) => c.hits[2] === k), `${op} drum ${k}`).toBeLessThan(0.42); }
    }
    const share = (ok: (c: (typeof recalls)[0]) => boolean) => recalls.filter((c) => c.op === '×').filter(ok).length / recalls.filter((c) => c.op === '×').length;
    expect(share((c) => c.last.filter((x) => x % 5 === 0).length === 1 && c.last.find((x) => x % 5 === 0) === c.product)).toBeLessThan(0.12);
  });
  it('the wrong products are neighbors in the table, the mistake real students make', () => {
    for (const k of FACTS.filter((x) => !rule(x))) { const [a, b] = k.split('x').map(Number); for (let s = 0; s < 20; s++) for (const x of choices(a, b, rng(s))) if (x !== a * b) expect([0, 1, 2].some((d) => [a, b].some((n, i) => Math.abs(x - a * b) === d * [b, a][i]) || Math.abs(x - a * b) === Math.abs(b - a) + 1 || Math.abs(x - a * b) === Math.abs(a - b - 1) || Math.abs(x - a * b) === Math.abs(b - a - 1)), `${k}: ${x}`).toBe(true); }
  });
});

describe('learning them', () => {
  it('a new fact is an echo until it’s played back twice, then its product is hidden; a miss brings the whole fact back once', () => {
    let log = newFacts(); const c = { ...factCard(log, 1) };
    for (let k = 0; k < ECHOES; k++) { expect(log.by[c.key]?.[0] ?? 0).toBe(0); log = recordFact(log, { ...c, mode: 'echo' }, k ? 'off' : 'on', { day: 1 }); }
    expect(log.by[c.key].slice(0, 2)).toEqual([1, 0]);
    log = recordFact(log, { ...c, mode: 'recall' }, 'on', { day: 1 });
    log = recordFact(log, { ...c, mode: 'recall' }, 'flub', { at: 2, day: 2 });
    expect(log.by[c.key].slice(0, 2)).toEqual([0, 1]);
    log = recordFact(log, { ...c, mode: 'echo' }, 'on', { day: 2 });
    expect(log.by[c.key].slice(0, 2)).toEqual([1, 0]);
    expect(log.by[c.key].slice(2)).toEqual([3, 0, 1, 1, 2, 0, 0, 0, 0, 0, 0]);
  });
  it('once it comes back right away, its division partner comes in: whole once, then hidden, and a miss brings it back whole (KY.3.OA.6, 7)', () => {
    let log: FactLog = { ...newFacts(), by: { '3x9': [1, 3, 2, 0, 3, 0, 1, 0, 0, 0, 0, 1, 0], ...Object.fromEntries(['2x2', '2x3', '2x4'].map((k) => [k, [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]])) } };
    const div = (l: FactLog) => { for (let s = 1; s < 400; s++) { const c = factCard({ ...l, last: [] }, s); if (c.key === '3x9' && c.op === '÷') return c; } throw new Error('no division partner'); };
    expect(div(log).mode).toBe('echo');
    log = recordFact(log, div(log), 'on', { day: 2 }); expect(log.by['3x9'].slice(7, 11)).toEqual([1, 0, 0, 0]);
    const c = div(log); expect(c.mode).toBe('recall'); expect(factHelp(c)).toBe(`${c.a} × ${c.b} = 27, so 27 ÷ ${c.a} = ${c.b}.`);
    log = recordFact(log, c, 'flub', { at: 2, day: 2 }); expect(log.by['3x9'].slice(7, 11)).toEqual([0, 0, 0, 1]); expect(steady(log.by['3x9'])).toBe(true); // the multiplication keeps its place
    for (const how of ['on', 'on', 'off', 'on'] as const) log = recordFact(log, div(log), how, { day: 3 });
    expect(steadyBoth(log.by['3x9'])).toBe(true);
    for (const c of Array.from({ length: 300 }, (_, s) => factCard(newFacts(), s))) expect(c.op).toBe('×'); // never before that
  });
  it('it goes easier when hidden answers keep being missed, and faster for a student who gets nearly every one', () => {
    const right = play(60, () => ({ out: 'on' })).log, hard = play(120, (c, k) => (c.mode === 'recall' && k % 3 ? { out: 'flub', at: 2 } : { out: 'on' })).log;
    expect(quick(right)).toBe(true); expect(struggling(hard)).toBe(true);
    expect(Object.keys(right.by).length).toBeGreaterThan(18);
    expect(Object.keys(hard.by).length).toBeLessThan(Object.keys(right.by).length / 2);
    const working = FACTS.filter((k) => hard.by[k] && !steady(hard.by[k])), later = new Set(play(40, (c) => (c.mode === 'recall' ? { out: 'flub', at: 2 } : { out: 'on' }), hard).cards.map((c) => c.key));
    expect([...later].filter((k) => !hard.by[k])).toEqual([]); // nothing new while it's hard
    expect([...later].filter((k) => working.includes(k)).length).toBeLessThanOrEqual(6);
  });
  it('its plant grows a step for each group, in order, at any pace, and a star stays (Sean 12/31: a plant, a ladder, trophies)', () => {
    let log = newFacts(); const passed: number[] = [];
    for (let k = 0; k < 900 && log.steps.length < FACT_STEPS; k++) { const c = factCard(log, 7919 * k + 13), was = log.steps.length; log = markSteps(recordFact(log, c, 'on', { day: 1, own: true }), 1000 + k); if (log.steps.length > was) passed.push(k); }
    expect(log.steps).toHaveLength(FACT_STEPS); expect(STEPS.facts.steps).toHaveLength(FACT_STEPS); expect(log.beat).toEqual([0, 0, 0, 0]); // never once with the beat
    expect(passed[0]).toBeLessThan(60); expect(factsGot(log)).toBe(121); expect(stepFacts(log, 1)).toEqual([17, 17]); expect(stepFacts(log, 7)).toEqual([121, 121]);
    const c = { ...factCard(log, 5), op: '×' as const, mode: 'recall' as const }, after = markSteps(recordFact(log, c, 'flub', { at: 2, day: 2 }), 9999);
    expect(steady(after.by[c.key])).toBe(false); expect(after.steps).toEqual(log.steps); // a miss never takes a star back
    expect(factsProblem(JSON.parse(JSON.stringify(after)))).toBe(false); expect(factsProblem({ ...after, steps: Array(9).fill(1) })).toBe(true);
    const r = { ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), facts: log };
    expect([giftsWaiting(r, 'facts'), keepsakeWaiting(r, 'facts')]).toEqual([7, true]);
    let g: ReturnType<typeof newRealm> = r; for (let k = 0; k < 7; k++) g = collectGift(g, 'facts', 'wood'); g = collectKeepsake(g, 'facts');
    expect([giftsWaiting(g, 'facts'), g.keepsakes, g.title]).toEqual([0, ['facts'], 'facts']); expect(realmProblem(JSON.parse(JSON.stringify(g)))).toBeNull();
    expect(award(r, 5).trophies).toMatchObject({ beat: [5, 0], around: [5, 0], 'half-table': [5, 0], table: [5, 0], star: [5, 0] });
  });
  it('the first time an answer is hidden, the wrong ones are farther off', () => {
    const gap = (wide: boolean, f: (g: ReturnType<typeof rng>) => number[], right: number) => { let n = 0; for (let s = 0; s < 300; s++) n += Math.min(...f(rng(s)).filter((x) => x !== right).map((x) => Math.abs(x - right))); return n / 300; };
    expect(gap(true, (g) => choices(7, 8, g, true), 56)).toBeGreaterThan(gap(false, (g) => choices(7, 8, g), 56));
    expect(gap(true, (g) => shares(8, g, true), 8)).toBeGreaterThan(gap(false, (g) => shares(8, g), 8));
  });
  it('a slip on a factor, or a play let pass, says nothing about the fact', () => {
    const c = factCard(newFacts(), 3), log = recordFact(newFacts(), c, 'on', { day: 1 });
    for (const r of [recordFact(log, c, 'flub', { at: 0, day: 1 }), recordFact(log, c, 'pass', { day: 1 })]) expect(r.by[c.key]).toEqual(log.by[c.key]);
    expect(recordFact(log, c, 'flub', { at: 0, day: 1 }).beat).toEqual([1, 0, 1, 0]);
    expect(recordFact(log, c, 'off', { own: true, day: 1 }).own).toEqual([1, 0, 0]);
  });
  it('works on a few facts at a time, never the same one twice in a row, and gets to all 66', () => {
    const { cards, log } = play(700, () => ({ out: 'on' }));
    cards.forEach((c, k) => { if (k) expect(c.key).not.toBe(cards[k - 1].key); });
    expect(new Set(cards.slice(0, 12).map((c) => c.key)).size).toBeLessThanOrEqual(7);
    expect(cards.slice(0, 20).every((c) => FACT_GROUPS[0].keys.includes(c.key))).toBe(true);
    expect(Object.keys(log.by)).toHaveLength(66);
    expect(FACTS.filter((k) => steady(log.by[k])).length).toBeGreaterThan(60);
  });
  it('a student who misses one fact keeps meeting it, whole and then hidden', () => {
    const hard = '7x8', { cards } = play(800, (c) => (c.key === hard && c.mode === 'recall' ? { out: 'flub', at: 2 } : { out: 'on' })), mine = cards.filter((c) => c.key === hard);
    expect(mine.length).toBeGreaterThan(12);
    expect(mine.some((c, k) => k && c.mode === 'echo' && mine[k - 1].mode === 'recall')).toBe(true);
  });
  it('a student who knows the facts skips the echoes for new ones', () => {
    const { cards } = play(300, () => ({ out: 'on' })), firsts = FACT_GROUPS[5].keys.map((k) => cards.find((c) => c.key === k)!);
    expect(firsts.every((c) => c.mode === 'recall')).toBe(true);
  });
  it('the fact that helps is true, and ends at the product', () => {
    for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) { const t = helper(a, b); expect(checkSums(t), t).toEqual([]); expect(t.endsWith(`${a * b}.`), `${a} × ${b}: ${t}`).toBe(true); expect(t).not.toMatch(/add a zero|zero on the end/i); }
    expect(helper(10, 7)).toBe('10 groups of 7 is 7 tens, and 7 tens is 70.'); expect(helper(6, 0)).toBe('6 groups with nothing in them is 0.'); expect(helper(1, 9)).toBe('One group of 9 is just 9.');
    expect(helper(9, 7)).toBe('10 × 7 = 70. Take away one 7: 70 − 7 = 63.');
    expect(helper(7, 7)).toBe('5 × 7 = 35, and 2 × 7 = 14: 35 + 14 = 49.');
  });
  it('a save’s facts are checked', () => {
    const { log } = play(80, (_c, k) => ({ out: k % 5 ? 'on' : 'flub', at: 2 }));
    expect(factsProblem(JSON.parse(JSON.stringify(log)))).toBe(false);
    for (const bad of [null, {}, { ...log, by: { '3x11': [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0] } }, { ...log, level: 9 }, { ...log, pace: 'fast' }]) expect(factsProblem(bad)).toBe(true);
  });
});

describe('keeping time', () => {
  const card = factCard(newFacts(), 5), b = beatsFor(newFacts(), card, 5), tap = (offs: number[]) => offs.map((x, k) => ({ drum: card.hits[k], at: b.due[k] + x }));
  it('the drummer calls the rhythm, and the notes answer with the same one', () => {
    for (let s = 0; s < 60; s++) { const x = beatsFor({ level: s % LEVELS.length }, { mode: s % 2 ? 'recall' : 'echo' }, s); expect(x.due.map((t) => t - x.due[0])).toEqual(x.call.map((t) => t - x.call[0])); expect(x.due[0] - x.call[2]).toBeGreaterThan(x.ms); if (s % 2) expect(x.due[2] - x.due[1]).toBeGreaterThanOrEqual(THINK); expect(x.end).toBeLessThan(10500); }
    expect(new Set(Array.from({ length: 40 }, (_, s) => beatsFor({ level: 0 }, card, s).rhythm))).toEqual(new Set(['even'])); // it starts slow and even, and the rhythms come in one at a time
    LEVELS.forEach((l, level) => expect(new Set(Array.from({ length: 80 }, (_, s) => beatsFor({ level }, card, s).rhythm)).size).toBe(l.rhythms.length));
    expect(LEVELS.at(-1)!.rhythms).toHaveLength(Object.keys(RHYTHMS).length);
  });
  it('right on the beat is + 0.2, right off the beat + 0.1, a flub − 0.1, and a play let pass changes nothing [Sean 12/30]', () => {
    expect(judge(card, b, tap([0, 60, -90]), 0).out).toBe('on');
    expect(judge(card, b, tap([0, WINDOW + 40, 0]), 0).out).toBe('off');
    expect(judge(card, b, [{ drum: (card.hits[0] + 1) % 3, at: b.due[0] }], 0)).toMatchObject({ out: 'flub', at: 0 });
    expect(judge(card, b, tap([0, 0]), 0)).toMatchObject({ out: 'flub', at: 2 });
    expect(judge(card, b, [], 0).out).toBe('pass');
    expect(TENTHS).toEqual({ on: 2, off: 1, flub: -1, pass: 0 });
  });
  it('at their own pace, right is right however long it takes', () => { expect(judge(card, b, tap([4000, 9000, 20000]), 0, true).out).toBe('on'); });
  it('follows a Chromebook whose sound comes late, goes up a level after four on the beat, and down after two rough ones', () => {
    let log: FactLog = newFacts();
    for (let k = 0; k < 28; k++) { const j = judge(card, b, tap([150, 150, 150]), log.lag); log = settleTempo(recordFact(log, card, j.out, { day: 1 }), j); }
    expect(log.lag).toBeGreaterThan(110); expect(log.level).toBe(LEVELS.length - 1);
    for (let k = 0; k < 8; k++) { const j = judge(card, b, tap([0, 500, 0]), log.lag); log = settleTempo(recordFact(log, card, j.out, { day: 1 }), j); }
    expect(log.level).toBeLessThan(LEVELS.length - 1);
    const slip = { out: 'flub' as const, at: 0, offs: [] }, miss = { out: 'flub' as const, at: 2, offs: [] }, up = { ...log, level: 3, rough: 0 };
    expect(settleTempo(settleTempo(up, slip), slip).level).toBe(2); // two slips on numbers that are on the screen
    expect(settleTempo(settleTempo(up, miss), miss)).toEqual(up); // a missed answer is about the fact, not the rhythm
  });
});
