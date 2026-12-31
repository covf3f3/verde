/**
 * Verde · magic across the realms (M3f): the enchantments a neighbor casts, breaking them, and the Olive Branch.
 * Rules only. What each ruler casts is a row in their `ways` (rivals.ts); the student's own spells are in spells.ts.
 *
 * [Sean 12/23, 9:23 PM] "They will also cast their own town/global enchantment spells… a dispel for town/global
 * enchantments. This last one requires math to dislodge an opposing enchantment. Fail the problem and the enchantment
 * stays. I'm okay with a math gate here since failing to get rid of a rival's enchantment doesn't keep students from
 * playing and even trying to do so is an opt-in in the first place." THIS IS THE GAME'S ONE MATH GATE. It changes
 * nothing anywhere else: math never locks a student out (CLAUDE.md). Two tries, 💡 and winning it back all count.
 * Claude's call: a miss costs no mana, and a new problem comes the next day.
 *
 * Three kinds, and one rule about when, the same one that sends an army (war.ts `wary`):
 * - sky: over the whole world, cast by a neighbor with no treaty, no truce and little trust (or at war);
 * - hex: on the student's town nearest to theirs, in a war;
 * - charm: on their own town nearest to the student, whatever the student does. It helps hold the gate in a siege.
 * Peace, or enough trust, ends the first two at once, so there's always a way out that isn't the math.
 *
 * The student's own hexes (M3g) [Sean 12/24, 6:55 AM: "Players should have access to similar hexes as the rivals. I am
 * thinking of inverse versions of the current good city enchantments that can be used on rivals' cities (obviously counts
 * the same for diplomacy as attacking that rival directly)"]: five, each a town enchantment turned inside out (spells.ts
 * `twin`). Starting one is an attack: war, trust at 0, and a broken promise to mend (war.ts declareWar). It charges and
 * costs upkeep like its twin, and lasts until peace, until the student ends it, or until the town changes hands. What
 * each does: growing.ts (no new soldiers, no new citizens), war.ts (the wall, a hungry guard) and realm.ts (the magpies).
 *
 * The Olive Branch [Sean 12/23, 9:15 PM: a broken promise needs "substantial gifts/outreach/magic that affects
 * diplomacy"]: once a week, it adds trust, or mends hurt feelings first.
 */
import { Q } from '../math/rational';
import type { RulerChoice } from './data';
import { awayFrom, distance, idx, type Hex } from './island';
import { ageOf, isOpen, OPENINGS } from './opens';
import { rulerMoves, exploredSet, firstUnit, goodsSums, islandOf, powerDay, isHarvestDay, magicView, newMagic, storesText, workSum, type Realm, type Town } from './realm';
import { MIST, RIVALS, TOLL, TRUST_MOST, WINTER, atPeace, change, citizensOf, inTruce, letGo, metRivals, rival, rivalTownAt, type Charm, type CharmKind, type Lasting, type Rival, type RivalId } from './rivals';
import { SPELLS, WEEDS, MAGPIES, headStart, spell, type SpellId } from './spells';
import { atGate } from './raids';
import { GRUDGE, atWar, builtWall, declareWar, promise, theirPeople, wary } from './war';
import { UNITS } from './army';
import { SHOOTERS, WALLS } from './halls';
import { num } from './sums';

export const BREAKER: SpellId = 'spellbreaker';
/** Days before a neighbor can cast the same kind of spell again, once it's broken. */
export const RECAST = 21;
/** Days after this magic opens before each kind can come: one new thing at a time. */
export const FIRST: Record<CharmKind, number> = { sky: 2, charm: 5, hex: 6 };
/** Days of a war before a hex. */
export const HEX_AFTER = 3;

/* ---------------------------------------------------------------- what's out there */

/** One of their spells: over the world, on a town of the student's, or on a town of theirs (`k`: which). */
export type Target = { kind: 'sky'; id: RivalId } | { kind: 'hex'; id: RivalId; town: number } | { kind: 'charm'; id: RivalId; k: number };

/** Their spells working against the student today. */
export const onYou = (r: Realm): Target[] => [
  ...(r.rivals ?? []).filter((v) => v.sky).map((v): Target => ({ kind: 'sky', id: v.id })),
  ...r.towns.flatMap((t, town): Target[] => (t.hex ? [{ kind: 'hex', id: t.hex.by, town }] : [])),
];
/** Every spell of theirs the student knows about: the ones on their own towns, once the town has been seen. */
export function theirSpells(r: Realm): Target[] {
  const seen = exploredSet(r);
  return [...onYou(r), ...metRivals(r).flatMap((v) => v.towns.flatMap((t, k): Target[] => (t.charm && seen.has(idx(t)) ? [{ kind: 'charm', id: v.id, k }] : [])))];
}
export const same = (a: Target, b: Target): boolean => JSON.stringify(a) === JSON.stringify(b);
const lasting = (r: Realm, t: Target): Lasting | undefined => (t.kind === 'sky' ? rival(r, t.id).sky : t.kind === 'hex' ? r.towns[t.town]?.hex : rival(r, t.id).towns[t.k]?.charm);
/** What it is, and where: "Sleepy Moss on Fern Gap". */
export const info = (t: Target): Charm => RIVALS[t.id].ways.casts[t.kind];
export const whereIs = (r: Realm, t: Target): string => (t.kind === 'sky' ? 'over the whole world' : `on ${t.kind === 'hex' ? r.towns[t.town].name : rival(r, t.id).towns[t.k].name}`);
/** The charm on this town of theirs, if there is one. */
export const charmAt = (r: Realm, h: Hex): Target | undefined => { const t = rivalTownAt(r, h); return t?.charm ? { kind: 'charm', id: t.rival, k: rival(r, t.rival).towns.findIndex((x) => x.x === h.x && x.y === h.y) } : undefined; };

/* ---------------------------------------------------------------- they cast */

/** The walkers' moves, today: the mist takes 2 away the moment it comes, and gives them back when it goes. */
export function stride(r: Realm, by: number): Realm {
  const on = (n: number) => Math.max(0, n + by);
  return { ...r, movesLeft: r.hero || r.seedling ? on(r.movesLeft) : r.movesLeft, seedlings: (r.seedlings ?? []).map((s) => ({ ...s, moves: on(s.moves) })) };
}
/** Their spells over the student end, and the moves come back. */
export function lifted(r: Realm, id: RivalId): { realm: Realm; lines: string[] } {
  const mist = !!rival(r, id).sky && RIVALS[id].ways.does.sky === 'mist', x = letGo(r, id);
  return mist ? { ...x, realm: stride(x.realm, MIST) } : x;
}
const near = (r: Realm, v: Rival): number => r.towns.map((t, i) => ({ i, d: Math.min(...v.towns.map(awayFrom(islandOf(r), t))) })).sort((a, b) => a.d - b.d || a.i - b.i)[0].i;
const nearestOwn = (r: Realm, v: Rival): number => v.towns.map((t, k) => ({ k, d: Math.min(...r.towns.map(awayFrom(islandOf(r), t))) })).sort((a, b) => a.d - b.d || a.k - b.k)[0].k;

/** Cornelius finds the page the first time it's needed, so a student is never stuck under a spell with no way to try. */
function teach(r: Realm): { realm: Realm; news: string[] } {
  const m = r.magic ?? newMagic(), s = spell(BREAKER)!;
  if (m.known.includes(BREAKER)) return { realm: r, news: [] };
  return { realm: { ...r, magic: { ...m, known: [...m.known, BREAKER], fresh: [...m.fresh, BREAKER], research: m.research === BREAKER ? null : m.research } }, news: [`${s.icon} Cornelius found an old page about ${s.name}. It’s in your spellbook now.`] };
}

/** What the world spell does to the student today, worked out. */
export function skyWords(r: Realm, ruler: RulerChoice, id: RivalId): string {
  const what = RIVALS[id].ways.does.sky;
  if (what === 'mist') { const n = rulerMoves(r, ruler); return `${n + MIST} − ${MIST} = ${n} moves a day.`; }
  if (what === 'toll') { const g = goodsSums(r).gold; return g.parts.some((p) => p.less) ? `${num(g.total.add(Q.dec(TOLL)))} − ${TOLL} = ${num(g.total)} gold a day.` : 'Your realm makes no gold each day yet, so it costs you nothing.'; }
  if (what === 'winter') { const n = r.towns.length; return `${n} ${n === 1 ? 'town' : 'towns'} × ${WINTER} = ${n * WINTER} more food eaten a day.`; }
  const n = r.towns.reduce((a, t) => a + (t.jobs?.farmer ?? 0), 0);
  return n ? `${n} ${n === 1 ? 'farmer' : 'farmers'} × 0.5 = ${num(Q.of(n, 2))} less food a day.` : 'You have no farmers yet, so it costs you nothing.';
}
/** What a hex does to its town's work, worked out. */
export function hexWords(r: Realm, t: Town): string {
  const now = workSum(t, magicView(r)), less = now.parts.find((p) => p.less)?.v ?? Q.int(0);
  return `Its work: ${num(now.total.add(less))} − ${num(less)} = ${num(now.total)} a day.`;
}

/** One morning of magic, for every neighbor who's been met: at most one new spell, and never on a morning that's busy already. */
export function spellMorning(r0: Realm, ruler: RulerChoice): { realm: Realm; news: string[] } {
  let r = r0;
  const news: string[] = [];
  if (!isOpen(r, 'across') || !r.towns.length) return { realm: r, news };
  let cast = false;
  for (const { id } of metRivals(r0)) {
    const def = RIVALS[id], c = def.ways.casts;
    if (!rival(r, id).towns.length || !wary(r, rival(r, id))) { const x = lifted(r, id); r = x.realm; news.push(...x.lines); }
    if (!rival(r, id).again) { r = change(r, id, { again: { sky: r.day + FIRST.sky, charm: r.day + FIRST.charm, hex: r.day + FIRST.hex } }); continue; }
    const v = rival(r, id), can = (k: CharmKind) => r.day >= (v.again![k] ?? 0);
    if (cast || !v.towns.length || isHarvestDay(r.day) || v.note || atGate(r) || ageOf(r) === OPENINGS.across.day) continue;
    if (!v.sky && wary(r, v) && can('sky') && !r.rivals!.some((x) => x.sky)) { // one spell over the world at a time (M3i)
      cast = true;
      r = change(r, id, { sky: { since: r.day }, showing: 'sky' });
      if (def.ways.does.sky === 'mist') r = stride(r, -MIST);
      news.push(`${c.sky.icon} ${def.name} cast ${c.sky.name} over the whole world. ${skyWords(r, ruler, id)}`);
    } else if (((atWar(v) && r.day >= v.war! + HEX_AFTER) || (def.ways.hexEarly && v.warning && wary(r, v))) && can('hex') && !r.towns.some((t) => t.hex)) {
      cast = true;
      const i = near(r, v);
      r = change({ ...r, towns: r.towns.map((t, k) => (k === i ? { ...t, hex: { by: id, since: r.day } } : t)) }, id, { showing: 'hex' });
      news.push(`${c.hex.icon} ${def.name} cast ${c.hex.name} on ${r.towns[i].name}. ${hexWords(r, r.towns[i])}`);
    } else if (can('charm') && !v.towns.some((t) => t.charm)) {
      cast = true;
      const k = nearestOwn(r, v);
      r = change(r, id, { towns: v.towns.map((t, i) => (i === k ? { ...t, charm: { since: r.day } } : t)) });
      if (exploredSet(r).has(idx(v.towns[k]))) news.push(`${c.charm.icon} ${def.name} cast ${c.charm.name} on ${v.towns[k].name}.`);
      continue; // it does nothing to the student by itself, so there's nothing to teach yet
    }
    if (cast) { const t = teach(r); r = t.realm; news.push(...t.news); }
  }
  return { realm: r, news };
}
/** The neighbor whose new spell is still to be shown, and showing it. */
export const castingNow = (r: Realm): Rival | undefined => (r.rivals ?? []).find((v) => v.showing);
export const seenCast = (r: Realm, id: RivalId): Realm => ({ ...r, rivals: r.rivals!.map((x) => { if (x.id !== id) return x; const { showing: _s, ...rest } = x; return rest; }) });

/* ---------------------------------------------------------------- breaking a spell */

/** Why the student can't try this one now, or null. */
export function breakProblem(r: Realm, t: Target): string | null {
  const s = spell(BREAKER)!, m = r.magic ?? newMagic(), v = rival(r, t.id), it = lasting(r, t);
  if (!it) return 'That spell is gone already.';
  if (!m.known.includes(BREAKER)) return `${s.name} isn’t in your spellbook yet. The Lore Tree can grow it.`;
  if (t.kind === 'charm' && (atPeace(r, v) || inTruce(r, v))) return `You promised ${RIVALS[t.id].name} peace, so their towns’ spells are safe from you.`;
  if (it.tried === r.day) return 'You tried this one today. Cornelius will have a new problem tomorrow.';
  if (m.mana < s.mana) return `${s.name} needs ${s.mana} mana, and you have ${m.mana}.`;
  return null;
}

/** What it would cost besides the mana, before the student tries: a neighbor who isn't at war takes it badly. */
export const breakWarning = (r: Realm, t: Target): string => { const v = rival(r, t.id); return t.kind === 'charm' && !atWar(v) && v.trust ? `${RIVALS[t.id].name} will know it was you: trust drops to 0.` : ''; };

/**
 * The math decided it. Solved: the spell ends, and its mana is spent. Not solved: the spell stays, nothing is spent,
 * and the next try is tomorrow.
 */
export function breakSpell(r0: Realm, ruler: RulerChoice, t: Target, solved: boolean): { realm: Realm; lines: string[] } {
  const problem = breakProblem(r0, t);
  if (problem) throw new Error(problem);
  const s = spell(BREAKER)!, c = info(t), v = rival(r0, t.id), m = r0.magic!, day = r0.day;
  const mark = (x: Lasting | undefined) => (x ? { ...x, tried: day } : x);
  const locks: [number, number] = [(m.locks?.[0] ?? 0) + 1, (m.locks?.[1] ?? 0) + (solved ? 1 : 0)];
  if (!solved) {
    const r = t.kind === 'sky' ? change(r0, t.id, { sky: mark(v.sky) }) : t.kind === 'hex' ? { ...r0, towns: r0.towns.map((x, i) => (i === t.town ? { ...x, hex: { ...x.hex!, tried: day } } : x)) }
      : change(r0, t.id, { towns: v.towns.map((x, i) => (i === t.k ? { ...x, charm: mark(x.charm) } : x)) });
    return { realm: { ...r, magic: { ...m, locks } }, lines: [`${c.icon} ${c.name} holds on.`, `Your ${s.mana} mana stay in the stores, and you can try again tomorrow.`] };
  }
  const lines = [`${s.icon} ${c.name} is gone!`], paid: Realm = { ...r0, magic: { ...m, mana: m.mana - s.mana, locks } };
  let r = paid;
  if (t.kind === 'sky') {
    const does = RIVALS[t.id].ways.does.sky, was = skyWords(r0, ruler, t.id), paying = goodsSums(r0).gold.parts.some((p) => p.less);
    r = { ...r, rivals: r.rivals!.map((x) => { if (x.id !== t.id) return x; const { sky: _s, ...rest } = x; return rest; }) };
    if (does === 'toll') { const g = goodsSums(r).gold.total; if (paying) lines.push(`🪙 Your realm’s gold: ${num(g.sub(Q.dec(TOLL)))} + ${TOLL} = ${num(g)} a day.`); }
    else if (does === 'winter') lines.push(`🍲 No more hot soup every night: ${was.replace('more food eaten', 'less food eaten')}`);
    else if (does === 'mist') { const n = r0.movesLeft; r = stride(r, MIST); if (r.hero) lines.push(`👣 ${n} + ${MIST} = ${r.movesLeft} moves left today.`); }
    else { const n = r.towns.reduce((a, x) => a + (x.jobs?.farmer ?? 0), 0); if (n) lines.push(`👒 Your farmers make ${n} × 0.5 = ${num(Q.of(n, 2))} more food a day.`); }
  } else if (t.kind === 'hex') {
    const was = r0.towns[t.town], w = workSum(was, magicView(r0));
    r = { ...r, towns: r.towns.map((x, i) => { if (i !== t.town) return x; const { hex: _h, ...rest } = x; return rest; }) };
    const now = workSum(r.towns[t.town], magicView(r)).total;
    lines.push(`🔨 ${was.name}’s work: ${num(w.total)} + ${num(now.sub(w.total))} = ${num(now)} a day.`);
  } else {
    r = change(r, t.id, { towns: v.towns.map((x, i) => { if (i !== t.k) return x; const { charm: _c, ...rest } = x; return rest; }), ...(atWar(v) ? {} : { trust: 0 }) });
    lines.push(`🛡️ ${v.towns[t.k].name}’s gate has no magic to help it now.`);
    if (!atWar(v) && v.trust) lines.push(`💔 ${RIVALS[t.id].name} knows it was you. Trust: ${v.trust} − ${v.trust} = 0.`);
  }
  r = change(r, t.id, { again: { ...v.again, [t.kind]: day + RECAST } });
  lines.push(`${storesText(r0, paid)}.`);
  return { realm: r, lines };
}

/* ---------------------------------------------------------------- the student's hexes (M3g) */

export const HEXES: SpellId[] = SPELLS.filter((s) => s.kind === 'hex').map((s) => s.id);
/** One town of a neighbor's. */
export interface TheirTown { id: RivalId; k: number }
/** The towns a hex could go on: every one of a met neighbor's that's on the student's map. */
export function hexTowns(r: Realm): TheirTown[] {
  const seen = exploredSet(r);
  return metRivals(r).flatMap((v) => v.towns.flatMap((t, k): TheirTown[] => (seen.has(idx(t)) ? [{ id: v.id, k }] : [])));
}
const theirs = (r: Realm, t: TheirTown) => rival(r, t.id).towns[t.k];
/** The hexes the student knows. */
export const hexesKnown = (r: Realm): SpellId[] => HEXES.filter((id) => r.magic?.known.includes(id));

/** Why this hex can't be cast on that town now, or null. */
export function hexProblem(r: Realm, id: SpellId, at: TheirTown): string | null {
  const s = spell(id)!, m = r.magic ?? newMagic(), t = theirs(r, at);
  if (!m.known.includes(id)) return 'That spell isn’t in your spellbook yet.';
  if (!isOpen(r, 'war')) return 'Nobody here is ready for a war.';
  if (t.hexes?.includes(id)) return `${t.name} already has ${s.name}.`;
  if (id === 'crumblestone' && !builtWall(r, at.id, t)) return `${t.name} has no wall to crumble.`;
  if (m.charging) return `${spell(m.charging.spell)!.name} is charging. One spell charges at a time.`;
  if (m.mana < s.mana) return `${s.name} needs ${s.mana} mana, and you have ${m.mana}.`;
  return null;
}
/** What it would do to that town, worked out. Nothing here gives away an exact count of soldiers. */
export function hexDoes(r: Realm, id: SpellId, at: TheirTown): string {
  const t = theirs(r, at), w = RIVALS[at.id].ways, u = UNITS[firstUnit(RIVALS[at.id].people)], n = citizensOf(t, r.day), each = Q.dec(u.strength), less = Q.of(10 - WEEDS, 10);
  if (id === 'stubborn-weeds') return `When you attack, each ${u.name} hits for ${num(each)} × ${num(less)} = ${num(each.mul(less))}.`;
  if (id === 'butterfingers') return `It trains up to ${w.trains} new ${w.trains === 1 ? 'soldier' : 'soldiers'} each Harvest Day now. With this, it trains none.`;
  if (id === 'magpie-moon') return `You get ${MAGPIES} gold a day. In a week, that’s 7 × ${MAGPIES} = ${num(Q.dec(MAGPIES).mul(Q.int(7)))} gold.`;
  if (id === 'droopy-petals') return `It has ${n} citizens, and one more moves in every 8 days. With this, nobody does.`;
  const wall = builtWall(r, at.id, t), W = WALLS[theirPeople(at.id, t)];
  return wall > 1 ? `Its towers go quiet: ${SHOOTERS.n} × ${SHOOTERS.each} = ${num(Q.dec(SHOOTERS.each).mul(Q.int(SHOOTERS.n)))} less strength at its gate. The ${W.name} still stands.` : `Its ${W.name} falls flat, so there’s nothing to climb or shoot over.`;
}
/** What it would do between the two rulers, before the student decides: the same as marching on their gate. */
export function hexCosts(r: Realm, id: RivalId): { text: string; breaks: 'treaty' | 'truce' | null } {
  const v = rival(r, id), d = RIVALS[id], kept = promise(r, id);
  if (kept) return { breaks: kept.what, text: `📜 You promised peace until day ${kept.until}. A hex is an attack, so it breaks the ${kept.what}: ${d.name}’s trust drops to 0, and gifts have ${GRUDGE} to mend before it can grow.` };
  if (atWar(v)) return { breaks: null, text: `⚔️ You’re at war with ${d.name} already, so this costs you no trust.` };
  return { breaks: null, text: `⚔️ A hex is an attack: it starts a war with ${d.name}.${v.trust ? ` Their trust drops to 0: ${v.trust} − ${v.trust} = 0.` : ''}` };
}

/** The hex starts gathering, and its mana is spent. Whoever it's for can feel it, so it's an attack from this moment on. `lines`: what that did between the two rulers. */
export function castHex(r0: Realm, ruler: RulerChoice, id: SpellId, at: TheirTown, quick: boolean): { realm: Realm; lines: string[] } {
  const problem = hexProblem(r0, id, at);
  if (problem) throw new Error(problem);
  const s = spell(id)!, m = r0.magic!, t = theirs(r0, at), head = quick ? headStart(s) : 0, war = declareWar(r0, at.id);
  return { realm: { ...war.realm, magic: { ...m, mana: m.mana - s.mana, charging: { spell: id, town: 0, on: { x: t.x, y: t.y }, need: s.charge!, done: Math.min(head, s.charge!), was: 0, quick } } }, lines: war.lines };
}
/** The hex takes hold. If there's peace by now, or the town is somebody else's, it comes home with its mana. */
export function hexArrives(r0: Realm): { realm: Realm; news: string[] } {
  const { hexed, ...magic } = r0.magic!, s = spell(hexed!.spell)!, r: Realm = { ...r0, magic }, t = rivalTownAt(r, hexed!.on);
  if (!t || !atWar(rival(r, t.rival))) {
    const back: Realm = { ...r, magic: { ...magic, mana: magic.mana + s.mana } };
    return { realm: back, news: [`${s.icon} ${s.name} came home${t ? `, since you’re at peace with ${RIVALS[t.rival].name}` : ''}. 🔮 ${magic.mana} + ${s.mana} = ${magic.mana + s.mana} mana.`] };
  }
  const v = rival(r, t.rival);
  return { realm: change(r, t.rival, { towns: v.towns.map((x) => (x.x === t.x && x.y === t.y ? { ...x, hexes: [...(x.hexes ?? []).filter((h) => h !== s.id), s.id] } : x)) }), news: [`${s.icon} ${s.name} took hold of ${t.name}. ${WORKING[s.id]}`] };
}
/** What each hex does while it's at work, in a few words. */
export const WORKING: Partial<Record<SpellId, string>> = {
  'stubborn-weeds': `Its hungry soldiers hit for ${WEEDS} tenths less.`, butterfingers: 'It trains no new soldiers.', 'magpie-moon': `Magpies bring you ${MAGPIES} gold a day.`,
  'droopy-petals': 'It has stopped growing.', crumblestone: 'Its wall is one level lower.',
};
/** The student ends a hex of theirs: no more upkeep, and its mana doesn't come back. */
export const endHex = (r: Realm, id: SpellId, at: TheirTown): Realm => change(r, at.id, { towns: rival(r, at.id).towns.map((t, k) => { if (k !== at.k) return t; const { hexes, ...x } = t, left = (hexes ?? []).filter((h) => h !== id); return left.length ? { ...x, hexes: left } : x; }) });

/* ---------------------------------------------------------------- the Olive Branch */

/** What the Olive Branch is worth, and the days from one to the next. */
export const BRANCH_TRUST = 3, BRANCH_REST = 7;
/** Who it goes to: the neighbor who trusts the student least, of those who aren't at war. */
export const branchTo = (r: Realm): Rival | undefined => metRivals(r).filter((v) => v.towns.length && !atWar(v)).sort((a, b) => (b.grudge ?? 0) - (a.grudge ?? 0) || a.trust - b.trust)[0];
export function branchProblem(r: Realm): string | null {
  const met = metRivals(r).filter((v) => v.towns.length), v = branchTo(r);
  if (!met.length) return 'You haven’t met a neighbor yet.';
  if (!v) return `You’re at war with ${RIVALS[met[0].id].name}. Make peace first.`;
  if (v.trust >= TRUST_MOST && !v.grudge) return `${RIVALS[v.id].name} trusts you all the way already.`;
  if (v.branch !== undefined && r.day < v.branch + BRANCH_REST) return `Your last one went on day ${v.branch}. The next can go on day ${v.branch} + ${BRANCH_REST} = ${v.branch + BRANCH_REST}.`;
  return null;
}
