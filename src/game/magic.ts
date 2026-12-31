/**
 * Verde · magic actions (M1p) [Sean 12/18, 9:32 PM; answers 9:41 PM]: the power split, research
 * choices, starting a cast, ending a spell, and what the ruler can cast in a battle. The night's magic is
 * in realm.ts (magicNight); the spells themselves in spells.ts. Pure rules, no screen code.
 *
 * - The power split [Sean: "Fraction power split"]: the bar is cut into 2, 4, 5, 10 or 20 equal
 *   pieces, each piece Mana, Lore or Casting. Re-cutting keeps each share when it can be cut the new
 *   way (1/5 is 2/10) and says why when it can't (1/5 can't be cut into fourths). Not scored.
 * - The batteries (M5) [Sean 12/30, 10:28 PM: "a charged mana battery that you can tweak… it would be in decimal numbers while the
 *   main power share is in fractions, so if you maxed out your lore by clicking its battery to 1.00/1.00, it would automatically set
 *   the others to 0.00. Likewise, going to 0 Lore would evenly distribute what was being sent to that battery to the others"]: `pour`.
 * - Research: one of 3 spells offered, cheapest tier first (Master of Magic). Bigger spells wait for a bigger realm (M3w).
 * - Casting [Sean: "In casting"]: Cornelius's channeling problem first; right (or after 💡) starts the
 *   charge a third of the way. Mana is paid when the charge starts. One spell charges at a time.
 * - Combat spells: cast in the battle itself since M2t [Sean 12/22], one a round, up to the realm's Casting
 *   in all (fight.ts). Rusty's strengths never count them: a spell is how a player tilts the odds.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { UNITS, countsOf, slotFor, takeFrom, withoutSummons, type Army } from './army';
import { PIECES, SPELLS, headStart, spell, type Spell, type SpellId } from './spells';
import { CIRCLES, circles, circlesUsed, globalOn, magicView, newMagic, powerDay, rulerTown, type MagicState, type Realm } from './realm';
import { hallLevel } from './halls';
import type { RulerChoice } from './data';
import type { FightMagic } from './fight';
import { isOpen } from './opens';
import { battleGear, kitOf } from './gear';
import { branchProblem } from './across';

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
  if (!(PIECES as readonly number[]).includes(n)) return { problem: 'The bar can be cut into 2, 4, 5, 10 or 20 pieces.' };
  const { n: was, mana, lore, cast } = m.split;
  for (const [k, name] of [[mana, 'Mana'], [lore, 'Lore'], [cast, 'Casting']] as const) {
    if ((k * n) % was !== 0) {
      const [a, b] = simplest(k, was);
      return { problem: `${name}’s ${a}/${b} can’t be cut into ${PIECE_WORD[n]}. Try ${PIECES.filter((p) => (k * p) % was === 0 && (mana * p) % was === 0 && (lore * p) % was === 0 && (cast * p) % was === 0).map((p) => PIECE_WORD[p]).join(' or ') || 'another size'}.` };
    }
  }
  return { split: { n, mana: (mana * n) / was, lore: (lore * n) / was, cast: (cast * n) / was } };
}
export const PIECE_WORD: Record<number, string> = { 2: 'halves', 4: 'fourths', 5: 'fifths', 10: 'tenths', 20: 'twentieths' };

/** A share as a decimal in hundredths, as its battery shows it: 7 of 20 pieces is 0.35, and the whole bar is 1.00. */
export const asDecimal = (k: number, n: number): string => { const h = (k * 100) / n; return `${Math.floor(h / 100)}.${String(h % 100).padStart(2, '0')}`; };
/**
 * Fill one share's battery to `k` pieces. What it gains comes from the other two, half from each, and what it gives up goes to them the same way.
 * An odd piece comes from the fuller one, or goes to the emptier; when one runs out, the other gives the rest.
 */
export function pour(split: MagicState['split'], share: Share, k: number): MagicState['split'] {
  const to = Math.max(0, Math.min(split.n, Math.round(k))), [a, b] = (['mana', 'lore', 'cast'] as Share[]).filter((s) => s !== share), change = to - split[share], half = Math.floor(Math.abs(change) / 2), odd = Math.abs(change) % 2;
  const x = split[a], y = split[b];
  if (change <= 0) { const more = odd && x <= y ? 1 : 0; return { ...split, [share]: to, [a]: x + half + more, [b]: y + half + odd - more }; }
  let fromA = half + (odd && x >= y ? 1 : 0), fromB = change - fromA;
  if (fromA > x) { fromB += fromA - x; fromA = x; }
  if (fromB > y) { fromA += fromB - y; fromB = y; }
  return { ...split, [share]: to, [a]: x - fromA, [b]: y - fromB };
}
export const setSplit = (r: Realm, split: MagicState['split']): Realm => ({ ...r, magic: { ...magicOf(r), split } });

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

/** Bigger spells wait for a bigger realm (M3w): tier 2 for a Town Hall at level 2, tier 3 for a Wizard's Tower. */
export const tierOpen = (r: Realm): 1 | 2 | 3 => (r.towns.some((t) => t.built.includes('tower')) ? 3 : r.towns.some((t) => hallLevel(t) >= 2) ? 2 : 1);
/** What the bigger spells are waiting for, or '' when they can grow, or are all known. */
export const tierWait = (r: Realm): string => { const open = tierOpen(r); return open === 3 || !SPELLS.some((s) => s.tier > open && !magicOf(r).known.includes(s.id)) ? '' : open === 1 ? 'a level 2 Town Hall' : 'a Wizard’s Tower'; };
/** The spells offered to research: up to 3 not yet known, cheapest tier first, in an order set by the seed. */
export function researchOffers(r: Realm): Spell[] {
  const m = magicOf(r), g = rng((r.seed ^ 0x10e7) >>> 0 || 1);
  if (!m.known.length) return [spell('homeward')!]; // the way home comes first: alone in a new Tree, and at the front in one that has grown others (M4d)
  const order = SPELLS.map((s) => ({ s, k: s.id === 'homeward' ? -1 : g.next() })).sort((a, b) => a.s.tier - b.s.tier || a.k - b.k).map((x) => x.s);
  return order.filter((s) => s.tier <= tierOpen(r) && !m.known.includes(s.id) && (!s.opens || isOpen(r, s.opens)) && (!s.twin || m.known.includes(s.twin))).filter((s, i, all) => i < 2 || s === (all.slice(2).find((x) => x.tier === tierOpen(r)) ?? all[2])); // nobody else casts spells before the war opens, so there's nothing to dispel (M3e)
}

export function chooseResearch(r: Realm, id: SpellId): Realm {
  if (!researchOffers(r).some((s) => s.id === id)) throw new Error('That spell isn’t on offer.');
  return { ...r, magic: { ...magicOf(r), research: id, lore: magicOf(r).research === id ? magicOf(r).lore : 0 } }; // every spell starts at 0, even after a change of mind (M4e)
}

/** How many spells the Lore Tree has grown when it reaches each age: a sapling, a young tree, a tall one and a great one (M3j) [Sean's four paintings, 12/24]. */
export const TREE_AGES = [0, 2, 6, 12] as const;
/** The tree's age, 1 to 4, for a number of spells learned. It never gets younger, because a spell is never forgotten. */
export const treeAge = (spells: number): 1 | 2 | 3 | 4 => TREE_AGES.filter((n) => spells >= n).length as 1 | 2 | 3 | 4;

/** The spell whose reveal has been seen: it's no longer fresh. */
export const seenReveal = (r: Realm, id: SpellId): Realm => ({ ...r, magic: { ...magicOf(r), fresh: magicOf(r).fresh.filter((x) => x !== id) } });
export const seenCutscene = (r: Realm): Realm => ({ ...r, magic: { ...magicOf(r), cutscene: null } });

/* ---------------------------------------------------------------- casting */

/** Why this spell can't start charging now, or null. `town`: the town a town enchantment goes on. */
export function castProblem(r: Realm, id: SpellId, town: number): string | null {
  const m = magicOf(r), s = spell(id);
  if (!s || !m.known.includes(id)) return 'That spell isn’t in your spellbook yet.';
  if (s.kind === 'combat') return 'Combat spells are cast in a battle.';
  if (id === 'homeward') return homeProblem(r);
  if (id === 'spellbreaker') return 'Choose a rival’s spell to break.'; // across.ts
  if (s.kind === 'hex') return 'Choose a rival’s town for it.'; // across.ts hexProblem
  if (!r.towns.length) return 'Plant a town first.';
  if (m.charging) return `${spell(m.charging.spell)!.name} is charging. One spell charges at a time.`;
  if (s.kind === 'town' && r.towns[town]?.enchants?.includes(id)) return `${r.towns[town].name} already has ${s.name}.`;
  if (s.kind === 'global' && m.globals.includes(id)) return `${s.name} already covers the world.`;
  if (id === 'olive-branch') { const no = branchProblem(r); if (no) return no; }
  if (s.kind === 'summon' && circlesUsed(r) >= circles(r)) return `Every summoning circle is full (${circlesUsed(r)} of ${circles(r)}). Each town has ${CIRCLES} for every level of its Town Hall.`;
  if (s.kind === 'town' && (r.towns[town]?.enchants?.length ?? 0) >= hallLevel(r.towns[town])) return `${r.towns[town].name} holds as many enchantments as its Town Hall has levels: ${hallLevel(r.towns[town])}.`;
  if (s.kind === 'summon' && s.unit && slotFor(r.army, s.unit) < 0 && slotFor(r.towns[town]?.garrison ?? [], s.unit) < 0)
    return `Your army and ${r.towns[town]?.name ?? 'the town'}’s garrison have no slot for ${UNITS[s.unit].plural}. Free a slot first.`;
  if (m.mana < s.mana) return `Not enough mana: ${s.name} needs ${s.mana}, and you have ${m.mana}.`;
  return null;
}

/** Why the way home won't open now, or null (M4d). It always leads to the first town, the one nobody marches on, so there's always a home to go to. */
export function homeProblem(r: Realm): string | null {
  const m = magicOf(r), s = spell('homeward')!, t = r.towns[0];
  if (!m.known.includes('homeward')) return 'That spell isn’t in your spellbook yet.';
  if (!t || !r.hero) return 'Plant a town first.';
  if (r.hero.x === t.x && r.hero.y === t.y) return `Your ruler is already in ${t.name}.`;
  return m.mana < s.mana ? `Not enough mana: ${s.name} needs ${s.mana}, and you have ${m.mana}.` : null;
}
/** Home at once: the ruler, the army and what they carry. It takes mana and no moves, and it calls off a long walk. */
export function goHome(r: Realm): { realm: Realm; line: string } {
  const problem = homeProblem(r);
  if (problem) throw new Error(problem);
  const m = magicOf(r), s = spell('homeward')!, t = r.towns[0], { goal: _off, ...rest } = r;
  return { realm: { ...rest, hero: { x: t.x, y: t.y }, magic: { ...m, mana: m.mana - s.mana } }, line: `🏡 The vine set your ruler down in ${t.name}. 🔮 ${m.mana} − ${s.mana} = ${m.mana - s.mana} mana.` };
}

/**
 * Moonlit Roads (M5): the ruler steps from one of the realm's towns to another in a blink, army and all, for no mana and no moves. Why not, or null when there's
 * nothing to say (the spell isn't cast, so nobody has asked).
 */
export function gateProblem(r: Realm, to: number): string | null | undefined {
  const here = rulerTown(r), t = r.towns[to];
  if (!globalOn(magicView(r), 'moonlit-roads') || !t || here === to) return undefined;
  return here < 0 ? 'Walk your ruler into any of your towns, and a moonlit road leads here in a blink.' : null;
}
export function stepThrough(r: Realm, to: number): { realm: Realm; line: string } {
  const problem = gateProblem(r, to), t = r.towns[to];
  if (problem !== null) throw new Error(problem ?? 'No road leads there.');
  const { goal: _off, ...rest } = r;
  return { realm: { ...rest, hero: { x: t.x, y: t.y } }, line: `🌙 A silver road ran from ${r.towns[rulerTown(r)].name} to ${t.name}, and your ruler stepped across.` };
}

/** Start charging a spell: the mana is paid now. Right channeling (or after 💡) starts it a third of the way. */
export function startCast(r: Realm, ruler: RulerChoice, id: SpellId, town: number, quick: boolean): Realm {
  const problem = castProblem(r, id, town);
  if (problem) throw new Error(problem);
  const m = magicOf(r), s = spell(id)!, head = quick ? headStart(s) : 0;
  return { ...r, magic: { ...m, mana: m.mana - s.mana, charging: { spell: id, town, need: s.charge!, done: Math.min(head, s.charge!), was: 0, quick } } };
}

/** Days a charge will take at today's Casting, or null if there's no Casting. */
export function chargeDays(r: Realm, ruler: RulerChoice, left: number): number | null {
  const per = powerDay(r, ruler).charge;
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

/** The ruler's army as counts, with what the ruler carries that hits by itself (the Starsteel Blade, a club: gear.ts). */
export function rulerArmy(r: Realm): Army {
  const a = countsOf(r.army);
  for (const it of battleGear(kitOf(r)).strikes) a[it] = (a[it] ?? 0) + 1;
  return a;
}
/** The army that fights: the ruler's army and items; summoned units sleep when the magic is asleep. */
export const fightingArmy = (r: Realm): Army => (r.magic?.asleep ? withoutSummons(rulerArmy(r)) : rulerArmy(r));

/** The Casting a battle's spells can use in all: the realm's share, and what a wand or a staff adds (M3o). */
export const battleCasting = (r: Realm, ruler: RulerChoice): number => powerDay(r, ruler).cast + battleGear(kitOf(r)).casting;
/**
 * What the ruler can cast in a battle [Sean 12/22]: the spellbook's combat spells, the realm's Casting (its
 * share of a day's Power: the most mana a battle's spells can cost in all) and the mana in the stores. Null
 * with no combat spell. The casting itself is in fight.ts, and afterFight (battle.ts) takes the mana.
 */
export function fightMagic(r: Realm, ruler: RulerChoice): FightMagic | null {
  const m = magicOf(r), known = SPELLS.filter((s) => s.kind === 'combat' && m.known.includes(s.id)).map((s) => s.id);
  return known.length ? { known, casting: battleCasting(r, ruler), mana: m.mana } : null;
}
