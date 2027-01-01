/**
 * Verde · war with a neighbor (M3e): their armies on the march, sieges, towns that change hands, broken promises and
 * making peace. Rules only. Who the neighbors are: rivals.ts; gifts and treaties: embassy.ts; the battle: fight.ts.
 *
 * [Sean 12/23] In chill mode a war needs a reason: "No treaty, after a warning." A neighbor with little trust and no
 * treaty writes a week before marching, and a gift or a treaty calls it off. Their army shows on the map days ahead,
 * as raiders do. It can take a town, never the student's first one, and the student can win it back. A captured town
 * keeps its own people, so a Hive ruler can train Squirrel Shooters there.
 *
 * The student can attack too. "Of course a student can break a peace treaty, but that should almost ensure that the
 * rival will never trust them again without substantial gifts": a broken promise leaves GRUDGE to mend before any
 * trust can grow. Attacking drops trust to 0, and it can be rebuilt. "Either side offers peace, with math to settle
 * the terms." A neighbor casts the combat spells they've learned "in fights with their ruler": with the army on the
 * march, and at home in their first town.
 *
 * Claude's numbers, all here and in each ruler's `ways` (rivals.ts). Measure with tools/game/war.ts.
 */
import { Q } from '../math/rational';
import { UNITS, addTo, armySize, armyStrength, asStack, countsOf, emptySlots, joined, share, strengthSum, treasureOf, troopsIn, troopsName, troopsWords, type Army, type Monster, type UnitId } from './army';
import type { PeopleId, RulerChoice } from './data';
import { awayFrom, distance, idx, neighbors, stepsOver, type Hex } from './island';
import { HALLS, HEDGE_THORNS, SHOOTERS, wallLevel, type Level } from './halls';
import { isOpen } from './opens';
import { firstUnit, fitJobs, goldOf, islandOf, rulerTown, storesText, type BuildingId, type Realm, type Town } from './realm';
import { CHARM_HIT, FRIEND_NEEDS, RIVALS, atPeace, change, citizensOf, guardNow, hexOn, inTruce, lift, metRivals, rival, rivalRuler, troopsAt, troopsHome, type Rival, type RivalId, type RivalTown } from './rivals';
import { RAID_DAYS, RAID_STEPS, atGate, campAt, defenders, raidDay, raidFight, raidOf, watched } from './raids';
import { autoFight, foesLeft, foeTroops, startFight, type Fight, type Gate } from './fight';
import { fightMagic } from './magic';
import { WEEDS } from './spells';
import { rulerBrings, takeLosses } from './battle';
import { num, plain, sum, sumText, times, type Sum } from './sums';

/** Days from a neighbor's letter to their army setting out, and from one attack to the next letter. */
export const WARNING_DAYS = 7, WAR_REST = 28; // WAR_REST: the first neighbors' `rests` (rivals.ts); a bolder ruler's is shorter (M3i)
/** After any ruler's attack, or one that was called off, the others wait at least this long to write: never two on each other's heels (M3i). */
export const WAR_GAP = 7;
/** How near one of a bold ruler's towns a weak town has to be to tempt them, in hexes: about three days' march. */
export const TEMPT_WITHIN = 24;
/** How long after the war opens the first letter can come. */
export const FIRST_LETTER = 5;
/** Trust a broken promise takes to mend, before any trust can grow. */
export const GRUDGE = 12;
/** How long a truce holds, and what it costs whoever asks for it: the fair price, and what it comes to when the math goes wrong. */
export const TRUCE_DAYS = 28, PEACE_PRICE = { fair: '2', off: '3' };
/** They write about peace after this many days of a war that's going badly for them, and the offer stands this long. */
export const OFFER_AFTER = 7, OFFER_DAYS = 7;
/** The smallest army a neighbor would send, and the largest. */
export const LEAST_ARMY = 3, MOST_ARMY = 24;

export const atWar = (v: Rival): boolean => v.war !== undefined;
const drop = (r: Realm, id: RivalId, ...keys: (keyof Rival)[]): Realm => ({ ...r, rivals: r.rivals!.map((x) => { if (x.id !== id) return x; const y = { ...x }; for (const k of keys) delete y[k]; return y; }) });
const fill = (s: string, town: string, n = 0): string => s.replace('{town}', town).replace('{n}', String(n));
export const says = (id: RivalId, what: 'warning' | 'beaten' | 'won', town: string, n = 0): string => fill(RIVALS[id].says[what], town, n);

/* ---------------------------------------------------------------- their towns, up close */

/** What a town of theirs has built: 0 no wall, 1 a wall or a hedge, 2 with shooter towers. Their own towns build them as they grow; a town they captured keeps what the student built. */
export function builtWall(r: Realm, id: RivalId, t: RivalTown): number {
  if (t.held) return wallLevel(t.held);
  const n = citizensOf(t, r.day), [wall, towers] = RIVALS[id].ways.walls;
  return n >= towers ? 2 : n >= wall ? 1 : 0;
}
/** The wall that stands there today: Crumblestone takes it down a level (M3g). */
export const theirWall = (r: Realm, id: RivalId, t: RivalTown): number => Math.max(0, builtWall(r, id, t) - (hexOn(r, t, 'crumblestone') ? 1 : 0));
export const theirPeople = (id: RivalId, t: RivalTown): PeopleId => t.held?.people ?? RIVALS[id].people;
/** Their army, when it's out on the map. */
export const armyOf = (r: Realm, id: RivalId): Monster | undefined => (r.monsters ?? []).find((m) => m.raid?.from === id);
/** The ruler is in this town: at home in the first one, unless they're out with the army. */
export const isHome = (r: Realm, id: RivalId, k: number): boolean => k === 0 && !armyOf(r, id);

export interface Siege {
  id: RivalId; k: number; town: RivalTown; people: PeopleId; citizens: number;
  soldiers: number; stack: Monster; // its guard, as one stack for Rusty and the battlefield, whatever kinds are in it (M3s)
  wall: number; gate: Gate; ruler: boolean;
  crumbled: boolean; // the student's Crumblestone has taken its wall down a level (M3g)
  sum: Sum; // the guard's strength and the towers', worked out
}
/** A neighbor's town, as an army at its gate would find it. */
export function siegeOf(r: Realm, id: RivalId, k: number): Siege {
  const town = rival(r, id).towns[k], people = theirPeople(id, town), soldiers = guardNow(id, town, r.day), unit = firstUnit(RIVALS[id].people), wall = theirWall(r, id, town), crumbled = wall < builtWall(r, id, town), ruler = isHome(r, id, k), troops = troopsAt(id, town, r.day);
  const towers = wall > 1 ? SHOOTERS : null, c = RIVALS[id].ways.casts.charm, charm = town.charm && soldiers ? { name: c.name, icon: c.icon, each: CHARM_HIT, word: RIVALS[id].ways.does.charmWord } : null; // their enchantment on the town (M3f)
  return {
    id, k, town, people, citizens: citizensOf(town, r.day), soldiers, wall, ruler, crumbled,
    stack: { id: 90000 + idx(town), kind: 'guard', unit, ...asStack(troops, unit), x: town.x, y: town.y, ...(town.scouted ? { scouted: town.scouted } : {}), ...(town.asked ? { asked: town.asked } : {}) },
    gate: { side: 'foe', wall: wall > 0, thorns: wall && people === 'bramble' ? HEDGE_THORNS : null, towers, ruler, ...(charm ? { charm } : {}), ...(hexOn(r, town, 'stubborn-weeds') ? { weeds: WEEDS } : {}) },
    sum: sum([...strengthSum(troops).parts, ...(towers ? [times('🏹', `${towers.n} shooter towers`, towers.n, towers.each, 1)] : []), ...(charm ? [plain(charm.icon, charm.name, charm.each, 1)] : [])], 'strength', 1),
  };
}
/** Rusty's report on a town's defenders is kept with the town, as a monster stack keeps its own. */
export const keepOnTown = (r: Realm, id: RivalId, k: number, what: Pick<RivalTown, 'scouted' | 'asked'>): Realm => change(r, id, { towns: rival(r, id).towns.map((t, i) => (i === k ? { ...t, ...what } : t)) });

/* ---------------------------------------------------------------- the student attacks */

/** Why the ruler can't attack this neighbor now, or null. */
export function attackProblem(r: Realm, id: RivalId): string | null {
  if (rival(r, id).met === undefined) return 'You haven’t met yet.';
  if (!isOpen(r, 'war')) return 'Nobody here is ready for a war.';
  if (!armySize(countsOf(r.army))) return 'You have no army. Train troops in a town, and take them from its garrison.';
  return null;
}
/** Attacking would break a promise: the treaty or the truce in force, and its last day. */
export const promise = (r: Realm, id: RivalId): { what: 'treaty' | 'truce'; until: number } | null => { const v = rival(r, id); return atPeace(r, v) ? { what: 'treaty', until: v.peace!.until } : inTruce(r, v) ? { what: 'truce', until: v.truce! } : null; };

/** The attack begins: it's a war now, their trust is gone, and a broken promise leaves hurt feelings to mend. */
export function declareWar(r0: Realm, id: RivalId): { realm: Realm; lines: string[] } {
  const v = rival(r0, id), def = RIVALS[id], broke = promise(r0, id), lines: string[] = [];
  if (atWar(v) && !broke && !v.trust) return { realm: r0, lines };
  const grudge = (v.grudge ?? 0) + (broke ? GRUDGE : 0);
  let r = change(r0, id, { war: v.war ?? r0.day, trust: 0, next: Math.max(v.next ?? 0, r0.day + WARNING_DAYS), ...(grudge ? { grudge } : {}), ...(broke ? { broken: (v.broken ?? 0) + 1 } : {}) });
  r = drop(r, id, 'peace', 'truce', 'warning', 'offer');
  lines.push(`${def.icon} ${def.name}: “${broke ? def.says.betrayed : def.says.attacked}”`);
  if (v.trust) lines.push(`💔 ${def.name}’s trust: ${v.trust} − ${v.trust} = 0.`);
  if (broke) lines.push(`💔 You broke the ${broke.what}. Gifts have to mend it before trust can grow: ${v.grudge ? `${v.grudge} + ${GRUDGE} = ${grudge}` : GRUDGE} to go.`);
  return { realm: r, lines };
}

/** The battle at their gate: the ruler's army outside, the guard inside, and their ruler casting if they're home. */
export function siegeFight(r: Realm, ruler: RulerChoice, s: Siege, plan = false): Fight {
  return startFight({
    seed: (r.seed ^ Math.imul(r.day, 0x9e37) ^ Math.imul(s.stack.id, 0x85eb)) >>> 0, army: r.army, monster: s.stack, gate: s.gate, plan,
    fights: (u) => !(UNITS[u].summoned && r.magic?.asleep),
    ...rulerBrings(r, ruler), rival: s.ruler ? rivalRuler(r, s.id) : null,
  });
}

export interface SiegeOver { realm: Realm; won: boolean; lines: string[] }
/** The siege is over: the town changes hands, or the army goes home and the guard keeps its losses. */
export function afterSiege(r0: Realm, ruler: RulerChoice, f: Fight, s: Siege, via: Hex): SiegeOver {
  const lost = takeLosses(r0, f, via), left = foesLeft(f), out = s.soldiers - left, troops = troopsIn(s.stack), still = foeTroops(f), gone = joined(troops, still, -1);
  const ours = f.fighters.filter((x) => x.side === 'army').reduce((n, x) => n + x.start - x.count, 0);
  const tale = `⚔️ ${f.round} ${f.round === 1 ? 'round' : 'rounds'}: your army knocked out ${out} ${troopsName(out ? gone : troops, out)}${ours ? `, and ${ours} of yours ${ours === 1 ? 'was' : 'were'} knocked silly` : ', and none of yours were knocked out'}.`;
  if (f.over === 'won') { const x = takeTown(lost.realm, ruler, s.id, s.k); return { realm: x.realm, won: true, lines: [x.lines[0], tale, ...x.lines.slice(1), ...lost.lines] }; }
  const home = [...r0.towns].sort((a, b) => distance(a, via) - distance(b, via))[0];
  const towns = rival(lost.realm, s.id).towns.map((t, i) => { if (i !== s.k) return t; const { scouted: _s, asked: _a, elites: _e, ...rest } = t, now = asStack(still, s.stack.unit); return { ...rest, guard: left, ...(now.elites ? { elites: now.elites } : {}) }; });
  return {
    realm: { ...change(lost.realm, s.id, { towns }), hero: { x: home.x, y: home.y }, movesLeft: 0 }, won: false,
    lines: [f.over === 'fled' ? `🏳️ Your army fell back to ${home.name}.` : `${s.town.name} held its gate. Your army went home to ${home.name}, and nobody is hurt for good.`, tale, `🛡️ ${s.town.name}’s guard now: ${s.soldiers} − ${out} = ${left} ${troopsName(left ? still : troops, left)}.`, ...lost.lines],
  };
}

/** The smallest Town Hall with room for this many citizens. */
const hallFor = (n: number): Level => ([1, 2, 3, 4] as Level[]).find((l) => HALLS[l].room === null || HALLS[l].room! >= n)!;
/** Enough farmers for a town to feed itself (the hall makes 1 food, a farmer 2 and everyone else half of one). */
const farmersFor = (n: number): number => Math.min(n, Math.max(0, Math.ceil((n - 2) / 3)));

/** Every town of the student's is marked with its people, from the moment the realm has two of them. */
const markPeople = (r: Realm, ruler: RulerChoice): Realm => ({ ...r, towns: r.towns.map((t) => (t.people ? t : { ...t, people: ruler.people })), seedlings: (r.seedlings ?? []).map((s) => (s.people ? s : { ...s, people: r.towns[s.from]?.people ?? ruler.people })) });

/**
 * A neighbor's town becomes the student's, with everyone who lives there. The ruler walks in. One of the student's own
 * that was captured comes back as it was, with whoever has moved in since.
 */
export function takeTown(r0: Realm, ruler: RulerChoice, id: RivalId, k: number): { realm: Realm; lines: string[] } {
  const v = rival(r0, id), def = RIVALS[id], t = v.towns[k], people = theirPeople(id, t), citizens = citizensOf(t, r0.day), wall = builtWall(r0, id, t); // (a hex of the student's ends here, and the wall stands up again)
  const built: BuildingId[] = ['hall', 'farm', 'dwelling', ...(wall ? ['wall' as BuildingId] : [])];
  const town: Town = t.held ? { ...t.held, citizens, jobs: fitJobs(t.held.jobs, citizens), garrison: emptySlots() }
    : { name: t.name, x: t.x, y: t.y, founded: r0.day, citizens, people, built, hall: hallFor(citizens), jobs: farmersFor(citizens) ? { farmer: farmersFor(citizens) } : {}, recruits: 0, garrison: emptySlots(), training: null, ...(wall ? { wall } : {}) };
  let r = markPeople(r0, ruler);
  const left = v.towns.filter((_, i) => i !== k), seed = v.seed && { ...v.seed, from: v.seed.from > k ? v.seed.from - 1 : v.seed.from === k ? 0 : v.seed.from };
  r = change(r, id, { towns: left, ...(seed ? { seed } : {}), trust: 0, war: v.war ?? r.day, ...(t.held ? { won: Math.max(0, (v.won ?? 0) - 1) } : { lost: (v.lost ?? 0) + 1 }) });
  r = lift({ ...r, towns: [...r.towns, town], hero: { x: t.x, y: t.y }, movesLeft: 0 }, [t], 4);
  const lines = [t.held ? `🏆 ${t.name} is yours again! Everything you built is still there.` : `🏆 ${t.name} is yours! Its ${citizens} citizens stay, and it’s still a ${people === 'hive' ? 'Hive' : 'Bramble'} town.`,
    `🏘️ Your towns: ${r0.towns.length} + 1 = ${r.towns.length}. ${def.name}’s: ${v.towns.length} − 1 = ${left.length}.`];
  if (!t.held && people !== ruler.people) lines.push(`🛡️ It can train ${UNITS[firstUnit(people)].plural} for you. Its first recruits come on Harvest Day.`);
  if (left.length) lines.push(`${def.icon} ${def.name}: “${says(id, 'beaten', t.name)}”`);
  else {
    // Nobody left to fight: their army goes home, and so does the war.
    r = drop({ ...r, monsters: r.monsters.filter((m) => m.raid?.from !== id) }, id, 'war', 'warning', 'offer', 'out', 'truce', 'peace');
    r = change(r, id, { note: 'gone' });
  }
  return { realm: r, lines };
}

/* ---------------------------------------------------------------- the neighbor attacks */

/** Nothing holds them back: no treaty and no truce, and either a war is on or there isn't much trust. */
export const wary = (r: Realm, v: Rival): boolean => !atPeace(r, v) && !inTruce(r, v) && (atWar(v) || v.trust < RIVALS[v.id].ways.trusts);

/**
 * The bold rulers (M3i) [Sean 12/24, 10:15 AM: "more likely to attack the player, particularly if there are weakly
 * defended towns near them"]. A town near theirs with a guard weaker than their army tempts them, even when there's
 * trust enough for a treaty: only a treaty, a truce or a true friendship is stronger. They go for the weakest one near
 * them, or else the nearest weak one, and leave alone a town that's guarded as strongly as they'd come. The letter says
 * how many are coming, and a guard at least that strong on the day they'd set out keeps them home. So there are three
 * ways out: a gift, a treaty, or soldiers.
 */
export const guardOf = (r: Realm, i: number): Sum => defenders(r, { people: 'hive' }, i).sum; // the garrison, the towers, and the army when it's home (the people only change the wall's thorns)
/** How far a ruler's nearest town is from one of the student's: by road (M5d). */
const reachOf = (r: Realm, v: Rival, t: Hex): number => { const d = awayFrom(islandOf(r), t); return Math.min(...v.towns.map(d)); };
/** A town of the student's that stands on the road to another, within two hexes of it: in a pass, that's the whole road. An army has to stop there first (M5d). */
function onRoad(r: Realm, v: Rival, i: number): number[] {
  const isl = islandOf(r);
  if (isl.world !== 3 || !v.towns.length) return [];
  const to = stepsOver(isl, r.towns[i]); let at: Hex = [...v.towns].sort((a, b) => to[idx(a)] - to[idx(b)])[0];
  const out: number[] = [];
  for (let left = to[idx(at)]; left > 2; left--) { at = neighbors(at).find((n) => to[idx(n)] === left - 1)!; r.towns.forEach((t, k) => { if (k !== i && distance(t, at) <= 2 && !out.includes(k)) out.push(k); }); }
  return out;
}
/** The student's towns a bold ruler thinks they could take today, the best one first; `near`: only the ones that tempt them. */
function weakTowns(r: Realm, v: Rival, near = false): number[] {
  const army = armyStrength(musters(r, v.id).troops);
  const weak = r.towns.map((t, i) => ({ i, d: reachOf(r, v, t), s: guardOf(r, i).total })).slice(1).filter((x) => x.s.lt(army) && onRoad(r, v, x.i).every((k) => guardOf(r, k).total.lt(army))); // a strong town on the road shields the ones behind it
  const close = weak.filter((x) => x.d <= TEMPT_WITHIN).sort((a, b) => a.s.cmp(b.s) || a.d - b.d || a.i - b.i);
  return [...close, ...(near ? [] : weak.filter((x) => x.d > TEMPT_WITHIN).sort((a, b) => a.d - b.d || a.i - b.i))].map((x) => x.i);
}
/** The weak town near a bold ruler's that tempts them today, or -1. */
export const tempted = (r: Realm, v: Rival): number => (!RIVALS[v.id].ways.bold || !v.towns.length || atPeace(r, v) || inTruce(r, v) || (!atWar(v) && v.trust >= FRIEND_NEEDS) ? -1 : weakTowns(r, v, true)[0] ?? -1);
/** They'd send an army today. */
export const wouldMarch = (r: Realm, v: Rival): boolean => wary(r, v) || tempted(r, v) >= 0;

/** The town they'd march on, never the student's first. The first neighbors pick the one nearest to theirs; a bold ruler picks a weak one, or none. -1: no such town. */
export function marchTarget(r: Realm, v: Rival): number {
  if (RIVALS[v.id].ways.bold) return weakTowns(r, v)[0] ?? -1;
  return r.towns.map((t, i) => ({ i, d: reachOf(r, v, t) })).slice(1).sort((a, b) => a.d - b.d || a.i - b.i)[0]?.i ?? -1;
}
/** Their army: a third of all their soldiers, or a half, and about that part of each kind (M3s). Any left over from equal groups stay home. */
export function musters(r: Realm, id: RivalId): { all: number; over: number; n: number; words: string; troops: Army } {
  const [a, b] = RIVALS[id].ways.sends, home = troopsHome(r, id), all = armySize(home), over = all % b, part = ((all - over) / b) * a, n = Math.min(MOST_ARMY, part);
  return { all, over, n, troops: share(home, n), words: n < part ? `the most that can march together, ${n}` : over ? `${all} − ${over} = ${all - over}, and ${a}/${b} × ${all - over} = ${n}` : `${a}/${b} × ${all} = ${n}` };
}
/** Who a letter says is coming. */
const inLetter = (id: RivalId, w: { n?: number; elites?: Army }): Army => troopsIn({ unit: firstUnit(RIVALS[id].people), count: w.n ?? 0, ...(w.elites ? { elites: w.elites } : {}) });
/** The army a bold ruler's letter promises, and what would keep it home: "14 × 1.5 = 21.0 strong", "21.0 − 4.5 = 16.5 more". */
export function promised(r: Realm, id: RivalId): { n: number; troops: Army; army: string; guard: string; short: string; ready: boolean } | null {
  const w = rival(r, id).warning, town = w && r.towns[w.town];
  if (!w?.n || !town) return null;
  const troops = inLetter(id, w), s = strengthSum(troops), all = s.total, g = guardOf(r, w.town), more = all.sub(g.total), ready = !g.total.lt(all);
  return { n: w.n, troops, army: sumText(s), guard: g.parts.length ? sumText(g) : '0', short: ready ? '' : `${all.toDecimal(1)} − ${g.total.toDecimal(1)} = ${more.toDecimal(1)}`, ready };
}
/** What a bold ruler's army would find at the gate, and what would keep it home (M3i): "Fern Gap's guard is 4.5. With 21.0 − 4.5 = 16.5 more, they stay home." */
export const guardLine = (p: NonNullable<ReturnType<typeof promised>>, town: string): string => (p.ready ? `🛡️ ${town}’s guard is ${p.guard} strong. Keep it that way, and they stay home.` : `🛡️ So does a strong guard. ${town}’s is ${p.guard} today. ${p.short} more keeps them home.`);

/** Soldiers leave the towns with the most of their kind first, or go back to the ones with the fewest soldiers. */
function shift(r: Realm, id: RivalId, troops: Army, sign: 1 | -1): Realm {
  const first = firstUnit(RIVALS[id].people), towns = rival(r, id).towns.map((t) => ({ t, a: troopsAt(id, t, r.day) }));
  for (const [u, n] of Object.entries(troops) as [UnitId, number][]) for (let k = 0; k < n && towns.length; k++) {
    const x = [...towns].sort((p, q) => (sign < 0 ? (q.a[u] ?? 0) - (p.a[u] ?? 0) : armySize(p.a) - armySize(q.a)))[0];
    x.a = joined(x.a, { [u]: 1 }, sign);
  }
  return change(r, id, { towns: towns.map(({ t, a }) => { const { elites: _e, ...rest } = t, s = asStack(a, first); return { ...rest, guard: s.count, ...(s.elites ? { elites: s.elites } : {}) }; }) });
}
/** A friend's scouts turn some of an army on the map round (M3i, aid.ts): they walk home, and Rusty has to scout the rest again. */
export function sendBack(r: Realm, id: RivalId, n: number): Realm {
  const m = armyOf(r, id)!, back = share(troopsIn(m), n);
  return shift({ ...r, monsters: r.monsters.map((x) => { if (x !== m) return x; const { scouted: _s, asked: _a, elites: _e, ...rest } = x; return { ...rest, ...asStack(joined(troopsIn(m), back, -1), m.unit) }; }) }, id, back, 1);
}
/** Their army goes home: a gift, a treaty or a truce reached them on the road. */
export function turnBack(r: Realm, id: RivalId): Realm {
  const m = armyOf(r, id);
  const back = m ? shift({ ...r, monsters: r.monsters.filter((x) => x !== m) }, id, troopsIn(m), 1) : r;
  return rested(drop(back, id, 'warning', 'out'), id);
}
/** An attack is over, one way or another: this ruler rests, and nobody else writes for a week. */
export function rested(r: Realm, id: RivalId): Realm {
  return { ...r, rivals: r.rivals!.map((x) => (x.id === id ? { ...x, next: Math.max(x.next ?? 0, r.day + RIVALS[id].ways.rests) } : x.next === undefined ? x : { ...x, next: Math.max(x.next, r.day + WAR_GAP) })) };
}

/** One morning of war and peace, for every neighbor who's been met (embassy.ts, after their realms have grown). */
export function warMorning(r0: Realm): { realm: Realm; news: string[] } {
  let r = r0;
  const news: string[] = [];
  if (!isOpen(r, 'war')) return { realm: r, news };
  for (const { id } of metRivals(r0)) {
    const def = RIVALS[id];
    if (rival(r, id).truce === r.day) { r = drop(r, id, 'truce'); news.push(`🕊️ Your truce with ${def.name} is over. A gift or a treaty keeps the peace now.`); }
    if (rival(r, id).out && !armyOf(r, id)) r = rested(drop(r, id, 'out'), id); // the student met them on the road, or it's over
    const v = rival(r, id);
    if (!v.towns.length) continue;
    if (v.next === undefined) r = change(r, id, { next: r.day + FIRST_LETTER });
    if (v.offer !== undefined && r.day > v.offer) r = drop(r, id, 'offer');
    if (v.warning) {
      const w = v.warning, town = r.towns[w.town];
      if (!town || !(w.weak ? !atPeace(r, v) && !inTruce(r, v) : wary(r, v)) || (v.gift ?? 0) >= w.day) { r = change(turnBack(r, id), id, { note: 'calm' }); news.push(`🕊️ ${def.name}’s army is staying home.`); }
      else if (r.day >= w.go && promised(r, id)?.ready) { r = change(turnBack(r, id), id, { note: 'strong' }); news.push(`🛡️ ${def.name} counted the guard at ${town.name}, and the army is staying home.`); }
      else if (r.day >= w.go && !raidOf(r)) { const x = march(r, id, w.town); r = x.realm; news.push(...x.news); }
      continue;
    }
    if (v.out) { if (!wary(r, v)) { r = change(turnBack(r, id), id, { note: 'calm' }); news.push(`🕊️ ${def.name}’s army turned round and went home.`); } continue; }
    // A war that's going badly: they write about peace first.
    if (atWar(v) && (v.lost ?? 0) > (v.won ?? 0) && r.day >= v.war! + OFFER_AFTER && v.offer === undefined && r.day % (2 * OFFER_DAYS) === (v.war! + OFFER_AFTER) % (2 * OFFER_DAYS)) {
      r = change(r, id, { offer: r.day + OFFER_DAYS, note: 'offer' }); news.push(`🕊️ ${def.name} wants to talk about peace.`); continue;
    }
    if (r.day >= (v.next ?? Infinity) && wouldMarch(r, v) && v.offer === undefined && !raidOf(r) && !r.rivals!.some((x) => x.warning || x.out)) {
      const i = marchTarget(r, v), { n, troops } = musters(r, id), bold = def.ways.bold, stack = asStack(troops, firstUnit(def.people));
      if (i < 0 || n < LEAST_ARMY) { r = change(r, id, { next: r.day + (bold ? 3 : 7) }); continue; } // a bold ruler keeps looking
      const go = raidDay(r.day + WARNING_DAYS);
      r = change(r, id, { warning: { day: r.day, go, town: i, ...(bold ? { n, ...(stack.elites ? { elites: stack.elites } : {}) } : {}), ...(bold && !wary(r, v) ? { weak: true } : {}) }, note: 'warning' });
      news.push(`✉️ ${def.name} will send an army to ${r.towns[i].name} on day ${go}, unless you make peace${bold ? ' or guard it well' : ''}.`);
    }
  }
  return { realm: r, news };
}

/** The army sets out, with its ruler: on the map, walking, three days from the gate. */
export function march(r0: Realm, id: RivalId, i: number): { realm: Realm; news: string[] } {
  const w = rival(r0, id).warning, said = w?.n, all = musters(r0, id), home = troopsHome(r0, id), t = r0.towns[i], def = RIVALS[id], unit = firstUnit(def.people), v = rival(r0, id);
  // A letter's promise is kept, kind by kind, with whoever is still there to send.
  const troops: Army = said ? Object.fromEntries((Object.entries(inLetter(id, w!)) as [UnitId, number][]).map(([u, n]) => [u, Math.min(n, home[u] ?? 0)]).filter(([, n]) => n)) as Army : all.troops, m = { words: all.words, n: armySize(troops) }, mid = Math.max(0, ...r0.monsters.map((x) => x.id)) + 1;
  const to = awayFrom(islandOf(r0), t), theirs = [...v.towns].sort((a, b) => to(a) - to(b))[0], road = awayFrom(islandOf(r0), theirs ?? t);
  const h = m.n < LEAST_ARMY ? null : campAt(r0, t, RAID_DAYS * RAID_STEPS, mid, (hs) => [...hs].sort((a, b) => road(a) - road(b) || idx(a) - idx(b))[0]);
  if (!h) return { realm: change(drop(r0, id, 'warning'), id, { next: r0.day + 7 }), news: [] };
  const day = r0.day + RAID_DAYS;
  let r = change(drop(shift(r0, id, troops, -1), id, 'warning', 'offer'), id, { war: v.war ?? r0.day, out: true });
  r = watched({ ...r, monsters: [...r.monsters, { id: mid, kind: 'raider', unit, ...asStack(troops, unit), x: h.x, y: h.y, raid: { town: i, day, from: id } }] }, h);
  return { realm: r, news: [`⚔️ ${def.name} set out for ${t.name} with ${said ? `${troopsWords(troops)}${m.n === said ? ', just as the letter said' : ''}` : `a third of the army: ${m.words} ${troopsName(troops)}${Object.keys(troops).length > 1 ? ` (${troopsWords(troops)})` : ''}`}. They’ll be there on day ${r0.day} + ${RAID_DAYS} = ${day}.`] };
}

/**
 * A town of the student's falls. It's kept whole with the neighbor who holds it, to be won back: its garrison goes to
 * the nearest town with room, and the ruler, if home, goes there too. Never the first town.
 */
export function loseTown(r0: Realm, ruler: RulerChoice, id: RivalId, i: number, left: Army): { realm: Realm; lines: string[] } {
  if (i < 1) throw new Error('A ruler’s first town never falls.');
  let r = markPeople(r0, ruler);
  const t = r.towns[i], home = rulerTown(r) === i, near = r.towns.map((x, k) => ({ x, k })).filter((x) => x.k !== i).sort((a, b) => distance(a.x, t) - distance(b.x, t));
  const towns = r.towns.map((x) => ({ ...x }));
  const lines: string[] = [], v = rival(r, id), def = RIVALS[id], stack = asStack(left, firstUnit(def.people));
  for (const s of t.garrison) if (s) for (const { k } of near) { const g = addTo(towns[k].garrison, s.unit, s.count); if (g) { towns[k].garrison = g; break; } }
  const kept = armySize(countsOf(t.garrison));
  if (kept) lines.push(`🛡️ Its garrison got away to ${near[0].x.name}.`);
  const down = (n: number) => (n > i ? n - 1 : n), out = <T extends { town: number }>(xs: T[]): T[] => xs.filter((x) => x.town !== i).map((x) => ({ ...x, town: down(x.town) }));
  const held: Town = { ...t, garrison: emptySlots(), enchants: [], dawn: undefined, used: undefined, hex: undefined };
  r = {
    ...r, towns: towns.filter((_, k) => k !== i), works: out(r.works), opened: out(r.opened),
    monsters: r.monsters.filter((m) => !(m.raid && m.raid.town === i)).map((m) => (m.raid ? { ...m, raid: { ...m.raid, town: down(m.raid.town) } } : m)),
    seedlings: (r.seedlings ?? []).map((s) => ({ ...s, from: s.from === i ? 0 : down(s.from) })),
    ...(home ? { hero: { x: near[0].x.x, y: near[0].x.y }, movesLeft: 0 } : {}),
    ...(r.magic?.charging ? { magic: { ...r.magic, charging: { ...r.magic.charging, town: r.magic.charging.town === i ? 0 : down(r.magic.charging.town) } } } : {}),
    rivals: r.rivals!.map((x) => (x.warning && x.warning.town >= i ? { ...x, warning: { ...x.warning, town: down(x.warning.town) } } : x)),
  };
  r = change(drop(r, id, 'out'), id, { towns: [...v.towns, { name: t.name, x: t.x, y: t.y, start: t.citizens, since: r.day, guard: stack.count, ...(stack.elites ? { elites: stack.elites } : {}), held }], won: (v.won ?? 0) + 1, war: v.war ?? r.day });
  r = rested(r, id);
  lines.unshift(`🏳️ ${def.name} holds ${t.name} now, with ${troopsWords(left)} at its gate. Nobody is hurt for good.`,
    `🏘️ Your towns: ${r0.towns.length} − 1 = ${r.towns.length}. You can win ${t.name} back: everything you built is still there.`);
  lines.push(`${def.icon} ${def.name}: “${says(id, 'won', t.name)}”`);
  return { realm: r, lines };
}

export interface MarchOver { realm: Realm; end: 'held' | 'lost'; lines: string[] }
/** Their army met the town's defenders. */
export function afterMarch(r0: Realm, ruler: RulerChoice, f: Fight, m: Monster): MarchOver {
  const id = m.raid!.from!, i = m.raid!.town, t = r0.towns[i], troops = troopsIn(m), still = foeTroops(f), gone = joined(troops, still, -1), def = RIVALS[id], left = foesLeft(f), out = m.count - left, lost = takeLosses(r0, f, t, i, f.over !== 'won');
  const ours = f.fighters.filter((x) => x.side === 'army').reduce((n, x) => n + x.start - x.count, 0);
  const tale = `⚔️ ${f.round} ${f.round === 1 ? 'round' : 'rounds'}: your defenders knocked out ${out} ${troopsName(out ? gone : troops, out)}${ours ? `, and ${ours} of yours ${ours === 1 ? 'was' : 'were'} knocked silly` : ', and none of yours were knocked out'}.`;
  if (f.over === 'won') {
    const bags = treasureOf(m).gold!, r1: Realm = { ...lost.realm, monsters: lost.realm.monsters.filter((x) => x.id !== m.id), gold: goldOf(lost.realm).add(Q.dec(bags)).toJSON() };
    const r = rested(drop(r1, id, 'out'), id);
    return { realm: r, end: 'held', lines: [`🏆 ${t.name} is safe! ${def.name}’s army goes home, and leaves its supplies behind: ${m.count} × 0.75 = ${num(Q.dec(bags))} gold. ${storesText(lost.realm, r)}.`, tale, `${def.icon} ${def.name}: “${def.says.held}”`, ...lost.lines] };
  }
  const x = loseTown(lost.realm, ruler, id, i, still);
  return { realm: x.realm, end: 'lost', lines: [x.lines[0], tale, ...x.lines.slice(1), ...lost.lines] };
}
/** The town opens its gate without a fight. */
export const giveUpTown = (r: Realm, ruler: RulerChoice, m: Monster): MarchOver => ({ ...loseTown(r, ruler, m.raid!.from!, m.raid!.town, troopsIn(m)), end: 'lost' });
/** An army at the gate that nobody faced by the day's end: the garrison fights on its own, if there is one. */
export function marchUnfaced(r: Realm, ruler: RulerChoice): { realm: Realm; news: string[] } {
  const m = atGate(r);
  if (!m?.raid?.from) return { realm: r, news: [] };
  const D = defenders(r, ruler, m.raid.town), t = r.towns[m.raid.town], def = RIVALS[m.raid.from];
  if (!D.soldiers && !D.gate.towers) { const x = giveUpTown(r, ruler, m); return { realm: x.realm, news: [`⚔️ Nobody was guarding ${t.name}, and ${def.name}’s army walked right in.`, ...x.lines] }; }
  const o = afterMarch(r, ruler, autoFight(raidFight(r, ruler, m)), m);
  return { realm: o.realm, news: [`⚔️ ${def.name}’s army attacked ${t.name} at sunset, and its defenders met them on their own.`, ...o.lines] };
}

/* ---------------------------------------------------------------- making peace */

/** Why there's no peace to make, or null. */
export const peaceProblem = (r: Realm, id: RivalId): string | null => (rival(r, id).towns.length && atWar(rival(r, id)) ? null : 'You’re not at war.');
/** They asked first, and the offer still stands: then they pay. */
export const theyAsk = (r: Realm, id: RivalId): boolean => { const o = rival(r, id).offer; return o !== undefined && r.day <= o; };
/** What the terms say, in the student's words. */
export const TRUCE_TERMS = ['🕊️ Everybody goes home, and nobody attacks for 28 days.', '🏘️ Each side keeps the towns it has now.'];
export function priceWords(r: Realm, id: RivalId): string {
  const { fair, off } = PEACE_PRICE;
  return theyAsk(r, id) ? `${RIVALS[id].name} asked, so ${RIVALS[id].name} pays: ${off} gold if your math is right, or ${fair} if it’s off.` : `You’re asking, so you pay: ${fair} gold if your math is right, or ${off} if it’s off.`;
}
/** The student's hexes on a neighbor's towns end (M3g): peace works both ways. */
export function unhex(r: Realm, id: RivalId): Realm {
  const v = rival(r, id);
  return v.towns.some((t) => t.hexes) ? change(r, id, { towns: v.towns.map((t) => { const { hexes: _h, ...x } = t; return x; }) }) : r;
}
export interface Truce { realm: Realm; says: string; stores: string; paid: string; hexes: string }
export function makePeace(r0: Realm, id: RivalId, right: boolean): Truce {
  const problem = peaceProblem(r0, id);
  if (problem) throw new Error(problem);
  const asked = theyAsk(r0, id), price = Q.dec(asked === right ? PEACE_PRICE.off : PEACE_PRICE.fair), had = goldOf(r0), pay = !asked && had.lt(price) ? had : price;
  let r: Realm = { ...r0, gold: (asked ? had.add(pay) : had.sub(pay)).toJSON() };
  const stores = storesText(r0, r);
  r = drop(turnBack(r, id), id, 'war', 'offer');
  const on = rival(r, id).towns.reduce((n, t) => n + (t.hexes?.length ?? 0), 0);
  r = change(unhex(r, id), id, { truce: r.day + TRUCE_DAYS });
  return { realm: r, says: RIVALS[id].says.truce, stores, paid: pay.lt(price) ? `The price was ${num(price)} gold, and ${num(had)} was all you had. ${RIVALS[id].name} took it.` : '', hexes: on ? `🙃 Your ${on === 1 ? 'hex' : 'hexes'} on ${RIVALS[id].name}’s towns ${on === 1 ? 'is' : 'are'} over.` : '' };
}

