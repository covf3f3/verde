/**
 * Verde · how the Town Hall's levels play out (M2w): one town over sixteen game weeks, on the real rules.
 *
 *   npx tsx tools/game/halls.ts [realms, 24 if not given]
 *
 * The player is Claude's assumption, not a measured student: enough farmers to grow every Harvest Day, a stage and
 * enough entertainers to stay content, spare wood and stone bought from Hank, two spots claimed by day 20, no
 * Seedlings and no fights. The rows differ in what they build and in how many of the build's problems they get right.
 */
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { SHOW_CHEER, STAGE_CHEER, cheerNeeded } from '../../src/game/mood';
import { benches, hallLevel } from '../../src/game/halls';
import { newGuide } from '../../src/game/guide';
import { buildingOpen, isOpen } from '../../src/game/opens';

const REALMS = Number(process.argv[2] ?? 24), DAYS = 112, SHOW = [28, 42, 56, 70, 84, 98, 112];
const n = (q: Q) => q.n / q.d; // for averages only
const avg = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–');

for (const [who, halls, right, claims] of [['never builds a bigger hall', false, false, true], ['builds, and misses every problem', true, false, true], ['builds, and gets every problem right', true, true, true], ['builds, gets every problem right, and claims no spots', true, true, false]] as const) {
  const at: Record<number, number[][]> = {}, when: Record<string, number[]> = {}, took: Record<string, number[]> = {};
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
      const food = () => 0.5 * (c - entertainer - laborer - farmer) + 2 * farmer + 1, want = c + (R.isFull(r, t) ? 0 : c / 7) + 0.5;
      if (t.built.includes('farm')) while (food() < want) { if (farmer < c - entertainer - laborer) farmer++; else if (laborer) laborer--; else break; }
      r = { ...r, towns: [{ ...t, jobs: R.fitJobs({ farmer, laborer, entertainer }, c) }] };
      const buys = (id: R.TradeId, price: string, keep: number) => { if (R.marketOpen(r) && !R.goldOf(r).lt(Q.int(keep)) && !R.tradeProblem(r, ruler, id, Q.dec(price))) r = R.trade(r, ruler, id, Q.dec(price)); };
      const up = halls ? R.hallUp(r.towns[0]) : null, wants = up && r.towns[0].citizens >= 8 ? up.cost : { wood: 8, stone: 6 };
      if (r.wood < wants.wood) buys('wood', '2.5', 5);
      if (r.stone < wants.stone) buys('stone', '3.5', 7);
      if (R.foodOf(r).gt(Q.int(c * 3))) buys('food', '1.5', 0);
      const list: R.BuildingId[] = ['farm', 'lumber', 'quarry', 'stage', 'market', ...(halls ? ['hall', 'workshop', 'tower', 'palace'] as R.BuildingId[] : [])];
      for (const id of list) {
        if (!buildingOpen(r, id) || (id === 'hall' && !isOpen(r, 'halls')) || !R.offered(r, 0, id) || R.buildProblem(r, r.towns[0], R.toBuild(r.towns[0], id))) continue;
        r = R.build(r, ruler, 0, id, right);
        (began[`start ${id}`] = d); if (id === 'hall' || id === 'palace') cards++;
        break;
      }
      if (R.partWaiting(r, 0)) { r = R.facePart(r, 0, right); cards++; }
      const before = r.works[0], day = r.day;
      work += n(R.townWork(r.towns[0], false, R.magicView(r)));
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
      if (before && !r.works.length) (took[before.id === 'hall' ? `hall ${before.level}` : before.id] ??= []).push(day + 1 - before.start);
      if (SHOW.includes(d)) (at[d] ??= []).push([r.towns[0].citizens, n(R.goldOf(r)), work, r.wood, r.stone]);
    }
  }
  console.log(`\nA player who ${who}: ${(cards / REALMS).toFixed(1)} problems on big builds, full for ${(stuck / REALMS).toFixed(0)} of ${DAYS} days`);
  console.log(`  opened on day: ${['hall 2', 'workshop', 'hall 3', 'tower', 'hall 4', 'palace'].map((x) => `${x} ${avg(when[x] ?? [])} (${(when[x] ?? []).length})`).join(' · ')}`);
  console.log(`  days to build: ${['hall 2', 'workshop', 'hall 3', 'tower', 'hall 4', 'palace'].map((x) => `${x} ${avg(took[x] ?? [])}`).join(' · ')}`);
  for (const d of SHOW) console.log(`  by day ${d}: ${avg(at[d].map((x) => x[0]))} citizens, ${avg(at[d].map((x) => x[1]))} gold, ${avg(at[d].map((x) => x[3]))} wood, ${avg(at[d].map((x) => x[4]))} stone, ${avg(at[d].map((x) => x[2]))} work done in all`);
}
