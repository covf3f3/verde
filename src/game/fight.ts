/**
 * Verde · battles on a hex field (Milestone 2, M2a) [Sean 12/19: the Heroes of Might & Magic 2D side
 * view; math before the battle plus shown work; exact damage with a rare lucky ×1.5 or unlucky ×0.5;
 * knocked-out units go home, out of the army; fliers cross the whole field; shooters strike adjacent
 * units at half strength].
 *
 * - The field is 11 × 7 hexes (odd-r rows, as on the map). The army's 7 slots stand in the left column,
 *   one per row, so the troops screen's order is the formation; the monsters stand on the right.
 * - Each round, stacks act fastest first (the army first on ties). A stack moves, or moves and
 *   attacks, or skips. Fliers go to any empty hex; walkers go up to their speed around other stacks.
 * - A hit is count × damage each (each unit's damage is its strength, so the numbers are Rusty's):
 *   "4 Drone Fighters × 1.5 = 6.0". Luck: 1 in 12 hits is lucky (× 1.5), 1 in 12 unlucky (× 0.5).
 *   A shooter with an enemy next to it can only strike that neighbor, at half strength.
 * - Health: each unit has whole health; damage lands on the top unit first, which can stay hurt.
 * - A stack hit in melee strikes back once a round (not at shooters who shoot).
 * - Two units have a trick (M2y) [Sean 12/22]. A Rhino Beetle's hit goes on through to an enemy on the next hex in
 *   line, "like the dragon flame breath in Heroes": the same hit lands on both, and only the first one hits back. It
 *   never touches its own side. A Badger Warrior hits back every time it's struck up close, not once a round.
 * - The ruler's skill changes the hits, as a Heroes of Might & Magic hero's attack and defense do [Sean
 *   12/22]: each point of attack adds a tenth to the army's hits (× 1.1), and each point of defense takes
 *   a tenth off the monsters' (× 0.9). Luck and skill are added before they multiply, as in Heroes III:
 *   a lucky, drilled hit is 1 + 0.5 + 0.1 = 1.6 times as big. Drillmaster gives a point of each (battle.ts).
 * - The ruler watches from the side (a HoMM hero): a carried item (the Starsteel Blade) strikes once
 *   at the start of each round.
 * - Spells [Sean 12/22: "Combat spells like thornskin should actually be cast in combat but the player is
 *   limited to one cast per total turn (after every creature in the battle has a chance to move)"; "if your
 *   casting stat is 12, you can cast 12 mana worth of spells in a fight"]: on any of the army's turns the ruler
 *   casts one spell a round, and the battle's spells can't cost more mana in all than the realm's Casting.
 *   Casting doesn't use up the stack's turn. Thornskin: thorns hit back at monsters that strike up close, all
 *   battle. Rally: 0.5 more a unit, all battle. Lightning Bolt: a 10.0 hit on one stack. Befuddle: one stack
 *   can't strike back and misses its next turn.
 * - Wait [Sean 12/22: "an option in combat to wait for an opponent's move to tactically allow an opponent to
 *   close so that the player can get the first hit in"]: once a round, a stack puts its turn off until everyone
 *   who hasn't waited has gone. Of those who waited, the last to wait goes first (Heroes III).
 *
 * Everything is exact (Q) and seeded, so a battle replays the same way. Pure rules, no screen code.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { UNITS, type Monster, type Slots, type UnitId } from './army';
import { AIMED, BOLT, RALLY, THORNS, spell, type SpellId } from './spells';
import { distance, type Hex } from './island';

export const FIELD_COLS = 11;
export const FIELD_ROWS = 7;
export type Side = 'army' | 'foe';

export interface Fighter {
  id: number; side: Side; unit: UnitId;
  count: number; start: number; // units now, and at the start
  hurt: string; // damage on the top unit (exact, Q JSON)
  x: number; y: number;
  slot: number; // the army slot it came from (-1 for monsters)
  struck: boolean; // has struck back this round
  dizzy?: boolean; // Befuddled: no striking back, and it misses its next turn
}

export type HitKind = 'melee' | 'through' | 'shot' | 'back' | 'thorns' | 'ruler' | 'bolt';
/** What changes a hit: a rare lucky or unlucky one, or the plan the student earned by working out Rusty's report. */
export type Luck = 'good' | 'bad' | 'plan';

export interface Hit {
  by: number | null; on: number; kind: HitKind; // by: null for the ruler's strike, thorns and Lightning Bolt
  count: number; each: string; total: string; // count × each = total, before luck
  luck: Luck | null; half: boolean; dmg: string; // the damage dealt
  skill?: number; // tenths the ruler's skill adds to the army's hit, or takes off a monster's (below 0)
  before: string; after: string; // the stack's health before the hit and after it (never below 0)
  ko: number; left: number; // knocked out, and how many are left
  round: number;
}

/** The ruler's skill in battle, in points: a tenth each. */
export interface Skill { attack: number; defense: number }

/** What the ruler can cast in this battle: the combat spells in the spellbook, the realm's Casting and its mana. */
export interface FightMagic { known: SpellId[]; casting: number; mana: number }
/** A spell cast: the Casting before it and after it, whom it landed on, and how many hits the log had (its place in the story). */
export interface Cast { spell: SpellId; on: number | null; round: number; from: number; to: number; at: number }

export interface Fight {
  seed: number; round: number; fighters: Fighter[];
  queue: number[]; // who acts next this round, in order
  log: Hit[];
  rally: boolean; // Rally: each of the army's units does 0.5 more
  thorns: string | null; // Thornskin: thorns hit back this much at melee attackers
  ruler: { label: string; dmg: string } | null; // an item the ruler swings once a round
  skill: Skill | null; // the ruler's attack and defense [Sean 12/22]
  luck: { good: number; bad: number }; // chances, in twelfths [Sean 12/19: spells, items, units, talents can change them later]
  magic: FightMagic | null; // null: no combat spell in the spellbook
  casts: Cast[];
  waited: number[]; // the stacks that put their turn off this round
  over: null | 'won' | 'lost' | 'fled';
  monster: number; // the map stack's id
  plan?: boolean; // the student worked out Rusty's report: the army's first hit lands × 1.5 (M2l). Used up by that hit.
}

const H = (x: number, y: number): Hex => ({ x, y });
const key = (h: Hex) => h.y * FIELD_COLS + h.x;
const hexOfKey = (k: number): Hex => H(k % FIELD_COLS, Math.floor(k / FIELD_COLS));
const inField = (h: Hex) => h.x >= 0 && h.x < FIELD_COLS && h.y >= 0 && h.y < FIELD_ROWS;

/** The six neighbors of a hex on the field (odd-r rows, as on the map). */
export function fieldNeighbors(h: Hex): Hex[] {
  const odd = h.y & 1;
  const d = odd ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  return d.map(([dx, dy]) => H(h.x + dx, h.y + dy)).filter(inField);
}

/** The rows a monster's stacks stand in, by how many stacks (spread out, as in HoMM). */
const FOE_ROWS: number[][] = [[], [3], [2, 4], [1, 3, 5], [0, 2, 4, 6]];

/**
 * A monster stack splits into a few stacks on the field: about one per 3, or by its `pack` (each Rock Golem
 * stands alone), and never more than 4. With more, a big army clears small groups one at a time and beats
 * monsters stronger than it is, so Rusty's number stops meaning much far from home (12/22).
 */
export function foeStacks(count: number, pack = 3): number[] {
  const n = Math.max(1, Math.min(4, Math.ceil(count / pack)));
  return Array.from({ length: n }, (_, k) => Math.floor(count / n) + (k < count % n ? 1 : 0));
}

export const alive = (f: Fight) => f.fighters.filter((x) => x.count > 0);
export const fighter = (f: Fight, id: number) => f.fighters.find((x) => x.id === id)!;
export const atHex = (f: Fight, h: Hex) => f.fighters.find((x) => x.count > 0 && x.x === h.x && x.y === h.y);
export const enemiesOf = (f: Fight, me: Fighter) => alive(f).filter((x) => x.side !== me.side);
export const active = (f: Fight): Fighter | null => (f.over ? null : f.fighters.find((x) => x.id === f.queue[0]) ?? null);
const near = (a: Hex, b: Hex) => distance(a, b) === 1;

/** Set up the battle: the army's slots (only those that fight) against the monster's stack. */
export function startFight(o: {
  seed: number; army: Slots; fights: (unit: UnitId) => boolean; monster: Monster;
  rally?: boolean; thorns?: string | null; ruler?: { label: string; dmg: string } | null; plan?: boolean; skill?: Skill | null; magic?: FightMagic | null;
}): Fight {
  const fighters: Fighter[] = [];
  let id = 1;
  o.army.forEach((s, slot) => {
    if (s && s.count > 0 && o.fights(s.unit)) fighters.push({ id: id++, side: 'army', unit: s.unit, count: s.count, start: s.count, hurt: Q.int(0).toJSON(), x: 0, y: slot, slot, struck: false });
  });
  const parts = foeStacks(o.monster.count, UNITS[o.monster.unit].pack), rows = FOE_ROWS[parts.length];
  parts.forEach((n, k) => fighters.push({ id: id++, side: 'foe', unit: o.monster.unit, count: n, start: n, hurt: Q.int(0).toJSON(), x: FIELD_COLS - 1, y: rows[k], slot: -1, struck: false }));
  const f: Fight = {
    seed: o.seed >>> 0 || 1, round: 0, fighters, queue: [], log: [], rally: !!o.rally, thorns: o.thorns ?? null, ruler: o.ruler ?? null, skill: o.skill ?? null,
    luck: { good: 1, bad: 1 }, magic: o.magic?.known.length ? o.magic : null, casts: [], waited: [], over: null, monster: o.monster.id, ...(o.plan ? { plan: true } : {}),
  };
  return newRound(f);
}

/** Who acts this round: fastest first, the army first on ties, then by place. */
function newRound(f0: Fight): Fight {
  let f: Fight = { ...f0, round: f0.round + 1, waited: [], fighters: f0.fighters.map((x) => ({ ...x, struck: false })) };
  // The ruler's carried item strikes the most dangerous monster stack first.
  if (f.ruler && enemiesOf(f, { side: 'army' } as Fighter).length) {
    const t = mostDangerous(enemiesOf(f, { side: 'army' } as Fighter));
    f = apply(f, { by: null, on: t.id, kind: 'ruler', count: 1, each: f.ruler.dmg, total: f.ruler.dmg, luck: null, half: false });
  }
  const order = alive(f).sort((a, b) => speedOf(b) - speedOf(a) || (a.side === b.side ? 0 : a.side === 'army' ? -1 : 1) || a.id - b.id).map((x) => x.id);
  return checkOver({ ...f, queue: order });
}

export const speedOf = (x: Fighter) => UNITS[x.unit].speed ?? 3;
/** Damage each unit does: its strength, and 0.5 more for the army under Rally. */
export const eachOf = (f: Fight, x: Fighter): Q => Q.dec(UNITS[x.unit].strength).add(x.side === 'army' && f.rally ? Q.dec(RALLY) : Q.int(0));
export const hpOf = (x: Fighter) => UNITS[x.unit].hp ?? 5;
/** A stack's health left: count × health each, less the top unit's hurt. */
export const healthOf = (x: Fighter): Q => Q.int(x.count * hpOf(x)).sub(Q.fromJSON(x.hurt));

function mostDangerous(xs: Fighter[]): Fighter {
  return [...xs].sort((a, b) => Q.dec(UNITS[b.unit].strength).mul(Q.int(b.count)).cmp(Q.dec(UNITS[a.unit].strength).mul(Q.int(a.count))) || a.id - b.id)[0];
}

/** Where a stack can go this turn: fliers anywhere empty; walkers up to their speed around stacks. Hex key → steps. */
export function reach(f: Fight, me: Fighter): Map<number, number> {
  const out = new Map<number, number>();
  if (UNITS[me.unit].flies) {
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) if (!atHex(f, H(x, y))) out.set(key(H(x, y)), Math.max(1, distance(me, H(x, y))));
    return out;
  }
  let edge: Hex[] = [me];
  const seen = new Set([key(me)]);
  for (let step = 1; step <= speedOf(me); step++) {
    const next: Hex[] = [];
    for (const h of edge) for (const n of fieldNeighbors(h)) {
      if (seen.has(key(n)) || atHex(f, n)) continue;
      seen.add(key(n)); out.set(key(n), step); next.push(n);
    }
    edge = next;
  }
  return out;
}

/** A shooter can shoot when no enemy stands next to it. */
export const canShoot = (f: Fight, me: Fighter) => !!UNITS[me.unit].ranged && !enemiesOf(f, me).some((e) => near(e, me));

/** Where `me` could stand to strike `t` in melee this turn: its own hex if next to `t`, or a reachable hex next to it. Fewest steps first. */
export function strikeFrom(f: Fight, me: Fighter, t: Fighter): Hex[] {
  if (near(me, t)) return [H(me.x, me.y)];
  const r = reach(f, me);
  return fieldNeighbors(t).filter((n) => r.has(key(n))).sort((a, b) => r.get(key(a))! - r.get(key(b))! || distance(a, me) - distance(b, me));
}

/** The hex right behind `t`, seen from `from`: one step further along the same line. Null when it's off the field. */
export function behind(from: Hex, t: Hex): Hex | null {
  const q = (h: Hex) => h.x - (h.y - (h.y & 1)) / 2, y = 2 * t.y - from.y, x = 2 * q(t) - q(from) + (y - (y & 1)) / 2;
  return inField(H(x, y)) ? H(x, y) : null;
}
/** The enemy a Rhino Beetle's horn would go on through to, striking `t` from `from`. */
export function alsoHits(f: Fight, me: Fighter, t: Fighter, from: Hex): Fighter | null {
  if (UNITS[me.unit].trick !== 'through') return null;
  const h = behind(from, t), x = h && atHex(f, h);
  return x && x.side !== me.side ? x : null;
}
/** Where a melee strike comes from when nobody picks the hex: the nearest one, or for a Rhino Beetle the nearest that hits two. */
export function strikeSpot(f: Fight, me: Fighter, t: Fighter): Hex | null {
  const spots = strikeFrom(f, me, t);
  return spots.find((h) => alsoHits(f, me, t, h)) ?? spots[0] ?? null;
}

/** What `me` can do to `t` now: shoot, strike (maybe after moving), or nothing. */
export function canHit(f: Fight, me: Fighter, t: Fighter): 'shot' | 'melee' | null {
  if (t.side === me.side || t.count <= 0) return null;
  if (canShoot(f, me)) return 'shot';
  if (UNITS[me.unit].ranged) return near(me, t) ? 'melee' : null; // a shooter with an enemy next to it doesn't walk off
  return strikeFrom(f, me, t).length ? 'melee' : null;
}

/** Luck for the n-th hit of a battle, from the seed: 'good' (× 1.5), 'bad' (× 0.5) or none. */
function luckOf(f: Fight, n: number): Luck | null {
  const r = rng(((f.seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0) || 1).next() * 12;
  return r < f.luck.good ? 'good' : r < f.luck.good + f.luck.bad ? 'bad' : null;
}

const HALF = Q.of(1, 2), ONE = Q.int(1);
/** Tenths the ruler's skill changes this side's hits by: up for the army, down for the monsters. */
export const skillTenths = (f: Fight, side: Side): number => (side === 'army' ? f.skill?.attack ?? 0 : -(f.skill?.defense ?? 0));
/** What a hit is multiplied by: 1, and half more or less for luck or the plan, and the ruler's tenths. */
export function timesOf(h: Pick<Hit, 'luck' | 'skill'>): Q {
  const luck = h.luck === 'bad' ? ONE.sub(HALF) : h.luck ? ONE.add(HALF) : ONE;
  return luck.add(Q.of(h.skill ?? 0, 10));
}
/** That number worked out: "1 + 0.5 + 0.1 = 1.6". */
export function timesSum(h: Pick<Hit, 'luck' | 'skill'>): string {
  const s = h.skill ?? 0;
  return `1${h.luck ? (h.luck === 'bad' ? ' − 0.5' : ' + 0.5') : ''}${s ? ` ${s > 0 ? '+' : '−'} ${Q.of(Math.abs(s), 10).toDecimal(1)}` : ''} = ${timesOf(h).toDecimal(1)}`;
}
/** Why a hit is bigger or smaller than count × strength, in words. A hit with luck and skill shows how they add up. */
export function changeWords(h: Pick<Hit, 'luck' | 'skill'>): string {
  const s = h.skill ?? 0, n = Math.abs(s), tenths = n === 1 ? 'a tenth' : `${n} tenths`;
  const luck = h.luck === 'good' ? '🍀 Lucky' : h.luck === 'plan' ? '🎯 Planned' : h.luck === 'bad' ? '💨 Unlucky' : '';
  if (!luck) return s > 0 ? `🥁 Drilled troops hit ${tenths} harder` : `🛡️ Drilled troops block ${tenths}`;
  if (!s) return h.luck === 'bad' ? `${luck} hit` : `${luck} hit!`;
  return `${luck}${(s > 0) === (h.luck !== 'bad') ? ', and' : ', but'} ${s > 0 ? 'drilled' : 'blocked'}: ${timesSum(h)}`;
}

/** Land a hit: damage exact, knocking out whole units, the top unit keeping its hurt. */
function apply(f: Fight, h: Omit<Hit, 'dmg' | 'before' | 'after' | 'ko' | 'left' | 'round'>): Fight {
  const t = fighter(f, h.on);
  let dmg = Q.dec(h.total).mul(timesOf(h));
  if (h.half) dmg = dmg.mul(HALF);
  const hp = Q.int(hpOf(t)), left = healthOf(t).sub(dmg);
  let count = 0, hurt = Q.int(0);
  if (left.gt(Q.int(0))) {
    const per = left.div(hp), whole = per.floor();
    count = per.eq(Q.int(whole)) ? whole : whole + 1; // the units with any health left
    hurt = Q.int(count).mul(hp).sub(left);
  }
  const ko = t.count - count;
  const fighters = f.fighters.map((x) => (x.id === t.id ? { ...x, count, hurt: hurt.toJSON() } : x));
  const hit: Hit = { ...h, dmg: dmg.toDecimal(1), before: healthOf(t).toDecimal(1), after: (left.gt(Q.int(0)) ? left : Q.int(0)).toDecimal(1), ko, left: count, round: f.round };
  return { ...f, fighters, log: [...f.log, hit] };
}

/** One strike by a stack, with luck, the ruler's skill, half strength and Rally worked in. */
function strike(f: Fight, a: Fighter, t: Fighter, kind: 'melee' | 'shot' | 'back'): Fight {
  const each = eachOf(f, a), total = each.mul(Q.int(a.count));
  const half = kind !== 'shot' && !!UNITS[a.unit].ranged; // a shooter hitting up close
  const plan = !!f.plan && a.side === 'army' && kind !== 'back'; // the first hit the army plans, not a hit back
  const skill = skillTenths(f, a.side);
  return apply(plan ? { ...f, plan: false } : f, { by: a.id, on: t.id, kind, count: a.count, each: each.toDecimal(1), total: total.toDecimal(1), luck: plan ? 'plan' : luckOf(f, f.log.length), half, ...(skill ? { skill } : {}) });
}
/** The same blow, on through to the enemy behind: the same numbers, luck and all. */
function onThrough(f: Fight, t: Fighter): Fight {
  const { by, count, each, total, luck, half, skill } = f.log.at(-1)!;
  return apply(f, { by, on: t.id, kind: 'through', count, each, total, luck, half, ...(skill ? { skill } : {}) });
}

function checkOver(f: Fight): Fight {
  if (f.over) return f;
  const army = alive(f).some((x) => x.side === 'army'), foe = alive(f).some((x) => x.side === 'foe');
  return !foe ? { ...f, over: 'won', queue: [] } : !army ? { ...f, over: 'lost', queue: [] } : f;
}

/** The turn is over: next in line, or a new round. */
function next(f0: Fight): Fight {
  let f = checkOver(f0);
  if (f.over) return f;
  const queue = f.queue.slice(1).filter((id) => fighter(f, id).count > 0);
  f = { ...f, queue };
  return queue.length ? f : newRound(f);
}

/** Move the active stack to an empty hex it can reach; that ends its turn. */
export function moveTo(f: Fight, h: Hex): Fight {
  const me = active(f);
  if (!me) throw new Error('No one is acting.');
  if (!reach(f, me).has(key(h))) throw new Error('It can’t reach there this turn.');
  return next({ ...f, fighters: f.fighters.map((x) => (x.id === me.id ? { ...x, x: h.x, y: h.y } : x)) });
}

/**
 * The active stack strikes `targetId`: a shot from where it stands, or melee (moving next to the
 * target first, to `from` or its own pick of a hex). A Rhino Beetle's blow goes on to an enemy right behind.
 * Then the target strikes back, once a round in melee (a Badger Warrior every time), and Thornskin's thorns
 * hit melee attackers of the army.
 */
export function attack(f0: Fight, targetId: number, from?: Hex): Fight {
  const me0 = active(f0);
  if (!me0) throw new Error('No one is acting.');
  const t0 = fighter(f0, targetId), how = canHit(f0, me0, t0);
  if (!how) throw new Error('It can’t reach them this turn.');
  let f = f0, next2: Fighter | null = null;
  if (how === 'melee') {
    const spots = strikeFrom(f, me0, t0);
    const spot = from && spots.some((s) => s.x === from.x && s.y === from.y) ? from : strikeSpot(f, me0, t0)!;
    next2 = alsoHits(f, me0, t0, spot);
    f = { ...f, fighters: f.fighters.map((x) => (x.id === me0.id ? { ...x, x: spot.x, y: spot.y } : x)) };
  }
  const me = fighter(f, me0.id);
  f = strike(f, me, fighter(f, targetId), how);
  if (next2) f = onThrough(f, next2);
  if (how === 'melee') {
    const t = fighter(f, targetId);
    if (t.count > 0 && (!t.struck || UNITS[t.unit].trick === 'stubborn') && !t.dizzy && fighter(f, me.id).count > 0) {
      f = strike(f, t, fighter(f, me.id), 'back');
      f = { ...f, fighters: f.fighters.map((x) => (x.id === t.id ? { ...x, struck: true } : x)) };
    }
    if (me.side === 'foe' && f.thorns && fighter(f, me.id).count > 0) {
      f = apply(f, { by: null, on: me.id, kind: 'thorns', count: 1, each: f.thorns, total: f.thorns, luck: null, half: false });
    }
  }
  return next(f);
}

/** The active stack does nothing this turn. */
export const skip = (f: Fight): Fight => (active(f) ? next(f) : f);

/* ---------------------------------------------------------------- waiting [Sean 12/22] */

/** Why the active stack can't wait now, or null. */
export function waitProblem(f: Fight): string | null {
  const me = active(f);
  if (!me) return 'No one is acting.';
  if (f.waited.includes(me.id)) return 'It already waited this round.';
  if (!f.queue.slice(1).some((id) => !f.waited.includes(id) && fighter(f, id).count > 0)) return 'Everyone else has gone this round.';
  return null;
}

/** Put the active stack's turn off until everyone who hasn't waited has gone. */
export function wait(f: Fight): Fight {
  const problem = waitProblem(f);
  if (problem) throw new Error(problem);
  const [me, ...rest] = f.queue, still = rest.filter((id) => !f.waited.includes(id)), after = rest.filter((id) => f.waited.includes(id));
  return { ...f, queue: [...still, me, ...after], waited: [...f.waited, me] };
}

/* ---------------------------------------------------------------- spells in battle [Sean 12/22] */

const manaOf = (id: SpellId): number => spell(id)!.mana;
/** Mana spent so far, and the Casting left for the rest of the battle. */
export const spentOf = (f: Fight): number => f.casts.reduce((n, c) => n + manaOf(c.spell), 0);
export const castingLeft = (f: Fight): number => (f.magic ? f.magic.casting - spentOf(f) : 0);

/** Why this spell can't be cast now, or null. */
export function spellProblem(f: Fight, id: SpellId): string | null {
  const m = f.magic, s = spell(id);
  if (!m || !s || !m.known.includes(id)) return 'That spell isn’t in your spellbook yet.';
  if (active(f)?.side !== 'army') return 'Cast on your army’s turn.';
  if ((id === 'thornskin' && f.thorns) || (id === 'rally' && f.rally)) return 'It’s cast already, and it lasts all battle.';
  if (s.mana > m.casting) return `Needs ${s.mana} Casting. Yours is ${m.casting}: give Casting more Power at the Lore Tree.`;
  const left = castingLeft(f);
  if (s.mana > left) return `Needs ${s.mana} Casting. You have ${left} left this battle.`;
  if (s.mana > m.mana - spentOf(f)) return `Not enough mana: it needs ${s.mana}, and you have ${m.mana - spentOf(f)}.`;
  if (f.casts.at(-1)?.round === f.round) return `One spell a round. Cast again in round ${f.round + 1}.`;
  return null;
}

/** The ruler casts a spell; the active stack still has its turn. Lightning Bolt and Befuddle need a target. */
export function castSpell(f0: Fight, id: SpellId, targetId?: number): Fight {
  const problem = spellProblem(f0, id);
  if (problem) throw new Error(problem);
  const t = AIMED.includes(id) ? f0.fighters.find((x) => x.id === targetId && x.side === 'foe' && x.count > 0) : null;
  if (t === undefined) throw new Error('Pick a group of monsters for this spell.');
  const from = castingLeft(f0);
  let f: Fight = { ...f0, casts: [...f0.casts, { spell: id, on: t?.id ?? null, round: f0.round, from, to: from - manaOf(id), at: f0.log.length }] };
  if (id === 'thornskin') f = { ...f, thorns: THORNS };
  if (id === 'rally') f = { ...f, rally: true };
  if (id === 'befuddle') f = { ...f, fighters: f.fighters.map((x) => (x.id === t!.id ? { ...x, dizzy: true } : x)) };
  if (id === 'lightning') f = checkOver(apply(f, { by: null, on: t!.id, kind: 'bolt', count: 1, each: BOLT, total: BOLT, luck: null, half: false }));
  return f.over ? f : { ...f, queue: f.queue.filter((x) => fighter(f, x).count > 0) };
}

/** A cast's Casting, worked out: "12 − 4 = 8". */
export const castSum = (c: Cast): string => `${c.from} − ${c.from - c.to} = ${c.to}`;
/** What a cast did, in words, with its math. */
export function castWords(f: Fight, c: Cast): string {
  const s = spell(c.spell)!, t = c.on === null ? null : fighter(f, c.on), them = t ? UNITS[t.unit].plural : '';
  const did = c.spell === 'thornskin' ? `Monsters that hit up close get ${THORNS} back.`
    : c.spell === 'rally' ? `${rallySums(f).join(', ')} strength each.`
      : c.spell === 'lightning' ? `A bolt drops on the ${them}.` : `One group of ${them} is dizzy: no hitting back, and it misses its next turn.`;
  return `${s.icon} ${s.name}! ${did} Casting left: ${castSum(c)}.`;
}
/** Each kind of unit's strength under Rally: "🐝 1.5 + 0.5 = 2.0". */
export const rallySums = (f: Fight): string[] => [...new Set(f.fighters.filter((x) => x.side === 'army' && x.count > 0).map((x) => x.unit))]
  .map((u) => `${UNITS[u].icon} ${Q.dec(UNITS[u].strength).toDecimal(1)} + ${RALLY} = ${Q.dec(UNITS[u].strength).add(Q.dec(RALLY)).toDecimal(1)}`);

/** The army runs from the field (Retreat): survivors go home with the ruler. */
export const retreat = (f: Fight): Fight => ({ ...f, over: 'fled', queue: [] });

/**
 * In Auto-battle, a group doesn't run ahead of slower friends who fight up close (M2y): alone at the front, it gets
 * knocked out before they arrive. It holds until the monsters are close enough for a slower friend to strike.
 */
function holdsBack(f: Fight, me: Fighter): boolean {
  if (me.side !== 'army' || f.round > 4 || UNITS[me.unit].ranged) return false;
  const slow = alive(f).filter((x) => x.side === 'army' && !UNITS[x.unit].ranged && speedOf(x) < speedOf(me));
  return slow.length > 0 && !slow.some((x) => enemiesOf(f, x).some((e) => canHit(f, x, e))) && !enemiesOf(f, me).some((e) => near(e, me));
}

/**
 * What a stack does on its own (the monsters always; the army in Auto-battle): a shooter shoots the
 * most dangerous enemy; fliers and fast units go for shooters first; others the nearest enemy (a Rhino
 * Beetle: one with another right behind it). If it can't reach anyone, it walks toward its target.
 */
export function aiMove(f: Fight): Fight {
  const me = active(f);
  if (!me) return f;
  if (me.dizzy) return next({ ...f, fighters: f.fighters.map((x) => (x.id === me.id ? { ...x, dizzy: false } : x)) }); // befuddled: this is the turn it misses
  const foes = enemiesOf(f, me);
  if (!foes.length) return next(f);
  if (canShoot(f, me)) return attack(f, mostDangerous(foes).id);
  if (holdsBack(f, me)) return next(f);
  const fast = !!UNITS[me.unit].flies || speedOf(me) >= 6;
  const shooters = foes.filter((e) => UNITS[e.unit].ranged);
  const pool = fast && shooters.length ? shooters : foes;
  // The army's groups work together (M2y): one a friend has hit this round, if it's in reach, before a fresh one.
  const joined = new Set(me.side === 'army' ? f.log.filter((h) => h.round === f.round && h.by !== null && h.by !== me.id && fighter(f, h.by).side === 'army').map((h) => h.on) : []);
  const inReach = (t: Fighter) => (joined.has(t.id) && canHit(f, me, t) ? 0 : 1);
  const targets = [...pool].sort((a, b) => inReach(a) - inReach(b) || distance(me, a) - distance(me, b) || healthOf(a).cmp(healthOf(b)) || a.id - b.id);
  const two = UNITS[me.unit].trick === 'through' ? targets.find((t) => { const h = strikeSpot(f, me, t); return h && alsoHits(f, me, t, h); }) : undefined;
  if (two) return attack(f, two.id);
  for (const t of targets) if (canHit(f, me, t)) return attack(f, t.id);
  // Nobody in reach: walk as close as it can to the nearest.
  const t = targets[0], r = reach(f, me);
  let best: Hex | null = null;
  for (const k of r.keys()) { const h = hexOfKey(k); if (!best || distance(h, t) < distance(best, t)) best = h; }
  return best && distance(best, t) < distance(me, t) ? moveTo(f, best) : next(f);
}

/** Play the monsters' turns until it's the army's turn (or the battle ends). */
export function runFoes(f0: Fight): Fight {
  let f = f0;
  for (let k = 0; k < 200 && !f.over && active(f)?.side === 'foe'; k++) f = aiMove(f);
  return f;
}

/** Auto-battle (HoMM's quick combat): both sides on their own until it ends; after 30 rounds the army falls back. */
export function autoFight(f0: Fight): Fight {
  let f = f0;
  for (let k = 0; k < 2000 && !f.over; k++) {
    if (f.round > 30) return retreat(f);
    f = aiMove(f);
  }
  return f;
}

/** How a hit reads, as shown work: "4 Drone Fighters × 1.5 = 6.0. Lucky hit! 6.0 × 1.5 = 9.0. 1 Rock Golem knocked out." */
export function hitWords(f: Fight, h: Hit): string {
  const t = fighter(f, h.on), tu = UNITS[t.unit];
  const by = h.by === null ? null : fighter(f, h.by), bu = by ? UNITS[by.unit] : null;
  const who = h.kind === 'ruler' ? `👑 ${f.ruler?.label ?? 'The ruler'}` : h.kind === 'thorns' ? '🌿 Thorns hit back' : h.kind === 'bolt' ? '⚡ Lightning Bolt' : `${bu!.icon} ${h.count} ${h.count === 1 ? bu!.name : bu!.plural}${h.kind === 'back' ? ' strike back' : h.kind === 'shot' ? ' shoot' : h.kind === 'through' ? ', right on through' : ''}`;
  const sum = h.by === null ? `${who}: ${h.total}` : `${who}: ${h.count} × ${h.each} = ${h.total}`;
  const times = timesOf(h), words = !h.luck && h.skill ? (h.skill > 0 ? 'Drilled' : 'Blocked') : changeWords(h).replace(/^\S+ /, ''); // a word is enough here: the big display says it in full
  const luck = h.luck || h.skill ? ` ${words}${/!$/.test(words) ? '' : h.luck && h.skill ? '.' : ':'} ${h.total} × ${times.toDecimal(1)} = ${Q.dec(h.total).mul(times).toDecimal(1)}.` : '';
  const half = h.half ? ` Up close, a shooter strikes at half: ${h.dmg}.` : '';
  const ko = h.ko ? ` ${h.ko} ${h.ko === 1 ? tu.name : tu.plural} knocked out${h.left ? `, ${h.left} left` : ': the stack is gone'}.` : ` No ${tu.plural} knocked out.`;
  return `${sum}.${luck}${half}${ko}`;
}

/** The army's losses: per slot, how many were knocked out (they go home). */
export const armyLosses = (f: Fight): { slot: number; unit: UnitId; lost: number; left: number }[] =>
  f.fighters.filter((x) => x.side === 'army').map((x) => ({ slot: x.slot, unit: x.unit, lost: x.start - x.count, left: x.count }));

/** How many monsters are left on their side. */
export const foesLeft = (f: Fight): number => alive(f).filter((x) => x.side === 'foe').reduce((n, x) => n + x.count, 0);

export { key as fieldKey, hexOfKey as fieldHex };
