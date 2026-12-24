/**
 * Verde · how often fair shares (KY.5.NF.3) comes up in six game weeks once Lesson 18 opens it, and what the neighbor adds (M3b).
 *
 *   npx tsx tools/game/shares.ts [realms, 60]
 *
 * [Sean 12/23, 6:04 PM: "these skills should show up in multiple spots, not only when interacting with rivals."] The gate:
 * at least 6 fair shares problems in six game weeks for a student who never talks to a neighbor. The player is Claude's
 * assumption, not a measured student (tools/game/checks.ts's player). Compare settings; don't read a number as a real class.
 */
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import type { Problem } from '../../src/math/problem';
import { DEFAULT_PACKS } from '../../src/math/skills';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { eventDef, rollEvent } from '../../src/game/events';
import { castingProblem, claimProblem, festivalAsks, foundationProblem, partProblem, recordMove, taxProblem } from '../../src/game/mathmove';
import { rustyReport } from '../../src/game/reports';
import { hankOrder, keepOrders } from '../../src/game/orders';
import { eventProblem } from '../../src/game/tales';
import { change, rival, TRUST_MOST } from '../../src/game/rivals';
import { giftProblem, rivalProblem, sendGift, signTreaty, treatyProblem } from '../../src/game/embassy';
import { playedBefore } from '../../src/game/guide';

const PACKS = [...DEFAULT_PACKS.filter((p) => p !== 'shares' && p !== 'decdiv'), 'decdiv', 'shares'];
export interface Counts { share: number; places: Record<string, number>; skills: Record<string, number>; total: number; fewest: number; weeks: number[] }

/** Six game weeks from `from`, for a student who trades daily or only when Hank's caravan comes, with or without the neighbor. */
export function sixWeeks(from: number, market: 1 | 99, neighbor: boolean, realms = 60, right = 0.8): Counts {
  const out: Counts = { share: 0, places: {}, skills: {}, total: 0, fewest: Infinity, weeks: [0, 0, 0, 0, 0, 0] };
  for (let k = 0; k < realms; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
    const dice = rng(k * 7919 + from), id = k % 2 ? 'otto' as const : 'bea' as const;
    let r: Realm = { ...foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), guide: playedBefore() }, clock = 1, mine = 0;
    r = { ...r, towns: r.towns.map((t) => ({ ...t, citizens: 12 })) };
    if (neighbor) r = change(r, id, { met: from, how: 'letter' });
    const solve = (place: string, p: Problem): boolean => {
      const now = Date.now;
      Date.now = () => clock++;
      const ok = dice.chance(right);
      r = recordMove(r, p.skill, ok ? 'first' : dice.chance(0.6) ? 'second' : 'missed').realm;
      Date.now = now;
      out.total++; out.skills[p.skill] = (out.skills[p.skill] ?? 0) + 1;
      if (p.skill === 'share') { out.share++; mine++; out.places[place] = (out.places[place] ?? 0) + 1; out.weeks[Math.floor((r.day - from) / 7)]++; }
      return ok;
    };
    for (let d = from; d < from + 42; d++) {
      r = rollEvent({ ...r, day: d, event: null, gold: Q.int(30).toJSON(), food: Q.int(40).toJSON(), wood: 20, stone: 20 });
      if (d % 7 === 0) solve('taxes', taxProblem(r, PACKS));
      if (d % 13 === 4) solve('foundations', foundationProblem(r, d % 5, PACKS));
      if (d % 16 === 9) solve('big builds', partProblem(r, d % 2 ? 'beams' : 'roof', PACKS).problem);
      if (r.event && !eventDef(r.event.id)!.reading) solve('events', eventProblem(r, PACKS).problem);
      if (d % 7 === 0 || market === 1) { r = keepOrders(r, PACKS); for (const t of ['wood', 'sell-stone', 'food'] as const) if (d % 7 === 0 || dice.chance(0.4)) solve('Hank', hankOrder(r, t, PACKS).problem); }
      if (d % 12 === 2) solve('claims', claimProblem(r, d, PACKS).problem);
      if (d % 3 === 0) solve('Rusty', rustyReport(r, r.monsters[(d * 7 + k) % 12]).problem);
      if (d % 8 === 5) solve('casting', castingProblem(r, d % 15, PACKS).problem);
      if (d % 10 === 6) solve('festivals', festivalAsks(r, PACKS).problem);
      if (neighbor) {
        if (!giftProblem(r, id)) r = sendGift(r, id, 'wood', solve('neighbor', rivalProblem(r, id, 'gift', PACKS).problem)).realm;
        if (!treatyProblem(r, id)) r = signTreaty(r, id, solve('neighbor', rivalProblem(r, id, 'treaty', PACKS).problem)).realm;
        if (rival(r, id).trust > TRUST_MOST) throw new Error('too much trust');
      }
    }
    out.fewest = Math.min(out.fewest, mine);
  }
  const per = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([a, b]) => [a, b / realms]));
  return { ...out, share: out.share / realms, total: out.total / realms, places: per(out.places), skills: per(out.skills), weeks: out.weeks.map((x) => x / realms) };
}

if (process.argv[1]?.endsWith('shares.ts')) {
  const n = Number(process.argv[2] ?? 60), f = (x: number) => x.toFixed(1), list = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${f(b)}`).join(', ');
  for (const from of [8, 50]) for (const [who, market] of [['trades daily', 1], ['trades on Harvest Day only', 99]] as const) for (const neighbor of from === 8 ? [false] : [false, true]) {
    const x = sixWeeks(from, market, neighbor, n);
    console.log(`\nLesson 18 on day ${from}, ${who}, ${neighbor ? 'with' : 'without'} the neighbor: ${f(x.share)} fair shares of ${f(x.total)} problems (the fewest in any realm: ${x.fewest})`);
    console.log(`  places: ${list(x.places)}\n  by week: ${x.weeks.map(f).join(', ')}\n  skills: ${list(x.skills)}`);
  }
}
