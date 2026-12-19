/**
 * Verde · magic actions (M1p) [Sean 12/18, 9:32 PM; answers 9:41 PM]: the power split, research
 * choices, starting a cast, ending a spell, and combat spells before a fight. The night's magic is
 * in realm.ts (magicNight); the spells themselves in spells.ts. Pure rules, no screen code.
 *
 * - The power split [Sean: "Fraction power split"]: the bar is cut into 2, 3, 4, 6 or 12 equal
 *   pieces, each piece Mana, Lore or Casting. Re-cutting keeps each share when it can be cut the new
 *   way (1/3 is 2/6) and says why when it can't (1/3 can't be cut into fourths). Not scored.
 * - Research: one of 3 spells offered, cheapest tier first (Master of Magic).
 * - Casting [Sean: "In casting"]: Cornelius's channeling problem first; right (or after 💡) gives a
 *   day's Casting as a head start. Mana is paid when the charge starts. One spell charges at a time.
 * - Combat spells: cast just before Rusty scouts, paid in mana. Thornskin and Rally add strength for
 *   that fight; Lightning Bolt and Befuddle send monsters off for good.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { UNITS, armySize, countsOf, slotFor, takeFrom, withoutSummons, type Army, type Monster } from './army';
import { PIECES, SPELLS, spell, type Spell, type SpellId } from './spells';
import { newMagic, powerDay, type MagicState, type Realm } from './realm';
import type { RulerChoice } from './data';

export const magicOf = (r: Realm): MagicState => r.magic ?? newMagic();

/* ---------------------------------------------------------------- the power split */

export type Share = 'mana' | 'lore' | 'cast';
export const SHARE_NAME: Record<Share, string> = { mana: 'Mana', lore: 'Lore', cast: 'Casting' };
export const SHARE_ICON: Record<Share, string> = { mana: '🔮', lore: '🌳', cast: '✨' };

/** Greatest common divisor, for writing a share in simplest form. */
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** A share as a fraction in simplest form: 2 of 6 pieces is 1/3. */
export const simplest = (k: number, n: number): [number, number] => { const g = gcd(k, n) || 1; return [k / g, n / g]; };

/**
 * Cut the bar into `n` pieces, keeping each share if it can be cut that way. Returns the new split,
 * or why not: "1/3 can't be cut into fourths."
 */
export function recut(m: MagicState, n: number): { split: MagicState['split'] } | { problem: string } {
  if (!(PIECES as readonly number[]).includes(n)) return { problem: 'The bar can be cut into 2, 3, 4, 6 or 12 pieces.' };
  const { n: was, mana, lore, cast } = m.split;
  for (const [k, name] of [[mana, 'Mana'], [lore, 'Lore'], [cast, 'Casting']] as const) {
    if ((k * n) % was !== 0) {
      const [a, b] = simplest(k, was);
      return { problem: `${name}’s ${a}/${b} can’t be cut into ${PIECE_WORD[n]}. Try ${PIECES.filter((p) => (k * p) % was === 0 && (mana * p) % was === 0 && (lore * p) % was === 0 && (cast * p) % was === 0).map((p) => PIECE_WORD[p]).join(' or ') || 'another size'}.` };
    }
  }
  return { split: { n, mana: (mana * n) / was, lore: (lore * n) / was, cast: (cast * n) / was } };
}
export const PIECE_WORD: Record<number, string> = { 2: 'halves', 3: 'thirds', 4: 'fourths', 6: 'sixths', 12: 'twelfths' };

/** Give one piece of the bar to a different share (the student taps a piece). `from` loses one, `to` gains one. */
export function movePiece(r: Realm, from: Share, to: Share): Realm {
  const m = magicOf(r);
  if (from === to || m.split[from] < 1) return r;
  return { ...r, magic: { ...m, split: { ...m.split, [from]: m.split[from] - 1, [to]: m.split[to] + 1 } } };
}

export function setPieces(r: Realm, n: number): { realm: Realm } | { problem: string } {
  const x = recut(magicOf(r), n);
  return 'problem' in x ? x : { realm: { ...r, magic: { ...magicOf(r), split: x.split } } };
}

/* ---------------------------------------------------------------- research */

/** The spells offered to research: up to 3 not yet known, cheapest tier first, in an order set by the seed. */
export function researchOffers(r: Realm): Spell[] {
  const m = magicOf(r), g = rng((r.seed ^ 0x10e7) >>> 0 || 1);
  const order = SPELLS.map((s) => ({ s, k: g.next() })).sort((a, b) => a.s.tier - b.s.tier || a.k - b.k).map((x) => x.s);
  return order.filter((s) => !m.known.includes(s.id)).slice(0, 3);
}

export function chooseResearch(r: Realm, id: SpellId): Realm {
  if (!researchOffers(r).some((s) => s.id === id)) throw new Error('That spell isn’t on offer.');
  return { ...r, magic: { ...magicOf(r), research: id } };
}

/** The spell whose reveal has been seen: it's no longer fresh. */
export const seenReveal = (r: Realm, id: SpellId): Realm => ({ ...r, magic: { ...magicOf(r), fresh: magicOf(r).fresh.filter((x) => x !== id) } });
export const seenCutscene = (r: Realm): Realm => ({ ...r, magic: { ...magicOf(r), cutscene: null } });

/* ---------------------------------------------------------------- casting */

/** Why this spell can't start charging now, or null. `town`: the town a town enchantment goes on. */
export function castProblem(r: Realm, id: SpellId, town: number): string | null {
  const m = magicOf(r), s = spell(id);
  if (!s || !m.known.includes(id)) return 'That spell isn’t in your spellbook yet.';
  if (s.kind === 'combat') return 'Combat spells are cast just before a fight.';
  if (!r.towns.length) return 'Plant a town first.';
  if (m.charging) return `${spell(m.charging.spell)!.name} is charging. One spell charges at a time.`;
  if (s.kind === 'town' && r.towns[town]?.enchants?.includes(id)) return `${r.towns[town].name} already has ${s.name}.`;
  if (s.kind === 'global' && m.globals.includes(id)) return `${s.name} already covers the world.`;
  if (s.kind === 'summon' && s.unit && slotFor(r.army, s.unit) < 0 && slotFor(r.towns[town]?.garrison ?? [], s.unit) < 0)
    return `Your army and ${r.towns[town]?.name ?? 'the town'}’s garrison have no slot for ${UNITS[s.unit].plural}. Free a slot first.`;
  if (m.mana < s.mana) return `Not enough mana: ${s.name} needs ${s.mana}, and you have ${m.mana}.`;
  return null;
}

/** Start charging a spell: the mana is paid now. Right channeling (or after 💡) gives a day's Casting as a head start. */
export function startCast(r: Realm, ruler: RulerChoice, id: SpellId, town: number, quick: boolean): Realm {
  const problem = castProblem(r, id, town);
  if (problem) throw new Error(problem);
  const m = magicOf(r), s = spell(id)!, head = quick ? powerDay(r, ruler).cast : 0;
  return { ...r, magic: { ...m, mana: m.mana - s.mana, charging: { spell: id, town, need: s.charge!, done: Math.min(head, s.charge!), was: 0, quick } } };
}

/** Days a charge will take at today's Casting, or null if there's no Casting. */
export function chargeDays(r: Realm, ruler: RulerChoice, left: number): number | null {
  const per = powerDay(r, ruler).cast;
  return left <= 0 ? 1 : per > 0 ? Math.ceil(left / per) : null;
}

/** End a town or global enchantment, or send summoned units home: no refund, and no more upkeep. */
export function endSpell(r: Realm, id: SpellId, town = 0): Realm {
  const s = spell(id), m = magicOf(r);
  if (!s) return r;
  if (s.kind === 'town') return { ...r, towns: r.towns.map((t, i) => (i === town ? { ...t, enchants: (t.enchants ?? []).filter((x) => x !== id) } : t)) };
  if (s.kind === 'global') return { ...r, magic: { ...m, globals: m.globals.filter((x) => x !== id) } };
  if (s.kind === 'summon' && s.unit) {
    // Every unit of that summon goes home, from the army and every garrison.
    const gone = (sl: Realm["army"]) => takeFrom(sl, s.unit!, countsOf(sl)[s.unit!] ?? 0);
    return { ...r, army: gone(r.army), towns: r.towns.map((t) => ({ ...t, garrison: gone(t.garrison) })) };
  }
  return r;
}

/* ---------------------------------------------------------------- combat spells */

/** The ruler's army as counts, with the items the ruler carries (the Starsteel Blade). */
export function rulerArmy(r: Realm): Army {
  const a = countsOf(r.army);
  for (const it of r.items ?? []) a[it] = (a[it] ?? 0) + 1;
  return a;
}
/** The army that fights: the ruler's army and items; summoned units sleep when the magic is asleep. */
export const fightingArmy = (r: Realm): Army => (r.magic?.asleep ? withoutSummons(rulerArmy(r)) : rulerArmy(r));

export function combatProblem(r: Realm, id: SpellId, m: Monster): string | null {
  const s = spell(id), mg = magicOf(r);
  if (!s || s.kind !== 'combat' || !mg.known.includes(id)) return 'That isn’t a combat spell in your spellbook.';
  if (mg.mana < s.mana) return `Not enough mana: ${s.name} needs ${s.mana}, and you have ${mg.mana}.`;
  if (id === 'lightning' && m.count < 2) return 'Only one is left: Lightning Bolt needs a bigger stack.';
  if (id === 'befuddle' && m.count < 4) return 'Befuddle needs a stack of 4 or more: a quarter of 3 rounds down to none.';
  if (id === 'rally' && !armySize(fightingArmy(r))) return 'Rally needs an army to rally.';
  return null;
}

export interface CombatCast { realm: Realm; monster: Monster; bonus: Q; label: string; line: string }

/**
 * Cast a combat spell just before Rusty scouts. Thornskin: +2.0 strength. Rally: +0.5 for each unit
 * that fights. Lightning Bolt: 1 monster runs off. Befuddle: a quarter of the stack (rounded down)
 * wanders off. Monsters sent off stay gone; strength bonuses last this one fight. Exact.
 */
export function castCombat(r: Realm, id: SpellId, m: Monster): CombatCast {
  const problem = combatProblem(r, id, m);
  if (problem) throw new Error(problem);
  const s = spell(id)!, mg = magicOf(r);
  let monster = m, bonus = Q.int(0), line = '';
  const u = UNITS[m.unit];
  if (id === 'thornskin') { bonus = Q.dec('2.0'); line = `${s.icon} Thornskin: your army fights with 2.0 more strength.`; }
  if (id === 'rally') {
    const n = armySize(fightingArmy(r));
    bonus = Q.dec('0.5').mul(Q.int(n));
    line = `${s.icon} Rally: ${n} units × 0.5 = ${bonus.toDecimal(1)} more strength.`;
  }
  if (id === 'lightning') { monster = { ...m, count: m.count - 1 }; line = `${s.icon} Lightning Bolt: 1 ${u.name} ran off. ${monster.count} ${monster.count === 1 ? u.name : u.plural} are left.`; }
  if (id === 'befuddle') {
    const off = Math.floor(m.count / 4);
    monster = { ...m, count: m.count - off };
    line = `${s.icon} Befuddle: a quarter of ${m.count} is ${Q.of(m.count, 4).toDecimal()}, so ${off} ${off === 1 ? u.name : u.plural} wandered off. ${monster.count} are left.`;
  }
  const monsters = r.monsters.map((x) => (x.id === m.id ? { ...monster, scouted: undefined } : x));
  return { realm: { ...r, monsters, magic: { ...mg, mana: mg.mana - s.mana } }, monster, bonus, label: `${s.icon} ${s.name}`, line };
}

/** The combat spells this realm knows and could cast now against a stack. */
export const combatChoices = (r: Realm, m: Monster): { s: Spell; problem: string | null }[] =>
  SPELLS.filter((s) => s.kind === 'combat' && magicOf(r).known.includes(s.id)).map((s) => ({ s, problem: combatProblem(r, s.id, m) }));
