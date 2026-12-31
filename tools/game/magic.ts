/**
 * Verde · does magic keep pace with the towns? (M3w) [Sean 12/28: "Magic is very powerful if a player builds up even a modest number of
 * towns… Perhaps test a simulation where the simulated player really abuses casting as much as possible with summons and city enchantments"].
 *
 * Two players on the real rules, each with up to so many towns, over sixteen game weeks. Neither is a measured student; both are Claude's:
 *  - the mage gets every channeling problem right, starts a cast every day the mana allows, moves the Power bar around each day to get the
 *    most out of it, grows summons before anything else, and puts town enchantments where they pay;
 *  - the soldier trains the strongest troops the towns' homes have, in every town, with all the gold there is.
 * Both grow Seedlings as soon as a town can, plant them three days later, keep towns fed and content, and claim two spots.
 *
 * Run:  npx tsx tools/game/magic.ts [realms, 6 if not given]
 */
import { pathToFileURL } from 'node:url';
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { SHOW_CHEER, STAGE_CHEER, cheerNeeded } from '../../src/game/mood';
import { benches, hallLevel } from '../../src/game/halls';
import { SECOND_UNIT, UNITS, armyStrength, type Army, type UnitId } from '../../src/game/army';
import { newGuide } from '../../src/game/guide';
import { buildingOpen, isOpen } from '../../src/game/opens';
import { castProblem, chooseResearch, magicOf, researchOffers, startCast } from '../../src/game/magic';
import { spell, type SpellId } from '../../src/game/spells';
import { COLS, ROWS, canSettle, distance } from '../../src/game/island';

export type Style = 'mage' | 'soldier';
const HALL_NEEDS: Record<number, number> = { 2: 8, 3: 11, 4: 15 };
const SUMMONS: SpellId[] = ['treant', 'spirit-bear', 'pixies'], WANTS: SpellId[] = ['pixies', 'spirit-bear', 'treant', 'bountiful-earth', 'busy-hands', 'golden-pollen', 'endless-summer', 'stonesong', 'blossom-festival'];
export interface Day { day: number; towns: number; citizens: number; power: number; magic: number; troops: number; known: number; two: boolean; three: boolean; bears: number; treants: number; pixies: number; enchants: number; hall: number; gold: number }
const n = (q: Q) => q.n / q.d; // for averages only
const strength = (a: Army, only: (u: UnitId) => boolean) => n(armyStrength(Object.fromEntries((Object.entries(a) as [UnitId, number][]).filter(([u, k]) => k > 0 && only(u))) as Army));

/** The bar cut into twelfths, with these pieces each. */
const bar = (r: R.Realm, mana: number, lore: number, cast: number): R.Realm => ({ ...r, magic: { ...magicOf(r), v: 2, split: { n: 20, mana, lore, cast } } });

export function play(style: Style, most: number, k: number, days = 112): Day[] {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', style === 'mage' ? 'sage' : 'coin-keeper', 'keen-eye'] };
  let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow');
  const out: Day[] = [], due: number[] = [], spare: { x: number; y: number }[] = [];
  const home = r.towns[0], isl = R.islandOf(r);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (distance({ x, y }, home) >= 8 && distance({ x, y }, home) <= 26 && canSettle(isl, { x, y })) spare.push({ x, y });
  spare.sort((a, b) => distance(a, home) - distance(b, home));
  for (let d = 1; d <= days; d++) {
    if (r.harvest === 'waiting') r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm;
    if (r.event && r.event.state !== 'done') r = settleEvent(r, ruler, r.event.id, 'first').realm;
    if (d === 12 || d === 20) { const s = R.sites(r).filter((x) => !R.isClaimed(r, x) && x.kind === (d === 12 ? 'sawmill' : 'pit'))[0]; if (s) r = R.claimSite({ ...r, hero: { x: s.x, y: s.y } }, true).realm; }
    if (d >= 14 && d % 7 === 3) r = { ...r, gold: R.goldOf(r).add(Q.dec(d < 60 ? '3.5' : '7')).toJSON() }; // a fight won each week, for both players
    // Seedlings: from the biggest town that can, planted three days later
    if (isOpen(r, 'seedlings') && r.towns.length + (r.seedlings?.length ?? 0) < most) {
      const i = r.towns.map((t, j) => [t.citizens, j]).sort((a, b) => b[0] - a[0])[0][1];
      if (!R.seedlingProblem(r, i) && R.foodOf(r).gt(Q.int(14))) { r = R.growSeedling(r, ruler, i); due.push(d + 3); }
    }
    while (due.length && due[0] <= d && r.seedlings?.length) {
      const spot = spare.find((h) => !R.foundingProblem(r, h));
      if (!spot) break;
      r = R.plantSprout({ ...r, seedlings: r.seedlings.map((s, j) => (j ? s : { ...s, ...spot })) }, ruler, 0, `Town ${r.towns.length + 1}`);
      due.shift();
    }
    // jobs: every town feeds itself and its share of the army, then uses its benches
    const share = R.realmMeal(r).total.floor() - R.realmCitizens(r);
    r = { ...r, towns: r.towns.map((t) => {
      const c = t.citizens, entertainer = t.built.includes('stage') ? Math.min(c, Math.max(0, Math.ceil((cheerNeeded(t) - STAGE_CHEER) / SHOW_CHEER))) : 0, each = t.enchants?.includes('bountiful-earth') ? 3 : 2;
      let laborer = Math.min(benches(t), c - entertainer), farmer = 0;
      const food = () => 0.5 * (c - entertainer - laborer - farmer) + each * farmer + 1, want = c + (R.isFull(r, t) ? 0 : c / 7) + 0.8 + Math.max(0, share) / r.towns.length;
      if (t.built.includes('farm')) while (food() < want) { if (farmer < c - entertainer - laborer) farmer++; else if (laborer) laborer--; else break; }
      return { ...t, jobs: R.fitJobs({ farmer, laborer, entertainer }, c) };
    }) };
    const buys = (id: R.TradeId, price: string, keep: number) => { if (R.marketOpen(r) && !R.goldOf(r).lt(Q.int(keep)) && !R.tradeProblem(r, ruler, id, Q.dec(price))) r = R.trade(r, ruler, id, Q.dec(price)); };
    if (r.wood < 9) buys('wood', '2.5', 5);
    if (r.stone < 7) buys('stone', '3.5', 7);
    if (R.foodOf(r).gt(Q.int(R.realmCitizens(r) * 3))) buys('food', '1.5', 0);
    const up0 = R.hallUp(r.towns[0]), saving = !!up0 && isOpen(r, 'halls') && r.towns[0].citizens >= (HALL_NEEDS[hallLevel(r.towns[0]) + 1] ?? 99) && !r.works.some((w) => w.town === 0); // the first town's hall comes before anything in the others
    r.towns.forEach((_t, i) => {
      const list: R.BuildingId[] = ['farm', ...(style === 'soldier' || i === 0 ? ['dwelling'] as R.BuildingId[] : []), 'lumber', 'quarry', 'stage', ...(i === 0 ? ['market'] as R.BuildingId[] : []), 'hall', 'workshop', 'tower', 'palace'];
      for (const id of saving && i ? ['farm'] as R.BuildingId[] : list) {
        if (!buildingOpen(r, id) || (id === 'hall' && !isOpen(r, 'halls')) || !R.offered(r, i, id) || R.buildProblem(r, r.towns[i], R.toBuild(r.towns[i], id))) continue;
        r = R.build(r, ruler, i, id, true);
        break;
      }
      if (R.partWaiting(r, i)) r = R.facePart(r, i, true);
      if (style === 'soldier') for (const u of [SECOND_UNIT[ruler.people], R.recruitUnit(ruler)]) while (!R.trainProblem(r, ruler, i, 1, u) && !R.goldOf(r).lt(Q.dec(UNITS[u].cost ?? '1.25').add(Q.int(i || d < 26 ? 0 : 3)))) r = R.train(r, ruler, i, 1, u).realm;
    });
    if (style === 'mage' && isOpen(r, 'lore')) r = conjure(r, ruler);
    const p = R.powerDay(r, ruler), a = R.realmTroops(r), m = magicOf(r);
    out.push({ day: d, towns: r.towns.length, citizens: R.realmCitizens(r), power: p.power, magic: strength(a, (u) => !!UNITS[u].summoned), troops: strength(a, (u) => !UNITS[u].summoned && !UNITS[u].item), known: m.known.length,
      two: m.known.some((id) => spell(id)!.tier === 2), three: m.known.some((id) => spell(id)!.tier === 3), bears: a['spirit-bear'] ?? 0, treants: a.treant ?? 0, pixies: a.pixie ?? 0, enchants: r.towns.reduce((q, t) => q + (t.enchants?.length ?? 0), 0), hall: hallLevel(r.towns[0]), gold: n(R.goldOf(r)) });
    r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, raids: { ...(r.raids ?? { n: 0, held: 0, lost: 0 }), next: 999 } as never, monsters: r.monsters.filter((x) => !x.raid) }, ruler).realm;
  }
  return out;
}

/** A day of the mage's: learn, cast, and set the bar for the night. */
function conjure(r0: R.Realm, ruler: RulerChoice): R.Realm {
  let r = r0;
  const m0 = magicOf(r);
  r = { ...r, magic: { ...m0, fresh: [], cutscene: null } };
  if (!m0.research) { const offers = researchOffers(r), pick = WANTS.map((w) => offers.find((o) => o.id === w)).find(Boolean) ?? offers[0]; if (pick) r = chooseResearch(r, pick.id); }
  const income = R.powerDay(bar(r, 20, 0, 0), ruler).mana, up = R.upkeepOf(r);
  if (!magicOf(r).charging) {
    // a town's enchantment first while it's young, then the strongest summon the mana can keep
    const town = (['bountiful-earth', 'busy-hands', 'golden-pollen'] as SpellId[]).flatMap((id) => r.towns.map((_t, i) => [id, i] as const)).find(([id, i]) => !castProblem(r, id, i));
    if (R.circlesUsed(r) >= R.circles(r) && m0.known.includes('spirit-bear')) { // full: three Pixies go home for something bigger
      const k = r.army.findIndex((x) => x?.unit === 'pixie');
      if (k >= 0) r = { ...r, army: r.army.map((x, i) => (i === k && x ? (x.count > 3 ? { ...x, count: x.count - 3 } : null) : x)) };
    }
    const soldiers = SUMMONS.filter((id) => !castProblem(r, id, 0) && up + spell(id)!.upkeep! <= income * 0.9);
    const world = (['endless-summer', 'moonlit-roads', 'aurora-ward'] as SpellId[]).find((id) => m0.known.includes(id) && !castProblem(r, id, 0) && up + spell(id)!.upkeep! <= income * 0.6); // once there are towns to share it (M5)
    const pick: readonly [SpellId, number] | undefined = town && up + 4 <= income * 0.7 ? town : world && r.towns.length > 2 ? [world, 0] : soldiers.length ? [soldiers[0], 0] : undefined;
    if (pick) r = startCast(bar(r, 0, 0, 20), ruler, pick[0], pick[1], true); // the whole bar on Casting, just for the head start
  }
  // the night's bar: as much Casting as tonight's charge still needs, enough mana to stay awake, and the rest for Lore while there's a spell worth having
  const m = magicOf(r), need = m.charging ? Math.max(0, m.charging.need - m.charging.done) : 0, per = R.powerDay(bar(r, 0, 0, 1), ruler).cast || 1;
  const cast = Math.min(10, need ? Math.max(1, Math.ceil((need - R.towerCharge(r)) / per)) : 0), wants = WANTS.some((id) => !m.known.includes(id)), keep = Math.min(20 - cast, Math.ceil((R.upkeepOf(r) + 23) / (income / 20)));
  const lore = wants ? 20 - cast - (m.mana > 100 ? Math.min(keep, Math.ceil(R.upkeepOf(r) / (income / 20))) : keep) : 0;
  return bar(r, 20 - cast - Math.max(0, lore), Math.max(0, lore), cast);
}

export const SHOW = [21, 28, 35, 42, 49, 56, 70, 84, 112];
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const REALMS = Number(process.argv[2] ?? 6), avg = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–');
  for (const most of [1, 2, 3, 5]) for (const style of ['mage', 'soldier'] as const) {
    const runs = Array.from({ length: REALMS }, (_, k) => play(style, most, k)), at = (d: number, f: (x: Day) => number) => avg(runs.map((x) => f(x[d - 1]))), first = (f: (x: Day) => boolean) => avg(runs.map((x) => x.find(f)?.day ?? 113));
    console.log(`\n${style === 'mage' ? 'THE MAGE' : 'THE SOLDIER'}, up to ${most} town${most > 1 ? 's' : ''}${style === 'mage' ? `: first tier 2 spell day ${first((x) => x.two)}, first tier 3 day ${first((x) => x.three)}, first bear day ${first((x) => x.bears > 0)}, first treant day ${first((x) => x.treants > 0)}` : ''}`);
    for (const d of SHOW) console.log(`  day ${String(d).padStart(3)}: ${at(d, (x) => x.towns)} towns, ${at(d, (x) => x.citizens)} citizens, hall ${at(d, (x) => x.hall)}, ${at(d, (x) => x.power)} Power · strength ${style === 'mage' ? `${at(d, (x) => x.magic)} summoned (${at(d, (x) => x.pixies)} Pixies, ${at(d, (x) => x.bears)} bears, ${at(d, (x) => x.treants)} Treants), ${at(d, (x) => x.known)} spells, ${at(d, (x) => x.enchants)} town enchantments` : `${at(d, (x) => x.troops)} trained`}`);
  }
}
