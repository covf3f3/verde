/**
 * Verde · Rusty's scouting call (Milestone 1's battles) [Sean 12/18].
 *
 * Before a fight with a wanderer or a lair, Rusty scouts the monsters' strength today. The student
 * compares it with the army's strength (KY.5.NBT.3b) and that answer is the call: the army's number
 * is greater, so attack; the monsters' is greater (or they're equal), so back off. Fights resolve on
 * their own, with a receipt. A wrong call can lose a fight: the army runs home, nobody is hurt, and
 * play goes on (math never locks anyone out).
 *
 * The army's strength is a realm number in exact tenths (5 × 1.5 = 7.5). Rusty's reading of the
 * monsters lands near their real strength, written in the form of the student's comparing rung
 * (design doc §2.7, same realm, different numbers): tenths; tenths against hundredths (the length
 * trap); equal values written differently (7.5 and 7.50); thousandths. An army counted in tenths
 * can't make a pair of plain hundredths, so a student on that rung compares tenths here: it counts
 * in the tally, and the ladder doesn't move (as at Hank's market).
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { compareWith } from '../math/generators';
import type { Outcome } from '../math/ladder';
import type { Problem } from '../math/problem';
import type { RulerChoice } from './data';
import { MOVE_COST, distance, idx, terrainAt, type Hex } from './island';
import { MAX_RECRUITS, RAIDER_GOLD, UNITS, addTo, armyLines, armySize, armyStrength, asStack, countsOf, foeAway, foeName, joined, monsterName, monsterStrength, slotFor, strengthSum, treasureOf, treasureWords, troopsIn, troopsName, type Army, type Monster, type UnitId } from './army';
import { bedsFor, foodOf, goldOf, islandOf, moveWalker, nearestDwelling, recruitUnit, recruitsOf, withRecruits, storesText, walkerMoves, type Realm } from './realm';
import { fightMagic, fightingArmy } from './magic';
import { armyLosses, foeTroops, foesLeft, spentOf, timesOf, type Fight, type FightGear, type FightMagic, type Skill } from './fight';
import { battleGear, forHits, found, gear, kitOf, roundOf, shortSteps, wornIn, type GearInfo, type Kit } from './gear';
import { spell } from './spells';

export interface Scouting {
  monster: Monster;
  army: Q; foe: Q; // exact
  armyText: string; foeText: string; // as written on the card
  form: number; // the comparing rung the pair is written in
  problem: Problem;
}

type Leader = Pick<RulerChoice, 'talents'>;
/** The realm whose gear the ruler wears; none when the ruler isn't there. */
type Wears = Pick<Realm, 'gear'> | null;
const drilled = (ruler: Leader): boolean => ruler.talents.includes('drillmaster');
/**
 * The ruler's attack and defense in battle [Sean 12/22: like a Heroes of Might & Magic hero's, in place of Master of
 * Magic's Warlord, since units don't earn experience here]. Drillmaster gives a point of each, and swords, shields and
 * crowns give more (gear.ts, M3o) [Sean 12/25: gear is how the ruler grows, "without having to do a whole leveling system"].
 */
export function rulerSkill(ruler: Leader, r: Wears = null): Skill | null {
  const g = r && battleGear(kitOf(r)), n = drilled(ruler) ? 1 : 0, s = { attack: n + (g?.attack ?? 0), defense: n + (g?.defense ?? 0) };
  return s.attack || s.defense ? s : null;
}
/** What the ruler's skill does, in words, or null: "Drillmaster: in battle, your army’s hits are × 1.1 and the monsters’ are × 0.9." With gear, each side's sum is worked out. */
export function skillWords(ruler: Leader, r: Wears = null): string | null {
  const s = rulerSkill(ruler, r), worn = r ? wornIn(kitOf(r)) : [];
  if (!s) return null;
  if (!worn.some((g) => g.attack || g.defense)) return `Drillmaster: in battle, your army’s hits are × ${timesOf({ luck: null, skill: s.attack }).toDecimal(1)} and the monsters’ are × ${timesOf({ luck: null, skill: -s.defense }).toDecimal(1)}.`;
  const row = (sign: string, of: (g: GearInfo) => number | undefined, n: number) => `× ${timesOf({ luck: null, skill: n }).toDecimal(1)}: 1${[...(drilled(ruler) ? [['🥁', 1] as const] : []), ...worn.filter(of).map((g) => [g.icon, of(g)!] as const)].map(([icon, k]) => ` ${sign} ${icon} ${Q.of(k, 10).toDecimal(1)}`).join('')} = ${timesOf({ luck: null, skill: n }).toDecimal(1)}`;
  return [s.attack ? `Your army’s hits are ${row('+', (g) => g.attack, s.attack)}.` : '', s.defense ? `Hits on your army are ${row('−', (g) => g.defense, -s.defense)}.` : ''].filter(Boolean).join(' ');
}
/** How big the army's planned first hit is: × 1.5, or more with a skilled ruler; `sum` works that out. */
export function firstHit(ruler: Leader, r: Wears = null): { times: string; sum: string } {
  const h = { luck: 'plan' as const, skill: rulerSkill(ruler, r)?.attack ?? 0 }, own = h.skill === (drilled(ruler) ? 1 : 0);
  return { times: `× ${timesOf(h).toDecimal(1)}`, sum: h.skill ? `1 + 0.5 for the plan + ${Q.of(h.skill, 10).toDecimal(1)} for ${own ? 'the drill' : 'your ruler’s skill'} = ${timesOf(h).toDecimal(1)}` : '' };
}
/** Everything the ruler brings to a battle: the strike each round, the skill, the gear and the spells. Every battle the ruler is in starts from this (city.ts, raids.ts, war.ts). */
export const rulerBrings = (r: Realm, ruler: RulerChoice): ReturnType<typeof kitBrings> & { magic: FightMagic | null } => ({ ...kitBrings(kitOf(r), ruler), magic: fightMagic(r, ruler) });
/** The part of it that's worn, and the talents. */
export function kitBrings(k: Kit, ruler: Leader): { ruler: Fight['ruler']; skill: Skill | null; gear: FightGear | null } {
  const g = battleGear(k), hits = g.strikes.map((u) => UNITS[u]), all = hits.reduce((q, u) => q.add(Q.dec(u.strength)), Q.int(0)), zero = Q.int(0);
  const shield = wornIn(k).filter((x) => x.thorns).map((x) => x.name).join(' and ');
  return {
    ruler: hits.length ? { label: hits.map((u) => u.name).join(' and '), dmg: all.toDecimal(1), by: g.strikes[0], ...(hits.length > 1 ? { sum: `${hits.map((u) => u.strength).join(' + ')} = ${all.toDecimal(1)}` } : {}) } : null,
    skill: rulerSkill(ruler, { gear: k }),
    gear: g.each.gt(zero) || g.thorns.gt(zero) || g.lucky || g.steady || g.mend ? { each: g.each.gt(zero) ? g.each.toDecimal(1) : null, thorns: g.thorns.gt(zero) ? g.thorns.toDecimal(1) : null, thornsBy: shield, lucky: g.lucky, steady: g.steady, mend: g.mend } : null,
  };
}
/**
 * Slow troops against shooters lose to a weaker enemy (M3r, measured in tools/game/balance.ts): they're shot at all the way
 * across. Rusty's number is a fair guide everywhere else, so when two thirds of an army's strength is slow, and a quarter of the
 * enemy's or more shoots (a rival's mixed army, M3s), he says what it takes: at twice their strength, slow troops won 95 to 100%
 * of simulated fights, and at 1 1/2 times or less, as few as none.
 */
export function slowCall(army: Army, foe: Pick<Monster, 'unit' | 'count' | 'elites'>): string | null {
  const total = (a: Army, only: (u: UnitId) => boolean) => armyStrength(Object.fromEntries((Object.entries(a) as [UnitId, number][]).filter(([u, n]) => n > 0 && !UNITS[u].item && only(u))) as Army);
  const them = troopsIn(foe), shoot = total(them, (u) => !!UNITS[u].ranged), all = (Object.keys(them) as UnitId[]).every((u) => UNITS[u].ranged);
  if (shoot.mul(Q.int(4)).lt(total(them, () => true)) || !shoot.gt(Q.int(0))) return null;
  const isSlow = (u: UnitId) => !UNITS[u].flies && !UNITS[u].ranged && (UNITS[u].speed ?? 3) < 6, slow = total(army, isSlow);
  if (!slow.gt(Q.int(0)) || slow.mul(Q.int(3)).lt(total(army, () => true).mul(Q.int(2)))) return null;
  const [u, n] = (Object.entries(army) as [UnitId, number][]).filter(([x, k]) => k > 0 && isSlow(x)).sort(([x, k], [y, l]) => armyStrength({ [y]: l }).cmp(armyStrength({ [x]: k })))[0];
  return `🐢 Your ${n === 1 ? `${UNITS[u].name} is` : `${UNITS[u].plural} are`} slow, and ${all ? 'these' : 'some of these'} shoot. You’ll want about twice their strength.`;
}

/**
 * What the gear does to this fight, worked out for the call: one round of the army's hits and of the monsters', and
 * anything else that helps. Rusty's strengths never count it (a club's own hit aside), like spells: it's how a ruler tilts the odds.
 */
export function gearCall(r: Realm, ruler: RulerChoice, foe: Q, about = '', army: Army = fightingArmy(r)): string[] {
  const k = kitOf(r), worn = wornIn(k), out: string[] = [], n = drilled(ruler) ? 1 : 0, s = rulerSkill(ruler, r);
  if (!worn.some((g) => g.attack || g.each || g.defense)) { const d = skillWords(ruler); if (d) out.push(`🥁 ${d}`); }
  else {
    if (s?.attack || worn.some((g) => g.each)) out.push(`🎒 Your gear isn’t in your strength. A round of hits with it: ${shortSteps(roundOf(army, k, n))}.`);
    if (s?.defense) { const t = timesOf({ luck: null, skill: -s.defense }); out.push(`🛡️ A round of theirs: ${about}${foe.toDecimal(1)} × ${t.toDecimal(1)} = ${foe.mul(t).toDecimal(1)}.`); }
  }
  const more = worn.filter((g) => !forHits(g) && !g.defense && (g.thorns || g.lucky || g.steady || g.mend));
  if (more.length) out.push(more.map((g) => `${g.icon} ${g.name}: ${g.text}`).join(' '));
  return out;
}

const TENTH = Q.of(1, 10), HUNDREDTH = Q.of(1, 100), THOUSANDTH = Q.of(1, 1000);

/** Rusty's scouting: the monsters' strength today, in the form of the student's comparing rung. Spells aren't counted: they're cast in the battle (M2t). `ours`: the side that meets them, when it isn't the ruler's army (a town's defenders, raids.ts). */
export function scout(realm: Realm, m: Monster, rung: number, ours?: Q, theirs?: Q): Scouting { // `theirs`: a neighbor's town, towers and all (M3e)
  const A = ours ?? armyStrength(fightingArmy(realm)), S = theirs ?? monsterStrength(m);
  const r = rng(((realm.seed ^ (m.id * 0x2f1b) ^ (realm.day * 0x3b9d)) >>> 0) || 1);
  const form = rung === 2 ? 1 : rung;
  const gap = A.gt(S) ? A.sub(S) : S.sub(A), close = !gap.gt(Q.int(1));
  let base = S.add(TENTH.mul(Q.int(r.int(-3, 3))));
  if (!base.gt(TENTH)) base = TENTH.mul(Q.int(2));
  let foe: Q, foeText: string;
  if (form === 1) {
    foe = base.eq(A) ? base.add(TENTH) : base;
    foeText = foe.toDecimal(1);
  } else if (form >= 4 && close && r.chance(form === 4 ? 0.4 : 0.25)) {
    foe = A; // equal values written differently: 7.5 and 7.50 (7.500 on the thousandths rung)
    foeText = A.toDecimal(form === 4 ? 2 : 3);
  } else if (form <= 4) {
    const h = HUNDREDTH.mul(Q.int(r.int(1, 9)));
    foe = r.chance(0.5) ? base.sub(TENTH).add(h) : base.add(h);
    foeText = foe.toDecimal(2);
  } else {
    foe = base.add(HUNDREDTH.mul(Q.int(r.int(0, 9)))).add(THOUSANDTH.mul(Q.int(r.int(1, 9))));
    if (r.chance(0.5)) foe = foe.sub(TENTH);
    foeText = foe.toDecimal(3);
  }
  const armyText = A.toDecimal(1);
  const [x, y] = r.chance(0.5) ? [armyText, foeText] : [foeText, armyText];
  return { monster: m, army: A, foe, armyText, foeText, form, problem: compareWith(x, y, 'greater', form, (r.next() * 2 ** 31) >>> 0) };
}

export type Call = 'fight' | 'back';
export type Result = 'win' | 'lose' | 'tie' | 'back';

/** The student's call: right answers make the right call; after two misses, the last answer is the call. */
export function callOf(sc: Scouting, outcome: Outcome, picked: string | undefined): Call {
  if (outcome !== 'missed') return sc.army.gt(sc.foe) ? 'fight' : 'back';
  return picked === sc.armyText ? 'fight' : 'back';
}

export function resultOf(sc: Scouting, call: Call): Result {
  if (call === 'back') return 'back';
  const c = sc.army.cmp(sc.foe);
  return c > 0 ? 'win' : c < 0 ? 'lose' : 'tie';
}

/**
 * The student solved the comparison and backed off [Sean 12/18: show a scouted stack's strength
 * when you correctly backed off, not when you just backed off]. The stack keeps Rusty's reading and
 * the day, for the map. A wandering band's reading clears when it grows (army.ts growWanderers).
 */
export function rememberScouting(realm: Realm, sc: Scouting): Realm {
  return { ...realm, monsters: realm.monsters.map((m) => (m.id === sc.monster.id ? { ...m, scouted: { text: sc.foeText, day: realm.day } } : m)) };
}

/** What happens to the realm. `via` is where the ruler stood to face the monsters. */
export function applyResult(realm: Realm, ruler: RulerChoice, sc: Pick<Scouting, 'monster'>, result: Result, via: Hex): Realm {
  const m = sc.monster;
  if (result === 'lose') {
    const home = [...realm.towns].sort((a, b) => distance(a, via) - distance(b, via))[0]; // the nearest town
    return { ...realm, hero: home ? { x: home.x, y: home.y } : via, movesLeft: 0 };
  }
  if (result !== 'win') return { ...realm, hero: via };
  const t = treasureOf(m);
  let next: Realm = {
    ...realm, hero: via,
    monsters: m.kind === 'lair' ? realm.monsters.map((x) => (x.id === m.id ? { ...x, done: true } : x)) : realm.monsters.filter((x) => x.id !== m.id),
    gold: goldOf(realm).add(Q.dec(t.gold ?? '0')).toJSON(), wood: realm.wood + (t.wood ?? 0), stone: realm.stone + (t.stone ?? 0),
    food: foodOf(realm).add(Q.dec(t.food ?? '0')).toJSON(),
  };
  if (m.relic) next = found(next, m.relic); // what they were guarding (M3o)
  // The ruler steps onto the spot if there are moves left for it.
  if (walkerMoves(next).has(idx(m))) next = moveWalker(next, ruler, { x: m.x, y: m.y });
  if (m.kind === 'raider' && !m.raid?.from && next.raids) next = { ...next, raids: { ...next.raids, held: next.raids.held + 1 } }; // stopped before they got there (raids.ts)
  return next;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The fight told as a receipt, worked out exactly (design doc §11: lairs resolve with a full damage receipt). */
export function receipt(realm: Realm, ruler: RulerChoice, sc: Scouting, result: Result): string[] {
  const m = sc.monster, u = UNITS[m.unit], name = monsterName(m), who = m.kind === 'lair' ? `the ${u.plural} of the ${name}` : `the ${foeName(m)}`;
  const mine = UNITS[recruitUnit(ruler)];
  const lines = [...armyLines(fightingArmy(realm))], prize = m.relic ? `the ${gear(m.relic).name}` : treasureWords(treasureOf(m));
  const parts = strengthSum(fightingArmy(realm)).parts.map((p) => p.v.toDecimal(1));
  if (lines.length > 1) lines.push(`Your army: ${parts.join(' + ')} = ${sc.armyText} strength`);
  else lines[0] = `${lines[0]} strength`;
  lines.push(`${u.icon} ${m.count} ${foeName(m, m.count)}: ${sc.foeText} strength today, as Rusty scouted it`);
  if (result === 'win') lines.push(`${sc.armyText} is greater than ${sc.foeText}, so your army wins! ${cap(who)} ${foeAway(m)}. You find ${prize}.`);
  else if (result === 'lose') lines.push(`${sc.foeText} is greater than ${sc.armyText}, so ${who} hold their ground. Your ${mine.plural} ${mine.away}. Nobody is hurt. Train more troops, and come back.`);
  else if (result === 'tie') lines.push(`${sc.armyText} and ${sc.foeText} are equal, so neither side gives way. Both sides back off.`);
  else if (sc.army.gt(sc.foe)) lines.push(`You backed off, but your army was stronger: ${sc.armyText} is greater than ${sc.foeText}. ${cap(who)} are still there.`);
  else lines.push(`You backed off: a good call, since ${sc.armyText} is ${sc.army.eq(sc.foe) ? `equal to ${sc.foeText}` : `less than ${sc.foeText}`}. Train more troops, and come back.`);
  return lines;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Wanderers that like the look of a much stronger army sometimes offer to join it (Heroes of Might &
 * Magic): at least twice their strength, a quarter of the time, or half with Beast Friend.
 */
export function joinOffer(realm: Realm, ruler: RulerChoice, m: Monster): boolean {
  if (m.kind !== 'wanderer' || !UNITS[m.unit].joins || !armySize(countsOf(realm.army)) || slotFor(realm.army, m.unit) < 0) return false; // only with a slot for them
  if (armyStrength(fightingArmy(realm)).lt(monsterStrength(m).mul(Q.int(2)))) return false;
  const r = rng(((realm.seed ^ (m.id * 0x61c8) ^ (realm.day * 0x7f4a)) >>> 0) || 1);
  return r.next() < (ruler.talents.includes('beast-friend') ? 0.5 : 0.25);
}

/** They join: into a slot of the army (joinOffer makes sure there's one), off the map. They eat 1 food a day each, like every unit. */
export function join(realm: Realm, m: Monster): Realm {
  const army = addTo(realm.army, m.unit, m.count);
  if (!army) throw new Error('No slot for them.');
  return { ...realm, army, monsters: realm.monsters.filter((x) => x.id !== m.id) };
}

/* ---------------------------------------------------------------- after a battle (M2a) */

/**
 * After a fight: the two strengths going in, how far apart they were, and whether that told the story
 * [Sean 12/22: "we want the comparisons (and the math in general) to matter in the decision-making"].
 */
export function goingIn(sc: Pick<Scouting, 'army' | 'foe' | 'armyText' | 'foeText'>, over: Fight['over'], about = '', help = ''): string { // `help`: what tilted the odds, when the smaller strength won: "your spells", "your wall"
  const c = sc.army.cmp(sc.foe), head = `🧭 Strength going in: yours ${sc.armyText}, theirs ${about}${sc.foeText}.`;
  if (!c) return `${head} An even fight.`;
  const [big, small] = c > 0 ? [sc.armyText, sc.foeText] : [sc.foeText, sc.armyText], gap = (c > 0 ? sc.army.sub(sc.foe) : sc.foe.sub(sc.army)).toDecimal(1);
  const lead = `${head} ${c > 0 ? 'Your' : 'Their'} lead: ${about ? `about ${gap}: ${big} − ${small} = ${gap}` : `${big} − ${small} = ${gap}`}.`;
  if (over === 'won') return c > 0 ? `${lead} The greater strength won.` : `${lead} You won against the odds${help ? `, with help from ${help}` : ''}.`;
  if (over === 'lost') return c > 0 ? `${lead} The greater strength wins most fights, but not every one. A bigger lead is safer.` : `${lead} The greater strength won.`;
  return lead;
}

/**
 * A battle's losses [Sean 12/19: knocked-out units go home, out of the army]. Survivors stay in their slots, in the
 * army or in the garrison of the town being raided (`town`). Trained troops knocked out go back to the nearest
 * dwelling's recruits (up to 9), so they can train again; others go home to the wild. The spells' mana leaves the stores.
 */
export function takeLosses(realm: Realm, f: Fight, via: Hex, town = -1, fell = false): { realm: Realm; lines: string[] } { // `fell`: that town is lost, so nobody goes home to it (M3e)
  const army = [...realm.army], towns = realm.towns.map((t) => ({ ...t, garrison: [...t.garrison] })), lines: string[] = [];
  const losses = armyLosses(f), dizzy: Army = { ...realm.dizzy };
  // The Honey Locket: after a win, the strongest one down gets back up (M3o).
  for (let k = f.over === 'won' ? f.gear?.mend ?? 0 : 0; k > 0; k--) {
    const l = losses.filter((x) => x.lost).sort((a, b) => Q.dec(UNITS[b.unit].strength).cmp(Q.dec(UNITS[a.unit].strength)) || a.slot - b.slot)[0];
    if (!l) break;
    l.lost--; l.left++;
    lines.push(`🍯 Honey Locket: 1 ${UNITS[l.unit].name} got back up: ${l.left - 1} + 1 = ${l.left}.`);
  }
  for (const l of losses) {
    const slots = l.home ? towns[town].garrison : army, s = slots[l.slot];
    if (!s || s.unit !== l.unit) continue;
    slots[l.slot] = l.left ? { unit: l.unit, count: l.left } : null;
    if (!l.lost) continue;
    const nest = nearestDwelling(realm, via, l.unit, fell ? town : -1); // their beds are in the nearest dwelling (a second unit's, in one that has grown)
    const u = UNITS[l.unit], who = `${u.icon} ${l.lost} ${l.lost === 1 ? u.name : u.plural}`;
    if (u.cost && nest >= 0) {
      const was = recruitsOf(towns[nest], l.unit), back = Math.min(l.lost, Math.max(0, bedsFor(l.unit) - was));
      towns[nest] = withRecruits(towns[nest], l.unit, was + back);
      lines.push(`${who} knocked silly: they ${u.away}, back to ${towns[nest].name}${back ? `’s recruits: ${was} + ${back} = ${was + back}` : ''}.`);
    } else if (l.unit === 'dragonling') { // the only one there is, so it always comes back (M5): to the nearest garrison with room, or it stays with the army
      const near = towns.map((t, i) => ({ i, d: distance(t, via) })).filter((x) => !(fell && x.i === town)).sort((a, b) => a.d - b.d).find((x) => towns[x.i].garrison.some((g) => !g));
      if (near) { towns[near.i].garrison[towns[near.i].garrison.findIndex((g) => !g)] = { unit: 'dragonling', count: l.lost }; lines.push(`${who} knocked silly: it flaps home, sulking, and waits for you in ${towns[near.i].name}’s garrison.`); }
      else { if (!l.home) slots[l.slot] = { unit: 'dragonling', count: l.left + l.lost }; lines.push(`${who} knocked silly: it sulks, but it stays with you.`); }
    } else if (u.cost && !l.home) { // trained, and no town has a home for them yet (M5h)
      dizzy[l.unit] = (dizzy[l.unit] ?? 0) + l.lost;
      lines.push(`${who} knocked silly. ${l.lost === 1 ? 'It’ll' : 'They’ll'} catch up with you in the morning.`);
    } else lines.push(`${who} knocked silly: they ${u.away}.`);
  }
  let next: Realm = { ...realm, army, towns, ...(Object.keys(dizzy).length ? { dizzy } : {}) };
  // The spells' mana leaves the stores when the battle's over [Sean 12/22: cast in the battle].
  const mine = f.casts.filter((c) => c.side !== 'foe' && c.by === undefined); // not a rival ruler's, and not an Elder Treant's own (M3e)
  if (mine.length && next.magic) {
    const was = next.magic.mana, mana = was - spentOf(f), names = [...new Set(mine.map((c) => spell(c.spell)!.name))];
    lines.push(`🔮 You cast ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}: ${[was, ...mine.map((c) => spell(c.spell)!.mana)].join(' − ')} = ${mana} mana.`);
    next = { ...next, magic: { ...next.magic, mana } };
  }
  return { realm: next, lines };
}

/** A battle on the field is over (fight.ts). Won: the treasure, as before. Lost or retreated: the ruler goes to the nearest town, and the monsters keep their losses. */
export function afterFight(realm: Realm, ruler: RulerChoice, f: Fight, m: Monster, via: Hex): { realm: Realm; lines: string[] } {
  const towns = realm.towns, home = towns.length ? towns.map((t, i) => ({ i, d: distance(t, via) })).sort((a, b) => a.d - b.d)[0].i : -1;
  const lost = takeLosses(realm, f, via), lines = lost.lines;
  let next = lost.realm;
  const left = foesLeft(f), troops = troopsIn(m), still = foeTroops(f), gone = joined(troops, still, -1);
  const d = (n: number, a: Army) => `${n} ${troopsName(n ? a : troops, n)}`, out = m.count - left, ours = armyLosses(f).reduce((n, l) => n + l.lost, 0);
  lines.unshift(`⚔️ ${f.round} ${f.round === 1 ? 'round' : 'rounds'}: your army knocked out ${d(out, gone)}${ours ? `, and ${ours} of yours ${ours === 1 ? 'was' : 'were'} knocked silly` : ', and none of yours were knocked out'}.`);
  if (f.over === 'won') {
    next = applyResult(next, ruler, { monster: m }, 'win', via);
    lines.unshift(m.relic ? `🏆 Your army wins! The ${foeName(m)} ${foeAway(m)}. They were guarding the ${gear(m.relic).icon} ${gear(m.relic).name}!` : `🏆 Your army wins! The ${foeName(m)} ${foeAway(m)}. ${m.raid ? `They never reached ${towns[m.raid.town].name}. They ${m.raid.from ? 'leave their supplies' : 'drop their bags'}: ${m.count} × ${RAIDER_GOLD} = ${Q.dec(treasureOf(m).gold!).toDecimal(2)} gold` : `You find ${treasureWords(treasureOf(m))}`}: ${storesText(realm, next)}.`);
  } else {
    const { scouted: _old, elites: _e, ...rest } = m; // fewer of them now: an old reading no longer holds
    next = { ...next, monsters: next.monsters.map((x) => (x.id === m.id ? { ...rest, ...asStack(still, m.unit) } : x)) };
    next = applyResult(next, ruler, { monster: m }, 'lose', via);
    const there = m.raid ? `still on the way to ${towns[m.raid.town].name}` : 'still there';
    lines.unshift(f.over === 'fled' ? `🏳️ Your army fell back to ${towns[home]?.name ?? 'town'}. ${d(left, still)} ${left === 1 ? 'is' : 'are'} ${there}.` : `The ${foeName(m)} held their ground. ${d(left, still)} ${left === 1 ? 'is' : 'are'} ${there}. Nobody is hurt for good.`);
  }
  return { realm: next, lines };
}
