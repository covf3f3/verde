/** Fraction stories (KY.5.NF.6) and dividing with unit fractions (KY.5.NF.7), M3k: the ladders, the class flowchart in the hints, where they come up, and what the teacher sees. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { generate, twinOf } from '../src/math/generators';
import { evaluate, type Problem, type SkillId } from '../src/math/problem';
import { DEFAULT_PACKS, PACKS } from '../src/math/skills';
import { speakable } from '../src/math/words';
import { modelFor } from '../src/game/models';
import { flowOf, groupsOf, pickedOther, type Flow } from '../src/game/flow';
import { eventProblem, eventSkills, tell, wordsFrom, type Words } from '../src/game/tales';
import { AMOUNTS_AT, PIECES_AT } from '../src/game/fractales';
import { EVENTS } from '../src/game/events';
import { ORDER_SKILLS } from '../src/game/orders';
import { RIVAL_TALES } from '../src/game/embassy';
import { countAsk, countStory } from '../src/game/eventcount';
import { noteMiss } from '../src/game/mathmove';
import { CLAIM_SKILLS } from '../src/math/claims';
import { newRealm, realmProblem, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';
import { sixWeeks } from '../tools/game/shares';
import { realmOn } from '../tools/verify/realm_problems';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const ALL = PACKS.map((p) => p.id);
const many = (skill: 'fword' | 'udiv', rung: number, n = 300): Problem[] => Array.from({ length: n }, (_, i) => generate(skill, rung, 9000 + i * 41));
const share = (ps: Problem[], f: (p: Problem) => boolean) => ps.filter(f).length / ps.length;
/** Every place a skill's stories live, away from a neighbor. */
const homes = (s: 'fword' | 'udiv') => Object.values(s === 'fword' ? AMOUNTS_AT : PIECES_AT);
const storyOf = (p: Problem): Words => wordsFrom(homes(p.skill as 'fword' | 'udiv')[0], p)!;

describe('fraction stories: the ladder [Sean 12/24, 4:27 PM: approved]', () => {
  it('step 1 only multiplies, and always comes out whole', () => {
    for (const p of many('fword', 1)) { expect(p.spec.op).toBe('mul'); expect(Q.fromJSON(p.answer.value!).d).toBe(1); }
  });
  it('from step 2, about 1 story in 4 adds or takes away', () => {
    for (const rung of [2, 3, 4, 5]) {
      const other = share(many('fword', rung, 600), (p) => p.spec.op !== 'mul');
      expect(other, `step ${rung}`).toBeGreaterThan(0.12);
      expect(other, `step ${rung}`).toBeLessThan(0.36);
    }
  });
  it('knows a part taken for an amount, and an amount taken for a part', () => {
    let seen = 0, twice = 0;
    for (const rung of [2, 3, 4]) for (const p of many('fword', rung, 120)) {
      if (p.spec.op === 'mul' && !p.spec.args[0].includes('/')) continue; // so many groups: nothing is a part
      const [a, b] = p.spec.args.map((x) => Q.parse(x)!), other = p.spec.op === 'mul' ? (a.gt(b) ? a.sub(b) : b.sub(a)) : a.mul(b);
      if (other.eq(Q.fromJSON(p.answer.value!))) continue;
      const named = evaluate(p, { text: other.toMixed() }).misconception!; // now and then two mistakes give one number: 4/5 of the 4 and all of the 3/5 is 4 3/5 − 4/5, too
      if (named !== 'part-or-amount') twice += 1;
      seen += 1;
    }
    expect(twice / seen).toBeLessThan(0.03);
  });
});

describe('dividing with unit fractions: the ladder [Sean 12/24, 4:27 PM: "looks good to me"]', () => {
  it('one kind, then the other, then telling them apart, then both, then backward', () => {
    expect(many('udiv', 1).every((p) => p.spec.op === 'div' && p.spec.args[1].startsWith('1/'))).toBe(true);
    expect(many('udiv', 2).every((p) => p.spec.op === 'div' && p.spec.args[0].startsWith('1/'))).toBe(true);
    expect(many('udiv', 3).every((p) => p.spec.op === 'match' && p.entry === 'sort')).toBe(true);
    expect(new Set(many('udiv', 4).map((p) => `${p.spec.op} ${p.spec.args[0].includes('/')}`)).size).toBe(3);
    expect(new Set(many('udiv', 5).map((p) => p.spec.op))).toEqual(new Set(['udiv-size', 'udiv-start']));
  });
  it('step 3: three stories with the same two numbers, and about 6 in 10 leave a lane empty, so the last one isn’t what’s left over', () => {
    const ps = many('udiv', 3, 600);
    expect(share(ps, (p) => new Set(p.sort!.cards.map((c) => c.lane)).size === 2)).toBeGreaterThan(0.45);
    for (const p of ps) {
      const right = p.sort!.cards.map((c) => c.lane);
      expect(evaluate(p, { lanes: right }).correct).toBe(true);
      const swapped = right.map((l) => (l === 0 ? 1 : l === 1 ? 0 : l));
      if (swapped.some((l, i) => l !== right[i])) expect(evaluate(p, { lanes: swapped }).misconception).toBe('div-kinds');
    }
  });
  it('never says to flip or turn a fraction over', () => {
    for (const rung of [1, 2, 3, 4, 5]) for (const p of many('udiv', rung, 60)) expect([p.why, ...p.worked, ...(p.traps ?? []).map((t) => t.explain)].join(' ')).not.toMatch(/flip|reciprocal|turn.*over|keep.*change/i);
  });
  it('a win-back keeps the kind: pieces that fit stays pieces that fit, and one piece shared stays shared', () => {
    for (const p of many('udiv', 4, 80)) { const q = twinOf(p, 'div-kinds', 5); expect(`${q.spec.op} ${q.spec.args[0].includes('/')}`).toBe(`${p.spec.op} ${p.spec.args[0].includes('/')}`); expect(q.ask).not.toBe(p.ask); }
  });
});

describe('the hints [Sean 12/24, 4:27 PM: "clear, concrete, and help students connect back to Ms. Bohman’s flowchart"]', () => {
  const each = (f: (p: Problem, w: Words) => void) => { for (const s of ['fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) for (const p of many(s, rung, 60)) f(p, storyOf(p)); };
  it('💡 never says the answer: not the chart, not the steps before the last, not the picture', () => {
    each((p, w) => {
      const ans = p.answer.display, m = modelFor(p, true)!, own = new RegExp(`(?<![\\d/ ])${ans.replace(/[/]/g, '\\/')}(?![\\d/]| \\d+/)`);
      if (p.sort) { expect(p.worked.slice(0, -1).join(' ')).not.toMatch(/first story/); return; }
      const said = [...(w.flow ? [w.flow.done, ...w.flow.asks.flatMap((q) => [q.yes, q.no])] : []), m.caption].join(' ').replace(/\b1 (whole|group|share|piece)/g, '');
      if (!p.spec.args.includes(ans) && !['1', '2', '3'].includes(ans)) expect(said, `${p.ask} ${ans}`).not.toMatch(own);
      expect(p.worked.slice(0, -1).join(' '), p.ask).not.toContain(`= ${ans}. So`);
    });
  });
  it('the chart asks the class’s own two questions, last, and lands on the operation that solves the story', () => {
    const lands: Record<string, Flow['op']> = { 'No No': '+', 'No Yes': '×', 'Yes No': '−', 'Yes Yes': '÷' };
    each((p, w) => {
      if (p.sort) { expect(w.flow).toBeUndefined(); return; }
      const f = w.flow!, [t, e] = f.asks.slice(-2);
      expect([t.q, e.q]).toEqual(['Do you know the TOTAL?', 'Do you have equal parts/groups?']);
      expect(lands[`${t.options[t.right]} ${e.options[e.right]}`]).toBe(f.op);
      for (const q of f.asks) { expect(q.yes.length + q.no.length).toBeGreaterThan(20); expect(Math.max(q.yes.length, q.no.length), q.no).toBeLessThan(135); }
    });
  });
  it('says a part of something is equal groups of fifths, the way the class does (M3m) [Sean 12/25]', () => {
    expect(['1/2', '2/5', '3/10'].map(groupsOf)).toEqual(['halves', 'fifths', 'tenths']);
    each((p, w) => {
      if (w.kind !== 'of') return;
      const parts = groupsOf(p.spec.args[0]), yes = w.flow!.asks[w.flow!.asks.length - 1];
      expect(w.setup).toContain(`equal groups of ${parts}. Multiply: ${p.spec.args[0]} × `);
      for (const t of [yes.yes, yes.no]) expect(t).toContain(`equal groups of ${parts}.`);
      for (const q of w.flow!.asks) expect(`${q.yes} ${q.no}`).not.toMatch(/1 (whole )?group|of a group/); // one meaning for "group"
    });
    let told = 0; // a fraction of a number, too (Lesson 19)
    for (const rung of [2, 3, 4, 5]) for (let k = 1; k <= 20; k++) for (const p of [generate('fmul', rung, k)]) for (const e of EVENTS) { const w = tell(e.id, p); if (w?.kind === 'of') { told += 1; expect(w.setup).toContain(`equal groups of ${groupsOf(p.spec.args[0])}. Multiply`); } }
    expect(told).toBeGreaterThan(200);
  });
  it('asks what the fraction is a part of first, whenever it could be a part or an amount', () => {
    each((p, w) => {
      const f = w.flow, first = f?.asks[0];
      if (p.skill === 'fword' && p.spec.op === 'mul' && Q.parse(p.spec.args[0])!.lt(Q.int(1))) { expect(first!.id).toBe('of'); expect(first!.options[first!.right]).toMatch(/^the /); }
      if (p.skill === 'fword' && p.spec.op === 'sub' && (p.rung === 2 || p.rung === 4)) { expect(first!.id).toBe('of'); expect(first!.options[first!.right]).toMatch(/^1 /); }
    });
  });
  it('can all be read aloud, and every sum on it is true', () => {
    each((p, w) => {
      const all = [...(w.flow ? w.flow.asks.flatMap((q) => [q.q, ...q.options, q.yes, q.no]) : []), ...p.worked, p.why, modelFor(p)!.caption];
      for (const t of all) expect(speakable(t), t).not.toMatch(/\d/);
      for (const t of [...p.worked, p.why, modelFor(p)!.caption, modelFor(p, true)!.caption, ...(p.traps ?? []).map((x) => x.explain)]) expect(checkSums(t), p.ask).toEqual([]);
    });
  });
  it('tells an answer from a different operation from a slip in the working out', () => {
    const p = generate('fword', 1, 9000), f = storyOf(p).flow!, [a, b] = p.spec.args.map((x) => Q.parse(x)!);
    expect(pickedOther(f, a.add(b).toMixed())).toBe(true);
    expect(pickedOther(f, b.div(a).toMixed())).toBe(true);
    expect(pickedOther(f, p.answer.display)).toBe(false);
    expect(pickedOther(f, b.div(Q.int(a.d)).toMixed())).toBe(false); // one part of it: right operation, not finished
    expect(pickedOther(f, 'seven')).toBe(false);
    expect(flowOf(generate('mulw', 1, 3), 'groups', undefined, undefined, undefined, (x) => x)).toBeNull();
  });
});

describe('where they come up', () => {
  it('in most of the events, at Hank’s, in potions, building parts, claims and festivals, and with the neighbors, but not yet in advisors’ work', () => {
    const events = (s: SkillId) => EVENTS.filter((e) => eventSkills(e.id).includes(s)).length;
    expect(events('fword')).toBeGreaterThanOrEqual(18);
    expect(events('udiv')).toBeGreaterThanOrEqual(16);
    for (const s of ['fword', 'udiv'] as const) { expect(ORDER_SKILLS).toContain(s); expect(CLAIM_SKILLS).not.toContain(s); for (const what of Object.values(RIVAL_TALES)) expect(what[s]!.length).toBeGreaterThan(0); }
  });
  it('every place has a story for every sort of problem on every step, with a win-back in the same words', () => {
    for (const s of ['fword', 'udiv'] as const) for (const tales of homes(s)) for (const rung of [1, 2, 3, 4, 5]) for (const p of many(s, rung, 40)) {
      const w = wordsFrom(tales, p), t = wordsFrom(tales, twinOf(p, undefined, 7));
      expect(w && t && (w.ask ?? w.story), `${s} ${rung} ${p.ask}`).toBeTruthy();
      expect(w!.ask ?? w!.story).not.toMatch(/\{|undefined/);
    }
  });
  it('nothing asks for them before their lessons', () => {
    for (let s = 0; s < 40; s++) { const r = { ...realmOn(2, 'fword', s), event: { id: EVENTS[s % EVENTS.length].id, state: 'waiting' as const } } as Realm; if (eventSkills(r.event!.id).length) expect(['fword', 'udiv']).not.toContain(eventProblem(r, DEFAULT_PACKS).skill); }
  });
  // The calendar never opens all seven new skills on one day, so this is harder than January: there each one gets its 6 (calendar.test.ts).
  it('comes up about 5 times in six game weeks even if all seven new skills opened at once, with no neighbor, no army and one market day a week', () => {
    const x = sixWeeks(8, 99, false, 12, 0.8, ALL);
    for (const s of ['fword', 'udiv', 'share', 'fmul', 'farea', 'scale', 'divd'] as const) { expect(x.least[s], s).toBeGreaterThanOrEqual(4); expect(x.skills[s] / (x.skills[s] > 50 ? 12 : 1), s).toBeGreaterThanOrEqual(5); } // 5 on average, 4 at the least: over 48 realms it's the same on the maps before M5d and since (12/31)
  }, 60000);
});

describe('what’s kept for the teacher', () => {
  it('counts first answers by what the story needs, the chart’s taps, and three-story answers word for word', () => {
    let r = newRealm(ruler, 1766070000000);
    r = countStory(countStory(countStory(r, 'mul', 'right', true), 'mul', 'operation', false), 'div', 'wrong', false);
    r = countAsk(countAsk(countAsk(r, 'total', true), 'total', false), 'of', true);
    expect(r.stories).toEqual({ day: r.day, by: { mul: [1, 0, 1], div: [0, 1, 0] }, asks: { total: [1, 1], of: [1, 0] }, out: [0, 1, 1] });
    const p = generate('udiv', 3, 9000), said = p.sort!.cards.map(() => p.sort!.lanes[2].short).join(', ');
    r = noteMiss(r, p, said, undefined);
    expect(r.strange!.at(-1)!.said).toBe(said);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, stories: { ...r.stories!, by: { juggling: [1, 0, 0] } } })))).toBe('tally');
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, stories: { ...r.stories!, out: [1, 2] } })))).toBe('tally');
  });
});
