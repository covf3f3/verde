/** Every kind of problem the realm makes from its own numbers, on every step, for the independent verifier and the tests. */
import { Q } from '../../src/math/rational';
import type { Problem, SkillId } from '../../src/math/problem';
import { DEFAULT_PACKS } from '../../src/math/skills';
import { generate, twinOf } from '../../src/math/generators';
import type { RulerChoice } from '../../src/game/data';
import { TRADES, foundTown, newRealm, type Realm, type TradeId } from '../../src/game/realm';
import { monsterStrength, slotsFrom } from '../../src/game/army';
import { distance } from '../../src/game/island';
import { rustyReport, type ReportSkill } from '../../src/game/reports';
import { claimStory, hankOrder, type OrderSkill } from '../../src/game/orders';
import { castingProblem, claimProblem, festivalPrice, festivalStory, partProblem, partStory, potionStory } from '../../src/game/mathmove';
import { SHARED, eventProblem, eventSkills, shareWords, storied, type Words } from '../../src/game/tales';
import { EVENTS } from '../../src/game/events';
import { rivalProblem } from '../../src/game/embassy';

export interface RealmProblem { from: 'rusty' | 'hank' | 'cornelius' | 'claim' | 'festival' | 'crew' | 'event'; p: Problem; story: string; event?: string; words?: Words; twin?: Problem; twinWords?: Words; near?: { got: string; want: string; within: number }; fair?: Q; hanks?: Q; kind?: TradeId }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const TOP: Partial<Record<SkillId, number>> = { read: 4, round: 4, p10: 4, pv: 4, fest: 4 };

/** A realm with every skill on one step, and `first` practiced longest ago. */
export function realmOn(rung: number, first: SkillId | null, seed: number): Realm {
  const r = foundTown(newRealm(ruler, 1766070000000 + seed * 86413), ruler, 'Clover Hollow');
  const skills = Object.fromEntries((['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share'] as SkillId[]).map((s) => {
    const on = Math.min(rung, TOP[s] ?? 5);
    return [s, { rung: on, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: s === first ? 1 : 5, rung: on, outcome: 'first' as const }] }];
  }));
  return { ...r, day: 3 + (seed % 60), gold: Q.of(100 + (seed * 137) % 1500, 100).toJSON(), skills, army: slotsFrom({ drone: 2 + (seed % 11) }).slots };
}

export function realmProblems(seeds = 24): RealmProblem[] {
  const out: RealmProblem[] = [];
  for (let s = 0; s < seeds; s++) for (let rung = 1; rung <= 5; rung++) {
    for (const skill of ['read', 'addsub', 'round'] as ReportSkill[]) {
      const r = realmOn(rung, skill, s);
      for (const m of r.monsters.filter((x) => distance(x, r.towns[0]) < 70).slice(0, 6)) {
        const rep = rustyReport(r, { ...m, asked: { day: r.day, skill } });
        out.push({ from: 'rusty', p: rep.problem, story: rep.story, near: { got: rep.foe.toJSON(), want: monsterStrength(m).toJSON(), within: 2 } });
      }
    }
    for (const skill of ['p10', 'pv', 'addsub', 'cmp'] as OrderSkill[]) for (const kind of Object.keys(TRADES) as TradeId[]) {
      const r = realmOn(rung, skill, s), o = hankOrder({ ...r, traded: { day: r.day, kinds: [], asks: { wood: skill, stone: skill, food: skill } } }, kind);
      out.push({ from: 'hank', p: o.problem, story: o.story, near: { got: o.fair.toJSON(), want: Q.dec(`${TRADES[kind].band}.5`).toJSON(), within: 1 }, fair: o.fair, hanks: o.hanks, kind });
    }
    for (const skill of ['fadd', 'fest'] as SkillId[]) { const c = castingProblem(realmOn(rung, skill, s), s); out.push({ from: 'cornelius', p: c.problem, story: potionStory(c.problem) }); }
    for (const skill of ['round', 'pv', 'p10', 'divd'] as SkillId[]) for (const kind of ['sawmill', 'pit'] as const) {
      const c = claimProblem(realmOn(rung, skill, s), s * 31 + (kind === 'pit' ? 7 : 0), [...DEFAULT_PACKS, 'decdiv']);
      out.push({ from: 'claim', p: c.problem, story: claimStory(c.problem, kind) });
    }
  }
  // BB's festivals (M2v): the answer is the price, about 0.2 to 0.3 gold for each citizen the step's numbers can reach
  for (let s = 0; s < seeds; s++) for (let rung = 1; rung <= 5; rung++) for (const citizens of [10, 13, 18, 26]) {
    const r0 = realmOn(rung, 'mulw', s), r = { ...r0, towns: [{ ...r0.towns[0], citizens }] }, p = festivalPrice(r);
    out.push({ from: 'festival', p, story: festivalStory(p), near: { got: Q.fromJSON(p.answer.value!).toJSON(), want: Q.dec('0.25').mul(Q.int(citizens)).toJSON(), within: 2 } });
  }
  // A big build's beams and roof (M2w): fractions of a yard, and tons of tiles
  for (let s = 0; s < seeds; s++) for (let rung = 1; rung <= 5; rung++) for (const part of ['beams', 'roof'] as const) {
    const c = partProblem(realmOn(rung, part === 'beams' ? 'fadd' : 'addsub', s), part);
    out.push({ from: 'crew', p: c.problem, story: partStory(c.problem, part, 'Town Hall') });
    if (part === 'roof') out.push({ from: 'crew', p: c.problem, story: partStory(c.problem, 'towers', 'Stinger Gate') }); // the wall's towers (M2z)
  }
  // Events (M2n): every kind of math in every event, on every step it has
  // Fair shares away from the events: BB's festival, Hank's wagon and the claimed spots (and a neighbor's, rivals.ts), each with a win-back
  for (const [place, tales] of Object.entries(SHARED)) for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < seeds; s++) {
    const p = generate('share', rung, 90001 * s + rung * 7 + place.length), w = shareWords(tales, p)!, twin = twinOf(p, 'share-order', s * 7 + 3);
    out.push({ from: 'event', p: storied(p), story: w.ask!, event: place, words: w, twin: storied(twin), twinWords: shareWords(tales, twin)! });
  }
  // A neighbor's gifts and treaties (M3b): fair shares, and before Lesson 18 multiplying or adding about the same gift or border
  for (const what of ['gift', 'treaty'] as const) for (const skill of ['share', 'mulw', 'addsub'] as SkillId[]) for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < seeds; s++) {
    const r = realmOn(rung, skill, s * 13 + rung), x = rivalProblem(r, s % 2 ? 'bea' : 'otto', what, skill === 'share' ? [...DEFAULT_PACKS, 'shares'] : DEFAULT_PACKS.filter((k) => k !== 'shares')), w = x.words(x.problem)!;
    if (x.skill !== skill) throw new Error(`${what}: asked for ${skill}, got ${x.skill}`);
    const ideas = [undefined, ...new Set((x.problem.traps ?? []).map((t) => t.misconception))], twin = x.twin(ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p: x.problem, story: w.ask!, event: what, words: w, twin, twinWords: x.words(twin)! });
  }
  const packs = [...DEFAULT_PACKS, 'decdiv', 'shares'];
  for (const e of EVENTS) for (const skill of eventSkills(e.id)) for (let rung = 1; rung <= (TOP[skill] ?? 5); rung++) for (let s = 0; s < Math.ceil(seeds / 6); s++) {
    const r = { ...realmOn(rung, skill, s * 17 + rung), event: { id: e.id, state: 'waiting' as const, skill } }, x = eventProblem(r, packs), w = x.words(x.problem)!;
    const ideas = [undefined, ...new Set((x.problem.traps ?? []).map((t) => t.misconception))], twin = x.twin(ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p: x.problem, story: w.ask ?? w.story!, event: e.id, words: w, twin, twinWords: x.words(twin)! });
  }
  return out;
}
