import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { ECHOES, FACTS, FACT_GROUPS, FACT_STEPS, TABLE, divides, firstTurn, stepWords, turning, factState, rule, squares, choices, factCard, stringOf, weakest, factHelp, factsGot, markSteps, stepFacts, factText, factsProblem, helper, quick, struggling, steadyBoth, shares, keyOf, newFacts, recordFact, steady, type FactLog, type Outcome } from '../src/game/facts';
import { ANSWER, HOLD, LEVELS, RHYTHMS, TENTHS, THINK, WINDUP, WINDOW, beatsFor, hits, judge, settleTempo, stringBeats, stringNext, tenthsFor, together } from '../src/game/beat';
import { backCard, blockCard } from '../src/game/block';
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
    expect(factState(one, '0x0')).toBe('steady'); expect(award({ ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), facts: one }, 5).trophies?.around, 'nothing has been divided').toBeUndefined();
    expect(factState(log, '0x0')).toBe('both'); // it has no partner to wait for, so it's done the day dividing begins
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
    const recalls = Array.from({ length: 9 }, (_, s) => play(400, () => ({ out: 'on' }), { ...newFacts(), last: [FACTS[s]] }).cards).flat().filter((c) => c.mode === 'recall'), n = recalls.length, divided = Array.from({ length: 6 }, (_, s) => play(1000, () => ({ out: 'on' }), { ...newFacts(), last: [FACTS[s]] }).cards).flat().filter((c) => c.mode === 'recall' && c.op === '÷' && !rule(c.key)); // 0 ÷ 7 is always the smallest
    const sorted = (c: (typeof recalls)[0]) => [...c.last].sort((a, b) => a - b);
    expect(n).toBeGreaterThan(2000);
    for (const op of ['×', '÷'] as const) {
      const mine = op === '×' ? recalls.filter((c) => c.op === op) : divided, share = (ok: (c: (typeof recalls)[0]) => boolean) => mine.filter(ok).length / mine.length;
      expect(mine.length, op).toBeGreaterThan(400);
      for (const k of [0, 1, 2]) { expect(share((c) => sorted(c)[k] === c.nums[2]), `${op} place ${k}`).toBeLessThan(0.44); expect(share((c) => c.hits[2] === k), `${op} drum ${k}`).toBeLessThan(0.42); }
    }
    const share = (ok: (c: (typeof recalls)[0]) => boolean) => recalls.filter((c) => c.op === '×').filter(ok).length / recalls.filter((c) => c.op === '×').length;
    expect(share((c) => c.last.filter((x) => x % 5 === 0).length === 1 && c.last.find((x) => x % 5 === 0) === c.product)).toBeLessThan(0.13);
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
    const done = (both: boolean) => [1, 3, 2, 0, 3, 0, 1, both ? 1 : 0, both ? 3 : 0, both ? 3 : 0, 0, 1, both ? 1 : 0] as FactLog['by'][string];
    let log: FactLog = { ...newFacts(), by: Object.fromEntries(FACTS.map((k) => [k, done(k !== '3x9')])) };
    const div = (l: FactLog) => { for (let s = 1; s < 400; s++) { const c = factCard({ ...l, last: [] }, s); if (c.key === '3x9' && c.op === '÷') return c; } throw new Error('no division partner'); };
    expect(div(log).mode).toBe('echo');
    log = recordFact(log, div(log), 'on', { day: 2 }); expect(log.by['3x9'].slice(7, 11)).toEqual([1, 0, 0, 0]);
    const c = div(log); expect(c.mode).toBe('recall'); expect(factHelp(c)).toBe(`${c.a} × ${c.b} = 27, so 27 ÷ ${c.a} = ${c.b}.`);
    log = recordFact(log, c, 'flub', { at: 2, day: 2 }); expect(log.by['3x9'].slice(7, 11)).toEqual([0, 0, 0, 1]); expect(steady(log.by['3x9'])).toBe(true); // the multiplication keeps its place
    for (const how of ['on', 'on', 'off', 'on'] as const) log = recordFact(log, div(log), how, { day: 3 });
    expect(steadyBoth(log.by['3x9'])).toBe(true);
    for (const c of Array.from({ length: 300 }, (_, s) => factCard(newFacts(), s))) expect(c.op).toBe('×'); // never before that
  });
  it('goes through every multiplication fact before anything is divided, whoever asks for the card [Sean 1/1, 4:05 PM]', () => {
    // How sure a made-up student is: everything, most things, and about half, with a slip now and then.
    for (const [sure, plays] of [[1, 1500], [0.85, 1500], [0.6, 2500]] as const) for (let s = 1; s <= 5; s++) {
      const g = rng(s * 31); let log = newFacts(), at = 0, later = 0; const turned: string[] = [];
      for (let k = 0; k < plays; k++) {
        const before = divides(log), x = s * 100003 + k, cards = [factCard(log, x), ...stringOf(log, x), ...[blockCard(log, x), backCard(log, x, []), weakest(log) ? factCard(log, x, weakest(log)) : null, factCard(log, x, { key: '2x3', op: '÷' })].filter((c) => !!c)];
        if (!before) expect(cards.every((c) => c.op === '×'), `play ${k}`).toBe(true); else { at ||= k; later++; }
        const c = cards[0]; if (c.op === '÷' && !turned.includes(c.key)) { expect(turning(log), 'six at a time, the ones learned first').toContain(c.key); if (!turned.length) expect([firstTurn(log, c), FACT_GROUPS[0].keys.includes(c.key)]).toEqual([`The same fact, turned around: how many ${c.a}s make ${c.product}?`, true]); else expect(firstTurn(log, c)).toBeNull(); turned.push(c.key); }
        const ok = c.mode === 'echo' || g.chance(sure); log = recordFact(log, c, ok ? 'on' : 'flub', { at: ok ? undefined : 2, day: 1 + Math.floor(k / 20) });
        if (before) expect(divides(log), 'a miss never closes it again').toBe(true);
      }
      if (sure > 0.8) { expect(at).toBeGreaterThan(66); expect(turned.length).toBeGreaterThan(6); expect(later).toBeGreaterThan(200); }
    }
    const all = { ...newFacts(), by: Object.fromEntries(FACTS.map((k) => [k, [1, 3, 2, 0, 3, 0, 1, 0, 0, 0, 0, 1, 0]])) } as unknown as FactLog, half = { ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), facts: recordFact(all, factCard(all, 1, { key: '2x3', op: '×' }), 'on', { day: 1 }) };
    expect(award(half, 5).trophies?.around, 'Turn It Around waits for a fact that’s really been divided').toBeUndefined();
    expect(turning(newFacts())).toEqual([]); expect(stepWords(6)).toBe('All 121 facts come back right away! Next, turn them around and divide.');
  });
  it('a record from before the rule keeps its divided facts, and waits like any other', () => {
    const old = { ...newFacts(), by: { '3x9': [1, 3, 2, 0, 3, 0, 1, 1, 1, 4, 2, 1, 0], '4x7': [1, 3, 2, 0, 3, 0, 1, 1, 3, 4, 0, 1, 1], '6x7': [1, 1, 2, 0, 3, 2, 1, 0, 0, 0, 0, 0, 0], '6x8': [1, 1, 2, 0, 3, 2, 1, 0, 0, 0, 0, 0, 0] } } as unknown as FactLog;
    for (let s = 1; s < 300; s++) for (const c of [factCard(old, s), blockCard(old, s), backCard(old, s, [])]) expect(c?.op ?? '×').toBe('×');
    expect(weakest(old)?.op).toBe('×'); expect(factState(old, '4x7')).toBe('both');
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
  const known = (s: number) => ({ ...newFacts(), by: Object.fromEntries(FACTS.map((k) => [k, [1, s % 3 ? 5 : 0, 2, 0, 5, 0, 1, 1, s % 2 ? 5 : 0, 5, 0, 1, 0]])) as unknown as FactLog['by'] }) as FactLog;
  const many = Array.from({ length: 1500 }, (_, s) => { const c = factCard(s % 5 ? known(s) : newFacts(), s), level = s % LEVELS.length; return { c, level, x: beatsFor({ level }, c, s) }; });
  it('the drummer calls the rhythm, and the notes answer with the same one', () => {
    for (const { x, level } of many) {
      const from = (l: number[]) => l.map((t) => t - l[0]), n = x.call.length; expect(from(x.call)).toEqual(from(x.due).slice(0, n)); expect(x.due[0] - x.call[n - 1]).toBeGreaterThanOrEqual(700);
      if (level < 3) expect(n).toBe(x.notes.length); else if (x.rhythm !== 'snap') expect(n).toBe(x.notes.length - 1); // once they're familiar, he counts off and stops at the pause
      expect(x.due.at(-1)).toBeLessThan(8600);
    }
    LEVELS.forEach((l, level) => expect(new Set(many.filter((m) => m.level === level).map((m) => m.x.rhythm))).toEqual(new Set(l.rhythms)));
  });
  it('starts with three slow beats, and the rhythms join in one at a time [Sean 12/31, 10:19 AM: "have a few good options mixed in and it still starts easy with just 3 beats"]', () => {
    expect(LEVELS[0].rhythms).toEqual(['three']); expect(LEVELS.at(-1)!.rhythms).toHaveLength(Object.keys(RHYTHMS).length);
    LEVELS.forEach((l, k) => { if (!k) return; const was = LEVELS[k - 1]; expect(l.ms).toBeLessThanOrEqual(was.ms); expect(l.rhythms.length - was.rhythms.length).toBeLessThanOrEqual(1); expect(l.rhythms.length > was.rhythms.length || l.ms < was.ms || (!!l.strings && !was.strings)).toBe(true); if (l.rhythms.length > was.rhythms.length) expect(was.rhythms).not.toContain(l.rhythms.at(-1)); });
    for (let s = 0; s < 40; s++) expect(beatsFor({ level: 5 }, card, s, true).notes, 'only the numbers at a pace a teacher set').toHaveLength(3);
  });
  it('sounds like saying the fact: 2 times 6 is … 12, with the drums switching in the pause [Sean 12/31, 10:12 and 10:17 AM]', () => {
    const ops = new Set<string>();
    for (const { x, c, level } of many) {
      const said = x.notes.map((n) => n.say), z = String(c.nums[2]), end = said.length - 1, gap = x.due.slice(1).map((t, k) => t - x.due[k]);
      expect(said).toEqual(x.rhythm === 'three' ? c.nums.map(String) : [String(c.nums[0]), c.op, String(c.nums[1]), '=', z]); ops.add(c.op);
      x.notes.forEach((n, k) => { expect(x.shows[k]).toHaveLength(3); expect(x.shows[k][n.hit]).toBe(n.say); expect(x.hits[k]).toBe(n.hit); expect(hits(x, k, n.hit)).toBe(true); });
      expect(x.shows[end].filter((n) => n === z)).toHaveLength(1); expect([gap.indexOf(Math.max(...gap)) + 1]).toEqual(x.big); expect(gap[x.big[0] - 1]).toBeGreaterThanOrEqual(THINK); expect(Math.min(...gap)).toBeGreaterThan(WINDOW * 1.9);
      if (x.rhythm === 'three') continue;
      if (c.nums[2] !== c.nums[0] && c.nums[2] !== c.nums[1]) for (let k = 0; k < x.big[0]; k++) expect(x.shows[k], 'nothing gives the answer away before the pause').not.toContain(z);
      if (level < 4) expect(x.shows[0]).toEqual(said.slice(0, 3)); else expect([...x.shows[0]].sort()).toEqual(said.slice(0, 3).sort()); // the drums read like the fact
      if (x.rhythm === 'snap') { expect(c.mode === 'echo' || c.sure, 'a fact still being learned keeps three answers to pick from').toBe(true); expect(x.shows[end]).toContain('='); } else expect(new Set(x.shows[end]).size).toBe(3);
      const play = x.hits.map((drum, k) => ({ drum, at: x.due[k] })), but = (at: number) => play.map((t, k) => (k === at ? { ...t, drum: [0, 1, 2].find((d) => !hits(x, k, d))! } : t));
      expect(judge(x, play, 0).out).toBe('on'); expect(judge(x, but(3), 0)).toMatchObject({ out: 'flub', at: 1 }); expect(judge(x, but(4), 0)).toMatchObject({ out: 'flub', at: 2 }); // only the answer is about the fact
    }
    expect([...ops].sort()).toEqual(['×', '÷']);
    const square = { ...factCard(known(1), 3, { key: '6x6', op: '×' }), mode: 'echo' as const }, six = Array.from({ length: 40 }, (_, q) => beatsFor({ level: 1 }, square, q)).find((q) => q.rhythm === 'chant')!; // 6 × 6: either six is right
    expect([0, 2].every((d) => hits(six, 0, d) && hits(six, 2, d))).toBe(true); expect(six.hits.slice(0, 3)).toEqual([0, 1, 2]);
  });
  it('the last level plays combo strings: three facts the student has, each in its own rhythm, on one line [Sean 12/31, 10:21 AM]', () => {
    const top = LEVELS.length - 1; expect(LEVELS[top].strings).toBe(true); expect(LEVELS.filter((l) => l.strings)).toHaveLength(1); expect(stringOf(newFacts(), 5)).toEqual([]); expect(stringOf(play(12, () => ({ out: 'on' })).log, 5), 'not until there are enough of them').toHaveLength(0);
    expect([0, 3, top - 1].some((l) => Array.from({ length: 50 }, (_, k) => stringNext(l, k)).some(Boolean))).toBe(false); const often = Array.from({ length: 900 }, (_, k) => stringNext(top, k)).filter(Boolean).length; expect(often / 900).toBeGreaterThan(0.27); expect(often / 900).toBeLessThan(0.42);
    const mixed: number[] = [];
    for (let s = 1; s < 260; s++) {
      const log = { ...known(1), last: ['3x4', '6x7'] }, cs = stringOf(log, s), x = stringBeats({ level: top }, cs, s); expect(cs).toHaveLength(3); expect(new Set(cs.map((c) => c.key)).size).toBe(3);
      for (const c of cs) { expect(c.sure && c.mode === 'recall').toBe(true); expect(['3x4', '6x7', '0x0']).not.toContain(c.key); }
      const said = cs.map((c, i) => x.notes.filter((_, k) => x.part[k] === i).map((n) => n.say)); said.forEach((w, i) => expect(w.filter((n) => !/[×÷=]/.test(n))).toEqual(cs[i].nums.map(String))); mixed.push(new Set(said.map((w, i) => w.length + String(x.big[i] - x.part.indexOf(i)) + Math.round((x.due[x.part.indexOf(i) + 1] - x.due[x.part.indexOf(i)]) / 50))).size);
      for (const l of [x.due, x.shows, x.hits, x.part]) expect(l).toHaveLength(x.notes.length); x.notes.forEach((_, k) => { expect(hits(x, k, x.hits[k])).toBe(true); if (k) { const gap = x.due[k] - x.due[k - 1]; expect(gap).toBeGreaterThan(WINDOW * 1.9); if (x.part[k] !== x.part[k - 1]) expect(gap).toBeGreaterThanOrEqual(900); } });
      expect(x.due.at(-1)! - x.due[0]).toBeLessThan(11000);
      const whole = x.hits.map((drum, k) => ({ drum, at: x.due[k] })), each = (taps: { drum: number; at: number }[]) => cs.map((_, i) => judge(x, taps, 0, false, i)); expect(each(whole).map((j) => j.out)).toEqual(['on', 'on', 'on']); expect(tenthsFor(each(whole), 3)).toBe(3); expect(together(each(whole)).out).toBe('on');
      const cut = x.part.lastIndexOf(1), slip = [...whole.slice(0, cut), { drum: [0, 1, 2].find((d) => !hits(x, cut, d))!, at: x.due[cut] }], js = each(slip).slice(0, 2); expect(js.map((j) => [j.out, j.at])).toEqual([['on', undefined], ['flub', 2]]); expect(tenthsFor(js, 3)).toBe(0); expect(together(js)).toMatchObject({ out: 'flub', at: 2 }); // it ends there, and the fact before it counts
      const late = whole.map((t, k) => (k === 2 ? { ...t, at: t.at + 400 } : t)); expect(tenthsFor(each(late), 3)).toBe(1); expect(together(each(late)).out).toBe('off');
    }
    expect(mixed.filter((n) => n === 3).length / mixed.length).toBeGreaterThan(0.9); expect(tenthsFor([{ out: 'flub', at: 1, offs: [] }], 3)).toBe(-1); expect(tenthsFor([{ out: 'on', offs: [] }], 1)).toBe(2); expect(tenthsFor([{ out: 'pass', offs: [] }], 3)).toBe(0);
  });
  it('the power fact is the one a student misses most, with more time to think [Sean 12/31, 12:24 PM: "draw player focus to the fact they are missing the most"]', () => {
    const log = (by: Record<string, number[]>, last: string[] = []) => ({ ...known(1), last, by: { ...known(1).by, ...by } }) as unknown as FactLog, x = (right: number, missed: number) => [0, 1, 2, 0, right, missed, 5, 0, 0, 0, 0, 1, 0], d = (right: number, missed: number) => [1, 5, 2, 0, 5, 0, 5, 1, 0, right, missed, 1, 0];
    expect(weakest(newFacts())).toBeUndefined(); expect(weakest(known(1)), 'nothing missed').toBeUndefined();
    expect(weakest(log({ '6x7': x(3, 5), '6x8': x(1, 2), '7x8': x(10, 2) }))).toEqual({ key: '6x7', op: '×' }); expect(weakest(log({ '6x8': x(1, 2), '7x8': x(10, 2) }))).toEqual({ key: '6x8', op: '×' });
    expect(weakest(log({ '6x7': x(3, 5), '6x8': x(1, 2) }, ['6x7'])), 'never twice running').toEqual({ key: '6x8', op: '×' }); expect(weakest(log({ '6x7': [1, 3, 2, 0, 6, 5, 5, 0, 0, 0, 0, 1, 0] })), 'back right away three times').toBeUndefined();
    expect(weakest(log({ '4x7': d(1, 4), '6x8': x(1, 2) })), 'the way round they miss it').toEqual({ key: '4x7', op: '÷' });
    for (let s = 1; s < 120; s++) {
      const l = log({ '6x7': x(3, 5), '4x7': d(1, 2) }), top = LEVELS.length - 1, cs = stringOf(l, s); expect(cs.map((c) => c.key).slice(0, 2)).not.toContain('6x7'); expect([cs[2].key, cs[2].op]).toEqual(['6x7', '×']); expect(cs.slice(0, 2).every((c) => c.sure)).toBe(true);
      const b = stringBeats({ level: top }, cs, s), wait = (i: number) => b.due[b.big[i]] - b.due[b.big[i] - 1]; expect(wait(2)).toBeGreaterThanOrEqual(WINDUP); expect(b.big[2], 'the answer comes right after the pause').toBe(b.notes.length - 1);
      const one = beatsFor({ level: s % LEVELS.length }, cs[2], s, false, true); expect(one.rhythm).not.toBe('snap'); expect(one.due[one.big[0]] - one.due[one.big[0] - 1]).toBeGreaterThanOrEqual(WINDUP);
    }
    // A miss, one play with the answer showing, and then three in a row put it away; until then it stays the power fact.
    let l = log({ '6x7': x(3, 5) }); const say = (out: Outcome) => { const c = factCard(l, 9, weakest(l)!); expect(c.key).toBe('6x7'); l = { ...recordFact(l, c, out, { at: 2, day: 6 }), last: [], recent: [] }; return c.mode; };
    say('on'); expect(say('flub')).toBe('recall'); expect([say('on'), say('on'), say('on'), say('off')]).toEqual(['echo', 'recall', 'recall', 'recall']); expect(weakest(l)).toBeUndefined();
    const c = factCard(known(1), 9), miss = { at: 2 as const, day: 1, power: true }; expect(recordFact(known(1), c, 'on', { day: 1 }).power).toBeUndefined(); // counted, for the gate
    const n = recordFact(recordFact(known(1), c, 'off', { day: 1, power: true }), c, 'flub', miss); expect(n.power).toEqual([1, 1]); expect(factsProblem(n)).toBe(false); expect(factsProblem({ ...n, power: [1] })).toBe(true); expect(recordFact(n, c, 'flub', { ...miss, at: 0 }).power, 'a slip of the hand').toEqual([1, 1]);
  });
  it('right on the beat is + 0.2, right off the beat + 0.1, a flub − 0.1, and a play let pass changes nothing [Sean 12/30]', () => {
    expect(judge(b, tap([0, 60, -90]), 0).out).toBe('on');
    expect(judge(b, tap([0, WINDOW + 40, 0]), 0).out).toBe('off'); expect(judge(b, tap([0, 0, WINDOW + 40]), 0).out).toBe('on'); expect(judge(b, tap([0, 0, ANSWER + 40]), 0).out).toBe('off'); // the answer gets a little more room
    expect(judge(b, [{ drum: (card.hits[0] + 1) % 3, at: b.due[0] }], 0)).toMatchObject({ out: 'flub', at: 0 });
    expect(judge(b, tap([0, 0]), 0)).toMatchObject({ out: 'flub', at: 2 });
    expect(judge(b, [], 0).out).toBe('pass');
    expect(TENTHS).toEqual({ on: 2, off: 1, flub: -1, pass: 0 });
  });
  it('nobody runs out of time: a number that waited in the ring is late, and still right [Sean 12/31, 9:54 AM]', () => { expect(HOLD).toBeLessThan(WINDOW); expect(judge(b, tap([9000, 4000, 20000]), 0).out).toBe('off'); expect(Object.keys(b).sort()).toEqual(['big', 'call', 'cards', 'due', 'hits', 'ms', 'notes', 'part', 'rhythm', 'shows']); });
  it('at their own pace, right is right however long it takes', () => { expect(judge(b, tap([4000, 9000, 20000]), 0, true).out).toBe('on'); });
  it('follows a Chromebook whose sound comes late, goes up a level after four on the beat, and down after two rough ones', () => {
    let log: FactLog = newFacts();
    for (let k = 0; k < 34; k++) { const j = judge(b, tap([150, 150, 150]), log.lag); log = settleTempo(recordFact(log, card, j.out, { day: 1 }), j); }
    expect(log.lag).toBeGreaterThan(110); expect(log.level).toBe(LEVELS.length - 1);
    for (let k = 0; k < 8; k++) { const j = judge(b, tap([0, 500, 0]), log.lag); log = settleTempo(recordFact(log, card, j.out, { day: 1 }), j); }
    expect(log.level).toBeLessThan(LEVELS.length - 1);
    const slip = { out: 'flub' as const, at: 0 as const, offs: [] }, miss = { out: 'flub' as const, at: 2 as const, offs: [] }, up = { ...log, level: 3, rough: 0 };
    expect(settleTempo(settleTempo(up, slip), slip).level).toBe(2); // two slips on numbers that are on the screen
    expect(settleTempo(settleTempo(up, miss), miss)).toEqual(up); // a missed answer is about the fact, not the rhythm
  });
});
