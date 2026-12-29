/** Scaling (KY.5.NF.5, M3h): the ladder, the three cards and their lanes, the mistakes it recognizes, where it comes up without an ally, and when it opens. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { generate, scaleWith, twinOf } from '../src/math/generators';
import { evaluate, type Problem } from '../src/math/problem';
import { DEFAULT_PACKS, LATER_SKILLS, packsBy, rungCaps } from '../src/math/skills';
import { modelFor } from '../src/game/models';
import { SIZES, eventSkills, tell, wordsFrom } from '../src/game/tales';
import { EVENTS } from '../src/game/events';
import { ASKS, ORDER_SKILLS } from '../src/game/orders';
import { noteMiss } from '../src/game/mathmove';
import { festivalAsks } from '../src/game/dues';
import { FEST_EACH } from '../src/game/mood';
import { rustyReport } from '../src/game/reports';
import { slotsFrom, monsterStrength } from '../src/game/army';
import { CLAIM_SKILLS } from '../src/math/claims';
import { realmProblem } from '../src/game/realm';
import { realmOn } from '../tools/verify/realm_problems';
import { WITH_SCALING, sixWeeks } from '../tools/game/shares';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

const many = (rung: number, n = 250): Problem[] => Array.from({ length: n }, (_, i) => generate('scale', rung, 5000 + i * 37));
const right = (p: Problem) => p.sort!.cards.map((c) => c.lane);

describe('the ladder [Sean 12/24: "Ladder looks good for scaling"]', () => {
  it('climbs from whole numbers and unit fractions to working backward', () => {
    const fronts = (p: Problem) => p.spec.args.slice(1);
    expect(many(1).every((p) => /^\d+$/.test(p.spec.args[0]) && fronts(p).every((x) => /^(1\/)?\d+$/.test(x)))).toBe(true);
    expect(many(2).every((p) => /^\d+$/.test(p.spec.args[0]) && fronts(p).every((x) => x.includes('/')))).toBe(true);
    expect(many(3).every((p) => p.spec.args[0].includes('/'))).toBe(true);
    expect(many(4).every((p) => fronts(p).filter((x) => x.includes(' ') || x.includes('.')).length >= 2)).toBe(true);
    expect(many(5).every((p) => p.spec.op === 'scale-back' && p.sort!.lanes.length === 4)).toBe(true);
  });
  it('doesn’t always use every lane, and four numbers go with three changes, so the last card is never what’s left over', () => {
    for (const r of [1, 2, 3, 4]) { const kinds = many(r).map((p) => new Set(right(p)).size), three = kinds.filter((n) => n === 3).length; expect(three).toBeGreaterThan(60); expect(three).toBeLessThan(170); expect(Math.min(...kinds)).toBe(2); }
  });
  it('keeps the end-of-unit test’s 3/5 and 3/4 out', () => {
    for (const r of [3, 4, 5]) for (const p of many(r)) expect(['3/5', '3/4']).not.toContain(p.spec.args[0]);
  });
});

describe('three cards in lanes', () => {
  it('needs all three, says how many are in place, and never says where a card goes', () => {
    for (let rung = 1; rung <= 5; rung++) for (const p of many(rung, 60)) {
      const good = right(p), lanes = p.sort!.lanes.length;
      expect(evaluate(p, { lanes: good })).toMatchObject({ correct: true });
      expect(evaluate(p, { lanes: [good[0], null, good[2]] })).toMatchObject({ readable: false });
      for (let k = 0; k < 3; k++) for (let j = 0; j < lanes; j++) if (j !== good[k]) {
        const f = evaluate(p, { lanes: good.map((g, i) => (i === k ? j : g)) });
        expect(f).toMatchObject({ correct: false, readable: true, off: [k] });
        expect(f.message).toMatch(/\?$/);
        expect(f.message).not.toMatch(new RegExp(`is ${p.sort!.lanes[good[k]].short}\\b`));
      }
    }
  });
  it('knows each mistake when it sees it, and only when it explains every card', () => {
    const p = scaleWith('12', ['5/6', '6/6', '7/6'], 2, 1)!;
    expect(right(p)).toEqual([0, 1, 2]);
    expect(evaluate(p, { lanes: [2, 2, 2] }).misconception).toBe('times-bigger');
    expect(evaluate(p, { lanes: [2, 1, 2] }).misconception).toBe('times-bigger');
    expect(evaluate(p, { lanes: [0, 0, 0] }).misconception).toBe('fraction-smaller');
    expect(evaluate(p, { lanes: [0, 1, 0] }).misconception).toBe('fraction-smaller');
    expect(evaluate(p, { lanes: [0, 2, 2] }).misconception).toBe('one-changes');
    expect(evaluate(p, { lanes: [2, 1, 0] }).misconception).toBeUndefined(); // turned around: no idea on the list does that
  });
  it('gives a win-back where the same mistake would show, and keeps odd answers word for word', () => {
    for (let r = 1; r <= 5; r++) { const p = generate('scale', r, 99); for (const x of p.sort!.ideas) { const q = twinOf(p, x.id, 12); expect(q.skill === 'scale' && q.rung === r && q.sort!.brief !== p.sort!.brief && q.sort!.ideas.some((y) => y.id === x.id)).toBe(true); } }
    const p = scaleWith('12', ['5/6', '6/6', '7/6'], 2, 1)!, r = noteMiss(realmOn(2, 'scale', 1), p, 'more, the same, less');
    expect(r.strange!.at(-1)).toMatchObject({ ask: '5/6 × 12, 6/6 × 12, 7/6 × 12', said: 'more, the same, less' });
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, strange: [{ ...r.strange!.at(-1)!, said: 'a name, or a note' }] })))).toBe('tally'); // nothing a student could type fits
    expect(evaluate(p, { lanes: [0, 1, 2] }).message).toContain('5/6 × 12 is less, 6/6 × 12 is the same, 7/6 × 12 is more');
  });
  it('draws the numbers in front against 1 for help, and the answers against the start once it’s solved', () => {
    for (let r = 1; r <= 5; r++) for (const p of many(r, 20)) {
      const help = modelFor(p, true)!, done = modelFor(p)!;
      expect(help.svg).not.toContain(`× ${p.spec.args[0]}`);
      expect(done.caption).toContain(`The dashed line is ${p.spec.args[0]}`);
      expect((done.svg.match(/stretchbar/g) ?? []).length).toBe(3);
    }
  });
});

describe('where it comes up [Sean 12/24: "other spots for scaling besides just assistance from an ally"]', () => {
  it('opens by itself on Lesson 21’s day', () => {
    expect([rungCaps(packsBy('2027-02-02')).scale, rungCaps(packsBy('2027-02-03')).scale]).toEqual([0, 5]);
    expect(LATER_SKILLS).toContain('scale');
    expect(CLAIM_SKILLS).not.toContain('scale'); // its mistakes haven't been checked against student work yet
  });
  it('has a story in most events, at Hank’s, at a claimed spot, in a potion and at a festival, for every step', () => {
    const at = EVENTS.filter((e) => eventSkills(e.id).includes('scale'));
    expect(at.length).toBeGreaterThanOrEqual(20);
    expect(ORDER_SKILLS).toContain('scale');
    expect(ASKS.scale).toBeTruthy();
    for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < 12; s++) {
      const p = generate('scale', rung, s * 71);
      for (const w of [...at.map((e) => tell(e.id, p)!), ...Object.values(SIZES).map((t) => wordsFrom(t, p)!)]) {
        expect(w.names).toHaveLength(3);
        expect(new Set(w.names).size).toBe(3);
        expect(w.story).toContain(p.spec.args[0]);
        for (const n of w.names!) expect(n.length, n).toBeLessThanOrEqual(15);
      }
    }
  });
  it('sets a festival’s price apart from the punch', () => {
    const r0 = realmOn(2, 'scale', 3), r = { ...r0, towns: [{ ...r0.towns[0], citizens: 14 }] }, x = festivalAsks(r, WITH_SCALING);
    expect(x.skill).toBe('scale');
    expect(x.gold.eq(FEST_EACH.mul(Q.int(14)))).toBe(true);
  });
  it('lets Rusty size up three bands, near their real strength, with the first one worked out for the call', () => {
    let asked = 0;
    for (let s = 0; s < 14; s++) for (const rung of [2, 4]) {
      const r = { ...realmOn(rung, 'read', s), army: slotsFrom({ drone: 8 }).slots };
      for (const m of r.monsters.slice(0, 14)) {
        const rep = rustyReport(r, { ...m, asked: { day: r.day, skill: 'scale' } }, WITH_SCALING);
        if (rep.skill !== 'scale') continue;
        asked++;
        const real = monsterStrength(m), gap = rep.foe.gt(real) ? rep.foe.sub(real) : real.sub(rep.foe);
        expect(gap.gt(Q.of(1, 2))).toBe(false);
        expect(rep.names).toHaveLength(3);
        const k = rep.names!.findIndex((n) => n.endsWith(' here')), lane = rep.problem.sort!.cards[k].lane;
        expect(lane).toBe(rep.foe.lt(Q.int(12)) ? 0 : rep.foe.gt(Q.int(12)) ? 2 : 1); // the card is the call
        expect(checkSums(rep.how)).toEqual([]);
      }
    }
    expect(asked).toBeGreaterThan(40);
    const first = realmOn(1, 'read', 2); // step 1's numbers don't fit a strength, so Rusty asks something else
    expect(rustyReport({ ...first, army: slotsFrom({ drone: 8 }).slots }, { ...first.monsters[0], asked: { day: first.day, skill: 'scale' } }, WITH_SCALING).skill).not.toBe('scale');
    expect(rustyReport(first, first.monsters[0], DEFAULT_PACKS).skill).not.toBe('scale');
  });
  it('comes up at least 6 times in six game weeks for a student with no neighbor, no army and one market day a week, and the other January skills still do', () => {
    const x = sixWeeks(70, 99, false, 12, 0.8, WITH_SCALING);
    for (const s of ['scale', 'share', 'fmul', 'farea', 'divd'] as const) expect(x.least[s], s).toBeGreaterThanOrEqual(6);
    expect(Object.keys(x.where.scale!).sort()).toEqual(['Hank', 'casting', 'claims', 'events', 'festivals']);
    expect(Object.keys(sixWeeks(70, 99, false, 12, 0.8, WITH_SCALING, 8).where.scale!)).toContain('Rusty');
  }, 60000);
});
