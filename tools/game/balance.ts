/**
 * Verde · is Rusty's report a fair guide? [Sean 12/22: "Rusty's reports should be a fair indicator of the
 * player's expected chance of success," and the math should matter in the decision.]
 *
 * Plays thousands of fights on the real battle rules, both sides on their own (Auto-battle), for armies of
 * 3 to 12 against every monster, from 0.6 to 1.67 times its strength. The mark: the side with the greater
 * strength wins at least 3 in 4 fights, whichever side it is, for each people's own troops against each
 * monster, with and without the planned first hit. tests/balance.test.ts holds the game to it.
 *
 * Since M3r it also plays late armies (all of a people's units together) against the monsters from farther out and the
 * peoples' own troops, each at stack sizes near the army's strength (`matched`).
 *
 * Run:  npx tsx tools/game/balance.ts           each matchup, then other armies, spells and Drillmaster
 *       npx tsx tools/game/balance.ts drums     the same fights with the drums, for four made-up students (M5)
 *       npx tsx tools/game/balance.ts careful   the same fights played by a careful player (about a minute)
 */
import { pathToFileURL } from 'node:url';
import { armyStrength, asStack, share as shareOf, type Army, UNITS, slotsFrom, type Monster, type UnitId } from '../../src/game/army';
import { ANSWER, active, aiMove, alive, attack, autoFight, canHit, castSpell, comingAt, guardFrom, fieldHex, healthOf, moveTo, reach, skip, spellProblem, startFight, strikeFrom, wait, waitProblem, type Fight } from '../../src/game/fight';
import { slowCall } from '../../src/game/battle';
import { spell, type SpellId } from '../../src/game/spells';
import { TENTHS } from '../../src/game/beat';
import { rng } from '../../src/math/rng';

export const FOES: UnitId[] = ['golem', 'newt', 'mushroom', 'wolf', 'fairy', 'goblin'];
export const FAR_FOES = FOES.filter((x) => x !== 'goblin'); // the Goblin King only camps near the first town
export type Mix = (n: number) => Partial<Record<UnitId, number>>;
const each = (id: UnitId) => Number(UNITS[id].strength) + Number(UNITS[id].spits ?? 0);
const third = (n: number) => Math.floor(n / 3);
export const PEOPLES: Record<string, Mix> = { 'Drone Fighters': (n) => ({ drone: n }), 'Squirrel Shooters': (n) => ({ squirrel: n }) };
/** Armies with each people's second unit (M2y): on their own, a third of the army, and half of it. */
const half = (n: number) => Math.floor(n / 2);
export const SECONDS: Record<string, { mix: Mix; size: typeof NEAR }> = Object.fromEntries((['beetle', 'badger'] as const).flatMap((two) => { const one: UnitId = two === 'beetle' ? 'drone' : 'squirrel', few = { army: [2, 9], foes: [2, 18] };
  return [[`${UNITS[two].plural} alone`, { mix: (n: number) => ({ [two]: n }), size: few }], [`${UNITS[one].plural} and a third ${UNITS[two].plural}`, { mix: (n: number) => ({ [one]: n - third(n), [two]: third(n) }), size: { army: [3, 12], foes: [2, 14] } }], [`${UNITS[one].plural} and half ${UNITS[two].plural}`, { mix: (n: number) => ({ [one]: n - half(n), [two]: half(n) }), size: few }]]; }));
const OTHERS: Record<string, Mix> = {
  'drones and wolves': (n) => ({ drone: n - third(n), wolf: third(n) }), 'squirrels and wolves': (n) => ({ squirrel: n - third(n), wolf: third(n) }), 'squirrels and fairies': (n) => ({ squirrel: n - third(n), fairy: third(n) }),
  'drones and a Dragonling': (n) => ({ drone: n, dragonling: 1 }), 'drones and 6 Pixies': (n) => ({ drone: n, pixie: 6 }), 'drones and a Spirit Bear': (n) => ({ drone: n, 'spirit-bear': 1 }), 'squirrels and a Spirit Bear': (n) => ({ squirrel: n, 'spirit-bear': 1 }),
    'drones and a Treant': (n) => ({ drone: n, treant: 1 }), 'squirrels and a Treant': (n) => ({ squirrel: n, treant: 1 }),
};
type Extra = Partial<Parameters<typeof startFight>[0]>;

/** Army and stack sizes near home, and far away, where stacks are 2 to 4 times as big. */
export const NEAR = { army: [3, 12], foes: [2, 14] }, FAR = { army: [12, 32], foes: [6, 36] };
/** Every pairing of an army and a stack whose strengths are within reach of each other: how it went, by the army's strength ÷ the monsters'. */
export function fights(mix: Mix, foe: UnitId, extra: Extra = {}, seeds = 3, play: (f: Fight) => Fight = autoFight, added: (n: number) => number = () => 0, size0 = NEAR, step = 1): { ratio: number; won: boolean; lost: number; hits: number }[] {
  const out = [];
  for (let n = size0.army[0]; n <= size0.army[1]; n += step) for (let count = size0.foes[0]; count <= size0.foes[1]; count += step) {
    const a = mix(n), size = (Object.values(a) as number[]).reduce((x, k) => x + k, 0);
    const ratio = ((Object.entries(a) as [UnitId, number][]).reduce((x, [u, k]) => x + each(u) * k, 0) + added(size)) / (each(foe) * count);
    if (ratio < 0.6 || ratio > 1.67 || Math.abs(ratio - 1) < 0.001) continue;
    for (let s = 0; s < seeds; s++) {
      const monster: Monster = { id: s + 1, kind: 'lair', unit: foe, count, x: 0, y: 0 };
      const f = play(startFight({ seed: n * 7919 + count * 104729 + s * 31 + 1, army: slotsFrom(a as Record<string, number>).slots, fights: () => true, monster, ...extra }));
      out.push({ ratio, won: f.over === 'won', lost: f.fighters.filter((x) => x.side === 'army').reduce((x, y) => x + y.start - y.count, 0), hits: f.log.length });
    }
  }
  return out;
}
type Row = ReturnType<typeof fights>;

/**
 * The monsters from farther out (M3r), and late armies: a third unit in with the others, then a fourth. Of the peoples' own troops, only Drone
 * Fighters roam or guard artifacts. Measured 12/27, a stronger army lost far too often to packs of the rest: slow troops never reach wild
 * Conjurers, Incantors or Squirrel Shooters (0 to 40%), Marauders beat an army with three kinds (63%), and only fliers and shooters can get at Harriers.
 */
export const WILD: UnitId[] = ['iron', 'hydra', 'wyrm', 'bandit', 'drone'];
/** Every army a student is likely to bring. */
export const ARMIES = (): [string, Mix][] => [...Object.entries(LATE), ...Object.entries(SECONDS).map(([k, v]): [string, Mix] => [k, v.mix]), ...Object.entries(PEOPLES)];
const some = (n: number, share: number, each1: number) => Math.max(1, Math.round((n * share) / each1)); // `n` first units' worth of strength
export const LATE: Record<string, Mix> = {
  'Hive, three kinds': (n) => ({ drone: Math.ceil(n * 0.4), beetle: some(n, 0.3, 3), conjurer: some(n, 0.3, 5) }), 'Hive, all four': (n) => ({ drone: Math.ceil(n * 0.3), beetle: some(n, 0.2, 3), conjurer: some(n, 0.2, 5), hornet: some(n, 0.3, 9) }),
  'Bramble, three kinds': (n) => ({ squirrel: Math.ceil(n * 0.4), badger: some(n, 0.3, 3), incantor: some(n, 0.3, 5) }), 'Bramble, all four': (n) => ({ squirrel: Math.ceil(n * 0.3), badger: some(n, 0.2, 3), incantor: some(n, 0.2, 5), marauder: some(n, 0.3, 9) }),
};
/** An army of each size against stacks from 0.6 to 1.67 times its strength: up to eight sizes of stack each, because a Fire Wyrm is worth twelve wolves. */
export function matched(mix: Mix, foe: UnitId, extra: Extra = {}, seeds = 2, sizes = [8, 56, 6]): Row {
  const out: Row = [];
  for (let n = sizes[0]; n <= sizes[1]; n += sizes[2]) {
    const a = mix(n), strong = (Object.entries(a) as [UnitId, number][]).reduce((x, [u, k]) => x + each(u) * k, 0), most = Math.floor(strong / 0.6 / each(foe)), least = Math.max(1, Math.ceil(strong / 1.67 / each(foe)));
    for (let count = least; count <= most; count += Math.max(1, Math.floor((most - least) / 7))) {
      const ratio = strong / (each(foe) * count);
      if (Math.abs(ratio - 1) < 0.001) continue;
      for (let s = 0; s < seeds; s++) {
        const f = autoFight(startFight({ seed: n * 7919 + count * 104729 + s * 31 + 1, army: slotsFrom(a as Record<string, number>).slots, fights: () => true, monster: { id: s + 1, kind: 'lair', unit: foe, count, x: 0, y: 0 }, ...extra }));
        out.push({ ratio, won: f.over === 'won', lost: f.fighters.filter((x) => x.side === 'army').reduce((x, y) => x + y.start - y.count, 0), hits: f.log.length });
      }
    }
  }
  return out;
}
/**
 * A rival's whole army on a day, by kind (measured with tools/game/neighbors.ts), and what marches is an even share of it (war.ts) (M3s).
 * Their stronger kinds come on days 49, 84 and 112.
 */
export const RIVAL_ARMIES: Record<string, Army> = {
  'the Hive, day 56': { drone: 19, beetle: 2 }, 'the Hive, day 84': { drone: 24, beetle: 7, conjurer: 1 }, 'the Hive, day 112': { drone: 28, beetle: 10, conjurer: 6, hornet: 1 }, 'the Hive, day 140': { drone: 28, beetle: 12, conjurer: 10, hornet: 6 },
  'the Bramble, day 56': { squirrel: 22, badger: 4 }, 'the Bramble, day 84': { squirrel: 27, badger: 8, incantor: 2 }, 'the Bramble, day 112': { squirrel: 29, badger: 11, incantor: 6, marauder: 2 }, 'the Bramble, day 140': { squirrel: 32, badger: 14, incantor: 9, marauder: 4 },
};
/** An army of each size against 3 to 24 soldiers of a rival's, from 0.6 to 1.67 times as strong. */
export function against(mix: Mix, theirs: Army, extra: Extra = {}, seeds = 2, sizes = [6, 60, 6]): Row {
  const out: Row = [], first = Object.keys(theirs)[0] as UnitId;
  for (let n = sizes[0]; n <= sizes[1]; n += sizes[2]) for (let count = 3; count <= 24; count++) {
    const a = mix(n) as Army, foe = asStack(shareOf(theirs, count), first), ratio = Number(armyStrength(a).toDecimal(1)) / Number(armyStrength(shareOf(theirs, count)).toDecimal(1));
    if (Math.abs(ratio - 1) < 0.001 || ratio < 0.6 || ratio > 1.67) continue;
    for (let s = 0; s < seeds; s++) {
      const f = autoFight(startFight({ seed: n * 7919 + count * 104729 + s * 31 + 1, army: slotsFrom(a as Record<string, number>).slots, fights: () => true, monster: { id: s + 1, kind: 'lair', unit: first, ...foe, x: 0, y: 0 }, ...extra }));
      out.push({ ratio, won: f.over === 'won', lost: f.fighters.filter((x) => x.side === 'army').reduce((x, y) => x + y.start - y.count, 0), hits: f.log.length });
    }
  }
  return out;
}
const share = (rows: Row, yes: (r: Row[number]) => boolean) => (rows.length ? rows.filter(yes).length / rows.length : NaN);
/** How often the stronger side wins: when that's the monsters, and when that's the army. */
export const fairness = (rows: Row) => ({ theirs: share(rows.filter((r) => r.ratio < 1), (r) => !r.won), ours: share(rows.filter((r) => r.ratio > 1), (r) => r.won) });

/** A careful player: before each turn, plays each choice forward (with no luck) and takes the one that ends best. */
export function careful(f0: Fight): Fight {
  const calm = (f: Fight): Fight => ({ ...f, luck: { good: 0, bad: 0 } });
  const worth = (f: Fight) => alive(f).reduce((s, x) => s + (x.side === 'army' ? 1 : -1) * (healthOf(x).n / healthOf(x).d / (UNITS[x.unit].hp ?? 5)) * each(x.unit), 0) + (f.over === 'won' ? 5 : f.over === 'lost' ? -5 : 0);
  let f = f0;
  for (let k = 0; k < 400 && !f.over && f.round <= 30; k++) {
    const me = active(f)!;
    if (me.side === 'foe') { f = aiMove(f); continue; }
    const choices: ((g: Fight) => Fight)[] = [skip, ...(waitProblem(f) ? [] : [wait]), ...alive(f).filter((t) => canHit(f, me, t)).map((t) => (g: Fight) => attack(g, t.id)),
      ...(['through', 'sweep', 'charge'].includes(UNITS[me.unit].trick ?? '') ? alive(f).filter((t) => canHit(f, me, t) === 'melee').flatMap((t) => strikeFrom(f, me, t).map((h) => (g: Fight) => attack(g, t.id, h))) : []), // which side it strikes from (M3y)
      ...Array.from(reach(f, me).keys()).map(fieldHex).filter((h) => h.x <= 2 && (h.x + h.y) % 2 === 0).slice(0, 4).map((h) => (g: Fight) => moveTo(g, h))];
    f = choices.map((go) => ({ go, v: worth(autoFight(calm(go(calm(f))))) })).sort((a, b) => b.v - a.v)[0].go(f);
  }
  return f;
}

/** Auto-battle with a ruler who casts: each round, the first spell on the list that can be cast, on the healthiest group. */
export const casting = (order: SpellId[]) => (f0: Fight): Fight => {
  let f = f0;
  for (let k = 0; k < 2000 && !f.over; k++) {
    if (f.round > 30) return { ...f, over: 'fled' };
    const id = active(f)?.side === 'army' ? order.find((x) => !spellProblem(f, x)) : undefined;
    if (id) f = castSpell(f, id, alive(f).filter((x) => x.side === 'foe').sort((a, b) => healthOf(b).cmp(healthOf(a)) || a.id - b.id)[0].id);
    f = aiMove(f);
  }
  return f;
};

/**
 * Made-up students at the drums (M5, beat.ts): how often an attack lands on the beat, off it, or gets a wrong drum; the rest are let pass.
 * In a battle with drums the other side fights in step (`Fight.drums`), which a typical student's rhythm just about cancels.
 */
export const DRUMMERS: Record<string, [on: number, off: number, flub: number]> = { 'Auto-battle, no drumming': [0, 0, 0], struggling: [0.25, 0.35, 0.3], typical: [0.55, 0.25, 0.14], strong: [0.85, 0.08, 0.05] };
/** The same students at the block (M5b): once a round an enemy's attack can be blocked, on the beat or off it; the rest land as ever. */
export const BLOCKERS: Record<string, [on: number, off: number]> = { 'Auto-battle, no drumming': [0, 0], struggling: [0.15, 0.3], typical: [0.4, 0.3], strong: [0.75, 0.17] };
export const drumming = ([on, off, flub]: [number, number, number], [firm, late]: [number, number] = [0, 0]) => (f0: Fight): Fight => {
  const g = rng(f0.seed ^ 0x77), s = rng(f0.seed ^ 0x5b10c);
  let f: Fight = { ...f0, drums: true }, blocked = 0, ready = false; // the last round with a block in it
  for (let k = 0; k < 2000 && !f.over; k++) {
    if (f.round > 30) return { ...f, over: 'fled' };
    if (blocked < f.round && comingAt(f)) { // once a round: a block, and a riposte after it when there's a hit back (M5d). The riposte waits for them, so they get it as often as a fact of their own
      const y = s.int(0, 999) / 1000, z = s.int(0, 999) / 1000, plain = aiMove(f), did = y < firm ? 'on' as const : y < firm + late ? 'off' as const : null, back = !!did && plain.log.slice(f.log.length).some((x) => x.kind === 'back');
      blocked = f.round; ready = did === 'on' && !back; f = aiMove(f, 0, did ? guardFrom(did, !back ? undefined : z < on ? 'on' : z < on + off ? 'off' : 'flub') : undefined); continue;
    }
    const x = g.int(0, 999) / 1000;
    const was = f.log.length, more = ready && active(f)?.side === 'army' && x < on ? ANSWER : 0; // right back, on the beat
    f = aiMove(f, active(f)?.side !== 'army' ? 0 : x < on ? TENTHS.on + more : x < on + off ? TENTHS.off : x < on + off + flub ? TENTHS.flub : 0);
  }
  return f;
};

const BANDS: [string, number, number][] = [['much weaker', 0.6, 0.8], ['a little weaker', 0.8, 1], ['a little stronger', 1, 1.25], ['much stronger', 1.25, 1.67]];
const pct = (x: number) => (Number.isNaN(x) ? '  -' : `${Math.round(x * 100)}%`).padStart(4);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const play = process.argv[2] === 'careful' ? careful : autoFight, seeds = play === careful ? 1 : 3;
  if (process.argv[2] === 'drums') {
    console.log(`How often the army wins, by its strength next to the monsters', with the drums\n${''.padEnd(48)}${BANDS.map(([n]) => n.padEnd(19)).join('')}`);
    for (const [who, odds] of Object.entries(DRUMMERS)) for (const [name, mix] of [...Object.entries(PEOPLES), ...Object.entries(SECONDS).slice(0, 2).map(([k, v]): [string, Mix] => [k, v.mix])]) {
      const rows = [{}, { plan: true }].flatMap((x) => FOES.flatMap((foe) => fights(mix, foe, x, 2, drumming(odds, BLOCKERS[who]))));
      console.log(`${who}, ${name}`.padEnd(48) + BANDS.map(([, lo, hi]) => { const b = rows.filter((r) => r.ratio >= lo && r.ratio < hi); return `${pct(share(b, (r) => r.won))}, loses ${mean(b.map((r) => r.lost)).toFixed(1)}`.padEnd(19); }).join(''));
    }
    process.exit(0);
  }
  const all = (mix: Mix, extra: Extra = {}, added?: (n: number) => number) => FOES.flatMap((foe) => fights(mix, foe, extra, seeds, play, added));
  console.log(`How often the army wins, by its strength next to the monsters'${play === careful ? ' (a careful player)' : ''}\n${''.padEnd(34)}${BANDS.map(([n]) => n.padEnd(19)).join('')}`);
  const line = (name: string, rows: Row) => console.log(name.padEnd(34) + BANDS.map(([, lo, hi]) => { const b = rows.filter((r) => r.ratio >= lo && r.ratio < hi); return `${pct(share(b, (r) => r.won))}, loses ${mean(b.map((r) => r.lost)).toFixed(1)}`.padEnd(19); }).join('') + `${mean(rows.filter((r) => r.won).map((r) => r.hits)).toFixed(0)} hits`);
  for (const [name, mix] of Object.entries(PEOPLES)) for (const [w, x] of [['', {}], [' + plan', { plan: true }], [' + Drillmaster', { skill: { attack: 1, defense: 1 } }], [' + both', { plan: true, skill: { attack: 1, defense: 1 } }]] as [string, Extra][]) line(name + w, all(mix, x));
  if (play === autoFight) {
    console.log('\nThe stronger side wins: when it’s the monsters / when it’s the army, no plan and plan');
    for (const [name, mix] of Object.entries(PEOPLES)) for (const foe of FOES) console.log(`${name} v ${UNITS[foe].plural}`.padEnd(40) + [{}, { plan: true }].map((x) => { const r = fairness(fights(mix, foe, x)); return `${pct(r.theirs)} / ${pct(r.ours)}`; }).join('     '));
    console.log('\nThe same far from home: armies of 12 to 32');
    for (const [name, mix] of Object.entries(PEOPLES)) for (const foe of FAR_FOES) console.log(`${name} v ${UNITS[foe].plural}`.padEnd(40) + [{}, { plan: true }].map((x) => { const r = fairness(fights(mix, foe, x, 1, autoFight, () => 0, FAR, 2)); return `${pct(r.theirs)} / ${pct(r.ours)}`; }).join('     '));
    console.log('\nOne combat spell with just enough Casting for it, and all four with 36 (Rusty doesn’t count spells: they’re the player’s to tilt with)');
    for (const [name, mix] of Object.entries(PEOPLES)) for (const order of [['thornskin'], ['befuddle'], ['lightning'], ['rally'], ['rally', 'lightning', 'befuddle', 'thornskin']] as SpellId[][]) {
      const cost = order.length > 1 ? 36 : spell(order[0])!.mana;
      line(`${name} ${order.length > 1 ? 'all four' : spell(order[0])!.name} (${cost})`, FOES.flatMap((foe) => fights(mix, foe, { magic: { known: order, casting: cost, mana: 99 } }, seeds, casting(order))));
    }
    console.log('\nWith the second units (all monsters together), no plan and plan');
    for (const [name, { mix, size }] of Object.entries(SECONDS)) console.log(name.padEnd(46) + [{}, { plan: true }].map((x) => { const r = fairness(FOES.flatMap((foe) => fights(mix, foe, x, seeds, autoFight, () => 0, size))); return `${pct(r.theirs)} / ${pct(r.ours)}`; }).join('     '));
    console.log('\nThe monsters from farther out (M3r), no plan, for every kind of army, and all the older monsters together. * = Rusty warns that this army is slow');
    for (const [name, mix] of ARMIES()) console.log(name.padEnd(46) + WILD.map((foe) => { const r = fairness(matched(mix, foe)); return `${foe} ${pct(r.theirs)}/${pct(r.ours)}${slowCall(mix(12), { unit: foe, count: 9 }) ? '*' : ' '}`; }).join('  ') + `  older ${(() => { const r = fairness(FOES.flatMap((foe) => matched(mix, foe, {}, 1))); return `${pct(r.theirs)}/${pct(r.ours)}`; })()}`);
    console.log('\nOther armies, and the Starsteel Blade (all monsters together)');
    for (const [name, mix] of Object.entries(OTHERS)) { const r = fairness(all(mix)); console.log(name.padEnd(40) + `${pct(r.theirs)} / ${pct(r.ours)}`); }
    for (const [name, mix] of Object.entries(PEOPLES)) {
      for (const [w, x, more] of [[' with the Starsteel Blade', { ruler: { label: 'Starsteel Blade', dmg: '5.0' } }, () => 5]] as [string, Extra, (n: number) => number][]) { const r = fairness(all(mix, x, more)); console.log((name + w).padEnd(40) + `${pct(r.theirs)} / ${pct(r.ours)}`); }
    }
  }
}
