import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { SKILLS, evaluate, generate, type SkillId } from '../src/math';
import { CLAIM_SKILLS, makeClaim, slipOf } from '../src/math/claims';
import { Q } from '../src/math/rational';
import { CHECK_GAP, FAVOR, FAVOR_COST, askFavor, beforeAfter, checkFor, checkRungs, earned, earnedLine, favorProblem, fogAt, goodCall, insightOf, isOwed, keepCall, newInsight, noteCheck, sharpEnough, useOwed, type Checked, type InsightLog } from '../src/game/insight';
import { mathPace, recordMove } from '../src/game/mathmove';
import { orderAt, hankOrder } from '../src/game/orders';
import { castingProblem, claimProblem, foundationProblem, partProblem } from '../src/game/mathmove';
import { detail, detailText, detailWords } from '../src/game/ledger';
import { foundTown, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { newGuide } from '../src/game/guide';
import { COLS, unpackBits } from '../src/game/island';
import type { RulerChoice, TalentId } from '../src/game/data';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (talents: TalentId[] = ['wayfinder', 'sage', 'beloved']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents }), EAR = ruler(['sharp-ear', 'sage', 'beloved']);
const TOP = Object.fromEntries((Object.keys(SKILLS) as SkillId[]).map((s) => [s, { rung: SKILLS[s].rungs.length, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] }]));
/** A realm on day 40 whose student is on step `rung` of every skill (or has passed them all). */
const realm = (rung?: number, log: Partial<InsightLog> = {}, k = 0): Realm => ({ ...foundTown(newRealm(ruler(), 1766070000000 + k * 7919), ruler(), 'Clover Hollow'), day: 40, gold: Q.int(20).toJSON(), insight: { ...newInsight(), ...log },
  skills: rung === undefined ? TOP : Object.fromEntries(Object.entries(TOP).map(([s, x]) => [s, { ...x, rung: Math.min(rung, x.rung) }])), steps: rung === undefined ? Object.fromEntries((Object.keys(SKILLS) as SkillId[]).map((s) => [s, SKILLS[s].rungs.map(() => 1)])) : {} });
const make = (s: SkillId) => (rung: number, salt: number) => ({ problem: generate(s, rung, 5000 + salt) });
const caught: Checked = { call: 'wrong', right: false, fix: 'first', named: true }, trusted: Checked = { call: 'right', right: true }, fooled: Checked = { call: 'right', right: false, fix: 'first' }, doubted: Checked = { call: 'wrong', right: true, fix: 'first' };

describe('an advisor’s finished work (M3a) [Sean 12/22: catch the mistake, and say why]', () => {
  it('right work ends on the answer; wrong work has one known mistake in one step, and ends on another answer', () => {
    for (const s of CLAIM_SKILLS) for (let rung = 1; rung <= SKILLS[s].rungs.length; rung++) for (let i = 0; i < 40; i++) {
      const p = generate(s, rung, i * 31 + rung), good = makeClaim(p, false, i)!, bad = makeClaim(p, true, i);
      expect([good.right, good.lines, good.idea, good.bad]).toEqual([true, p.worked, undefined, undefined]);
      if (!bad) continue;
      expect(evaluate(p, { text: good.answer }).correct, p.ask).toBe(true);
      expect(evaluate(p, { text: bad.answer }).correct, `${p.ask} ${bad.answer}`).toBe(false);
      expect(bad.right || bad.bad! < 0 || bad.bad! >= bad.lines.length).toBe(false);
      expect(bad.whys!.map((w) => w.idea).filter((x) => x === bad.idea)).toHaveLength(1);
      expect(new Set(bad.whys!.map((w) => w.text)).size).toBe(3);
      expect(slipOf(p, bad.idea!), bad.idea).toBeTruthy();
      expect(bad.lines.join(' ')).not.toMatch(/mistake|wrong|oops|add a zero|move the decimal/i); // nothing gives it away
    }
  });
});

describe('which work, and when', () => {
  it('comes from steps the student has passed, and no others [Sean 12/22]', () => {
    expect(checkRungs(realm(1), 'addsub')).toEqual([]);
    expect(checkRungs(realm(3), 'addsub')).toEqual([1, 2]);
    expect(checkRungs(realm(), 'addsub')).toEqual([1, 2, 3, 4, 5]);
    for (let k = 0; k < 60; k++) for (const s of CLAIM_SKILLS) { const x = checkFor(realm(3, {}, k), 'claim:1', s, make(s)); expect(x && x.made.problem.rung < 3, s).toBe(true); }
  });
  it('after 6 of the latest 8 mistakes are caught, it can come from the step they’re on, unless they call everything wrong', () => {
    expect(sharpEnough(realm(3, { last: 'cctccctc', right: [4, 2] }))).toBe(true);
    expect(checkRungs(realm(3, { last: 'cctccctc', right: [4, 2] }), 'addsub')).toEqual([1, 2, 3]);
    expect(sharpEnough(realm(3, { last: 'cctcctct', right: [4, 2] }))).toBe(false);
    expect(sharpEnough(realm(3, { last: 'ccccccc', right: [4, 2] }))).toBe(false); // only 7 so far
    expect(sharpEnough(realm(3, { last: 'cccccccc', right: [0, 6] }))).toBe(false);
  });
  it('past the gate, most work still comes from steps they’ve passed [Sean 12/23]', () => {
    let n = 0, on = 0;
    for (let k = 0; k < 400; k++) { const x = checkFor(realm(3, { last: 'cccccccc', right: [4, 1] }, k), 'claim:1', 'addsub', make('addsub'))!; n++; on += x.made.problem.rung === 3 ? 1 : 0; }
    expect(on / n).toBeGreaterThan(0.18); expect(on / n).toBeLessThan(0.32);
    // On the first step of a skill, nothing is passed yet: work comes only now and then, and only past the gate.
    const first = Array.from({ length: 200 }, (_, k) => checkFor(realm(1, { last: 'cccccccc', right: [4, 1] }, k), 'claim:1', 'addsub', make('addsub')));
    expect(first.filter(Boolean).length / 200).toBeLessThan(0.35);
  });
  it('is wrong about half the time, never four alike in a row [Sean 12/22]', () => {
    let r = realm(), wrong = 0, runs = '';
    for (let k = 0; k < 400; k++) { const x = checkFor(r, `claim:${k}`, 'addsub', make('addsub'))!; expect(x, `day ${r.day}`).toBeTruthy(); wrong += x.claim.right ? 0 : 1; runs += x.claim.right ? 'r' : 'w'; r = { ...noteCheck(x.realm, 'addsub', x.claim.right ? trusted : caught, x.claim.idea), day: r.day + CHECK_GAP }; }
    expect(wrong).toBeGreaterThan(170); expect(wrong).toBeLessThan(230);
    expect(runs).not.toMatch(/rrrr|wwww/);
  });
  it('comes on one card a day, a day off after it, and the same card shows the same work all day', () => {
    const r = realm(), a = checkFor(r, 'claim:7', 'round', make('round'))!, again = checkFor(a.realm, 'claim:7', 'round', make('round'))!;
    expect([again.claim, again.made.problem.id, again.realm === a.realm]).toEqual([a.claim, a.made.problem.id, true]);
    expect(checkFor(a.realm, 'trade:wood', 'addsub', make('addsub'))).toBeNull();
    const kept = keepCall(a.realm, 'wrong');
    expect(kept.insight!.today!.call).toBe('wrong');
    expect(checkFor(noteCheck(kept, 'round', caught, a.claim.idea), 'claim:7', 'round', make('round'))).toBeNull(); // done
    expect(checkFor({ ...a.realm, day: r.day + 1 }, 'claim:7', 'round', make('round'))).toBeNull();
    expect(checkFor({ ...a.realm, day: r.day + CHECK_GAP }, 'claim:7', 'round', make('round'))).toBeTruthy();
  });
  it('waits for day 30, and stays out of comparing, reading, estimating and dividing', () => {
    expect(checkFor({ ...realm(), day: 29, guide: newGuide() }, 'claim:7', 'round', make('round'))).toBeNull();
    for (const s of ['cmp', 'read', 'fest', 'divd'] as SkillId[]) expect(checkFor(realm(), 'claim:7', s, make(s))).toBeNull();
  });
  it('leans toward the mistakes this student’s own answers have fit', () => {
    let own = 0, n = 0, base = 0;
    for (let k = 0; k < 300; k++) { const p = generate('addsub', 3, k * 13), a = makeClaim(p, true, k, ['regroup-skip']), b = makeClaim(p, true, k); if (!a || !b || !p.traps!.some((t) => t.misconception === 'regroup-skip')) continue; n++; own += a.idea === 'regroup-skip' ? 1 : 0; base += b.idea === 'regroup-skip' ? 1 : 0; }
    expect(n).toBeGreaterThan(40);
    expect(own).toBeGreaterThan(base * 1.3);
  });
  it('every card’s maker gives other numbers for another salt, on the step it’s asked for', () => {
    const r = { ...realm(), traded: { day: 40, kinds: [], asks: { wood: 'addsub', stone: 'pv', food: 'p10' } } } as Realm;
    for (const m of [(at?: { rung: number; salt: number }) => foundationProblem(r, 2, undefined, at), (at?: { rung: number; salt: number }) => partProblem(r, 'beams', undefined, at).problem, (at?: { rung: number; salt: number }) => partProblem(r, 'roof', undefined, at).problem, (at?: { rung: number; salt: number }) => claimProblem(r, 9, undefined, at).problem, (at?: { rung: number; salt: number }) => castingProblem(r, 1, undefined, at).problem]) {
      expect(new Set([m(), m({ rung: 2, salt: 1 }), m({ rung: 2, salt: 2 })].map((p) => p.ask)).size).toBe(3);
      expect(m({ rung: 2, salt: 1 }).rung).toBe(2);
    }
    for (let salt = 0; salt < 30; salt++) { const o = orderAt(r, 'wood', { rung: 2, salt }); if (o) { expect([o.problem.rung, o.skill]).toEqual([2, 'addsub']); expect(o.fair.gt(Q.int(1))).toBe(true); } }
    expect(hankOrder(r, 'wood').skill).toBe('addsub');
  });
});

describe('Insight: what it earns and what it buys', () => {
  it('either right call earns the same, so there’s no reason to lean one way; naming the mistake earns 1 more', () => {
    expect([trusted, caught, fooled, doubted].map(goodCall)).toEqual([true, true, false, false]);
    expect([trusted, { ...caught, named: false }, caught, fooled, doubted].map((c) => earned(c, ruler()).n)).toEqual([1, 1, 2, 0, 0]);
    expect([trusted, { ...caught, named: false }, caught, fooled, doubted].map((c) => earned(c, EAR).n)).toEqual([1, 2, 4, 0, 0]); // Sharp Ear: a catch, not a good trust
    for (const c of [trusted, caught, { ...caught, named: false }]) for (const who of [ruler(), EAR]) expect(checkSums(earnedLine(c, who, 5))).toEqual([]);
    expect(earnedLine(caught, EAR, 2)).toBe('1 for catching the mistake and 1 for saying what went wrong: 1 + 1 = 2 Insight. Sharp Ear doubles it: 2 × 2 = 4. You have 2 + 4 = 6.');
  });
  it('never touches the ladder or the tally, and counts as one of the day’s problems', () => {
    let r = realm(3);
    r = recordMove(r, 'addsub', 'first').realm;
    const after = noteCheck(r, 'addsub', fooled, 'regroup-skip');
    expect([after.skills, after.tally, after.ideas]).toEqual([r.skills, r.tally, r.ideas]);
    const moves = (x: Realm) => (x.dayMoves ?? []).reduce((n, m) => n + m, 0);
    expect(moves(after) - moves(r)).toBe(1);
    expect(mathPace({ ...after, day: 41 }).all.gt(mathPace({ ...r, day: 41 }).all)).toBe(true);
  });
  it('what’s left is earned less spent, and the panel’s sums are true', () => {
    let r = realm(undefined, { right: [3, 1], wrong: [4, 2], why: [3, 1] });
    expect(insightOf(r, ruler())).toMatchObject({ total: 10, favors: 0, left: 10 });
    expect(insightOf(r, EAR).left).toBe(17);
    r = askFavor(r, ruler(), 'hank').realm;
    expect(insightOf(r, ruler()).left).toBe(10 - FAVOR_COST);
    for (const who of [ruler(), EAR]) { const d = detail(r, who, 'insight', 0); expect(checkSums(`${detailText(d)}\n${detailWords(d)}`)).toEqual([]); expect(d.now).toBe(String(insightOf(r, who).left)); }
  });
  it('favors help once: Hank and BB owe one, Rusty clears fog, Cornelius adds charge [Sean 12/22]', () => {
    const rich = realm(undefined, { right: [30, 0] }), had = unpackBits(rich.explored).size;
    const hank = askFavor(rich, ruler(), 'hank').realm;
    expect([isOwed(hank, 'hank'), favorProblem(hank, ruler(), 'hank')]).toEqual([true, 'Hank already owes you one.']);
    expect(isOwed(useOwed(hank, 'hank'), 'hank')).toBe(false);
    const far = { x: 20, y: 20 }, rusty = askFavor(rich, ruler(), 'rusty', far); // wherever the student picks [Sean 12/24]
    expect(unpackBits(rusty.realm.explored).has(20 * COLS + 20)).toBe(true);
    expect(unpackBits(rusty.realm.explored).size).toBe(had + fogAt(rich, far).length);
    expect(rusty.line).toContain(`${unpackBits(rusty.realm.explored).size - had} hexes`);
    expect(fogAt(rich, far).length).toBe(217); // a circle 8 hexes out: 1 + 6 × (1 + 2 + … + 8)
    expect(() => askFavor(rusty.realm, ruler(), 'rusty', far)).toThrow(/no fog there/);
    expect(() => askFavor(rich, ruler(), 'rusty')).toThrow(/no fog there/);
    expect(favorProblem(rusty.realm, ruler(), 'rusty')).toBeNull();
    expect(favorProblem(rich, ruler(), 'cornelius')).toBe('No spell is charging.');
    const casting = { ...rich, magic: { ...rich.magic!, charging: { spell: 'golden-pollen' as const, town: 0, need: 12, done: 8, was: 8, quick: false } } }, x = askFavor(casting, ruler(), 'cornelius');
    expect([x.realm.magic!.charging!.done, checkSums(x.line)]).toEqual([12, []]);
    expect(x.line).toContain('8 + 4 = 12 of 12');
    expect(favorProblem(x.realm, ruler(), 'cornelius')).toMatch(/ready already/);
    expect(favorProblem(realm(undefined, { right: [FAVOR_COST - 1, 0] }), ruler(), 'hank')).toContain(`you have ${FAVOR_COST - 1}`);
    expect(() => askFavor(realm(), ruler(), 'hank')).toThrow();
    expect(FAVOR.hank.lt(Q.int(1))).toBe(true);
  });
  it('keeps what the teacher needs to judge it: the same mistake in the student’s own answers, before and since', () => {
    let r: Realm = { ...realm(3), tally: { addsub: [[6, 2, 0, 2, 0]] }, ideas: { 'addsub:regroup-skip': [3, 20] } };
    r = noteCheck(r, 'addsub', caught, 'regroup-skip');
    r = { ...r, tally: { addsub: [[10, 3, 0, 2, 0]] }, ideas: { 'addsub:regroup-skip': [4, 44] } };
    r = noteCheck(r, 'addsub', caught, 'regroup-skip'); // the first time is the one that counts
    expect(beforeAfter(r)).toEqual([{ skill: 'addsub', idea: 'regroup-skip', day: 40, before: [3, 10], since: [1, 5] }]);
  });
});

describe('Insight in a save', () => {
  it('starts empty, comes to older saves with the news, and a broken one is refused', () => {
    expect(newRealm(ruler(), 1).insight).toEqual(newInsight());
    const old = { ...realm(), insight: undefined }, up = upgradeRealm(JSON.parse(JSON.stringify(old)), ruler());
    expect(up.insight).toEqual(newInsight());
    expect(up.news.join(' ')).toContain('Check their work');
    expect(realmProblem(JSON.parse(JSON.stringify(noteCheck(checkFor(realm(), 'found:wall:0', 'mulw', make('mulw'))!.realm, 'mulw', caught, 'times-as-add'))))).toBeNull();
    for (const bad of [{ coins: 'xyz' }, { right: [1] }, { spent: { nobody: 1 } }, { spent: { hank: -1 } }, { today: { day: 1 } }, { ideas: { 'addsub:<b>': [1, 1, 1] } }, { owed: { rusty: true } }]) expect(realmProblem({ ...realm(), insight: { ...newInsight(), ...bad } } as unknown), JSON.stringify(bad)).toBe('insight');
  });
});
