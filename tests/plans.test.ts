/** Story plans (M4d, plans.ts): choosing the operation is a skill of its own, with its own steps, and setting up Hank's stall sorts it at a glance. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generate } from '../src/math';
import { Q } from '../src/math/rational';
import { rng } from '../src/math/rng';
import { packsBy, setToday } from '../src/math/skills';
import { isEouItem } from '../src/math/eou';
import type { RulerChoice } from '../src/game/data';
import { foundTown, goldOf, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { classNumbers } from '../src/game/classlink';
import { logRows } from '../src/game/log';
import { AMOUNTS_AT } from '../src/game/fractales';
import { PORTIONS, wordsFrom } from '../src/game/tales';
import { shapeSvg } from '../src/game/shapes';
import { CARGO, CARGO_NAME, cargoOf, cargoPic } from '../src/game/cargo';
import { CART_LINES, KINDS, KIND_IDS, OPS, PLAN_STEPS, askPlan, baseStep, cartsToday, cartsDone, cartsReady, goldPlan, goldenTrade, kindOf, newPlans, outcomeOf, packCarts, payPlan, placedRight, planCap, planOf, planPassed, planRung, plansOf, recordPlan, tellPlain, wantsPlan, type Built, type Plan, shapesOf } from '../src/game/plans';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const founded = (seed = 5): Realm => foundTown(newRealm(ruler, 1766070000000 + seed), ruler, 'Clover Hollow');
const right = (k: keyof typeof KINDS): Built => ({ first: KINDS[k].op, pickMisses: 0, spotMisses: 0 });
const saved = (r: Realm): Realm => JSON.parse(JSON.stringify(r)) as Realm;
const gold = (r: Realm) => goldOf(r).toDecimal();
const story = (kind: Plan['kind'], vals: [string, string], text: string): Plan => ({ kind, vals, told: tellPlain(text, vals)!, any: !KINDS[kind].swap, stuff: 'plain', unit: '', equation: `${vals[0]} ${KINDS[kind].op} ${vals[1]}` });
const ROPE = story('part', ['2/3', '9'], 'The rope is 9 yards long, and Rusty uses 2/3 of it. How many yards is that?');
const BEANS = story('share', ['30', '5'], 'Hank shares 30 pounds of beans equally among 5 towns. How many pounds does each town get?');
afterEach(() => setToday(null));

describe('the kinds of stories', () => {
  it('use Sean’s own sentences, word for word', () => { // [Sean 12/30, 10:00 AM]; his co-teacher has the final say, so change them only when he says so
    expect(Object.fromEntries(KIND_IDS.filter((k) => k !== 'area').map((k) => [KINDS[k].name, KINDS[k].line]))).toEqual({
      Join: 'Two groups go together. What’s the total?', 'Take away': 'Some goes. How much is left?', Compare: 'Which is more or less? How much more or less?', Groups: 'Equal groups. What’s the total?',
      'Part of': 'Part of one thing. How much is the part?', Fit: 'Equal groups. How many fit?', Share: 'Equal groups. How much is 1 of the groups?',
    });
  });
  it('never point at a key word', () => {
    for (const k of KIND_IDS) for (const t of [KINDS[k].line, KINDS[k].miss, KINDS[k].swap ?? '']) expect(t).not.toMatch(/key ?word|the word|means (add|subtract|multiply|divide)/i);
  });
  it('are read from what a story asks, not from one word in it', () => {
    const p = generate('addsub', 2, 11), take = { ...p, spec: { ...p.spec, op: 'sub' as const, args: ['9.4', '3.1'] } };
    expect(kindOf(take, 'BB had 9.4 pounds of cheese. The mice took 3.1 pounds. How many pounds are left?')).toBe('take');
    expect(kindOf(take, 'One cloth is 9.4 yards long, and one is 3.1 yards long. How much longer is the first one?', 'compare')).toBe('comp');
    expect(kindOf(take, 'BB had 9.4 pounds of cheese, and now there are 3.1 pounds. How many pounds did the mice eat?', 'part')).toBe(null); // a missing part: neither one for certain, so nobody is asked
  });
  it('take “2/3 of it” as a part, and “2/3 of a yard” as an amount', () => {
    for (let i = 0; i < 60; i++) for (const rung of [1, 2, 4] as const) {
      const p = generate('fword', rung, i * 31 + rung), w = wordsFrom(AMOUNTS_AT.hank, p)!, x = planOf(p, undefined, w);
      if (!x) continue;
      if (x.kind === 'part') { expect(w.ask).toMatch(/\d of (it|them|that|the)/); expect(Q.dec('1').gt(Q.parse(x.vals[0])!)).toBe(true); }
      if (x.kind === 'take' || x.kind === 'join') expect(p.spec.op).toBe(x.kind === 'take' ? 'sub' : 'add');
    }
  });
  it('lift a story’s two numbers out, and put the story back together', () => {
    const p = generate('fmul', 3, 5), w = wordsFrom(PORTIONS.hank, p)!, x = planOf(p, undefined, w)!;
    expect(x.told.bits.filter((b) => typeof b === 'number').sort()).toEqual([0, 1]);
    expect(x.told.bits.map((b) => (typeof b === 'number' ? x.told.vals[b] : b)).join('')).toBe(w.ask);
  });
});

describe('the choices', () => {
  it('are three different operations, a picture and a sentence among them, and nothing from a later step', () => {
    let signs = 0, boards = 0;
    for (let i = 0; i < 400; i++) for (const x of [ROPE, BEANS]) for (const rung of [1, 2, 3, 4]) {
      const a = askPlan(x, rung, i * 17 + rung);
      if (!a) { expect(baseStep(x)).toBeGreaterThan(rung); continue; }
      if (a.sign) { signs += 1; expect([a.picks, a.hide]).toEqual([[], rung <= 2]); continue; } // the equation is there, and its sign is the choice (M4e)
      boards += 1;
      expect(new Set(a.picks.map((p) => KINDS[p.kind].op)).size).toBe(3);
      expect(a.picks.filter((p) => p.kind === x.kind)).toHaveLength(1);
      expect(new Set(a.picks.map((p) => p.form)).size).toBe(2);
      if (rung < 4) expect(a.picks.some((p) => p.kind === 'part')).toBe(false);
      expect(a.hide).toBe(rung <= 2);
    }
    expect(signs / (signs + boards)).toBeGreaterThan(0.28); // about one in three [Sean 12/30: "Can we have some problems where…"]
    expect(signs / (signs + boards)).toBeLessThan(0.42);
  });
  it('give every sign a shape on every step, and only the kinds met by then', () => {
    for (const rung of [1, 2, 3, 4, 5]) for (const op of OPS) {
      const s = shapesOf(op, rung);
      expect(s.length).toBeGreaterThan(0);
      for (const k of s) { expect(KINDS[k].op).toBe(op); expect(baseStep({ kind: k })).toBeLessThanOrEqual(rung); expect(shapeSvg(k)).toMatch(/^<svg .*>\?<.*<\/svg>$/); expect(shapeSvg(k)).not.toMatch(/>\d/); }
    }
    expect(OPS.map((op) => shapesOf(op, 5).length).reduce((a, b) => a + b, 0)).toBe(KIND_IDS.length);
  });
  it('are + − × ÷ on the last step, with the numbers showing', () => {
    const a = askPlan(ROPE, 5, 3)!;
    expect([a.picks, a.hide, a.moves, a.sign]).toEqual([[], false, true, true]);
  });
  it('count a story from below the student’s step without moving them', () => {
    expect([1, 2, 3, 4, 5].map((k) => askPlan(BEANS, k, 9)!.step)).toEqual([1, 2, 2, 2, 5]);
    const vials = story('fit', ['3', '1/4'], 'Cornelius has 3 cups of moonwater, and each vial holds 1/4 of a cup. How many vials does he fill?');
    expect([1, 2, 3, 4, 5].map((k) => askPlan(vials, k, 9)?.step)).toEqual([undefined, 2, 3, 3, 5]); // under a leaf, a number less than 1 is like any other
    expect(askPlan(BEANS, 4, 9)!.moves).toBe(false);
    expect(askPlan(ROPE, 4, 9)!.moves).toBe(true);
  });
  it('take the numbers either way only when either way is right', () => {
    expect(placedRight(ROPE, ['9', '2/3'])).toBe(false);
    expect(placedRight(ROPE, ['2/3', '9'])).toBe(true);
    expect(placedRight({ vals: ['4', '6'], any: true }, ['6', '4'])).toBe(true);
  });
});

describe('the steps', () => {
  it('have an “I can” line and an example each, and never say mastered', () => {
    expect(PLAN_STEPS).toHaveLength(5);
    for (const s of PLAN_STEPS) { expect(s.can.endsWith('.')).toBe(true); expect(s.example.length).toBeGreaterThan(20); expect(`${s.name} ${s.can}`).not.toMatch(/master/i); }
  });
  it('stop at 3 until a lesson brings “part of” a number', () => {
    setToday('2027-01-05');
    expect(planCap(packsBy())).toBe(3);
    let r = founded();
    for (let i = 0; i < 40; i++) r = recordPlan(r, { kind: 'join', step: planRung(r, packsBy()), moves: true }, right('join'), packsBy()).realm;
    expect(planRung(r, packsBy())).toBe(3);
    setToday('2027-02-12');
    expect(planCap(packsBy())).toBe(5);
  });
  it('move up with right plans and never touch the skill being solved', () => {
    let r = founded(), lines = '';
    const before = JSON.stringify([r.skills, r.tally, r.steps, r.dayMoves]);
    for (let i = 0; i < 6; i++) { const x = recordPlan(r, { kind: 'share', step: planRung(r), moves: true }, right('share')); r = x.realm; lines += x.line; }
    expect(planRung(r)).toBeGreaterThan(1);
    expect(planPassed(r)).toBe(planRung(r) - 1);
    expect(lines).toContain('Step 1 of story plans is done: you can tell if a story joins');
    expect(JSON.stringify([r.skills, r.tally, r.steps, r.dayMoves])).toBe(before);
  });
  it('count the first pick by what the story needed, and keep the first ten and the latest ten', () => {
    let r = founded();
    const pick = (first: Built['first'], pickMisses: number) => { r = recordPlan(r, { kind: 'part', step: 4, moves: false }, { first, pickMisses, spotMisses: 0 }).realm; };
    for (let i = 0; i < 12; i++) pick('÷', 1);
    for (let i = 0; i < 9; i++) pick('×', 0);
    const s = plansOf(r);
    expect(s.by.part).toEqual([0, 0, 9, 12]);
    expect([s.early.reduce((a, b) => a + b, 0), s.late.reduce((a, b) => a + b, 0)]).toEqual([0, 9]);
    expect(s.tally[3]).toEqual([9, 12, 0]);
    expect(planRung(r)).toBe(1); // stories off the student's step never move it
  });
  it('count a pick made with the shapes open as help: full pay, no step, and not a first pick', () => {
    let r = founded();
    const b: Built = { ...right('share'), given: true, shown: true };
    for (let i = 0; i < 8; i++) r = recordPlan(r, { kind: 'share', step: 1, moves: true }, b).realm;
    const s = plansOf(r);
    expect([planRung(r), s.shown, s.by, s.early, s.late, s.tally, s.spots]).toEqual([1, 8, {}, [], [], [], [0, 0]]);
    expect(payPlan(r, b).line).toContain('a silver');
    expect(realmProblem(saved(r))).toBeNull();
    // the numbers were in their places already, so they don't count as put there
    expect(plansOf(recordPlan(founded(), { kind: 'share', step: 1, moves: true }, { ...right('share'), given: true }).realm).spots).toEqual([0, 0]);
  });
  it('call two wrong picks a miss, and one of each a second try', () => {
    expect(outcomeOf({ pickMisses: 0, spotMisses: 0 })).toBe('first');
    expect(outcomeOf({ pickMisses: 1, spotMisses: 1 })).toBe('second');
    expect(outcomeOf({ pickMisses: 2, spotMisses: 0 })).toBe('missed');
    expect(outcomeOf({ pickMisses: 0, spotMisses: 2 })).toBe('missed');
  });
});

describe('what a plan pays', () => {
  it('is a silver for a right plan, and another for a golden one', () => {
    const r = founded(), was = goldOf(r), a = payPlan(r, right('join')), b = goldPlan(a.realm);
    expect(goldOf(a.realm).sub(was).toDecimal()).toBe('0.1');
    expect(goldOf(b.realm).sub(was).toDecimal()).toBe('0.2');
    expect(plansOf(b.realm).golden).toBe(1);
    expect(payPlan(r, { first: '+', pickMisses: 1, spotMisses: 0 })).toEqual({ realm: r, line: '' });
  });
});

describe('Silver Tongue', () => {
  it('doubles the silver for every story read right the first time: a plan, a golden plan, the stall and a golden trade [Sean 12/30, 1:39 PM]', () => {
    const r = founded(), who = { talents: ['silver-tongue'] }, got = (x: Realm, from: Realm) => goldOf(x).sub(goldOf(from)).toDecimal();
    const plan = payPlan(r, right('join'), who), gold = goldPlan(r, who), stall = packCarts(r, 1, 0, undefined, 1, who), deal = goldenTrade(stall.realm, true, who);
    expect([got(plan.realm, r), got(gold.realm, r), got(stall.realm, r), got(deal.realm, stall.realm)]).toEqual(['0.2', '0.2', '0.4', '0.4']);
    for (const [line, sum] of [[plan.line, '2 × 0.1 = 0.2'], [gold.line, '2 × 0.1 = 0.2'], [stall.line, '2 × 0.2 = 0.4'], [deal.line, '2 × 0.2 = 0.4']]) expect(line).toContain(`Silver Tongue doubles ${sum.startsWith('2 × 0.1') ? 'it' : 'them'}: ${sum} gold.`);
    // right the first time is what it's about: a second try pays what it always did
    expect(got(packCarts(r, 1, 1, undefined, 1, who).realm, r)).toBe('0.1');
    expect(payPlan(r, { first: '+', pickMisses: 1, spotMisses: 0 }, who).line).toBe('');
  });
});

describe('Hank’s stall', () => {
  it('has three orders and four trays, one for each operation, the same ones all day', () => {
    setToday('2027-02-12');
    const one = founded(), s = plansOf(one);
    for (let k = 0; k < 400; k++) {
      const rung = 1 + (k % 5), r = { ...one, day: 10 + k, plans: { ...s, skill: { ...s.skill, rung } } }, c = cartsToday(r, packsBy());
      expect(new Set(c.orders.map((o) => KINDS[o.kind].op)).size).toBe(3);
      expect(new Set(c.carts.map((x) => KINDS[x.kind].op)).size).toBe(4); // one tray stays empty, so the last order can't be loaded by elimination
      for (const o of c.orders) expect(c.carts.filter((x) => KINDS[x.kind].op === KINDS[o.kind].op).map((x) => x.kind)).toEqual([o.kind]);
      expect(c.carts.filter((x) => x.form === 'pic')).toHaveLength(2);
      expect(c.hide).toBe(rung <= 2);
      if (rung < 4) expect(c.orders.some((o) => o.kind === 'part')).toBe(false);
      expect(cartsToday(r, packsBy())).toEqual(c);
    }
  });
  it('have orders whose numbers can be found, and none from the end-of-unit test', () => {
    const op = { '+': 'add', '−': 'sub', '×': 'mul', '÷': 'div' } as const;
    for (const k of KIND_IDS) for (const list of CART_LINES[k]) for (const [t, as, bs] of list) for (const a of as) for (const b of bs) {
      expect(tellPlain(t.replace('{a}', a).replace('{b}', b), [a, b])?.bits.filter((x) => typeof x === 'number'), t).toHaveLength(2);
      expect(isEouItem(op[KINDS[k].op], Q.parse(a)!, Q.parse(b)!), `${a} ${KINDS[k].op} ${b}`).toBe(false);
    }
  });
  it('bring pieces that show what they’re about', () => {
    const seen: Record<string, number> = {};
    for (const k of KIND_IDS) for (const list of CART_LINES[k]) for (const [t] of list) { const c = cargoOf(t); seen[c] = (seen[c] ?? 0) + 1; }
    expect(cargoOf('Cut 8 yards of rope into 2 equal pieces. How long is each piece?')).toBe('rope');
    expect(cargoOf('I had 12 bouquets of flowers. The queen took 5.')).toBe('bouquet');
    expect(cargoOf('Cornelius has 3 cups of moonwater.')).toBe('potion');
    expect(cargoOf('Nothing here has a picture.')).toBe('oddments');
    expect(Object.keys(seen).length).toBeGreaterThanOrEqual(12); // rope, ribbon, flowers, food… a market's worth
    expect(seen.oddments ?? 0).toBeLessThanOrEqual(8);
    vi.stubGlobal('window', {}); // no paintings yet: the coded pieces
    for (const c of CARGO) { expect(CARGO_NAME[c]).toBeTruthy(); expect(cargoPic(c).html).toMatch(/^<svg /); }
    vi.unstubAllGlobals();
  });
  it('pay two silvers for all three right at once, a silver with a second try, and make that day’s trades golden', () => {
    const r = founded(), was = goldOf(r), a = packCarts(r, 1, 0), b = packCarts(r, 1, 1), c = packCarts(r, 1, 2);
    expect([a, b, c].map((x) => goldOf(x.realm).sub(was).toDecimal())).toEqual(['0.2', '0.1', '0']);
    expect([a, b, c].map((x) => plansOf(x.realm).carts)).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    expect(cartsDone(a.realm)).toBe(true);
    // what Hank says has to fit the bar over the stall, whoever the ruler is and whatever else happened [Sean 1/2/2027]; a step passed comes apart
    const near = { ...r, plans: { ...newPlans(), skill: { ...newPlans().skill, rung: 2, seen: 20, onRung: 6, upStreak: 2, history: Array.from({ length: 6 }, () => ({ rung: 2, outcome: 'first' as const, at: 1 })) } } }, tongue = { ...ruler, talents: ['silver-tongue', 'sage', 'beloved'] as typeof ruler.talents }, up = packCarts(near, 2, 0, undefined, 1, tongue);
    expect(up.up).toBe('Step 2 of story plans is done: you can tell if a story compares, asks how many fit, or covers a rectangle!');
    for (const x of [a, b, c, up]) expect(x.line.length, x.line).toBeLessThanOrEqual(110);
    expect(cartsDone({ ...a.realm, day: a.realm.day + 1 })).toBe(false);
    expect([0, 1, 2, 3].map((k) => cartsReady({ ...a.realm, day: a.realm.day + k }))).toEqual([false, false, true, true]); // every other day at most
    expect(cartsReady(r)).toBe(true);
    expect(goldOf(goldenTrade(a.realm, true).realm).sub(goldOf(a.realm)).toDecimal()).toBe('0.2');
    for (const x of [goldenTrade(a.realm, false), goldenTrade(b.realm, true), goldenTrade({ ...a.realm, day: a.realm.day + 1 }, true), goldenTrade(r, true)]) expect(x.line).toBe('');
  });
});

describe('which cards start with a plan', () => {
  it('stays the same for a card all day, and is about half of the ones a number line could have and 8 in 10 of the others', () => {
    const r = founded(), d = rng(4), keys = Array.from({ length: 3000 }, () => `k${d.int(1, 1e9)}`), n = (line: boolean) => keys.filter((k) => wantsPlan(r, k, line)).length / keys.length;
    expect(keys.slice(0, 50).map((k) => wantsPlan(r, k, true))).toEqual(keys.slice(0, 50).map((k) => wantsPlan(r, k, true)));
    expect(n(true)).toBeGreaterThan(0.45); expect(n(true)).toBeLessThan(0.55);
    expect(n(false)).toBeGreaterThan(0.75); expect(n(false)).toBeLessThan(0.85);
  });
});

describe('saves and the teacher’s numbers', () => {
  const busy = (): Realm => { let r = founded(); const d = rng(8); setToday('2027-02-12'); for (let i = 0; i < 30; i++) { const kind = d.pick(KIND_IDS), op = d.chance(0.7) ? KINDS[kind].op : d.pick(OPS); r = recordPlan(r, { kind, step: planRung(r), moves: true }, { first: op, pickMisses: op === KINDS[kind].op ? 0 : 1, spotMisses: 0 }).realm; } return goldPlan(packCarts(r, 1, 0).realm).realm; };
  it('keep a realm’s plans through a save, and older realms open without any', () => {
    expect(realmProblem(saved(busy()))).toBe(null);
    expect(realmProblem(saved(founded()))).toBe(null);
    expect(realmProblem(saved({ ...founded(), tried: { day: 1, cards: { x: { misses: 0, helped: false, plan: { m: 1, r: 2, done: true } } } } } as Realm))).toBe(null);
  });
  it('turn away plans that make no sense', () => {
    for (const bad of [{ golden: -1 }, { early: [2] }, { by: { dance: [1, 0, 0, 0] } }, { carts: [1, 0] }, { skill: { rung: 9 } }]) expect(realmProblem(saved({ ...busy(), plans: { ...plansOf(busy()), ...bad } } as Realm)), JSON.stringify(bad)).not.toBe(null);
  });
  it('go on the class line and the Log only once there are some', () => {
    const r = busy(), s = plansOf(r), text = classNumbers(r, 1, 'M4d');
    expect(text).toContain(` plan.${s.skill.rung}.5.`);
    expect(text.match(/ pk\.[a-z]+(\.\d+){4}/g)!.length).toBe(Object.keys(s.by).length);
    expect(classNumbers(founded(), 1, 'M4d')).not.toMatch(/ (plan|pk)\./);
    expect(Object.fromEntries(logRows(r))['Story plans: first picks right, first ten / latest ten']).toMatch(/^\d+ of 10 \/ \d+ of 10$/);
    expect(gold(r)).toBe(gold(saved(r)));
  });
});
