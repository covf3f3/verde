/**
 * Verde · how often a new skill comes up in six game weeks once its lesson opens it, and what the neighbor adds: fair shares
 * (KY.5.NF.3, M3b), then a fraction of a number and areas with fractional sides (KY.5.NF.4a and 4b, M3c), then scaling (KY.5.NF.5, M3h),
 * where an army of 8 Drone Fighters lets Rusty size up three bands against it.
 *
 *   npx tsx tools/game/shares.ts [realms, 60]
 *
 * [Sean 12/23, 6:04 PM: "these skills should show up in multiple spots, not only when interacting with rivals."] The gate:
 * at least 6 problems of each new skill in six game weeks for a student who never talks to a neighbor. The player is Claude's
 * assumption, not a measured student (tools/game/checks.ts's player). Compare settings; don't read a number as a real class.
 */
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import type { Problem } from '../../src/math/problem';
import { DEFAULT_PACKS } from '../../src/math/skills';
import type { SkillId } from '../../src/math/problem';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { eventDef, rollEvent } from '../../src/game/events';
import { claimProblem, partProblem, recordMove } from '../../src/game/mathmove';
import { castingAsk } from '../../src/game/brew';
import { festivalAsks, taxAsks } from '../../src/game/dues';
import { firstJob } from '../../src/game/firstjob';
import { rustyReport } from '../../src/game/reports';
import { hankOrder, keepOrders } from '../../src/game/orders';
import { eventProblem } from '../../src/game/tales';
import { change, rival, TRUST_MOST } from '../../src/game/rivals';
import { giftProblem, rivalProblem, sendGift, signTreaty, treatyProblem } from '../../src/game/embassy';
import { playedBefore } from '../../src/game/guide';
import { slotsFrom } from '../../src/game/army';

/** What's open: from Lesson 18 on, and from Lesson 20 on (mixed-number sides wait for Lesson 22, but they're one more step, not one more skill). */
export const WITH_SHARES = [...DEFAULT_PACKS.filter((p) => !['shares', 'decdiv', 'fracmul', 'fracarea', 'mixedarea', 'scaling'].includes(p)), 'decdiv', 'shares'], WITH_FRACTIONS = [...WITH_SHARES, 'fracmul', 'fracarea', 'mixedarea'], WITH_SCALING = [...WITH_FRACTIONS, 'scaling'];
export interface Counts { least: Partial<Record<SkillId, number>>; where: Partial<Record<SkillId, Record<string, number>>>; share: number; places: Record<string, number>; skills: Record<string, number>; total: number; fewest: number; weeks: number[] }

/** The math one game day brings this player: `solve` answers it and gives back whether it was right. */
export function mathDay(r0: Realm, d: number, k: number, packs: string[], market: 1 | 99, dice: ReturnType<typeof rng>, solve: (r: Realm, place: string, p: Problem) => Realm): Realm {
  let r = rollEvent({ ...r0, day: d, event: null, gold: Q.int(30).toJSON(), food: Q.int(40).toJSON(), wood: 20, stone: 20 });
  if (d % 7 === 0) r = solve(r, 'taxes', taxAsks(r, packs).problem);
  if (d % 13 === 4) r = solve(r, 'foundations', firstJob(r, 0, (['farm', 'lumber', 'dwelling', 'market', 'stage'] as const)[d % 5], packs).problem);
  if (d % 16 === 9) r = solve(r, 'big builds', partProblem(r, d % 2 ? 'beams' : 'roof', packs).problem);
  if (r.event && !eventDef(r.event.id)!.reading) r = solve(r, 'events', eventProblem(r, packs).problem);
  if (d % 7 === 0 || market === 1) { r = keepOrders(r, packs); for (const t of ['wood', 'sell-stone', 'food'] as const) if (d % 7 === 0 || dice.chance(0.4)) r = solve(r, 'Hank', hankOrder(r, t, packs).problem); }
  if (d % 12 === 2) r = solve(r, 'claims', claimProblem(r, d, packs).problem);
  if (d % 3 === 0) r = solve(r, 'Rusty', rustyReport(r, r.monsters[(d * 7 + k) % 12], packs).problem);
  if (d % 8 === 5) r = solve(r, 'casting', castingAsk(r, d % 15, packs).problem);
  if (d % 10 === 6) r = solve(r, 'festivals', festivalAsks(r, packs).problem);
  return r;
}

/** Six game weeks from `from`, for a student who trades daily or only when Hank's caravan comes, with or without the neighbor. */
export function sixWeeks(from: number, market: 1 | 99, neighbor: boolean, realms = 60, right = 0.8, PACKS = WITH_SHARES, drones = 0): Counts {
  const out: Counts = { least: {}, where: {}, share: 0, places: {}, skills: {}, total: 0, fewest: Infinity, weeks: [0, 0, 0, 0, 0, 0] };
  for (let k = 0; k < realms; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
    const dice = rng(k * 7919 + from), id = k % 2 ? 'otto' as const : 'bea' as const;
    let r: Realm = { ...foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), guide: playedBefore() }, clock = 1, mine = 0;
    const seen: Partial<Record<SkillId, number>> = {};
    r = { ...r, towns: r.towns.map((t) => ({ ...t, citizens: 12 })) };
    if (drones) r = { ...r, army: slotsFrom({ drone: drones }).slots };
    if (neighbor) r = change(r, id, { met: from, how: 'letter' });
    const solve = (place: string, p: Problem): boolean => {
      const now = Date.now;
      Date.now = () => clock++;
      const ok = dice.chance(right);
      r = recordMove(r, p.skill, ok ? 'first' : dice.chance(0.6) ? 'second' : 'missed', undefined, PACKS).realm;
      Date.now = now;
      seen[p.skill] = (seen[p.skill] ?? 0) + 1;
      const at = (out.where[p.skill] ??= {});
      at[place] = (at[place] ?? 0) + 1;
      out.total++; out.skills[p.skill] = (out.skills[p.skill] ?? 0) + 1;
      if (p.skill === 'share') { out.share++; mine++; out.places[place] = (out.places[place] ?? 0) + 1; out.weeks[Math.floor((r.day - from) / 7)]++; }
      return ok;
    };
    for (let d = from; d < from + 42; d++) {
      r = mathDay(r, d, k, PACKS, market, dice, (now, place, p) => { r = now; solve(place, p); return r; });
      if (neighbor) {
        if (!giftProblem(r, id)) r = sendGift(r, id, 'wood', solve('neighbor', rivalProblem(r, id, 'gift', PACKS).problem)).realm;
        if (!treatyProblem(r, id)) r = signTreaty(r, id, solve('neighbor', rivalProblem(r, id, 'treaty', PACKS).problem)).realm;
        if (rival(r, id).trust > TRUST_MOST) throw new Error('too much trust');
      }
    }
    out.fewest = Math.min(out.fewest, mine);
    for (const s of ['share', 'fmul', 'farea', 'divd', 'scale', 'fword', 'udiv'] as SkillId[]) out.least[s] = Math.min(out.least[s] ?? Infinity, seen[s] ?? 0);
  }
  const per = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([a, b]) => [a, b / realms]));
  return { ...out, where: Object.fromEntries(Object.entries(out.where).map(([s, w]) => [s, per(w!)])), share: out.share / realms, total: out.total / realms, places: per(out.places), skills: per(out.skills), weeks: out.weeks.map((x) => x / realms) };
}

if (process.argv[1]?.endsWith('shares.ts')) {
  const n = Number(process.argv[2] ?? 60), f = (x: number) => x.toFixed(1), list = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${f(b)}`).join(', ');
  for (const from of [8, 50]) for (const [who, market] of [['trades daily', 1], ['trades on Harvest Day only', 99]] as const) for (const neighbor of from === 8 ? [false] : [false, true]) {
    const x = sixWeeks(from, market, neighbor, n);
    console.log(`\nLesson 18 on day ${from}, ${who}, ${neighbor ? 'with' : 'without'} the neighbor: ${f(x.share)} fair shares of ${f(x.total)} problems (the fewest in any realm: ${x.fewest})`);
    console.log(`  places: ${list(x.places)}\n  by week: ${x.weeks.map(f).join(', ')}\n  skills: ${list(x.skills)}`);
  }
  for (const from of [8, 50]) for (const [who, market] of [['trades daily', 1], ['trades on Harvest Day only', 99]] as const) for (const neighbor of from === 8 ? [false] : [false, true]) {
    const x = sixWeeks(from, market, neighbor, n, 0.8, WITH_FRACTIONS);
    console.log(`\nLesson 20 on day ${from}, ${who}, ${neighbor ? 'with' : 'without'} the neighbor: ${f(x.total)} problems`);
    for (const s of ['share', 'fmul', 'farea', 'divd'] as SkillId[]) console.log(`  ${s}: ${f(x.skills[s] ?? 0)} (the fewest in any realm: ${x.least[s]}): ${list(x.where[s] ?? {})}`);
    console.log(`  skills: ${list(x.skills)}`);
  }
  for (const from of [8, 70]) for (const [who, market] of [['trades daily', 1], ['trades on Harvest Day only', 99]] as const) for (const drones of [0, 8]) {
    const x = sixWeeks(from, market, false, n, 0.8, WITH_SCALING, drones);
    console.log(`\nLesson 21 on day ${from}, ${who}, ${drones ? 'with an army' : 'no army'}, without the neighbor: ${f(x.total)} problems`);
    for (const s of ['scale', 'share', 'fmul', 'farea', 'divd'] as SkillId[]) console.log(`  ${s}: ${f(x.skills[s] ?? 0)} (the fewest in any realm: ${x.least[s]}): ${list(x.where[s] ?? {})}`);
    console.log(`  skills: ${list(x.skills)}`);
  }
}
