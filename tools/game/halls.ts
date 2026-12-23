/**
 * Verde · how the Town Hall's levels play out (M2w): one town over sixteen game weeks, on the real rules.
 *
 *   npx tsx tools/game/halls.ts [realms, 24 if not given]
 *
 * The player is Claude's assumption, not a measured student: enough farmers to grow every Harvest Day, a stage and
 * enough entertainers to stay content, spare wood and stone bought from Hank, two spots claimed by day 20, no
 * Seedlings and no fights. The rows differ in what they build and in how many of the build's problems they get right.
 * The last players also keep an army (M2y): fed, and paid for by one fight won a week, with gold set aside for the halls.
 * Raids (M2z) come to every one of them from day 37, and nobody faces them on screen: the garrison (which is where this
 * army waits) meets them on its own, or they walk in. The last player builds the wall and its towers, too.
 */
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { SHOW_CHEER, STAGE_CHEER, cheerNeeded } from '../../src/game/mood';
import { benches, hallLevel } from '../../src/game/halls';
import { SECOND_UNIT } from '../../src/game/army';
import { newGuide } from '../../src/game/guide';
import { buildingOpen, isOpen } from '../../src/game/opens';

const REALMS = Number(process.argv[2] ?? 24), DAYS = 112, SHOW = [28, 42, 56, 70, 84, 98, 112];
const n = (q: Q) => q.n / q.d; // for averages only
const avg = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–');

for (const [who, halls, right, claims, troops, walls] of [['never builds a bigger hall', false, false, true, false, false], ['builds, and misses every problem', true, false, true, false, false], ['builds, and gets every problem right', true, true, true, false, false], ['builds, gets every problem right, and claims no spots', true, true, false, false, false], ['builds, gets every problem right, and trains an army (M2y)', true, true, true, true, false], ['does all that, and builds a wall with towers (M2z)', true, true, true, true, true]] as const) {
  const at: Record<number, number[][]> = {}, when: Record<string, number[]> = {}, took: Record<string, number[]> = {};
  const raided = [0, 0, 0];
  let cards = 0, stuck = 0;
  for (let k = 0; k < REALMS; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'beast-friend'] };
    let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow'), work = 0;
    const began: Record<string, number> = {};
    const mark = (key: string, day: number) => { if (!(key in began)) { began[key] = day; (when[key] ??= []).push(day); } };
    for (let d = 1; d <= DAYS; d++) {
      if (r.harvest === 'waiting') r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm;
      if (r.event && r.event.state !== 'done') r = settleEvent(r, ruler, r.event.id, 'first').realm;
      if (claims && (d === 12 || d === 20)) { const s = R.sites(r).filter((x) => !R.isClaimed(r, x) && x.kind === (d === 12 ? 'sawmill' : 'pit'))[0]; r = R.claimSite({ ...r, hero: { x: s.x, y: s.y } }, true).realm; }
      const t = r.towns[0], c = t.citizens;
      for (const b of t.built) mark(b, d);
      mark(`hall ${hallLevel(t)}`, d);
      if (R.isFull(r, t)) stuck++;
      const entertainer = t.built.includes('stage') ? Math.max(0, Math.ceil((cheerNeeded(t) - STAGE_CHEER) / SHOW_CHEER)) : 0;
      let laborer = Math.min(benches(t), c - entertainer), farmer = 0;
      const food = () => 0.5 * (c - entertainer - laborer - farmer) + 2 * farmer + 1, want = c + (R.isFull(r, t) ? 0 : c / 7) + 0.5 + (troops ? R.realmMeal(r).total.floor() - c : 0); // (an army eats too)
      if (troops && d >= 14 && d % 7 === 3) r = { ...r, gold: R.goldOf(r).add(Q.dec(d < 60 ? '3.5' : '7')).toJSON() }; // a fight won each week, bigger ones farther out later
      if (t.built.includes('farm')) while (food() < want) { if (farmer < c - entertainer - laborer) farmer++; else if (laborer) laborer--; else break; }
      r = { ...r, towns: [{ ...t, jobs: R.fitJobs({ farmer, laborer, entertainer }, c) }] };
      const buys = (id: R.TradeId, price: string, keep: number) => { if (R.marketOpen(r) && !R.goldOf(r).lt(Q.int(keep)) && !R.tradeProblem(r, ruler, id, Q.dec(price))) r = R.trade(r, ruler, id, Q.dec(price)); };
      const up = halls ? R.hallUp(r.towns[0]) : null, wants = up && r.towns[0].citizens >= 8 ? up.cost : { wood: 8, stone: 6 };
      if (r.wood < wants.wood) buys('wood', '2.5', 5);
      if (r.stone < wants.stone) buys('stone', '3.5', 7);
      if (R.foodOf(r).gt(Q.int(c * 3))) buys('food', '1.5', 0);
      const list: R.BuildingId[] = ['farm', ...(troops ? ['dwelling'] as R.BuildingId[] : []), 'lumber', 'quarry', 'stage', 'market', ...(walls ? ['wall'] as R.BuildingId[] : []), ...(halls ? ['hall', 'workshop', 'tower', 'palace'] as R.BuildingId[] : [])];
      for (const id of list) {
        if (!buildingOpen(r, id) || (id === 'hall' && !isOpen(r, 'halls')) || !R.offered(r, 0, id) || R.buildProblem(r, r.towns[0], R.toBuild(r.towns[0], id))) continue;
        r = R.build(r, ruler, 0, id, right);
        (began[`start ${id}`] = d); if (id === 'hall' || id === 'palace') cards++;
        break;
      }
      if (troops) { // a second unit whenever there's gold to spare for the next build, and first units up to 10
        const one = R.recruitUnit(ruler), two = SECOND_UNIT[ruler.people], have = (u: typeof two) => (R.realmTroops(r)[u] ?? 0) + R.queueOf(r.towns[0].training).reduce((m, q) => m + (q.unit === u ? q.n : 0), 0);
        while (!R.trainProblem(r, ruler, 0, 1, two) && !R.goldOf(r).lt(Q.int(12))) r = R.train(r, ruler, 0, 1, two).realm;
        while (!R.trainProblem(r, ruler, 0, 1) && !R.goldOf(r).lt(Q.int(d < 26 ? 3 : 8)) && have(one) < 10) r = R.train(r, ruler, 0, 1).realm;
        if (have(one) >= 10) mark('10 first units', d);
        if (have(two)) mark('a second unit', d);
        if (r.towns[0].nest) mark('grand nest', d);
        if (r.towns[0].wall === 1 || (r.towns[0].built.includes('wall') && !r.towns[0].wall)) mark('wall', d);
        if (r.towns[0].wall === 2) mark('towers', d);
        if (d === 56 || d === 84) (at[1000 + d] ??= []).push([have(one), have(two)]);
      }
      if (R.partWaiting(r, 0)) { r = R.facePart(r, 0, right); cards++; }
      const before = r.works[0], day = r.day;
      work += n(R.townWork(r.towns[0], false, R.magicView(r)));
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
      if (before && !r.works.length) (took[before.id === 'hall' ? `hall ${before.level}` : before.id] ??= []).push(day + 1 - before.start);
      if (SHOW.includes(d)) (at[d] ??= []).push([r.towns[0].citizens, n(R.goldOf(r)), work, r.wood, r.stone]);
    }
    if (r.raids) { raided[0] += r.raids.n; raided[1] += r.raids.held; raided[2] += r.raids.lost; }
  }
  console.log(`\nA player who ${who}: ${(cards / REALMS).toFixed(1)} problems on big builds, full for ${(stuck / REALMS).toFixed(0)} of ${DAYS} days`);
  console.log(`  opened on day: ${['hall 2', 'workshop', 'hall 3', 'tower', 'hall 4', 'palace', ...(troops ? ['dwelling', '10 first units', 'grand nest', 'a second unit'] : []), ...(walls ? ['wall', 'towers'] : [])].map((x) => `${x} ${avg(when[x] ?? [])} (${(when[x] ?? []).length})`).join(' · ')}`);
  console.log(`  days to build: ${['hall 2', 'workshop', 'hall 3', 'tower', 'hall 4', 'palace'].map((x) => `${x} ${avg(took[x] ?? [])}`).join(' · ')}`);
  console.log(`  raids: ${(raided[0] / REALMS).toFixed(1)} came, ${(raided[1] / REALMS).toFixed(1)} held, ${(raided[2] / REALMS).toFixed(1)} got in`);
  if (troops) for (const d of [56, 84]) console.log(`  the army on day ${d}: ${avg(at[1000 + d].map((x) => x[0]))} first units and ${avg(at[1000 + d].map((x) => x[1]))} second units`);
  for (const d of SHOW) console.log(`  by day ${d}: ${avg(at[d].map((x) => x[0]))} citizens, ${avg(at[d].map((x) => x[1]))} gold, ${avg(at[d].map((x) => x[3]))} wood, ${avg(at[d].map((x) => x[4]))} stone, ${avg(at[d].map((x) => x[2]))} work done in all`);
}
