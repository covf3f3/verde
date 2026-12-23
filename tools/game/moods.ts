/**
 * Verde · what a town's mood is worth (M2v): one town over twelve game weeks, on the real rules, under
 * different choices about the stage, entertainers and BB's festivals.
 *
 *   npx tsx tools/game/moods.ts [realms, 24 if not given]
 *
 * The player is Claude's assumption, not a measured student: every problem right, enough farmers to grow every
 * Harvest Day, no Seedlings, no fights and no spots claimed. Compare the rows with each other. A good set of
 * numbers makes each row a real choice: a gloomy town still gets by, and festivals on top of a content town (since
 * 12/23 the only way to joyful) are worth their price, best the day before Harvest Day.
 */
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { SHOW_CHEER, STAGE_CHEER, cheerNeeded } from '../../src/game/mood';
import { newGuide } from '../../src/game/guide';
import { buildingOpen, isOpen } from '../../src/game/opens';

const REALMS = Number(process.argv[2] ?? 24), DAYS = 84, SHOW = [28, 42, 56, 84];
const n = (q: Q) => q.n / q.d; // for averages only
const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)).toFixed(1);

for (const [who, stage, aim, fests] of [['does nothing', false, null, false], ['builds a stage, no entertainers', true, null, false], ['keeps it content', true, 0, false], ['festivals instead of a stage', false, null, true], ['keeps it content, and festivals the day before Harvest Day', true, 0, true]] as const) {
  const at: Record<number, number[][]> = {}, need1: number[] = [];
  let gloomy = 0, joyful = 0, days = 0, held = 0;
  for (let k = 0; k < REALMS; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'beast-friend'] };
    let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow'), work = 0, first = 0;
    for (let d = 1; d <= DAYS; d++) {
      if (r.harvest === 'waiting') r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm;
      if (r.event && r.event.state !== 'done') r = settleEvent(r, ruler, r.event.id, 'first').realm;
      const t = r.towns[0], c = t.citizens, need = cheerNeeded(t);
      if (need && !first) first = d;
      const entertainer = t.built.includes('stage') && aim !== null ? Math.max(0, Math.ceil((need + aim - STAGE_CHEER) / SHOW_CHEER)) : 0;
      let farmer = 0;
      if (t.built.includes('farm')) while (farmer < c - entertainer && 0.5 * (c - entertainer - farmer) + 2 * farmer + 1 < c + c / 7 + 0.5) farmer++; // enough to eat, and a feast each week
      r = { ...r, towns: [{ ...t, jobs: R.fitJobs({ farmer, entertainer }, c) }] };
      const buys = (id: R.TradeId, price: string, keep: number) => { if (R.marketOpen(r) && !R.goldOf(r).lt(Q.int(keep)) && !R.tradeProblem(r, ruler, id, Q.dec(price))) r = R.trade(r, ruler, id, Q.dec(price)); };
      if (r.wood < 5) buys('wood', '2.5', 5);
      if (r.stone < 6 && !r.towns[0].built.includes('market')) buys('stone', '3.5', 7);
      for (const id of ['farm', 'lumber', 'quarry', 'market', 'stage'] as const) if ((id !== 'stage' || stage) && buildingOpen(r, id) && !R.buildProblem(r, r.towns[0], R.building(id))) { r = R.build(r, ruler, 0, id, true); break; }
      if (fests && isOpen(r, 'festival') && !R.festivalProblem(r) && R.daysToHarvest(d) === 1) { r = R.holdFestival(r, Q.dec('0.25').mul(Q.int(R.realmCitizens(r)))); held++; }
      const m = R.magicView(r), mood = R.moodIn(r.towns[0], m);
      if (mood) { days++; if (mood === 'gloomy') gloomy++; if (mood === 'joyful') joyful++; }
      work += n(R.townWork(r.towns[0], false, m));
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
      if (SHOW.includes(d)) (at[d] ??= []).push([r.towns[0].citizens, n(R.goldOf(r)), work]);
    }
    if (first) need1.push(first);
  }
  console.log(`\nA player who ${who}: gloomy on ${Math.round((100 * gloomy) / days)} of 100 days, joyful on ${Math.round((100 * joyful) / days)}${held ? `, ${(held / REALMS).toFixed(1)} festivals` : ''} (cheer first needed about day ${avg(need1)})`);
  for (const d of SHOW) console.log(`  by day ${d}: ${avg(at[d].map((x) => x[0]))} citizens, ${avg(at[d].map((x) => x[1]))} gold, ${avg(at[d].map((x) => x[2]))} work done in all`);
}
