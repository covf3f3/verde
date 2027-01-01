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
 *   a lucky, well-led hit is 1 + 0.5 + 0.1 = 1.6 times as big. Drillmaster gives a point of each, and gear more (battle.ts).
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
 * - At a town's gate (M2z, raids.ts) [Sean 12/23]: the garrison defends, with the ruler's army beside it only when
 *   the ruler is home, and only then are there spells, a blade and the ruler's skill. A wall stands across the
 *   field with one gate in the middle row: nobody walks through a wall, fliers go over it, and shooters shoot over
 *   it. It takes 2 tenths off a raider's hit on a defender inside, until that raider is inside too. On the inside three hexes touch the gate and on the outside one, so raiders come in one group at a time and
 *   the defenders gather round. The Bramble's hedge has thorns: raiders who strike up close get some back, as with
 *   Thornskin. Shooter towers shoot the most dangerous group at the start of every round, and can't be hurt. With
 *   nobody left at the gate, they go on shooting until a raider is inside.
 * - Sieges (M3e) [Sean 12/23]: when the army attacks a neighbor's town, the wall is theirs and stands on the other
 *   side (`Gate.side`), with the same rules the other way round. A shot from outside at somebody behind a wall lands at
 *   half [Sean 12/22: "Walls halve incoming shots; defenders shoot freely"].
 * - A rival ruler who's there casts too [Sean 12/23: "In fights with their ruler, they can cast learned combat
 *   spells"]: one spell a round, from their own Casting, by the same rules. Unravel ends one spell at work against
 *   whoever casts it. Clean Sweep ends every spell on both sides. Neither touches a hedge's own thorns.
 * - Grasping Roots [Sean 12/23]: a group can't move on its next turn. It can still hit whoever is beside it, and a
 *   shooter can still shoot. An Elder Treant casts it by itself, once a battle, for free, and still has its turn.
 * - Wallflowers (M3g) [Sean 12/24: "a combat spell that can destroy random sections of an opponent's wall in a city
 *   battle"]: two of the wall's six sections come down, picked by the battle's seed, and stay down until it ends. A gap is
 *   a way in, like the gate. Defenders in a gap's row lose the wall's help: shots land in full and nothing comes off
 *   other hits. A tower on a section that falls goes quiet. It works on either side's wall.
 * - A guard under Stubborn Weeds (M3g, across.ts) hits for 2 tenths less (`Gate.weeds`).
 * - The ruler's gear (M3o, gear.ts) [Sean 12/25]: swords and shields add to the ruler's skill, a banner makes every
 *   soldier hit harder, a club strikes at the start of each round, and a few things change the army's luck or its thorns
 *   (`Fight.gear`). A hit that's blocked nearly all away still lands for a tenth.
 * - The rhythm (M5, beat.ts) [Sean 12/30: right on the beat adds 0.2 to the hit, right off the beat 0.1, and a flub takes
 *   0.1 off]: tenths, added in with luck and skill before the hit multiplies once (`Hit.beat`). Only an attack the student makes
 *   has one: Auto-battle and a hit back don't.
 *   **In a battle with drums the other side fights in step** (`Fight.drums`): its own attacks hit a tenth harder (`Hit.step`) [Sean 12/30: "Balance the
 *   combats around the assumption that the player will use this mechanic at least somewhat successfully"]. A student who's on the beat about half
 *   the time and right most of the rest adds about 0.13, so the two cancel, and Rusty's number stays a fair guide (tools/game/balance.ts drums).
 * - **A block (M5b, block.ts) [Sean 12/31, 3:07 PM]:** once a round an enemy winds up, plays a fact's numbers, and the student can finish it. Right takes
 *   a tenth off the hit (`Hit.block`); right on the beat takes 2 off. The riposte after it (M5d) makes the hit back 2 tenths harder on the beat, and a tenth off it (`Hit.counter`). Anything else, and the hit is
 *   the same as ever. Tenths again, added in before the hit multiplies once. Bigger blocks were measured: at 3 and 3, an army a little weaker won 46% of
 *   the time for a typical student, and Rusty's number stopped being a fair guide (tools/game/balance.ts drums).
 *
 * Everything is exact (Q) and seeded, so a battle replays the same way. Pure rules, no screen code.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { joined, troopsIn, type Army, UNITS, type Monster, type Slots, type UnitId } from './army';
import { AIMED, BOLTS, LASTING, RALLY, THORNS, TUMBLE, spell, type SpellId } from './spells';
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
  home?: true; // from the town's garrison, not the ruler's army (M2z)
  struck: boolean; // has struck back this round
  dizzy?: boolean; // Befuddled: no striking back, and it misses its next turn
  rooted?: boolean; // Grasping Roots: it can't move on its next turn (M3e)
  used?: true; // an Elder Treant that has cast its roots this battle (M3e)
  spat?: number; // the last round the Dragonling spat its fireball (M5)
}

export type HitKind = 'melee' | 'through' | 'sweep' | 'shot' | 'back' | 'thorns' | 'ruler' | 'bolt' | 'tower' | 'charm' | 'fireball';
/** What changes a hit: a rare lucky or unlucky one, or the plan the student earned by working out Rusty's report. */
export type Luck = 'good' | 'bad' | 'plan';

export interface Hit {
  by: number | null; on: number; kind: HitKind; // by: null for the ruler's strike, thorns and Lightning Bolt
  count: number; each: string; total: string; // count × each = total, before luck
  luck: Luck | null; half: boolean; dmg: string; // the damage dealt
  skill?: number; // tenths the ruler's skill adds to the army's hit, or takes off a monster's (below 0)
  cover?: number; // tenths the town's wall takes off a raider's hit (M2z)
  over?: true; // a shot at somebody behind a wall: half as strong (M3e)
  far?: true; // an arrow from a small bow, past BOW_REACH: half as strong (M3r) [Sean 12/22: "ranged damage is reduced the further away the target is"]
  weeds?: number; // tenths off a hungry guard's hit (M3g)
  charge?: number; // tenths its run adds: one for each hex (M3r)
  spell?: SpellId; // which bolt it was, when it wasn't Lightning (M5)
  beat?: number; // tenths the student's rhythm adds, or takes off (below 0) (M5)
  step?: number; // tenths the other side adds by fighting in step, when there are drums (M5)
  block?: number; // tenths a block takes off an enemy's hit (M5b)
  counter?: number; // tenths a perfect block adds to the hit back (M5b)
  answer?: true; // the student's first attack after a perfect block, on the beat too: one of `beat`'s tenths is for that (M5b)
  dash?: Hex; // where a Hornet Harrier struck from, before it flew back (M3r)
  before: string; after: string; // the stack's health before the hit and after it (never below 0)
  ko: number; left: number; // knocked out, and how many are left
  round: number;
}

/** The ruler's skill in battle, in points: a tenth each. */
export interface Skill { attack: number; defense: number }

/** What the ruler wears changes, besides the skill and the strike: how much harder each soldier hits, thorns, luck (in twelfths), and who gets back up after a win (gear.ts). */
export interface FightGear { each: string | null; thorns: string | null; thornsBy: string; lucky: number; steady: boolean; mend: number }

/** What the ruler can cast in this battle: the combat spells in the spellbook, the realm's Casting and its mana. */
export interface FightMagic { known: SpellId[]; casting: number; mana: number }
/** A spell at work in the battle: whose it is, and the group it's on when it's on one. */
export interface AtWork { spell: SpellId; side: Side; on: number | null }
/** A spell cast: the Casting before it and after it, whom it landed on, and how many hits the log had (its place in the story). */
export interface Cast {
  spell: SpellId; on: number | null; round: number; from: number; to: number; at: number;
  side?: 'foe'; // a rival ruler's (M3e)
  by?: number; // the group that cast it by itself, for free: an Elder Treant
  ended?: AtWork[]; // what Unravel or Clean Sweep took apart
  rows?: number[]; // the sections of wall Wallflowers knocked down, by their rows (M3g)
  stood?: number; // how many were standing before it
  towers?: [number, number]; // the shooter towers before and after, when one stood on a section that fell
}
/** A rival ruler who came along: their name, and the spells and Casting they bring (M3e). */
export interface RivalRuler { name: string; icon: string; magic: FightMagic }

/** A town's own defenses, in a fight at its gate (M2z). `ruler`: the ruler is home, and in the fight. `side`: whose town it is, the student's when there's none (M3e). */
export interface Gate { side?: 'foe'; wall: boolean; thorns: string | null; towers: { n: number; each: string } | null; ruler: boolean; charm?: { name: string; icon: string; each: string; word: string }; down?: number[]; weeds?: number } // charm: a rival's enchantment on the town strikes once a round (M3f). down: the rows whose section of wall has fallen, and weeds: tenths off the guard's hits (M3g)

export interface Fight {
  seed: number; round: number; fighters: Fighter[];
  queue: number[]; // who acts next this round, in order
  log: Hit[];
  rally: boolean; // Rally: each of the army's units does 0.5 more
  thorns: string | null; // Thornskin: thorns hit back this much at melee attackers
  foeRally?: true; foeThorns?: string | null; // the same two for the other side: a rival ruler's spells, and a hedge of theirs (M3e)
  rival?: RivalRuler; // the rival ruler in this fight
  ruler: { label: string; dmg: string; sum?: string; by?: UnitId } | null; // what the ruler carries that strikes once a round; `sum`: two of them, added up
  gear?: FightGear;
  skill: Skill | null; // the ruler's attack and defense [Sean 12/22]
  luck: { good: number; bad: number }; // chances, in twelfths [Sean 12/19: spells, items, units, talents can change them later]
  magic: FightMagic | null; // null: no combat spell in the spellbook
  casts: Cast[];
  waited: number[]; // the stacks that put their turn off this round
  over: null | 'won' | 'lost' | 'fled';
  monster: number; // the map stack's id
  drums?: true; // the student plays facts in rhythm in this battle, so the other side fights in step: its own attacks hit a tenth harder (M5)
  gate?: Gate; // a fight at a town: its wall, towers and thorns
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

/** The one way through a town's wall, in the middle row: the student's town stands on the left, a neighbor's on the right (M3e). */
export const GATE: Hex = { x: 2, y: 3 }, FAR_GATE: Hex = { x: 8, y: 3 };
/** Whose town this fight is at. */
export const homeSide = (f: Pick<Fight, 'gate'>): Side => f.gate?.side ?? 'army';
export const gateOf = (f: Pick<Fight, 'gate'>): Hex => (homeSide(f) === 'foe' ? FAR_GATE : GATE);
/** The wall's hex in a row: a line down the field with no gaps (odd rows sit half a hex to the right). Either gate has three hexes inside it and one outside. */
const wallX = (y: number, side: Side) => (side === 'foe' ? 8 : y & 1 ? 2 : 3);
/** The rows with a section of wall in them: all but the gate's. A town with shooter towers has one on each of TOWER_ROWS. */
export const WALL_ROWS: readonly number[] = Array.from({ length: FIELD_ROWS }, (_, y) => y).filter((y) => y !== GATE.y), TOWER_ROWS: readonly number[] = [1, 5];
/** The section of wall in this row has been knocked down (M3g). */
const isGap = (f: Pick<Fight, 'gate'>, y: number): boolean => !!f.gate?.down?.includes(y);
/** The rows of a side's wall that are still standing; none when the wall isn't theirs. */
export const wallLeft = (f: Pick<Fight, 'gate'>, side: Side): number[] => (f.gate?.wall && homeSide(f) === side ? WALL_ROWS.filter((y) => !isGap(f, y)) : []);
/** Where a section of the wall stands, or stood. */
export const sectionAt = (f: Pick<Fight, 'gate'>, y: number): Hex => ({ x: wallX(y, homeSide(f)), y });
/** A hex the town's wall stands on: nobody can stop there, and nobody can walk through. */
export const isWall = (f: Pick<Fight, 'gate'>, h: Hex): boolean => !!f.gate?.wall && h.x === wallX(h.y, homeSide(f)) && h.y !== GATE.y && !isGap(f, h.y);
/** Behind the wall, on the town's side (the gate itself isn't). */
export const isInside = (f: Pick<Fight, 'gate'>, h: Hex): boolean => (homeSide(f) === 'foe' ? h.x > wallX(h.y, 'foe') : h.x < wallX(h.y, 'army'));

/** The rows a monster's stacks stand in, by how many stacks (spread out, as in HoMM). */
const FOE_ROWS: number[][] = [[], [3], [2, 4], [1, 3, 5], [0, 2, 4, 6]];

/**
 * A monster stack splits into a few stacks on the field: about one per 3, or by its `pack` (each Rock Golem
 * stands alone), and never more than 4. With more, a big army clears small groups one at a time and beats
 * monsters stronger than it is, so Rusty's number stops meaning much far from home (12/22).
 */
export function foeStacks(count: number, pack = 3, most = 4): number[] {
  const n = Math.max(1, Math.min(most, Math.ceil(count / pack)));
  return Array.from({ length: n }, (_, k) => Math.floor(count / n) + (k < count % n ? 1 : 0));
}

export const alive = (f: Fight) => f.fighters.filter((x) => x.count > 0);
export const fighter = (f: Fight, id: number) => f.fighters.find((x) => x.id === id)!;
export const atHex = (f: Fight, h: Hex) => f.fighters.find((x) => x.count > 0 && x.x === h.x && x.y === h.y);
export const enemiesOf = (f: Fight, me: Fighter) => alive(f).filter((x) => x.side !== me.side);
/** How many hexes a Stoat Bandit's little bow reaches at full strength. */
export const BOW_REACH = 3;
export const active = (f: Fight): Fighter | null => (f.over ? null : f.fighters.find((x) => x.id === f.queue[0]) ?? null);
const near = (a: Hex, b: Hex) => distance(a, b) === 1;

/** Set up the battle: the army's slots (only those that fight) against the monster's stack. */
export function startFight(o: {
  seed: number; army: Slots; fights: (unit: UnitId) => boolean; monster: Monster;
  rally?: boolean; thorns?: string | null; ruler?: Fight['ruler']; plan?: boolean; skill?: Skill | null; magic?: FightMagic | null; gear?: FightGear | null;
  guard?: Slots; gate?: Gate; // a raid: the town's garrison, and what the town has built
  rival?: RivalRuler | null; // a rival ruler who came along (M3e)
}): Fight {
  const fighters: Fighter[] = [];
  let id = 1;
  const line = (slots: Slots, x: number, home: boolean) => slots.forEach((s, slot) => {
    if (s && s.count > 0 && o.fights(s.unit)) fighters.push({ id: id++, side: 'army', unit: s.unit, count: s.count, start: s.count, hurt: Q.int(0).toJSON(), x, y: slot, slot, struck: false, ...(home ? { home: true as const } : {}) });
  });
  // At a town's gate the garrison stands in the first line, and the ruler's army (if the ruler is home) in front of it.
  if (o.guard) line(o.guard, 0, true);
  line(o.army, o.guard ? 1 : 0, false);
  // A mixed army (M3s) sends out each stronger kind as one stack, and the first kind in as many as are left of the 4.
  const kinds = Object.entries(troopsIn(o.monster)) as [UnitId, number][], parts = kinds.flatMap(([unit, n]) => foeStacks(n, UNITS[unit].pack, kinds.length === 1 ? 4 : unit === o.monster.unit ? Math.max(1, 5 - kinds.length) : 1).map((k) => ({ unit, n: k }))), rows = FOE_ROWS[parts.length];
  parts.forEach(({ unit, n }, k) => fighters.push({ id: id++, side: 'foe', unit, count: n, start: n, hurt: Q.int(0).toJSON(), x: FIELD_COLS - 1, y: rows[k], slot: -1, struck: false }));
  const theirs = o.gate?.side === 'foe';
  const f: Fight = {
    seed: o.seed >>> 0 || 1, round: 0, fighters, queue: [], log: [], rally: !!o.rally, thorns: o.thorns ?? ownThorns(o.gate, o.gear, 'army'), ruler: o.ruler ?? null, skill: o.skill ?? null,
    luck: { good: 1, bad: 1 }, magic: o.magic?.known.length ? o.magic : null, casts: [], waited: [], over: null, monster: o.monster.id, ...(o.plan ? { plan: true } : {}), ...(o.gate ? { gate: o.gate } : {}),
    ...(theirs && o.gate!.thorns ? { foeThorns: o.gate!.thorns } : {}), ...(o.rival ? { rival: o.rival } : {}), ...(o.gear ? { gear: o.gear } : {}),
  };
  return newRound(f);
}

/** The thorns a side has with no spell at all: its hedge's, and for the army, what the ruler wears. */
function ownThorns(gate: Gate | undefined, gear: FightGear | null | undefined, side: Side): string | null {
  const hedge = gate?.thorns && (gate.side ?? 'army') === side ? Q.dec(gate.thorns) : null, worn = side === 'army' && gear?.thorns ? Q.dec(gear.thorns) : null;
  return !hedge && !worn ? null : hedge && worn ? hedge.add(worn).toDecimal(1) : (hedge ?? worn)!.toDecimal(1);
}

/** Who acts this round: fastest first, the army first on ties, then by place. */
function newRound(f0: Fight): Fight {
  let f: Fight = { ...f0, round: f0.round + 1, waited: [], fighters: f0.fighters.map((x) => ({ ...x, struck: false })) };
  // The ruler's carried item strikes the most dangerous monster stack first.
  if (f.ruler && enemiesOf(f, { side: 'army' } as Fighter).length) {
    const t = mostDangerous(enemiesOf(f, { side: 'army' } as Fighter));
    f = apply(f, { by: null, on: t.id, kind: 'ruler', count: 1, each: f.ruler.dmg, total: f.ruler.dmg, luck: null, half: false });
  }
  // Then the town's shooter towers: both at one group, so the hit is towers × strength.
  if (f.gate?.towers && !checkOver(f).over) {
    const t = mostDangerous(enemiesOf(f, { side: homeSide(f) } as Fighter)), { n, each } = f.gate.towers;
    f = apply(f, { by: null, on: t.id, kind: 'tower', count: n, each, total: Q.dec(each).mul(Q.int(n)).toDecimal(1), luck: null, half: false });
  }
  // And a rival's enchantment on the town: one strike a round, while anyone is there to guard it.
  if (f.gate?.charm && !checkOver(f).over && alive(f).some((x) => x.side === homeSide(f))) {
    const t = mostDangerous(enemiesOf(f, { side: homeSide(f) } as Fighter)), { each } = f.gate.charm;
    f = apply(f, { by: null, on: t.id, kind: 'charm', count: 1, each, total: each, luck: null, half: false });
  }
  const order = alive(f).sort((a, b) => speedOf(b) - speedOf(a) || (a.side === b.side ? 0 : a.side === 'army' ? -1 : 1) || a.id - b.id).map((x) => x.id);
  return checkOver({ ...f, queue: order });
}

export const speedOf = (x: Fighter) => UNITS[x.unit].speed ?? 3;
/** Damage each unit does before Rally: its strength, and what the ruler's gear adds for each soldier. */
const plainEach = (f: Fight, side: Side, unit: UnitId): Q => Q.dec(UNITS[unit].strength).add(side === 'army' && f.gear?.each ? Q.dec(f.gear.each) : Q.int(0));
/** Damage each unit does: that, and 0.5 more under its side's Rally. */
export const eachOf = (f: Fight, x: Fighter): Q => plainEach(f, x.side, x.unit).add((x.side === 'army' ? f.rally : f.foeRally) ? Q.dec(RALLY) : Q.int(0));
export const hpOf = (x: Fighter) => UNITS[x.unit].hp ?? 5;
/** A stack's health left: count × health each, less the top unit's hurt. */
export const healthOf = (x: Fighter): Q => Q.int(x.count * hpOf(x)).sub(Q.fromJSON(x.hurt));

function mostDangerous(xs: Fighter[]): Fighter {
  return [...xs].sort((a, b) => Q.dec(UNITS[b.unit].strength).mul(Q.int(b.count)).cmp(Q.dec(UNITS[a.unit].strength).mul(Q.int(a.count))) || a.id - b.id)[0];
}

/** Where a stack can go this turn: fliers anywhere empty; walkers up to their speed around stacks. Hex key → steps. */
export function reach(f: Fight, me: Fighter): Map<number, number> {
  const out = new Map<number, number>();
  if (me.rooted) return out; // the roots hold on
  if (UNITS[me.unit].flies) {
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) if (!atHex(f, H(x, y)) && !isWall(f, H(x, y))) out.set(key(H(x, y)), Math.max(1, distance(me, H(x, y))));
    return out;
  }
  let edge: Hex[] = [me];
  const seen = new Set([key(me)]);
  for (let step = 1; step <= speedOf(me); step++) {
    const next: Hex[] = [];
    for (const h of edge) for (const n of fieldNeighbors(h)) {
      if (seen.has(key(n)) || atHex(f, n) || isWall(f, n)) continue;
      seen.add(key(n)); out.set(key(n), step); next.push(n);
    }
    edge = next;
  }
  return out;
}

/** A shooter can shoot when no enemy stands next to it. */
export const canShoot = (f: Fight, me: Fighter) => !!UNITS[me.unit].ranged && !enemiesOf(f, me).some((e) => near(e, me));

/**
 * Where `me` could stand to strike `t` in melee this turn: every hex beside `t` it can reach, fewest steps first. A group
 * already beside it can stay put or run round to another side [Sean 12/28: "the Masked Marauder… would want to run around
 * and hit from the other side of a target it's adjacent to"]. A shooter pressed up close, or a group held by roots, stays put.
 */
export function strikeFrom(f: Fight, me: Fighter, t: Fighter): Hex[] {
  const here = near(me, t) ? [H(me.x, me.y)] : [];
  if (UNITS[me.unit].ranged) return here;
  const r = reach(f, me);
  return [...here, ...fieldNeighbors(t).filter((n) => r.has(key(n))).sort((a, b) => r.get(key(a))! - r.get(key(b))! || distance(a, me) - distance(b, me))];
}

/** The way a group goes to a hex, one hex at a time from where it stands: a walker round whatever's in the way, a flier straight there. Only for showing it. */
export function pathTo(f: Fight, me: Fighter, to: Hex): Hex[] {
  const at = (h: Hex): Hex => H(h.x, h.y), r = reach(f, me), n = r.get(key(to));
  if (UNITS[me.unit].flies || !n) return [at(me), at(to)];
  const back: Hex[] = [at(to)];
  for (let k = n - 1; k > 0; k--) back.push(fieldNeighbors(back.at(-1)!).filter((h) => r.get(key(h)) === k).sort((a, b) => bend(me, to, a) - bend(me, to, b))[0]);
  return [at(me), ...back.reverse()];
}
/** How far a hex lies off the straight line between two others, so a walk with a choice of ways looks straight. */
function bend(a: Hex, b: Hex, h: Hex): number {
  const X = (q: Hex) => q.x + (q.y & 1) / 2, dx = X(b) - X(a), dy = (b.y - a.y) * 0.87;
  return Math.abs(dx * (h.y - a.y) * 0.87 - dy * (X(h) - X(a)));
}
/** Which side of `t` a hex beside it is on, in words. */
export function sideWords(from: Hex, t: Hex): string {
  const across = from.x + (from.y & 1) / 2 > t.x + (t.y & 1) / 2 ? 'right' : 'left';
  return from.y === t.y ? across : `${from.y < t.y ? 'upper' : 'lower'} ${across}`;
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
/** Everyone else a strike on `t` from `from` lands on: the enemy right behind, or for a Hydra every other enemy beside it (M3r). */
export function othersHit(f: Fight, me: Fighter, t: Fighter, from: Hex): Fighter[] {
  if (UNITS[me.unit].trick === 'sweep') return enemiesOf(f, me).filter((x) => x.id !== t.id && near(x, from)).sort((a, b) => a.y - b.y || a.x - b.x);
  const x = alsoHits(f, me, t, from);
  return x ? [x] : [];
}
/** The hexes a group would run to strike from there: a tenth each for a rider's charge. */
export const runTo = (f: Fight, me: Fighter, h: Hex): number => (h.x === me.x && h.y === me.y ? 0 : reach(f, me).get(key(h)) ?? 0);
/**
 * Where a melee strike comes from when nobody picks the hex: the nearest one that lands on the most enemies, or for a rider
 * the one with the longest run. A group already beside its target stays put, unless it's a rider: when Auto-battle and the
 * monsters ran round to line up two, Rhino Beetles beat stronger monsters 3 times in 10 (12/28), past the 3-in-4 mark.
 * Finding that side is for the student.
 */
export function strikeSpot(f: Fight, me: Fighter, t: Fighter): Hex | null {
  const spots = strikeFrom(f, me, t);
  if (near(me, t) && UNITS[me.unit].trick !== 'charge') return spots[0];
  if (UNITS[me.unit].trick === 'charge') { const r = reach(f, me); const beside = (h: Hex) => enemiesOf(f, me).filter((x) => near(x, h)).length; return [...spots].sort((a, b) => (r.get(key(b)) ?? 0) - (r.get(key(a)) ?? 0) || beside(a) - beside(b))[0] ?? null; }
  return [...spots].sort((a, b) => othersHit(f, me, t, b).length - othersHit(f, me, t, a).length)[0] ?? null;
}

/** What `me` can do to `t` now: shoot, strike (maybe after moving), or nothing. */
export function canHit(f: Fight, me: Fighter, t: Fighter): 'shot' | 'melee' | null {
  if (t.side === me.side || t.count <= 0) return null;
  if (canShoot(f, me)) return 'shot';
  return strikeFrom(f, me, t).length ? 'melee' : null; // (a shooter with an enemy next to it doesn't walk off)
}

/** Luck for the n-th hit of a battle, from the seed: 'good' (× 1.5), 'bad' (× 0.5) or none. The ruler's gear can change the army's. */
function luckOf(f: Fight, n: number, side: Side): Luck | null {
  const r = rng(((f.seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0) || 1).next() * 12;
  const g = side === 'army' ? f.gear : undefined, good = f.luck.good, bad = g?.steady ? 0 : f.luck.bad;
  if (r < good) return 'good';
  if (r < f.luck.good + f.luck.bad) return r < good + bad ? 'bad' : null;
  return r < f.luck.good + f.luck.bad + (g?.lucky ?? 0) ? 'good' : null; // the extra luck comes after both, so it never turns an unlucky hit around
}

const HALF = Q.of(1, 2), ONE = Q.int(1);
/** Tenths the ruler's skill changes this side's hits by: up for the army, down for the monsters. */
export const skillTenths = (f: Fight, side: Side): number => (side === 'army' ? f.skill?.attack ?? 0 : -(f.skill?.defense ?? 0));
/** Tenths a town's wall takes off a hit from outside it on a defender inside it. */
export const COVER = 2;
/** Everything that changes a hit: luck or the plan, the ruler's skill, the town's wall, and weeds in a town's gardens. */
export type Changes = Pick<Hit, 'luck' | 'skill' | 'cover' | 'weeds' | 'charge' | 'beat' | 'step' | 'block' | 'counter' | 'answer'>;
/** What a student's block does, in tenths: right off the beat, or right on it (M5b). */
export interface Guard { block: number; counter: number }
/** And the tenth more for hitting right back, on the beat, after a block on the beat [Sean 12/31, 3:46 PM: "Bonuses for blocking and then responding on beat"]. */
export const ANSWER = 1;
export const GUARDS: { on: Guard; off: Guard } = { on: { block: 2, counter: 2 }, off: { block: 1, counter: 1 } };
/** A block and the riposte after it (M5d): each on the beat or off it, and each pays for itself. No riposte, or a wrong one, is the hit back it always was. */
export const guardFrom = (block: 'on' | 'off', back?: string): Guard => ({ block: GUARDS[block].block, counter: back === 'on' || back === 'off' ? GUARDS[back].counter : 0 });
/** What a hit is multiplied by: 1, and half more or less for luck or the plan, and the ruler's and the wall's tenths. */
export function timesOf(h: Changes): Q {
  const luck = h.luck === 'bad' ? ONE.sub(HALF) : h.luck ? ONE.add(HALF) : ONE;
  const all = luck.add(Q.of((h.charge ?? 0) + (h.beat ?? 0) + (h.step ?? 0) + (h.counter ?? 0) + (h.skill ?? 0) - (h.cover ?? 0) - (h.weeds ?? 0) - (h.block ?? 0), 10));
  return all.lt(LEAST) ? LEAST : all;
}
/** A hit is never blocked to nothing: with two shields at a wall, an unlucky one would be (M3o). */
const LEAST = Q.of(1, 10);
const smothered = (h: Changes): boolean => (h.luck === 'bad' ? 5 : h.luck ? 15 : 10) + (h.charge ?? 0) + (h.beat ?? 0) + (h.step ?? 0) + (h.counter ?? 0) + (h.skill ?? 0) - (h.cover ?? 0) - (h.weeds ?? 0) - (h.block ?? 0) < 1;
/** That number worked out: "1 + 0.5 + 0.1 = 1.6". */
export function timesSum(h: Changes): string {
  const s = h.skill ?? 0, b = h.beat ?? 0, tenth = (n: number) => Q.of(n, 10).toDecimal(1);
  return `1${h.luck ? (h.luck === 'bad' ? ' − 0.5' : ' + 0.5') : ''}${h.charge ? ` + ${tenth(h.charge)}` : ''}${b ? ` ${b > 0 ? '+' : '−'} ${tenth(Math.abs(b))}` : ''}${h.step ? ` + ${tenth(h.step)}` : ''}${h.counter ? ` + ${tenth(h.counter)}` : ''}${s ? ` ${s > 0 ? '+' : '−'} ${tenth(Math.abs(s))}` : ''}${h.cover ? ` − ${tenth(h.cover)}` : ''}${h.weeds ? ` − ${tenth(h.weeds)}` : ''}${h.block ? ` − ${tenth(h.block)}` : ''} = ${timesOf(h).toDecimal(1)}`;
}
/** Why a hit is bigger or smaller than count × strength, in words. A hit with luck and skill shows how they add up. */
export function changeWords(h: Changes): string {
  const s = h.skill ?? 0, n = Math.abs(s), tenths = n === 1 ? 'a tenth' : `${n} tenths`, b = h.beat ?? 0;
  if (h.block || h.counter) { // the student finished the enemy's fact (M5b): that comes first, and whatever else there is joins the sum
    if (smothered(h)) return '🛡️ Nearly all blocked: only a tenth gets through';
    const also = [h.charge ? `a run of ${h.charge} ${h.charge === 1 ? 'hex' : 'hexes'}` : '', h.step ? 'in step' : '', h.luck === 'good' ? 'lucky' : h.luck === 'bad' ? 'unlucky' : '', s ? (s > 0 ? 'well led' : 'well guarded') : '', h.cover ? 'at the wall' : '', h.weeds ? 'hungry' : ''].filter(Boolean), what = h.counter ? '⚔️ Riposte' : h.block! > 1 ? '🛡️ A perfect block' : '🛡️ Blocked';
    return also.length ? `${what}, ${also.join(' and ')}: ${timesSum(h)}` : h.counter ? `${what}: ${h.counter > 1 ? `${h.counter} tenths` : 'a tenth'} harder` : `${what}: ${h.block! > 1 ? `${h.block} tenths` : 'a tenth'} off`;
  }
  if (h.charge || b || h.step) { // a rider's run comes first, or the student's rhythm; whatever else there is joins the sum
    const beat = h.answer ? 'right back, on the beat' : b > 1 ? 'on the beat' : b > 0 ? 'right notes' : b ? 'a wrong note' : '';
    if (b && !h.charge && !h.luck && !s && !h.cover && !h.weeds) return h.answer ? `⚔️ Right back, on the beat: ${b} tenths harder` : b > 2 ? `🎵 A whole combo on the beat: ${b} tenths harder` : b > 1 ? `🎵 On the beat: ${b} tenths harder` : b > 0 ? '🎵 Right notes: a tenth harder' : '🎵 A wrong note: a tenth weaker';
    if (h.step && !h.charge && !h.luck && !s && !h.cover && !h.weeds) return '👣 They fight in step: a tenth harder';
    if ((b || h.step) && smothered(h)) return '🛡️ Nearly all blocked: only a tenth gets through';
    const run = h.charge ? `🐕 Charging ${h.charge} ${h.charge === 1 ? 'hex' : 'hexes'}` : b ? `🎵 ${beat[0].toUpperCase()}${beat.slice(1)}` : '👣 In step', also = [h.charge ? beat || (h.step ? 'in step' : '') : '', h.luck === 'good' ? 'lucky' : h.luck === 'plan' ? 'planned' : h.luck === 'bad' ? 'unlucky' : '', s ? (s > 0 ? 'well led' : 'blocked') : '', h.cover ? 'at the wall' : '', h.weeds ? 'hungry' : ''].filter(Boolean);
    return `${run}${also.length ? `, ${also.join(' and ')}` : ''}: ${timesSum(h)}`;
  }
  if (smothered(h)) return `${h.luck === 'bad' ? '💨 Unlucky, and nearly' : '🛡️ Nearly'} all blocked: only a tenth gets through`;
  if (h.cover || h.weeds) { // a raider's hit on a defender inside the wall, or a hungry guard's hit: never both
    if (!h.luck && !s) return h.weeds ? `🌵 Hungry soldiers hit for ${h.weeds} tenths less` : `🧱 The wall takes ${h.cover} tenths off`;
    const first = h.luck === 'good' ? '🍀 Lucky' : h.luck === 'bad' ? '💨 Unlucky' : '🛡️ Blocked';
    return `${first}${h.luck && s ? (h.luck === 'good' ? ', but blocked' : ', blocked') : ''}, ${h.luck === 'good' && !s ? 'but' : 'and'} ${h.weeds ? 'hungry' : 'at the wall'}: ${timesSum(h)}`;
  }
  const luck = h.luck === 'good' ? '🍀 Lucky' : h.luck === 'plan' ? '🎯 Planned' : h.luck === 'bad' ? '💨 Unlucky' : '';
  if (!luck) return s > 0 ? `🥁 Well-led troops hit ${tenths} harder` : `🛡️ Well-led troops block ${tenths}`;
  if (!s) return h.luck === 'bad' ? `${luck} hit` : `${luck} hit!`;
  return `${luck}${(s > 0) === (h.luck !== 'bad') ? ', and' : ', but'} ${s > 0 ? 'well led' : 'blocked'}: ${timesSum(h)}`;
}

/** Land a hit: damage exact, knocking out whole units, the top unit keeping its hurt. */
function apply(f: Fight, h: Omit<Hit, 'dmg' | 'before' | 'after' | 'ko' | 'left' | 'round'>): Fight {
  const t = fighter(f, h.on);
  let dmg = Q.dec(h.total).mul(timesOf(h));
  if (h.half || h.over || h.far) dmg = dmg.mul(HALF); // a shooter up close, a shot over a wall, or a small bow from far off: once at most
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
function strike(f: Fight, a: Fighter, t: Fighter, kind: 'melee' | 'shot' | 'back', charge = 0, dash: Hex | null = null, beat = 0, step = 0, guard: Partial<Guard> & { answer?: true } = {}): Fight {
  const each = eachOf(f, a), total = each.mul(Q.int(a.count));
  const magic = UNITS[a.unit].trick === 'magic'; // never halved: not up close, and not over a wall (M3r)
  const half = kind !== 'shot' && !!UNITS[a.unit].ranged && !magic; // a shooter hitting up close
  const plan = !!f.plan && a.side === 'army' && kind !== 'back'; // the first hit the army plans, not a hit back
  const walled = !!f.gate?.wall && a.side !== homeSide(f) && isInside(f, t) && !isInside(f, a) && !isGap(f, t.y); // the wall helps until the attacker is inside it, or the section in that row has fallen
  const skill = skillTenths(f, a.side), over = walled && kind === 'shot' && !magic, far = !over && kind === 'shot' && UNITS[a.unit].trick === 'short' && distance(a, t) > BOW_REACH, cover = walled && kind !== 'shot' ? COVER : 0; // a shot has to go over it, which halves it (M3e)
  const weeds = f.gate?.weeds && a.side === homeSide(f) ? f.gate.weeds : 0;
  return apply(plan ? { ...f, plan: false } : f, { by: a.id, on: t.id, kind, count: a.count, each: each.toDecimal(1), total: total.toDecimal(1), luck: plan ? 'plan' : luckOf(f, f.log.length, a.side), half, ...(skill ? { skill } : {}), ...(cover ? { cover } : {}), ...(over ? { over } : {}), ...(far ? { far } : {}), ...(weeds ? { weeds } : {}), ...(charge ? { charge } : {}), ...(beat ? { beat } : {}), ...(step ? { step } : {}), ...(guard.block ? { block: guard.block } : {}), ...(guard.counter ? { counter: guard.counter } : {}), ...(guard.answer ? { answer: true as const } : {}), ...(dash ? { dash } : {}) });
}
/** The same blow, on to the enemy behind or to everyone around: the same numbers, luck and all. */
function onThrough(f: Fight, t: Fighter, kind: 'through' | 'sweep', first: Hit): Fight {
  const { by, count, each, total, luck, half, skill, weeds, beat, step } = first;
  return apply(f, { by, on: t.id, kind, count, each, total, luck, half, ...(skill ? { skill } : {}), ...(weeds ? { weeds } : {}), ...(beat ? { beat } : {}), ...(step ? { step } : {}) });
}

function checkOver(f: Fight): Fight {
  if (f.over) return f;
  const army = alive(f).some((x) => x.side === 'army'), foe = alive(f).some((x) => x.side === 'foe');
  if (!foe) return { ...f, over: 'won', queue: [] };
  // With nobody left at the gate, the town's towers keep shooting until a raider gets inside the wall.
  if (!army && !(f.gate?.towers && homeSide(f) === 'army' && !alive(f).some((x) => isInside(f, x)))) return { ...f, over: 'lost', queue: [] };
  return f;
}

/** The turn is over: next in line, or a new round. */
function next(f0: Fight): Fight {
  let f = checkOver(f0);
  if (f.over) return f;
  const done = f.queue[0], queue = f.queue.slice(1).filter((id) => fighter(f, id).count > 0);
  f = { ...f, queue, fighters: f.fighters.map((x) => (x.id === done && x.rooted ? { ...x, rooted: false } : x)) }; // roots let go once its turn is over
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
 * Then the target strikes back, once a round in melee (a Badger Warrior every time), and the thorns of the target's
 * side (Thornskin, a hedge) hit whoever struck up close.
 */
export function attack(f0: Fight, targetId: number, from?: Hex, beat = 0, guard?: Guard, answer = false): Fight { // beat: tenths from the student's rhythm (M5); guard: the student's block, when it's an enemy's attack; answer: right back after one (M5b)
  const me0 = active(f0);
  if (!me0) throw new Error('No one is acting.');
  const step = me0.side === 'foe' && f0.drums ? 1 : 0;
  const t0 = fighter(f0, targetId), how = canHit(f0, me0, t0);
  if (!how) throw new Error('It can’t reach them this turn.');
  let f = f0, others: Fighter[] = [], charge = 0;
  const trick = UNITS[me0.unit].trick;
  if (how === 'melee') {
    const spots = strikeFrom(f, me0, t0);
    const spot = from && spots.some((s) => s.x === from.x && s.y === from.y) ? from : strikeSpot(f, me0, t0)!;
    others = othersHit(f, me0, t0, spot);
    if (trick === 'charge') charge = runTo(f, me0, spot);
    f = { ...f, fighters: f.fighters.map((x) => (x.id === me0.id ? { ...x, x: spot.x, y: spot.y } : x)) };
  }
  const me = fighter(f, me0.id);
  f = strike(f, me, fighter(f, targetId), how, charge, trick === 'dash' && how === 'melee' ? H(me.x, me.y) : null, beat, step, { block: guard?.block, ...(answer ? { answer } : {}) });
  const first = f.log.at(-1)!;
  for (const x of others) f = onThrough(f, x, trick === 'sweep' ? 'sweep' : 'through', first);
  if (how === 'melee') {
    const t = fighter(f, targetId);
    if (t.count > 0 && trick !== 'dash' && (!t.struck || UNITS[t.unit].trick === 'stubborn') && !t.dizzy && fighter(f, me.id).count > 0) {
      f = strike(f, t, fighter(f, me.id), 'back', 0, null, 0, 0, { counter: guard?.counter });
      f = { ...f, fighters: f.fighters.map((x) => (x.id === t.id ? { ...x, struck: true } : x)) };
    }
    const thorns = me.side === 'foe' ? f.thorns : f.foeThorns;
    if (thorns && fighter(f, me.id).count > 0) {
      f = apply(f, { by: null, on: me.id, kind: 'thorns', count: 1, each: thorns, total: thorns, luck: null, half: false });
    }
    if (trick === 'dash') f = { ...f, fighters: f.fighters.map((x) => (x.id === me0.id ? { ...x, x: me0.x, y: me0.y } : x)) }; // and back to where it was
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
const other = (side: Side): Side => (side === 'army' ? 'foe' : 'army');
const magicOf = (f: Fight, side: Side): FightMagic | null => (side === 'army' ? f.magic : f.rival?.magic ?? null);
const castsOf = (f: Fight, side: Side): Cast[] => f.casts.filter((c) => (c.side ?? 'army') === side && c.by === undefined); // an Elder Treant's own roots cost nothing
/** Mana spent so far, and the Casting left for the rest of the battle. */
export const spentOf = (f: Fight, side: Side = 'army'): number => castsOf(f, side).reduce((n, c) => n + manaOf(c.spell), 0);
export const castingLeft = (f: Fight, side: Side = 'army'): number => (magicOf(f, side)?.casting ?? 0) - spentOf(f, side);

/** The thorns a side has without any spell: its hedge's, and the ruler's shield's. */
export const hedgeOf = (f: Fight, side: Side): string | null => ownThorns(f.gate, f.gear, side);
/** Whose they are, in words: "the hedge’s thorns", "the Burr Shield’s thorns", or both. */
export const hedgeWords = (f: Fight, side: Side): string => { const worn = side === 'army' && f.gear?.thorns ? `the ${f.gear.thornsBy}’s thorns` : '', hedge = f.gate?.thorns && homeSide(f) === side ? 'the hedge’s' : ''; return hedge && worn ? `${hedge} and ${worn}` : worn || `${hedge} thorns`; };
/** Every spell at work right now, on both sides. A hedge's own thorns aren't a spell. */
export function atWork(f: Fight): AtWork[] {
  const out: AtWork[] = [];
  for (const side of ['army', 'foe'] as const) {
    if (side === 'army' ? f.rally : f.foeRally) out.push({ spell: 'rally', side, on: null });
    if (((side === 'army' ? f.thorns : f.foeThorns) ?? null) !== hedgeOf(f, side)) out.push({ spell: 'thornskin', side, on: null });
  }
  for (const x of alive(f)) {
    if (x.dizzy) out.push({ spell: 'befuddle', side: other(x.side), on: x.id });
    if (x.rooted) out.push({ spell: 'roots', side: other(x.side), on: x.id });
  }
  return out;
}
/** The ones working against a side: what Unravel can end for it. */
export const against = (f: Fight, side: Side): AtWork[] => atWork(f).filter((w) => w.side !== side);
/** End one of them. */
function ended(f: Fight, w: AtWork): Fight {
  if (w.on !== null) return { ...f, fighters: f.fighters.map((x) => (x.id !== w.on ? x : w.spell === 'roots' ? { ...x, rooted: false } : { ...x, dizzy: false })) };
  if (w.side === 'army') return w.spell === 'rally' ? { ...f, rally: false } : { ...f, thorns: hedgeOf(f, 'army') };
  const { foeRally: _r, ...rest } = f;
  return w.spell === 'rally' ? rest : { ...f, foeThorns: hedgeOf(f, 'foe') };
}

/** Why a side can't cast this spell now, or null. The words are for the student's own spells. */
function castProblem(f: Fight, side: Side, id: SpellId): string | null {
  const m = magicOf(f, side), s = spell(id);
  if (!m || !s || !m.known.includes(id)) return 'That spell isn’t in your spellbook yet.';
  if (active(f)?.side !== side) return 'Cast on your army’s turn.';
  if (LASTING.includes(id) && atWork(f).some((w) => w.side === side && w.spell === id)) return 'It’s cast already, and it lasts all battle.';
  if (s.mana > m.casting) return `Needs ${s.mana} Casting. Yours is ${m.casting}: give Casting more Power at the Lore Tree.`;
  const left = castingLeft(f, side);
  if (s.mana > left) return `Needs ${s.mana} Casting. You have ${left} left this battle.`;
  if (s.mana > m.mana - spentOf(f, side)) return `Not enough mana: it needs ${s.mana}, and you have ${m.mana - spentOf(f, side)}.`;
  if (castsOf(f, side).at(-1)?.round === f.round) return `One spell a round. Cast again in round ${f.round + 1}.`;
  if (id === 'wallflowers' && !wallLeft(f, other(side)).length) return f.gate?.wall && homeSide(f) !== side ? 'The whole wall is down already.' : 'There’s no wall of theirs here.';
  if (id === 'unravel' && !against(f, side).length) return 'No spell is working against you right now.';
  if (id === 'clean-sweep' && !against(f, side).length) return atWork(f).length ? 'It would only end your own spells.' : 'No spell is at work right now.';
  return null;
}
export const spellProblem = (f: Fight, id: SpellId): string | null => castProblem(f, 'army', id);

/** Which sections of the wall come down: TUMBLE of the ones still standing, by the battle's seed, top to bottom. */
function tumble(f: Fight, standing: number[]): number[] {
  const g = rng(((f.seed ^ Math.imul(f.casts.length + 1, 0x51ab37c5)) >>> 0) || 1), pool = [...standing], out: number[] = [];
  while (out.length < TUMBLE && pool.length) out.push(...pool.splice(Math.floor(g.next() * pool.length), 1));
  return out.sort((a, b) => a - b);
}
/** The gate with those sections down. A tower on one of them goes quiet. */
function fallen(g: Gate, rows: number[]): Gate {
  const lost = g.towers ? rows.filter((y) => TOWER_ROWS.includes(y)).length : 0, n = (g.towers?.n ?? 0) - lost;
  return { ...g, down: [...(g.down ?? []), ...rows].sort((a, b) => a - b), ...(lost ? { towers: n > 0 ? { ...g.towers!, n } : null } : {}) };
}
/** What Wallflowers did to the wall, worked out: "6 − 2 = 4 sections still stand", and any towers it took. */
export function wallSum(c: Cast): string {
  const n = c.rows!.length, left = c.stood! - n, t = c.towers;
  return `${c.stood} − ${n} = ${left} ${left === 1 ? 'section' : 'sections'} of wall left${t ? `, and ${t[0]} − ${t[0] - t[1]} = ${t[1]} ${t[1] === 1 ? 'tower' : 'towers'}` : ''}`;
}

/** A side's ruler casts a spell; the active stack still has its turn. An aimed spell needs a group, and Unravel the spell to end (its place in `against`). */
function castAs(f0: Fight, side: Side, id: SpellId, target?: number): Fight {
  const t = AIMED.includes(id) ? f0.fighters.find((x) => x.id === target && x.side !== side && x.count > 0) : null;
  if (t === undefined) throw new Error('Pick a group of monsters for this spell.');
  const ends = id === 'unravel' ? against(f0, side).slice(target ?? 0, (target ?? 0) + 1) : id === 'clean-sweep' ? atWork(f0) : null;
  if (ends && !ends.length) throw new Error('Pick a spell to end.');
  const from = castingLeft(f0, side), standing = id === 'wallflowers' ? wallLeft(f0, other(side)) : [], rows = standing.length ? tumble(f0, standing) : null;
  const gate = rows && fallen(f0.gate!, rows), had = f0.gate?.towers?.n ?? 0, now = gate?.towers?.n ?? 0;
  let f: Fight = { ...f0, ...(gate ? { gate } : {}), casts: [...f0.casts, { spell: id, on: t?.id ?? null, round: f0.round, from, to: from - manaOf(id), at: f0.log.length, ...(side === 'foe' ? { side } : {}), ...(ends ? { ended: ends } : {}), ...(rows ? { rows, stood: standing.length } : {}), ...(rows && had !== now ? { towers: [had, now] } : {}) }] };
  if (id === 'thornskin') { const all = Q.dec(THORNS).add(Q.dec(hedgeOf(f, side) ?? '0')).toDecimal(1); f = side === 'army' ? { ...f, thorns: all } : { ...f, foeThorns: all }; } // a thorn hedge's own thorns, and these
  if (id === 'rally') f = side === 'army' ? { ...f, rally: true } : { ...f, foeRally: true };
  if (id === 'befuddle' || id === 'roots') f = { ...f, fighters: f.fighters.map((x) => (x.id === t!.id ? { ...x, ...(id === 'roots' ? { rooted: true } : { dizzy: true }) } : x)) };
  const bolt = BOLTS[id];
  if (bolt) f = checkOver(apply(f, { by: null, on: t!.id, kind: 'bolt', count: 1, each: bolt, total: bolt, luck: null, half: false, ...(id === 'lightning' ? {} : { spell: id }) }));
  for (const w of ends ?? []) f = ended(f, w);
  return f.over ? f : { ...f, queue: f.queue.filter((x) => fighter(f, x).count > 0) };
}
export function castSpell(f: Fight, id: SpellId, target?: number): Fight {
  const problem = spellProblem(f, id);
  if (problem) throw new Error(problem);
  return castAs(f, 'army', id, target);
}

/** The active stack can send out its own roots now: an Elder Treant, once a battle [Sean 12/23]. */
export const canRoot = (f: Fight): boolean => { const me = active(f); return !!me && UNITS[me.unit].trick === 'roots' && !f.fighters.some((x) => x.side === me.side && x.unit === me.unit && x.used) && enemiesOf(f, me).some((x) => !x.rooted); };
/** The Elder Treant's roots take hold of a group. No mana and no Casting, and it still has its turn. */
export function sendRoots(f: Fight, targetId: number): Fight {
  const me = active(f), t = f.fighters.find((x) => x.id === targetId && x.count > 0 && !x.rooted);
  if (!me || !canRoot(f) || !t || t.side === me.side) throw new Error('Its roots can’t do that now.');
  return {
    ...f, fighters: f.fighters.map((x) => (x.id === t.id ? { ...x, rooted: true } : x.id === me.id ? { ...x, used: true } : x)),
    casts: [...f.casts, { spell: 'roots', on: t.id, round: f.round, from: 0, to: 0, at: f.log.length, by: me.id, ...(me.side === 'foe' ? { side: 'foe' as const } : {}) }],
  };
}
/** The Dragonling's fireball (M5) [Sean 12/31: "spit a little fireball at range for free as a spell and also attack"]: at any group on the field, once a round. Nothing else changes it: no luck, no plan, no wall. */
export const FIREBALL = UNITS.dragonling.spits!;
export const canSpit = (f: Fight): boolean => { const me = active(f); return !!me && UNITS[me.unit].trick === 'fireball' && me.spat !== f.round && !me.dizzy && enemiesOf(f, me).length > 0; };
/** Spit it at a group. The Dragonling still has its turn. */
export function spit(f0: Fight, targetId: number): Fight {
  const me = active(f0), t = f0.fighters.find((x) => x.id === targetId && x.count > 0);
  if (!me || !canSpit(f0) || !t || t.side === me.side) throw new Error('It can’t spit a fireball there now.');
  const f = checkOver(apply({ ...f0, fighters: f0.fighters.map((x) => (x.id === me.id ? { ...x, spat: f0.round } : x)) },
    { by: me.id, on: t.id, kind: 'fireball', count: me.count, each: FIREBALL, total: Q.dec(FIREBALL).mul(Q.int(me.count)).toDecimal(1), luck: null, half: false }));
  return f.over ? f : { ...f, queue: f.queue.filter((x) => fighter(f, x).count > 0) };
}
/** Whom a fireball is worth the most on: somebody it knocks out, the most dangerous first. */
function spitTarget(f: Fight, me: Fighter): Fighter {
  const foes = enemiesOf(f, me), hot = Q.dec(FIREBALL).mul(Q.int(me.count)), falls = foes.filter((x) => !hot.lt(healthOf(x).sub(Q.int((x.count - 1) * hpOf(x)))));
  return mostDangerous(falls.length ? falls : foes);
}

/** The group roots do the most to, for a side casting on its own: one that fights up close, could reach somebody next turn, and has nobody beside it yet. */
function rootTarget(f: Fight, side: Side): Fighter | null {
  const them = alive(f).filter((x) => x.side !== side && !x.rooted && !x.dizzy && !UNITS[x.unit].ranged && !enemiesOf(f, x).some((e) => near(e, x)) && enemiesOf(f, x).some((e) => canHit(f, x, e)));
  return them.length ? mostDangerous(them) : null;
}

/**
 * A rival ruler's spell for this turn, or null (M3e). They undo what's been cast on them first, then help their own
 * troops, then go after the student's strongest group: a plain order, so a student can learn to see it coming.
 */
function rivalSpell(f: Fight): Fight | null {
  if (!f.rival || active(f)?.side !== 'foe') return null;
  const can = (id: SpellId) => !castProblem(f, 'foe', id), on = against(f, 'foe'), ours = alive(f).filter((x) => x.side === 'army');
  const lasting = on.findIndex((w) => LASTING.includes(w.spell));
  if (can('unravel')) return castAs(f, 'foe', 'unravel', Math.max(0, lasting));
  if (can('clean-sweep') && lasting >= 0 && !atWork(f).some((w) => w.side === 'foe')) return castAs(f, 'foe', 'clean-sweep');
  if (can('wallflowers') && ours.length) return castAs(f, 'foe', 'wallflowers'); // a wall is in their way (M3g: nobody knows it yet)
  const many = alive(f).filter((x) => x.side === 'foe').reduce((n, x) => n + x.count, 0) >= 6; // Rally is worth it for a crowd; a few soldiers would rather have a Lightning Bolt
  for (const id of LASTING) if (can(id) && (id !== 'rally' || many || !can('lightning'))) return castAs(f, 'foe', id);
  for (const id of ['doom-bolt', 'lightning'] as const) if (can(id) && ours.length) return castAs(f, 'foe', id, mostDangerous(ours).id); // (towers fight on with nobody beside them: until M4b that stopped End Day)
  const steady = ours.filter((x) => !x.dizzy), root = rootTarget(f, 'foe');
  if (can('befuddle') && steady.length) return castAs(f, 'foe', 'befuddle', mostDangerous(steady).id);
  if (can('roots') && root) return castAs(f, 'foe', 'roots', root.id);
  return null;
}

/** A cast's Casting, worked out: "12 − 4 = 8". */
export const castSum = (c: Cast): string => `${c.from} − ${c.from - c.to} = ${c.to}`;
/** A spell at work, named by whose it is or whom it's on: "King Otto's Thornskin", "Befuddle on your Drone Fighters". */
export function workName(f: Fight, w: AtWork): string {
  const s = spell(w.spell)!, who = f.rival ? `${f.rival.name}’s` : 'their';
  if (w.on === null) return `${w.side === 'army' ? 'your' : who} ${s.name}`;
  const t = fighter(f, w.on);
  return `the ${s.name} on ${t.side === 'army' ? 'your' : f.rival ? who : 'the'} ${UNITS[t.unit].plural}`;
}
/** What a cast did, in words, with its math. */
export function castWords(f: Fight, c: Cast): string {
  const s = spell(c.spell)!, t = c.on === null ? null : fighter(f, c.on), side = c.side ?? 'army', hedge = hedgeOf(f, side);
  const them = t ? UNITS[t.unit].plural : '', whose = t?.side === 'army' ? 'your' : 'the', hitters = side === 'foe' ? 'your troops' : f.gate || f.rival ? 'attackers' : 'Monsters';
  const did = c.spell === 'thornskin' ? (hedge ? `With ${hedgeWords(f, side)}: ${hedge} + ${THORNS} = ${Q.dec(hedge).add(Q.dec(THORNS)).toDecimal(1)} back at ${side === 'foe' ? 'your troops' : f.gate ? 'raiders' : 'monsters'} that hit up close.` : `${hitters[0].toUpperCase()}${hitters.slice(1)} that hit up close get ${THORNS} back.`)
    : c.spell === 'rally' ? `${rallySums(f, side).join(', ')} strength each.`
      : c.spell === 'lightning' ? `A bolt drops on ${whose} ${them}.` : c.spell === 'doom-bolt' ? `A gigantic bolt crashes down on ${whose} ${them}.`
        : c.spell === 'roots' ? `One group of ${side === 'foe' ? 'your ' : ''}${them} can’t move on its next turn.`
          : c.rows ? `${c.rows.length === 1 ? 'One section tumbles' : `${c.rows.length} sections tumble`} down: ${wallSum(c)}.`
          : c.ended ? `It ends ${listWords(c.ended.map((w) => workName(f, w)))}.`
            : `One group of ${side === 'foe' ? 'your ' : ''}${them} is dizzy: no hitting back, and it misses its next turn.`;
  if (c.by !== undefined) { const u = UNITS[fighter(f, c.by).unit]; return `${u.icon} The ${u.name}’s roots reach out! ${did}`; }
  return `${side === 'foe' ? `👑 ${f.rival!.name} casts ${s.name}!` : `${s.icon} ${s.name}!`} ${did} ${side === 'foe' ? `${f.rival!.name}’s Casting` : 'Casting'} left: ${castSum(c)}.`;
}
const listWords = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** Each kind of unit's strength under Rally: "🐝 1.5 + 0.5 = 2.0". With a banner, it starts from 1.7. */
export const rallySums = (f: Fight, side: Side = 'army'): string[] => [...new Set(f.fighters.filter((x) => x.side === side && x.count > 0).map((x) => x.unit))]
  .map((u) => { const own = plainEach(f, side, u); return `${UNITS[u].icon} ${own.toDecimal(1)} + ${RALLY} = ${own.add(Q.dec(RALLY)).toDecimal(1)}`; });

/** The army runs from the field (Retreat): survivors go home with the ruler. */
export const retreat = (f: Fight): Fight => ({ ...f, over: 'fled', queue: [] });

/**
 * In Auto-battle, a group doesn't run ahead of slower friends who fight up close (M2y): alone at the front, it gets
 * knocked out before they arrive. It holds until the monsters are close enough for a slower friend to strike.
 */
function holdsBack(f: Fight, me: Fighter): boolean {
  if (me.side !== 'army' || f.round > 4 || UNITS[me.unit].ranged || UNITS[me.unit].trick === 'dash' || enemiesOf(f, me).some((x) => UNITS[x.unit].ranged)) return false; // (waiting for a friend only helps when nobody's shooting, M3e)
  const slow = alive(f).filter((x) => x.side === 'army' && !UNITS[x.unit].ranged && speedOf(x) < speedOf(me));
  return slow.length > 0 && !slow.some((x) => enemiesOf(f, x).some((e) => canHit(f, x, e))) && !enemiesOf(f, me).some((e) => near(e, me));
}

/** Steps from every hex to `to`, round the town's wall (other stacks don't count: they move). */
function stepsTo(f: Fight, to: Hex): Map<number, number> {
  const out = new Map([[key(to), 0]]);
  let edge: Hex[] = [to];
  for (let n = 1; edge.length; n++) {
    const next: Hex[] = [];
    for (const h of edge) for (const x of fieldNeighbors(h)) if (!out.has(key(x)) && !isWall(f, x)) { out.set(key(x), n); next.push(x); }
    edge = next;
  }
  return out;
}

/** The way through the wall nearest an enemy who's still outside, for a defender to stand at: the gate, or a gap (M3g). */
function nearestWayIn(f: Fight, me: Fighter): Hex {
  const ways = [gateOf(f), ...(f.gate?.down ?? []).map((y) => sectionAt(f, y))], out = enemiesOf(f, me).filter((x) => !isInside(f, x));
  if (ways.length < 2 || !out.length) return ways[0];
  const d = (w: Hex) => Math.min(...out.map((x) => distance(x, w)));
  return [...ways].sort((a, b) => d(a) - d(b) || distance(a, me) - distance(b, me) || a.y - b.y)[0];
}

/**
 * A defender behind a wall, in Auto-battle or in a neighbor's town: it gathers round the inside of the gate and strikes whoever comes
 * through, instead of walking out to meet everyone at once. Null: no wall, or it isn't one who fights up close.
 */
function holdGate(f: Fight, me: Fighter): Fight | null {
  if (me.side !== homeSide(f) || !f.gate?.wall || UNITS[me.unit].ranged || UNITS[me.unit].trick === 'dash' || UNITS[me.unit].trick === 'charge') return null; // a Hornet Harrier strikes out and flies back in, and a Masked Marauder needs room to run
  // Nobody sits behind a wall while shooters outside do the better shooting (M3e, M3s): over it, a shot lands at half, and a Conjurer's in full.
  const shots = (side: Side) => alive(f).filter((x) => x.side === side && UNITS[x.unit].ranged).reduce((n, x) => n.add(Q.dec(UNITS[x.unit].strength).mul(Q.int(x.count * (side !== me.side && UNITS[x.unit].trick !== 'magic' ? 1 : 2)))), Q.int(0));
  if (shots(other(me.side)).gt(shots(me.side))) return null;
  const inside = (h: Hex) => isInside(f, h), GATE = nearestWayIn(f, me);
  const inReach = enemiesOf(f, me).map((t) => ({ t, spot: strikeFrom(f, me, t).filter(inside) })).filter((x) => x.spot.length);
  if (inReach.length) {
    const best = inReach.sort((a, b) => healthOf(a.t).cmp(healthOf(b.t)) || a.t.id - b.t.id)[0];
    return attack(f, best.t.id, [...best.spot].sort((a, b) => othersHit(f, me, best.t, b).length - othersHit(f, me, best.t, a).length)[0]);
  }
  if (near(me, GATE)) return next(f);
  const r = reach(f, me), ring = fieldNeighbors(GATE).filter((h) => inside(h) && r.has(key(h))).sort((a, b) => r.get(key(a))! - r.get(key(b))!);
  if (ring.length) return moveTo(f, ring[0]);
  const steps = stepsTo(f, GATE), at = steps.get(key(me)) ?? 99;
  const closer = [...r.keys()].map(hexOfKey).filter((h) => inside(h) && (steps.get(key(h)) ?? 99) < at).sort((a, b) => steps.get(key(a))! - steps.get(key(b))!)[0];
  return closer ? moveTo(f, closer) : next(f);
}

/** Nobody's at the gate: the raiders walk on in. */
function storm(f: Fight, me: Fighter): Fight {
  const steps = stepsTo(f, H(0, GATE.y)), at = steps.get(key(me)) ?? 99;
  const best = [...reach(f, me).keys()].map(hexOfKey).filter((h) => (steps.get(key(h)) ?? 99) < at).sort((a, b) => steps.get(key(a))! - steps.get(key(b))!)[0];
  return best ? moveTo(f, best) : next(f);
}

/**
 * What a stack does on its own (the monsters always; the army in Auto-battle): a shooter shoots the
 * most dangerous enemy; fliers and fast units go for shooters first; others the nearest enemy (a Rhino
 * Beetle: one with another right behind it). If it can't reach anyone, it walks toward its target.
 */
export function aiMove(f: Fight, beat = 0, guard?: Guard): Fight { // beat: tenths for the army's hit, for a made-up student's rhythm (tools/game/balance.ts); guard: the student's block
  const me = active(f);
  if (!me) return f;
  const cast = rivalSpell(f); // a rival ruler's spell comes first, as its own step; then the group has its turn
  if (cast) return cast;
  const held0 = canRoot(f) && !me.dizzy ? rootTarget(f, me.side) : null;
  if (held0) return sendRoots(f, held0.id);
  if (canSpit(f)) return spit(f, spitTarget(f, me).id);
  if (me.dizzy) return next({ ...f, fighters: f.fighters.map((x) => (x.id === me.id ? { ...x, dizzy: false } : x)) }); // befuddled: this is the turn it misses
  const foes = enemiesOf(f, me);
  if (!foes.length) return f.gate && me.side === 'foe' ? storm(f, me) : next(f);
  if (canShoot(f, me)) return attack(f, mostDangerous(foes).id, undefined, beat, guard);
  const held = holdGate(f, me);
  if (held) return held;
  if (holdsBack(f, me)) return waitProblem(f) ? next(f) : wait(f); // (M3r) it goes last, so it may strike once the monsters have walked up
  const fast = !!UNITS[me.unit].flies || speedOf(me) >= 6;
  const shooters = foes.filter((e) => UNITS[e.unit].ranged);
  const pool = fast && shooters.length ? shooters : foes;
  // The army's groups work together (M2y): one a friend has hit this round, if it's in reach, before a fresh one.
  const joined = new Set(me.side === 'army' ? f.log.filter((h) => h.round === f.round && h.by !== null && h.by !== me.id && fighter(f, h.by).side === 'army').map((h) => h.on) : []);
  const inReach = (t: Fighter) => (joined.has(t.id) && canHit(f, me, t) ? 0 : 1);
  const targets = [...pool].sort((a, b) => inReach(a) - inReach(b) || distance(me, a) - distance(me, b) || healthOf(a).cmp(healthOf(b)) || a.id - b.id);
  const more = (t: Fighter) => { const h = canHit(f, me, t) ? strikeSpot(f, me, t) : null; return h ? othersHit(f, me, t, h).length : 0; };
  const most = UNITS[me.unit].trick === 'through' || UNITS[me.unit].trick === 'sweep' ? [...targets].sort((a, b) => more(b) - more(a))[0] : undefined;
  if (most && more(most)) return attack(f, most.id, undefined, beat, guard);
  if (UNITS[me.unit].trick === 'charge') { const run = (t: Fighter) => { const h = canHit(f, me, t) ? strikeSpot(f, me, t) : null; return h ? runTo(f, me, h) : -1; }, far2 = [...targets].sort((a, b) => run(b) - run(a))[0]; if (run(far2) >= 0) return attack(f, far2.id, undefined, beat, guard); }
  for (const t of targets) if (canHit(f, me, t)) return attack(f, t.id, undefined, beat, guard);
  // Nobody in reach. With shooters behind them and none against them, the army's other groups let the monsters come (M3r).
  if (me.side === 'army' && f.round <= 6 && !f.gate && !shooters.length && alive(f).some((x) => x.side === 'army' && UNITS[x.unit].ranged)) return waitProblem(f) ? next(f) : wait(f);
  // Otherwise: walk as close as it can to the nearest.
  const t = targets[0], r = reach(f, me), steps = f.gate?.wall && !UNITS[me.unit].flies ? stepsTo(f, t) : null; // with a wall, the way there goes through the gate
  const far = (h: Hex) => (steps ? steps.get(key(h)) ?? 99 : distance(h, t));
  let best: Hex | null = null;
  for (const k of r.keys()) { const h = hexOfKey(k); if (!best || far(h) < far(best)) best = h; }
  return best && far(best) < far(me) ? moveTo(f, best) : next(f);
}

/** The hit an enemy's turn is about to land on one of the student's groups, up close or from far off: what they could block. Null when its turn is anything else. */
export function comingAt(f: Fight): Hit | null {
  if (active(f)?.side !== 'foe') return null;
  const id = active(f)!.id, hit = aiMove(f).log.slice(f.log.length).find((x) => x.by === id && (x.kind === 'melee' || x.kind === 'shot'));
  return hit && fighter(f, hit.on).side === 'army' ? hit : null;
}

/** Nothing landed on anyone on the student's side. */
export const unhurt = (f: Fight): boolean => f.log.length > 0 && f.log.every((x) => fighter(f, x.on).side === 'foe');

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
export function hitWords(f: Fight, h: Hit, brief = false): string { // brief: only what it came to, for the line under the field
  const t = fighter(f, h.on), tu = UNITS[t.unit];
  const by = h.by === null ? null : fighter(f, h.by), bu = by ? UNITS[by.unit] : null;
  const who = h.kind === 'fireball' ? `🔥 ${bu!.name}’s fireball` : h.kind === 'ruler' ? `👑 ${f.ruler?.label ?? 'The ruler'}` : h.kind === 'tower' ? `🏹 ${h.count} ${h.count === 1 ? 'tower' : 'towers'}` : h.kind === 'thorns' ? '🌿 Thorns hit back' : h.kind === 'bolt' ? `${spell(h.spell ?? 'lightning')!.icon} ${spell(h.spell ?? 'lightning')!.name}` : h.kind === 'charm' ? `${f.gate!.charm!.icon} ${f.gate!.charm!.name}` : `${bu!.icon} ${h.count} ${h.count === 1 ? bu!.name : bu!.plural}${h.kind === 'back' ? ' strike back' : h.kind === 'shot' ? ' shoot' : h.kind === 'through' ? ', right on through' : h.kind === 'sweep' ? ', all around' : ''}`;
  const sum = h.by === null && h.kind !== 'tower' ? `${who}: ${h.kind === 'ruler' && f.ruler?.sum ? f.ruler.sum : h.total}` : `${who}: ${h.count} × ${h.each} = ${h.total}`;
  const times = timesOf(h), words = h.beat && !h.block && !h.counter && !h.luck && !h.skill && !h.cover && !h.weeds && !h.charge && !h.step ? (h.answer ? 'Right back, on the beat' : h.beat > 2 ? 'A whole combo' : h.beat > 1 ? 'On the beat' : h.beat > 0 ? 'Right notes' : 'A wrong note') : !h.luck && !h.beat && !h.step && !h.block && !h.counter && h.skill && !h.cover && !h.weeds && !h.charge ? (h.skill > 0 ? 'Well led' : 'Blocked') : (changeWords(h).replace(/^\S+ /, '').replace('They fight in step: a tenth harder', 'In step')); // a word is enough here: the big display says it in full
  const luck = h.luck || h.skill || h.cover || h.weeds || h.charge || h.beat || h.step || h.block || h.counter ? ` ${words}${/!$/.test(words) ? '' : words.includes('=') ? '.' : ':'} ${h.total} × ${times.toDecimal(1)} = ${Q.dec(h.total).mul(times).toDecimal(1)}.` : '';
  const half = h.half ? ` Up close, a shooter strikes at half: ${h.dmg}.` : h.over ? ` Over the wall, a shot hits at half: ${h.dmg}.` : h.far ? ` From more than ${BOW_REACH} hexes away, a little bow hits at half: ${h.dmg}.` : '';
  const ko = h.ko ? ` ${h.ko} ${h.ko === 1 ? tu.name : tu.plural} knocked out${h.left ? `, ${h.left} left` : ': the stack is gone'}.` : ` No ${tu.plural} knocked out.`;
  return brief ? `${who}: ${h.dmg}.${ko}` : `${sum}.${luck}${half}${ko}`;
}

/** The army's losses: per slot, how many were knocked out (they go home). `home`: a slot of the town's garrison (M2z). */
export const armyLosses = (f: Fight): { slot: number; unit: UnitId; lost: number; left: number; home: boolean }[] =>
  f.fighters.filter((x) => x.side === 'army').map((x) => ({ slot: x.slot, unit: x.unit, lost: x.start - x.count, left: x.count, home: !!x.home }));

/** How many monsters are left on their side. */
/** The other side's troops still standing, by kind (M3s). */
export const foeTroops = (f: Fight): Army => alive(f).filter((x) => x.side === 'foe').reduce((a, x) => joined(a, { [x.unit]: x.count }), {} as Army);
export const foesLeft = (f: Fight): number => alive(f).filter((x) => x.side === 'foe').reduce((n, x) => n + x.count, 0);

export { key as fieldKey, hexOfKey as fieldHex };
