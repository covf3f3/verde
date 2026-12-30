/** Every kind of problem the realm makes from its own numbers, on every step, for the independent verifier and the tests. */
import { Q } from '../../src/math/rational';
import type { Problem, SkillId } from '../../src/math/problem';
import { DEFAULT_PACKS, LATER_SKILLS, PACKS } from '../../src/math/skills';
import { generate, twinOf } from '../../src/math/generators';
import type { RulerChoice } from '../../src/game/data';
import { TRADES, foundTown, newRealm, type Realm, type TradeId } from '../../src/game/realm';
import { monsterStrength, slotsFrom } from '../../src/game/army';
import { distance } from '../../src/game/island';
import { rustyReport, type ReportSkill } from '../../src/game/reports';
import { claimStory, hankOrder, type OrderSkill } from '../../src/game/orders';
import { newPlans } from '../../src/game/plans';
import { POTIONS, BREWS, castingAsk, type Brew } from '../../src/game/brew';
import { castingProblem, claimProblem, festivalPrice, festivalStory, partProblem, partStory, potionStory } from '../../src/game/mathmove';
import { TAX_SKILLS, festivalAsks, taxAsks } from '../../src/game/dues';
import { firstJob, jobKey, jobStory, jobWords } from '../../src/game/firstjob';
import { PLOTS, PORTIONS, SHARED, SIZES, eventProblem, eventSkills, foundationWords, shareWords, storied, wordsFrom, type Words } from '../../src/game/tales';
import { AMOUNTS_AT, PIECES_AT } from '../../src/game/fractales';
import { EVENTS } from '../../src/game/events';
import { rivalProblem } from '../../src/game/embassy';

export interface RealmProblem { from: 'rusty' | 'hank' | 'cornelius' | 'claim' | 'festival' | 'crew' | 'job' | 'taxes' | 'event'; p: Problem; story: string; event?: string; words?: Words; twin?: Problem; twinWords?: Words; near?: { got: string; want: string; within: number }; gold?: string; brew?: Brew | null; fair?: Q; hanks?: Q; kind?: TradeId }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const TOP: Partial<Record<SkillId, number>> = { read: 4, round: 4, p10: 4, pv: 4, fest: 4 };

/** No idea, then each mistake that could show in this problem: its win-back takes turns with them. */
const ideasIn = (p: Problem): (string | undefined)[] => [undefined, ...new Set([...(p.traps ?? []).map((t) => t.misconception), ...(p.sort?.ideas ?? []).map((x) => x.id)])];
/** Every skill open, whatever today's date is. */
const LATER_PACKS = PACKS.filter((k) => !k.openByDefault).map((k) => k.id), OPEN = [...new Set([...DEFAULT_PACKS, ...LATER_PACKS])];

/** A realm with every skill on one step, and `first` practiced longest ago. */
export function realmOn(rung: number, first: SkillId | null, seed: number): Realm {
  const r = foundTown(newRealm(ruler, 1766070000000 + seed * 86413), ruler, 'Clover Hollow');
  const skills = Object.fromEntries((['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'] as SkillId[]).map((s) => {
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
    // Three bands against the army's strength (M3h): only the steps whose numbers fit
    for (const m of realmOn(rung, 'scale', s).monsters.slice(0, 12)) {
      const r = realmOn(rung, 'scale', s), rep = rustyReport(r, { ...m, asked: { day: r.day, skill: 'scale' } }, OPEN);
      if (rep.skill === 'scale') out.push({ from: 'rusty', p: rep.problem, story: rep.story, near: { got: rep.foe.toJSON(), want: monsterStrength(m).toJSON(), within: 1 } });
    }
    // Part of our strength, or so many monsters each this strong (NF.6, M3k): only the steps and bands whose numbers fit
    for (const m of realmOn(rung, 'fword', s).monsters.slice(0, 14)) {
      const r = realmOn(rung, 'fword', s), rep = rustyReport(r, { ...m, asked: { day: r.day, skill: 'fword' } }, OPEN);
      if (rep.skill !== 'fword') continue;
      const twin = twinOf(rep.problem, undefined, s * 7 + 3), w = rep.words!(rep.problem)!;
      out.push({ from: 'event', p: rep.problem, story: w.ask!, event: 'rusty', words: w, near: { got: rep.foe.toJSON(), want: monsterStrength(m).toJSON(), within: 1 }, twin, twinWords: rep.words!(twin)! });
    }
    for (const skill of ['p10', 'pv', 'addsub', 'cmp', 'divd', 'read', 'round'] as OrderSkill[]) for (const kind of Object.keys(TRADES) as TradeId[]) {
      const r = realmOn(rung, skill, s), o = hankOrder({ ...r, traded: { day: r.day, kinds: [], asks: { wood: skill, stone: skill, food: skill } } }, kind, OPEN);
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
  // The rest of what a festival and the taxes ask (M4b): the gold is the answer, or the number the student works with, and it lands in the band
  for (let s = 0; s < seeds; s++) for (let rung = 1; rung <= 5; rung++) for (const citizens of [10, 26]) for (const skill of ['addsub', 'fadd'] as const) {
    const r0 = realmOn(rung, skill, s), x = festivalAsks({ ...r0, towns: [{ ...r0.towns[0], citizens }], asks: { day: r0.day, by: { festival: skill } } }), near = { got: x.gold.toJSON(), want: Q.dec('0.25').mul(Q.int(citizens)).toJSON(), within: 2 };
    if (x.skill !== skill) throw new Error(`festival: asked for ${skill}, got ${x.skill}`);
    if (!x.words) { out.push({ from: 'festival', p: x.problem, story: x.story, near, gold: x.gold.toJSON() }); continue; }
    const ideas = ideasIn(x.problem), twin = x.twin!(ideas[s % ideas.length], s * 7 + 3), w = x.words(x.problem)!;
    out.push({ from: 'event', p: x.problem, story: w.ask!, event: 'festival', words: w, near, twin, twinWords: x.words(twin)! });
  }
  for (let s = 0; s < seeds; s++) for (let rung = 1; rung <= 5; rung++) for (const citizens of [4, 9, 14, 22]) for (const skill of TAX_SKILLS) {
    const r0 = realmOn(rung, skill, s), x = taxAsks({ ...r0, towns: [{ ...r0.towns[0], citizens }], asks: { day: r0.day, by: { taxes: skill } } });
    if (x.skill === skill) out.push({ from: 'taxes', p: x.problem, story: x.story, gold: x.gold.toJSON() }); // (a step whose numbers aren't money hands the taxes to another skill)
  }
  // The crew's first job (M4b), on every step of every skill it can ask
  for (const skill of ['mulw', 'farea', 'fadd', 'fest', 'fword', 'addsub', 'round', 'read', 'p10', 'divd', 'share', 'udiv'] as SkillId[]) for (let rung = 1; rung <= (TOP[skill] ?? 5); rung++) for (let s = 0; s < seeds; s++) {
    const r0 = realmOn(rung, skill, s * 11 + rung), id = (['market', 'workshop', 'dwelling', 'lumber'] as const)[s % 4], x = firstJob({ ...r0, towns: [{ ...r0.towns[0], built: ['hall', 'farm'] }], asks: { day: r0.day, by: { [jobKey(id, 0)]: skill } } }, 0, id, OPEN);
    if (x.skill !== skill) throw new Error(`first job: asked for ${skill}, got ${x.skill}`);
    if (!jobWords(x.problem, 'market')) out.push({ from: 'job', p: x.problem, story: jobStory(x.problem, 'market') }); // (the ones that ask in words are checked with their places, below)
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
  // A fraction of a number and areas with fractional sides (M3c): Hank's wagon and cloth, the claimed spots and the foundations, each with a win-back
  const spots: [string, SkillId, (q: Problem) => Words | null][] = [['hank', 'fmul', (q) => wordsFrom(PORTIONS.hank, q)], ...Object.entries(PLOTS).map(([k, t]) => [k, 'farea', (q: Problem) => wordsFrom(t, q)] as [string, SkillId, (q: Problem) => Words | null]), ['foundation', 'farea', (q) => foundationWords(q, 'lumber camp')], ...Object.entries(SIZES).map(([k, t]) => [k, 'scale', (q: Problem) => wordsFrom(t, q)] as [string, SkillId, (q: Problem) => Words | null]),
    // Fraction stories and little pieces (M3k): Hank's wagon, the potions, the beams and roofs, BB's festival and the claimed spots
    ...Object.entries(AMOUNTS_AT).map(([k, t]) => [k, 'fword', (q: Problem) => wordsFrom(t, q)] as [string, SkillId, (q: Problem) => Words | null]), ...Object.entries(PIECES_AT).map(([k, t]) => [k, 'udiv', (q: Problem) => wordsFrom(t, q)] as [string, SkillId, (q: Problem) => Words | null])];
  for (const [place, skill, words] of spots) for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < seeds; s++) {
    const p = generate(skill, rung, 70001 * s + rung * 11 + place.length), w = words(p)!, ideas = ideasIn(p), twin = twinOf(p, ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p, story: w.ask ?? w.story!, event: place, words: w, twin, twinWords: words(twin)! });
  }
  // A neighbor's gifts, treaties and truces (M3b, M3e), and the locks on their spells (M3f): fair shares, and before Lesson 18 multiplying or adding about the same gift or border
  for (const what of ['gift', 'treaty', 'peace', 'spell', 'aid'] as const) for (const skill of (what === 'gift' ? ['share', 'fmul', 'scale', 'fword', 'udiv', 'mulw', 'addsub'] : ['share', 'fmul', 'farea', 'scale', 'fword', 'udiv', 'mulw', 'addsub']) as SkillId[]) for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < seeds; s++) {
    const r = realmOn(rung, skill, s * 13 + rung), x = rivalProblem(r, (['otto', 'bea', 'antonio', 'peng'] as const)[s % 4], what, LATER_SKILLS.includes(skill) ? (what === 'aid' && skill !== 'scale' ? OPEN.filter((k) => k !== 'scaling') : OPEN) : DEFAULT_PACKS.filter((k) => !LATER_PACKS.includes(k))), w = x.words(x.problem)!;
    if (x.skill !== skill) throw new Error(`${what}: asked for ${skill}, got ${x.skill}`);
    const ideas = ideasIn(x.problem), twin = x.twin(ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p: x.problem, story: w.ask ?? w.story!, event: what, words: w, twin, twinWords: x.words(twin)! });
  }
  // Cornelius's potion room (M4e): every line, with the parts it's cut into
  for (const skill of POTIONS.filter((k) => BREWS[k])) for (let rung = 1; rung <= 5; rung++) for (let s = 0; s < seeds; s++) {
    const x = castingAsk({ ...realmOn(rung, skill, s * 19 + rung), plans: newPlans() }, s % 20, OPEN), w = x.words?.(x.problem);
    if (x.skill !== skill) throw new Error(`potions: asked for ${skill}, got ${x.skill}`);
    if (!w) { if (x.brew) throw new Error('potions: parts and no story'); continue; }
    const ideas = ideasIn(x.problem), twin = x.twin!(ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p: x.problem, story: w.ask ?? w.story!, event: 'potion', words: w, brew: x.brew, twin, twinWords: x.words!(twin)! });
  }
  const packs = OPEN;
  for (const e of EVENTS) for (const skill of eventSkills(e.id)) for (let rung = 1; rung <= (TOP[skill] ?? 5); rung++) for (let s = 0; s < Math.ceil(seeds / 6); s++) {
    const r = { ...realmOn(rung, skill, s * 17 + rung), event: { id: e.id, state: 'waiting' as const, skill } }, x = eventProblem(r, packs), w = x.words(x.problem)!;
    const ideas = ideasIn(x.problem), twin = x.twin(ideas[s % ideas.length], s * 7 + 3);
    out.push({ from: 'event', p: x.problem, story: w.ask ?? w.story!, event: e.id, words: w, twin, twinWords: x.words(twin)! });
  }
  return out;
}
