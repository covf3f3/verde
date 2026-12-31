/** A fraction of a number (KY.5.NF.4a) and areas with fractional sides (KY.5.NF.4b): the ladders, their pictures, where they come up and when (M3c). */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { generate, twinOf } from '../src/math/generators';
import { evaluate, type SkillId } from '../src/math/problem';
import { DEFAULT_PACKS, LATER_SKILLS, PACKS, packsBy, rungCaps } from '../src/math/skills';
import { modelFor } from '../src/game/models';
import { eventProblem, eventSkills, foundationWords, wordsFrom, PLOTS, PORTIONS, withUnit } from '../src/game/tales';
import { EVENTS } from '../src/game/events';
import { ASKS, ORDER_SKILLS, hankOrder } from '../src/game/orders';
import { claimProblem, openSkills } from '../src/game/mathmove';
import { firstJob } from '../src/game/firstjob';
import { rivalProblem, sendGift, signTreaty } from '../src/game/embassy';
import { STEPS } from '../src/game/steps';
import { KEEPSAKES } from '../src/game/rewards';
import { KEEPSAKE_SPOTS } from '../src/game/scenes';
import { CLAIM_SKILLS } from '../src/math/claims';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';
import { WITH_FRACTIONS, WITH_SCALING, sixWeeks } from '../tools/game/shares';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const town = (): Realm => foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
const many = (skill: 'fmul' | 'farea', rung: number, n = 250) => Array.from({ length: n }, (_, i) => generate(skill, rung, 7000 + i * 31));
const on = (skill: 'fmul' | 'farea', rung: number) => ({ [skill]: { rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] } });
const answer = (p: ReturnType<typeof generate>) => Q.fromJSON(p.answer.value!);

describe('the ladders [Sean 12/23, 7:40 PM: approved, with step 1 whole-number products only]', () => {
  it('fmul 1: every answer is a whole number, and never the fraction’s top number', () => {
    for (const p of many('fmul', 1)) {
      const [n, f] = p.spec.args;
      expect(/^\d+$/.test(n) && f.includes('/')).toBe(true);
      expect(answer(p).d).toBe(1);
      expect(p.answer.display).not.toBe(f.split('/')[0]);
    }
  });
  it('fmul 2 comes out even, 3 doesn’t, 4 takes one part of a fraction and 5 takes more', () => {
    expect(many('fmul', 2).every((p) => answer(p).d === 1)).toBe(true);
    expect(many('fmul', 3).every((p) => answer(p).d > 1)).toBe(true);
    expect(many('fmul', 4).every((p) => p.spec.args[0].startsWith('1/'))).toBe(true);
    expect(many('fmul', 5).some((p) => p.spec.args[0].startsWith('1/'))).toBe(false);
  });
  it('farea: a whole side, one tile, tiles to count, a side longer than 1, then mixed numbers', () => {
    const over = (x: string) => !x.includes(' ') && x.includes('/') && Q.parse(x)!.gt(Q.int(1));
    expect(many('farea', 1).every((p) => /^\d+$/.test(p.spec.args[0]))).toBe(true);
    expect(many('farea', 2).every((p) => p.spec.args.every((x) => x.startsWith('1/')))).toBe(true);
    expect(many('farea', 3).every((p) => p.spec.args.every((x) => Q.parse(x)!.lt(Q.int(1))))).toBe(true);
    expect(many('farea', 4).every((p) => p.spec.args.filter(over).length === 1)).toBe(true);
    expect(many('farea', 5).every((p) => p.spec.args.every((x) => x.includes(' ')))).toBe(true);
  });
  it('takes the same value written another way: 12/3 for 4, and 6/8 for 3/4', () => {
    for (const s of ['fmul', 'farea'] as const) for (let r = 1; r <= 5; r++) for (const p of many(s, r, 30)) {
      const a = answer(p);
      expect(evaluate(p, { text: `${a.n * 2}/${a.d * 2}` }).correct).toBe(true);
    }
  });
  it('💡 stops before the answer, every sum it shows is true, and each step has its picture', () => {
    for (const s of ['fmul', 'farea'] as const) for (let r = 1; r <= 5; r++) for (const p of many(s, r, 120)) {
      const first = p.worked.slice(0, -1).join(' '), shown = modelFor(p, true)!, done = modelFor(p)!;
      expect(shown && done, p.ask).toBeTruthy();
      expect(first.includes(`= ${p.answer.display}.`) && !['1', '2', '3', '4', '6'].includes(p.answer.display) && r > 2 && s === 'fmul', `${p.ask} ${first}`).toBe(false);
      expect(shown.caption.includes(`= ${p.answer.display}.`), `${p.ask}: ${shown.caption}`).toBe(false);
      expect(done.caption, p.ask).toContain(p.answer.display === '1' && r === 2 ? '1' : p.answer.display);
      expect(checkSums([...p.worked, p.why, done.caption, ...p.traps!.map((t) => t.explain)].join(' ')), p.ask).toEqual([]);
    }
  });
  it('names each mistake in words that work in a story, where there’s no × sign to point at', () => {
    for (const s of ['fmul', 'farea'] as const) for (let r = 1; r <= 5; r++) for (const p of many(s, r, 60)) for (const t of p.traps!) expect(t.explain).not.toMatch(/the sign/i);
  });
});

describe('when they open [Sean 12/23: areas after multiplying; step 5 after Lesson 22]', () => {
  const caps = (day: string) => rungCaps(packsBy(day));
  it('a fraction of a number on Jan 25, areas on Jan 28, and mixed-number sides on Feb 12, 2027', () => {
    expect([caps('2027-01-24').fmul, caps('2027-01-25').fmul]).toEqual([0, 5]);
    expect([caps('2027-01-27').farea, caps('2027-01-28').farea, caps('2027-02-11').farea, caps('2027-02-12').farea]).toEqual([0, 4, 4, 5]);
    for (const p of PACKS.filter((x) => ['fracmul', 'fracarea', 'mixedarea'].includes(x.id))) expect(DEFAULT_PACKS).not.toContain(p.id);
    expect(LATER_SKILLS).toEqual(expect.arrayContaining(['divd', 'share', 'fmul', 'farea']));
  });
  it('nothing asks for them before that', () => {
    for (let day = 1; day <= 60; day++) {
      const r = { ...town(), day };
      for (const id of ['farm', 'market', 'hall'] as const) expect(['farea', 'fmul']).not.toContain(firstJob({ ...r, towns: [{ ...r.towns[0], built: ['hall', 'lumber'] }] }, 0, id, DEFAULT_PACKS).skill);
      expect(claimProblem(r, day, DEFAULT_PACKS).skill).not.toBe('farea');
    }
  });
  it('an advisor’s work to check waits until Sean has reviewed the mistakes', () => {
    expect(CLAIM_SKILLS).not.toContain('fmul');
    expect(CLAIM_SKILLS).not.toContain('farea');
  });
});

describe('where they come up', () => {
  it('in most of the events, at every step, with the numbers in a question', () => {
    const has = (s: 'fmul' | 'farea') => EVENTS.filter((e) => eventSkills(e.id).includes(s));
    expect(has('fmul').length).toBeGreaterThanOrEqual(18);
    expect(has('farea').length).toBeGreaterThanOrEqual(12);
    for (const s of ['fmul', 'farea'] as const) for (const e of has(s)) for (let rung = 1; rung <= 5; rung++) {
      const x = eventProblem({ ...town(), skills: on(s, rung), event: { id: e.id, state: 'waiting', skill: s } }, WITH_FRACTIONS), w = x.words(x.problem)!;
      expect(x.skill).toBe(s);
      for (const n of x.problem.spec.args) expect(w.ask, `${e.id} ${rung}`).toContain(n);
      expect(w.ask).toMatch(/\?”?$/);
      expect(x.words(x.twin(x.problem.traps![0].misconception, 5))!.ask).toBeTruthy();
    }
  });
  it('in foundations: decimals or fractional sides, whichever was practiced longest ago [Sean 12/23, 7:30 PM]', () => { // (a realm’s first building and a big build start with one: firstjob.ts)
    const at = (mulw: number, farea: number): Realm => ({ ...town(), skills: { mulw: { ...on('fmul', 1).fmul, history: [{ at: mulw, rung: 1, outcome: 'first' }] }, farea: { ...on('farea', 3).farea, history: [{ at: farea, rung: 3, outcome: 'first' }] } } });
    expect(firstJob(at(9, 5), 0, 'farm', WITH_FRACTIONS)).toMatchObject({ skill: 'farea', kind: 'foundation' });
    expect(firstJob(at(5, 9), 0, 'hall', WITH_FRACTIONS)).toMatchObject({ skill: 'mulw', kind: 'foundation' });
    const p = firstJob(at(9, 5), 0, 'farm', WITH_FRACTIONS).problem;
    expect(p.rung).toBe(3);
    expect(foundationWords(p, 'farm')!.ask).toMatch(/^The farm’s cornerstone is \d+\/\d+ of a yard long and \d+\/\d+ of a yard wide\. /);
    expect(foundationWords(generate('mulw', 1, 5), 'farm')).toBeNull();
  });
  it('in Hank’s orders, claims, and a neighbor’s gifts and treaties', () => {
    for (const s of ['fmul', 'farea', 'divd'] as const) {
      expect(ASKS[s]).toBeTruthy();
      expect(ORDER_SKILLS).toContain(s);
      const r = { ...town(), traded: { day: 1, kinds: [], asks: { wood: s } } } as Realm, o = hankOrder(r, 'wood', WITH_FRACTIONS);
      expect(o.skill).toBe(s);
      expect(o.fair.gt(Q.int(2)) && o.fair.lt(Q.int(3))).toBe(true);
      expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    }
    const asked = (what: 'gift' | 'treaty') => new Set(Array.from({ length: 40 }, (_, d) => rivalProblem({ ...town(), day: 50 + d }, 'otto', what, WITH_FRACTIONS).skill));
    expect([...asked('gift')].sort()).toEqual(['fmul', 'share']);
    expect([...asked('treaty')].sort()).toEqual(['farea', 'fmul', 'share']);
    // A neighbor talks about shares only when the problem was about shares.
    const met = { ...town(), day: 50, rivals: town().rivals!.map((v) => ({ ...v, met: 41, trust: 5 })) } as Realm, id = met.rivals![0].id;
    for (const right of [true, false]) for (const x of [sendGift({ ...met, wood: 9 }, id, 'wood', right, 'fmul'), signTreaty(met, id, right, 'farea')]) expect(x.shares).not.toMatch(/share/i);
    expect(sendGift({ ...met, wood: 9 }, id, 'wood', true).shares).toMatch(/share/i);
    for (const t of [PORTIONS.hank, PLOTS.hank, PLOTS.sawmill, PLOTS.pit]) expect(t.length).toBeGreaterThan(0);
    expect(wordsFrom(PLOTS.pit, generate('fmul', 1, 3))).toBeNull();
  });
  it('says amounts the way you’d say them', () => {
    const say = (skill: 'fmul' | 'farea', rung: number, seed = 40) => wordsFrom(skill === 'fmul' ? PORTIONS.hank : PLOTS.hank, generate(skill, rung, seed))!.ask!;
    for (let k = 0; k < 40; k++) {
      expect(say('farea', 1, k)).toMatch(/^Hank’s cloth is \d+ yards long and \d+\/\d+ of a yard wide\./);
      expect(say('farea', 4, k)).toMatch(/\d+\/\d+ yards/); // a side longer than 1: "5/4 yards"
      expect(say('farea', 5, k)).toMatch(/\d \d\/\d yards long and \d \d\/\d yards wide/);
    }
    expect(withUnit('3/4', 'acres')).toBe('3/4 of an acre');
    expect(withUnit('5/6', 'square yards')).toBe('5/6 of a square yard');
  });
});

describe('enough practice without a neighbor', () => {
  it('a student who only trades on Harvest Day meets each new skill at least 6 times in six game weeks, in several places', () => {
    const x = sixWeeks(50, 99, false, 12, 0.8, WITH_FRACTIONS);
    for (const s of ['share', 'fmul', 'farea', 'divd'] as const) expect(x.least[s], s).toBeGreaterThanOrEqual(6);
    expect(Object.keys(x.where.farea!).sort()).toEqual(['Hank', 'claims', 'events', 'foundations']);
    expect(Object.keys(x.where.fmul!).sort()).toEqual(['Hank', 'casting', 'events']);
  }, 60000);
});

describe('the realm keeps up with every skill', () => {
  it('has a plant, a keepsake and a spot on the lawn for each', () => {
    const open = openSkills(PACKS.map((p) => p.id)), growthOrder = (Object.keys(STEPS) as (SkillId | 'facts')[]).filter((s): s is SkillId => s !== 'facts'); // math facts have a plant of their own (M5)
    expect(growthOrder.length).toBe(16);
    expect(new Set(growthOrder)).toEqual(new Set(open));
    for (const s of growthOrder) expect(KEEPSAKES[s]).toBeTruthy();
    expect(KEEPSAKE_SPOTS.length).toBeGreaterThan(growthOrder.length);
    expect(new Set(growthOrder.map((s) => KEEPSAKES[s].title)).size).toBe(16);
  });
  it('a win-back twin of every mistake keeps its kind', () => {
    for (const s of ['fmul', 'farea'] as const) for (let r = 1; r <= 5; r++) { const p = generate(s, r, 99); for (const t of p.traps!) { const q = twinOf(p, t.misconception, 12); expect(q.skill === s && q.rung === r && q.ask !== p.ask).toBe(true); } }
  });
});
