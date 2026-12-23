/**
 * Verde · wood, stone and gold over six game weeks, on the real rules: what comes in, what buildings use,
 * what piles up, what Hank buys, and how long a town waits for something (M2s) [Sean 12/22].
 *
 * Run it before and after changing a cost, an output or a trade:
 *   npx tsx tools/game/economy.ts [realms, 30 if not given]
 *
 * The players are Claude's assumptions, not measured students: every problem right, every open building
 * wanted, spare goods sold whenever Hank is there. `stays home` never walks the map; `claims two` claims two
 * spots and plants a second town; `explores` keeps walking and claims all it finds. No fights, so no
 * treasure. Compare settings with each other; don't read a number as what a real class will see.
 */
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { newGuide } from '../../src/game/guide';
import { buildingOpen, isOpen } from '../../src/game/opens';
import { distance, type Hex } from '../../src/game/island';

const REALMS = Number(process.argv[2] ?? 30), DAYS = 42, SHOW = [7, 14, 21, 28, 42];
const PRICE: Record<R.TradeId, string> = { wood: '2.5', 'sell-wood': '1.5', stone: '3.5', 'sell-stone': '1.5', food: '1.5' };
type Player = 'stays home' | 'claims two' | 'explores';

function play(who: Player): void {
  const at: Record<number, number[]> = {}, firsts: Record<string, number[]> = {};
  const n = { woodIn: 0, stoneIn: 0, woodUsed: 0, stoneUsed: 0, waits: 0, goldWaits: 0, claims: 0, soldiers: 0 }, traded: Record<string, number> = {};
  for (let k = 0; k < REALMS; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'beast-friend'] };
    let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow');
    const wanted = (t: R.Town) => (['farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage'] as const).filter((id) => {
      const b = R.building(id);
      return buildingOpen(r, id) && !t.built.includes(id) && (!b.needs || R.nextTo(r, t, b.needs)) && !r.works.some((w) => r.towns[w.town] === t);
    });
    for (let d = 1; d <= DAYS; d++) {
      if (r.harvest === 'waiting') r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm; // (3 gold every time before M2v)
      if (r.event && r.event.state !== 'done') r = settleEvent(r, ruler, r.event.id, 'first').realm;
      r = { ...r, towns: r.towns.map((t) => (t.built.includes('farm') ? { ...t, jobs: R.fitJobs({ farmer: Math.ceil(t.citizens / 2), entertainer: t.built.includes('stage') ? Math.max(0, Math.ceil((t.citizens - 8) / 3)) : 0 }, t.citizens) } : t)) };
      if (R.marketOpen(r)) {
        const next = r.towns.flatMap((t) => wanted(t).slice(0, 2)).map((id) => R.building(id).cost), need = { wood: 0, stone: 0 };
        for (const c of next) { need.wood += c.wood; need.stone += c.stone; }
        const go = (id: R.TradeId) => { if (!R.tradeProblem(r, ruler, id, Q.dec(PRICE[id]))) { r = R.trade(r, ruler, id, Q.dec(PRICE[id])); traded[id] = (traded[id] ?? 0) + 1; } };
        if (!R.foodOf(r).lt(Q.int(16))) go('food');
        for (const good of ['wood', 'stone'] as const) {
          if (r[good] < need[good]) { if (!R.goldOf(r).lt(Q.int(4))) go(good); } else if (r[good] >= need[good] + R.TRADES[`sell-${good}`].amount + 1) go(`sell-${good}`);
        }
      }
      for (let i = 0; i < r.towns.length; i++) {
        const list = wanted(r.towns[i]), id = list.find((x) => !R.buildProblem(r, r.towns[i], R.building(x)));
        if (id) { const c = R.building(id).cost; n.woodUsed += c.wood; n.stoneUsed += c.stone; r = R.build(r, ruler, i, id, true); if (i === 0) (firsts[id] ??= []).push(d); }
        else if (list.length) R.goldOf(r).lt(Q.dec(R.building(list[0]).cost.gold)) ? n.goldWaits++ : n.waits++;
      }
      if (who !== 'stays home' && r.hero && d >= 3) {
        const hero = r.hero, seen = R.exploredSet(r), home = r.towns[0];
        const spot = R.sites(r).filter((s) => !R.isClaimed(r, s) && seen.has(s.y * 144 + s.x)).sort((a, b) => distance(a, hero) - distance(b, hero))[0];
        const reach: Hex[] = [...R.walkerMoves(r).keys()].map((i) => ({ x: i % 144, y: Math.floor(i / 144) }));
        const to = reach.sort((a, b) => (spot ? distance(a, spot) - distance(b, spot) : distance(b, home) - distance(a, home)))[0];
        if (to && (who === 'explores' || r.claimed.length < 2)) r = R.moveWalker(r, ruler, to);
        const here = R.siteAt(r, r.hero!);
        if (here && !R.isClaimed(r, here)) { r = R.claimSite(r, true).realm; n.claims++; }
        for (let i = 0; i < r.towns.length; i++) if (isOpen(r, 'seedlings') && r.towns.length < 2 && !R.seedlingProblem(r, i)) {
          r = R.growSeedling(r, ruler, i); // planted at once, 8 to 11 hexes off, beside forest and hills if it can be
          let best: (Hex & { near: number }) | null = null;
          for (let y = 0; y < 144; y++) for (let x = 0; x < 144; x++) {
            const h = { x, y }, away = distance(h, r.towns[i]);
            if (away < 8 || away > 11 || R.foundingProblem(r, h)) continue;
            const near = Number(R.nextTo(r, h as R.Town, 'forest')) + Number(R.nextTo(r, h as R.Town, 'hills'));
            if (!best || near > best.near) best = { ...h, near };
          }
          const s = r.seedlings!.length - 1;
          if (best) r = R.plantSprout({ ...r, seedlings: r.seedlings!.map((x, j) => (j === s ? { ...x, x: best!.x, y: best!.y } : x)) }, ruler, s, 'Fern Rest');
        }
      }
      for (let i = 0; i < r.towns.length; i++) if (isOpen(r, 'troops') && !R.goldOf(r).lt(Q.int(3)) && !R.trainProblem(r, ruler, i, 1)) { r = R.train(r, ruler, i, 1).realm; n.soldiers++; }
      if (SHOW.includes(d)) { const g = R.goodsDay(r); [r.wood, r.stone, g.wood, g.stone, Number(R.goldOf(r).toDecimal(2))].forEach((x, i) => { (at[d] ??= [0, 0, 0, 0, 0])[i] += x / REALMS; }); }
      const g = R.goodsDay(r); n.woodIn += g.wood; n.stoneIn += g.stone;
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
    }
  }
  const each = (x: number) => (x / REALMS).toFixed(1), middle = (l: number[]) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];
  console.log(`\nA player who ${who}`);
  for (const d of SHOW) { const a = at[d]; console.log(`  day ${String(d).padStart(2)}: ${a[0].toFixed(0).padStart(3)} wood (+${a[2].toFixed(1)} a day), ${a[3 - 2].toFixed(0).padStart(3)} stone (+${a[3].toFixed(1)}), ${a[4].toFixed(1).padStart(5)} gold`); }
  console.log(`  in ${DAYS} days: ${each(n.woodIn)} wood came in and buildings used ${each(n.woodUsed)}; ${each(n.stoneIn)} stone and ${each(n.stoneUsed)}; ${each(n.claims)} spots, ${each(n.soldiers)} soldiers`);
  console.log(`  trades: ${Object.entries(traded).map(([id, x]) => `${id} ${each(x)}`).join(', ')}; town-days waiting for wood or stone ${each(n.waits)}, for gold ${each(n.goldWaits)}`);
  console.log(`  the first town starts its ${Object.entries(firsts).map(([id, l]) => `${id} on day ${middle(l)}`).join(', ')}`);
}
for (const who of ['stays home', 'claims two', 'explores'] as const) play(who);
