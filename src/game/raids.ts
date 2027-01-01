/**
 * Verde · raids on towns, and who defends them (M2z).
 *
 * From month 2 [Sean 12/22], a small band of raiders sets out for a town every few weeks. Students always see it
 * coming [Sean 12/23]: the band shows on the map three days ahead, walking, with the day it reaches the gate.
 * Raiders go for the town with the weakest guard, so comparing the garrisons tells a student which one that is.
 *
 * Who defends [Sean 12/23]: the town's garrison and its shooter towers. The ruler "can help defense if they are in
 * the fight": only a ruler who is home brings the army, the ruler's skill, a carried blade and spells. A wall makes
 * raiders come through one gate (fight.ts), and it isn't counted in the strength: it's how a town tilts the odds.
 *
 * What it costs [Sean 12/22]: every raider left standing carries off a bag of gold and some food, so knocking a few
 * out always helps. If the gate falls there may be more: a wrecked building, which goes back up on its foundation
 * for half the work, or a citizen who gets scared and leaves. Nobody is hurt. Never the Town Hall, the farm, the
 * troops' home, or a one-of-a-kind building. Staying indoors, or giving up the gate, costs only the goods.
 *
 * Raiders can be met on the way: the ruler's army can walk up to them like any band. A raid nobody faces by the end
 * of its day is fought by the garrison on its own, with no plan. Claude's numbers: measure with tools/game/raids.ts.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import type { RulerChoice } from './data';
import { MOVE_COST, awayFrom, distance, idx, neighbors, packBits, seen, terrainAt, unpackBits, type Hex } from './island';
import { RAIDER_GOLD, UNITS, armySize, countsOf, emptySlots, monsterAt, strengthSum, treasureOf, withoutSummons, type Army, type Monster, type Slots, type UnitId } from './army';
import { HEDGE_THORNS, SHOOTERS, wallLevel } from './halls';
import { OPENINGS, ageOf } from './opens';
import { fitJobs, foodOf, globalOn, goldOf, inWords, magicView, peopleOf, isHarvestDay, islandOf, rulerTown, sites, storesText, titleNews, type BuildingId, type Realm, type Town } from './realm';
import { fightMagic } from './magic';
import { autoFight, foesLeft, startFight, type Fight, type Gate } from './fight';
import { rulerBrings, takeLosses } from './battle';
import { battleGear, kitOf } from './gear';
import { num, plain, sum, times, type Sum } from './sums';
import { AURORA, spell } from './spells';
import { RIVALS, rivalRuler, rivalSeedAt, rivalTownAt, watchBorder } from './rivals';

/** Days from setting out to the gate, and about how many hexes a day the raiders walk. */
export const RAID_DAYS = 3, RAID_STEPS = 3;
/** From one raid's start to the next one's: this many days, and up to `RAID_SPREAD` more. */
export const RAID_GAP = 17, RAID_SPREAD = 6;
/** A town smaller than this isn't worth the walk (unless every town is). */
export const RAID_TOWN = 5;
/** Food each raider carries off, beside its bag of gold (RAIDER_GOLD). */
export const RAIDER_FOOD = 2;
export const MOST_RAIDERS = 24;
/** What raiders can wreck. */
export const WRECKABLE: BuildingId[] = ['lumber', 'quarry', 'market', 'stage', 'workshop'];

/** How many raiders come, and which kind: 4 the first time, and 2 more each raid. Every third band is wolves. */
export const raidBand = (n: number): { unit: UnitId; count: number } => ({ unit: n % 3 === 2 ? 'wolf' : 'goblin', count: Math.min(MOST_RAIDERS, 4 + 2 * n) });

/** The raiders on the map, if any are out. */
export const raidOf = (r: Realm): Monster | undefined => (r.monsters ?? []).find((m) => m.kind === 'raider');
/** Raiders (or a neighbor's army) at a town's gate this morning, waiting to be faced. */
export const atGate = (r: Realm): Monster | undefined => { const m = raidOf(r); return m && m.raid!.day <= r.day ? m : undefined; };
export const raidTown = (r: Realm, m: Monster): Town => r.towns[m.raid!.town];

/* ---------------------------------------------------------------- who defends */

export interface Defense {
  town: number;
  guard: Slots; army: Slots; // the garrison, and the ruler's army when the ruler is home (empty when not)
  ruler: boolean; // home, and in the fight
  gate: Gate;
  counts: Army; // everyone who'd fight, by kind
  sum: Sum; // their strength, worked out: the garrison, the army and the towers
  soldiers: number;
}

/** Aurora Ward's ring round every town (M5): it strikes once a round, as a rival's enchantment on their own town does. */
const AURORA_RING = { name: 'Aurora Ward', icon: spell('aurora-ward')!.icon, each: AURORA, word: 'Shimmer!' };

/** Who would defend a town right now. */
export function defenders(r: Realm, ruler: Pick<RulerChoice, 'people'>, townIndex: number): Defense {
  const t = r.towns[townIndex], home = rulerTown(r) === townIndex, wall = wallLevel(t);
  const army = home ? r.army : emptySlots();
  const counts = countsOf(t.garrison, army), awake = r.magic?.asleep ? withoutSummons(counts) : counts;
  for (const i of home ? battleGear(kitOf(r)).strikes : []) awake[i] = (awake[i] ?? 0) + 1;
  const towers = wall > 1 ? SHOOTERS : null, ward = globalOn(magicView(r), 'aurora-ward') && armySize(awake) > 0 ? AURORA_RING : null; // the ring of light helps whoever stands there (M5)
  return {
    town: townIndex, guard: t.garrison, army, ruler: home, soldiers: armySize(awake), counts: awake,
    gate: { wall: wall > 0, thorns: wall && peopleOf(t, ruler) === 'bramble' ? HEDGE_THORNS : null, towers, ruler: home, ...(ward ? { charm: ward } : {}) },
    sum: sum([...strengthSum(awake).parts, ...(towers ? [times('🏹', `${towers.n} shooter towers`, towers.n, towers.each, 1)] : []), ...(ward ? [plain(ward.icon, ward.name, ward.each, 1)] : [])], 'strength', 1),
  };
}

/** The battle at the gate. `plan`: the student worked out Rusty's report. */
export function raidFight(r: Realm, ruler: RulerChoice, m: Monster, plan = false): Fight {
  const d = defenders(r, ruler, m.raid!.town);
  return startFight({
    seed: (r.seed ^ Math.imul(r.day, 0x9e37) ^ Math.imul(m.id, 0x85eb)) >>> 0, army: d.army, guard: d.guard, gate: d.gate, monster: m, plan,
    fights: (u) => !(UNITS[u].summoned && r.magic?.asleep),
    ...(d.ruler ? rulerBrings(r, ruler) : {}),
    rival: m.raid!.from ? rivalRuler(r, m.raid!.from) : null, // a neighbor marches with their own army, and casts (M3e)
  });
}

/* ---------------------------------------------------------------- setting out, and walking */

/** Steps over land from a town to every hex within `most`. */
function stepsFrom(r: Realm, t: Hex, most: number): Map<number, { h: Hex; n: number }> {
  const isl = islandOf(r), out = new Map([[idx(t), { h: { x: t.x, y: t.y }, n: 0 }]]);
  let edge: Hex[] = [t];
  for (let n = 1; n <= most; n++) {
    const next: Hex[] = [];
    for (const h of edge) for (const x of neighbors(h)) if (!out.has(idx(x)) && Number.isFinite(MOVE_COST[terrainAt(isl, x)])) { out.set(idx(x), { h: x, n }); next.push(x); }
    edge = next;
  }
  return out;
}

/** A free hex `want` steps from the town, or as near to that as there is; `pick` chooses among them. */
export function campAt(r: Realm, t: Hex, want: number, id: number, pick: (hs: Hex[]) => Hex): Hex | null {
  const spots = new Set(sites(r).map(idx)), taken = [r.hero, ...r.towns, ...(r.seedlings ?? [])].filter((h): h is Hex => !!h);
  const all = [...stepsFrom(r, t, want + 2).values()].filter(({ h, n }) => n > 0 && !spots.has(idx(h)) && !rivalTownAt(r, h) && !rivalSeedAt(r, h) && !taken.some((x) => x.x === h.x && x.y === h.y) && !monsterAt(r.monsters.filter((m) => m.id !== id), h));
  for (const n of [want, want - 1, want + 1, want + 2, ...Array.from({ length: Math.max(0, want - 2) }, (_, k) => want - 2 - k)]) {
    const here = all.filter((x) => x.n === n).map((x) => x.h);
    if (here.length) return pick(here);
  }
  return null;
}
/** The land around the raiders can be seen: scouts are watching them. */
export const watched = (r: Realm, h: Hex): Realm => { const s = unpackBits(r.explored); for (const i of seen([h], 1)) s.add(i); return { ...r, explored: packBits(s) }; };

/** The town raiders pick: the one with the weakest guard, among those worth the walk. */
export function raidTarget(r: Realm, ruler: Pick<RulerChoice, 'people'>): number {
  const all = r.towns.map((t, i) => ({ t, i, s: defenders(r, ruler, i).sum.total })), big = all.filter((x) => x.t.citizens >= RAID_TOWN);
  return (big.length ? big : all).sort((a, b) => a.s.cmp(b.s) || b.t.citizens - a.t.citizens || a.i - b.i)[0]?.i ?? -1;
}

/** The first day from `day` on when a raid can set out: raiders never leave, or arrive, on Harvest Day. */
export function raidDay(day: number): number { while (isHarvestDay(day) || isHarvestDay(day + RAID_DAYS)) day++; return day; }

/**
 * The morning's part, after the night (events.ts): raiders on the way walk closer, and when it's time a new band
 * sets out. A realm that's older than raids gets a few days first.
 */
export function raidMorning(r0: Realm, ruler: RulerChoice): { realm: Realm; news: string[] } {
  let r = r0;
  if (!r.towns.length || ageOf(r) < OPENINGS.raids.day) return { realm: r, news: [] };
  const news: string[] = [], late = !r.raids && (!r.guide || !!r.guide.all || ageOf(r) !== OPENINGS.raids.day);
  if (late) news.push(OPENINGS.raids.news); // a realm from before raids, or one that opened everything at once
  if (!r.raids) r = { ...r, raids: { n: 0, held: 0, lost: 0, next: raidDay(late ? r.day + 5 : r.day) } };
  const out = raidOf(r);
  if (out) {
    const t = raidTown(r, out), left = Math.max(0, out.raid!.day - r.day);
    const to = campAt(r, t, Math.max(1, left * RAID_STEPS), out.id, (hs) => { const d = awayFrom(islandOf(r), out); return [...hs].sort((a, b) => d(a) - d(b))[0]; });
    if (to) r = watched({ ...r, monsters: r.monsters.map((m) => (m.id === out.id ? { ...m, x: to.x, y: to.y } : m)) }, to);
    const them = out.raid!.from ? `⚔️ ${RIVALS[out.raid!.from].name}’s army is` : '🥁 The raiders are';
    news.push(left ? `${them} ${left === 1 ? 'a day' : `${left} days`} from ${t.name}.` : `${them} at the gate of ${t.name}!`);
    return { realm: r, news };
  }
  if (r.day < r.raids!.next || (r.rivals ?? []).some((v) => v.warning)) return { realm: r, news }; // raiders keep out of the way of a neighbor's army (M3e): never two at once
  const g = rng(((r.seed ^ Math.imul(r.day, 0x51ed) ^ 0x7a1d) >>> 0) || 1), i = raidTarget(r, ruler), id = Math.max(0, ...r.monsters.map((m) => m.id)) + 1;
  const h = i < 0 ? null : campAt(r, r.towns[i], RAID_DAYS * RAID_STEPS, id, (hs) => hs[Math.floor(g.next() * hs.length)]);
  const next = raidDay(r.day + RAID_GAP + g.int(0, RAID_SPREAD));
  if (!h) return { realm: { ...r, raids: { ...r.raids!, next } }, news };
  const full = raidBand(r.raids!.n), watch = watchBorder(r, full.count), band = { ...full, count: watch.count }, day = r.day + RAID_DAYS, t = r.towns[i], u = UNITS[band.unit];
  r = watched({ ...r, monsters: [...r.monsters, { id, kind: 'raider', ...band, x: h.x, y: h.y, raid: { town: i, day } }], raids: { ...r.raids!, n: r.raids!.n + 1, next } }, h);
  news.push(`🥁 ${band.count} ${u.name} raiders set out for ${t.name}${r.towns.length > 1 ? ', the town with the weakest guard' : ''}. They’ll be there on day ${day}.`);
  if (watch.line) news.push(watch.line); // a treaty at work (M3b)
  return { realm: r, news };
}

/* ---------------------------------------------------------------- how it ends */

export type RaidEnd = 'held' | 'lost' | 'gave-up' | 'indoors';
export interface RaidOver { realm: Realm; end: RaidEnd; lines: string[]; wrecked?: BuildingId; fled?: number }

/** What the raiders still standing carry off: a bag of gold and some food each, never more than there is. */
export function raidLoot(r: Realm, left: number): { gold: Q; food: Q; words: string } {
  const each = Q.dec(RAIDER_GOLD), wantG = each.mul(Q.int(left)), wantF = Q.int(left * RAIDER_FOOD), least = (a: Q, b: Q) => (a.gt(b) ? b : a);
  const gold = least(wantG, goldOf(r)), food = least(wantF, foodOf(r));
  const part = (n: string, want: Q, got: Q, what: string) => `${left} × ${n} = ${num(want)} ${what}${got.eq(want) ? '' : `, but there ${got.eq(Q.int(0)) ? 'was none' : `was only ${num(got)}`}`}`;
  return { gold, food, words: `${part(num(each), wantG, gold, 'gold')}, and ${part(String(RAIDER_FOOD), wantF, food, 'food')}` };
}

/** The raiders get in, or get what they came for. `fell`: they broke through, and there may be worse. */
function robbed(r0: Realm, ruler: RulerChoice, m: Monster, left: number, fell: boolean): { realm: Realm; lines: string[]; wrecked?: BuildingId; fled?: number } {
  const i = m.raid!.town, u = UNITS[m.unit], loot = raidLoot(r0, left), lines: string[] = [];
  let r: Realm = { ...r0, gold: goldOf(r0).sub(loot.gold).toJSON(), food: foodOf(r0).sub(loot.food).toJSON(), monsters: r0.monsters.filter((x) => x.id !== m.id), raids: { ...r0.raids!, lost: r0.raids!.lost + 1 } };
  const stores = storesText(r0, r);
  lines.push(`🎒 ${left} ${left === 1 ? `${u.name} fills its bag` : `${u.plural} fill their bags`}: ${loot.words}.${stores ? ` ${stores}.` : ''}`);
  if (!fell) return { realm: r, lines };
  const g = rng(((r0.seed ^ Math.imul(m.id, 0x3d4d) ^ Math.imul(r0.day, 0x6b43)) >>> 0) || 1), roll = g.int(1, 3), t = r.towns[i];
  const can = WRECKABLE.filter((b) => t.built.includes(b));
  if (roll === 1 && can.length) {
    const id = g.pick(can), built = t.built.filter((b) => b !== id), jobs = { ...t.jobs }, gone = (Object.keys(jobs) as (keyof typeof jobs)[]).filter((j) => (j === 'entertainer' && id === 'stage') || (j === 'laborer' && id === 'workshop'));
    for (const j of gone) delete jobs[j];
    r = { ...r, towns: r.towns.map((x, k) => (k === i ? { ...x, built, jobs, wrecked: [...(x.wrecked ?? []), id] } : x)) };
    lines.push(`🏚️ They wrecked the ${inWords(id, peopleOf(t, ruler))}. Its foundation still stands, so it can go back up for half the work, and free.`);
    return { realm: r, lines, wrecked: id };
  }
  const fled = t.citizens >= 12 ? 2 : 1;
  if (roll === 2 && t.citizens - fled >= RAID_TOWN - 1) {
    const now: Realm = { ...r, towns: r.towns.map((x, k) => (k === i ? { ...x, citizens: x.citizens - fled, jobs: fitJobs(x.jobs, x.citizens - fled) } : x)) };
    lines.push(`👥 ${fled === 1 ? 'A citizen' : `${fled} citizens`} of ${t.name} got scared and moved away: ${t.citizens} − ${fled} = ${t.citizens - fled}.`, ...titleNews(r, now));
    return { realm: now, lines, fled };
  }
  return { realm: r, lines };
}

/** The battle at the gate is over: the losses, then the bags the raiders dropped, or what they took. */
export function afterRaid(r0: Realm, ruler: RulerChoice, f: Fight, m: Monster): RaidOver {
  const t = raidTown(r0, m), u = UNITS[m.unit], left = foesLeft(f), out = m.count - left, lost = takeLosses(r0, f, t, m.raid!.town);
  const ours = f.fighters.filter((x) => x.side === 'army').reduce((n, x) => n + x.start - x.count, 0);
  const tale = `⚔️ ${f.round} ${f.round === 1 ? 'round' : 'rounds'}: your defenders knocked out ${out} ${out === 1 ? u.name : u.plural}${ours ? `, and ${ours} of yours ${ours === 1 ? 'was' : 'were'} knocked silly` : ', and none of yours were knocked out'}.`;
  if (f.over === 'won') {
    const r = { ...lost.realm, monsters: lost.realm.monsters.filter((x) => x.id !== m.id), gold: goldOf(lost.realm).add(Q.dec(treasureOf(m).gold!)).toJSON(), raids: { ...lost.realm.raids!, held: lost.realm.raids!.held + 1 } };
    return { realm: r, end: 'held', lines: [`🏆 ${t.name} is safe! The ${u.plural} ${u.away}, and drop their bags: ${m.count} × ${num(Q.dec(RAIDER_GOLD))} = ${num(Q.dec(treasureOf(m).gold!))} gold. ${storesText(lost.realm, r)}.`, tale, ...lost.lines] };
  }
  const fell = f.over !== 'fled', x = robbed(lost.realm, ruler, m, left, fell);
  return { ...x, end: fell ? 'lost' : 'gave-up', lines: [fell ? `The raiders got into ${t.name}. Nobody is hurt for good.` : `🏳️ Your defenders gave up the gate of ${t.name}, and kept the people safe indoors.`, ...x.lines, tale, ...lost.lines] };
}

/** Nobody fights: everyone in the town stays indoors, and the raiders take what they can carry. */
export function stayIndoors(r: Realm, ruler: RulerChoice, m: Monster): RaidOver {
  const x = robbed(r, ruler, m, m.count, false);
  return { ...x, end: 'indoors', lines: [`🚪 Everyone in ${raidTown(r, m).name} stayed safe indoors.`, ...x.lines] };
}

/** A raid the student never faced, settled at the day's end: the garrison fights on its own, if there is one. */
export function raidUnfaced(r: Realm, ruler: RulerChoice): { realm: Realm; news: string[] } {
  const m = atGate(r);
  if (!m || m.raid!.from) return { realm: r, news: [] }; // a neighbor's army: war.ts
  const d = defenders(r, ruler, m.raid!.town), t = raidTown(r, m);
  if (!d.soldiers && !d.gate.towers) { const x = robbed(r, ruler, m, m.count, true); return { realm: x.realm, news: [`🥁 Nobody was guarding ${t.name}, and the raiders walked right in.`, ...x.lines] }; }
  const o = afterRaid(r, ruler, autoFight(raidFight(r, ruler, m)), m);
  return { realm: o.realm, news: [`🥁 The raiders attacked ${t.name} at sunset, and its defenders met them on their own.`, ...o.lines] };
}
