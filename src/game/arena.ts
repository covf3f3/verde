/**
 * Verde · the practice arena (M5) [Sean 12/31, 2:12 AM: "Include a practice arena mode where players can go to focus purely on the fluency mechanics or
 * other minigames. Sometimes they might just have 5 minutes to jam some practice battle"]. The rules, with no screen code: arenaview.ts shows it.
 *
 * - **It's the student's own math:** the same facts, story plans and pins as in the realm, on the same steps, so practice counts and plants grow.
 * - **Nothing in the realm changes:** no gold, no soldiers, no day. Practice that paid would be the best way to play Verde, and the realm would stop
 *   being where the math matters (design doc §2.1).
 * - **Only games the student has met in the realm,** so the arena is never where something is explained for the first time, and a new student doesn't see it.
 * - A round is short and has an end. It can be stopped any time, and what was played still counts.
 * - **A drum jam is a bout (M5a) [Sean 12/31, 9:59 AM: "have it present more like a fighting game in the practice arena where you knock down the opponents'
 *   health rather than an obvious number of hits/misses. If you get to the end with a sufficient number of on-beat attacks and having whittled your
 *   opponents' health down, your unit does a flashy finishing flurry of attacks to win the bout. If not, then the opponent does the same to your unit and
 *   knocks them silly"].** The rules are `Bout`, below.
 * - **The other side fights back (M5b) [Sean 12/31, 3:07 PM: "weave into the battle practice mode with actual blocks and counterattacks to make the mode have
 *   more texture"]:** some of a bout's facts are the opponent's (`blocks`), and the student can finish them to block (block.ts).
 * - **It's endless (M5e) [Sean 12/31, 8:46 PM: "a continuous arena kind of presentation where you take your unit up against progressively stronger units"]:** the
 *   drum jam is a run now, one challenger after another until a bout gets away (challengers.ts). The four levels below are only the practice battle's.
 * - **It's one rhythm, back and forth [Sean 12/31, 3:46 PM: "Ideally, it should feel like a rhythm all together. In the battler arena, absolutely, so even if
 *   you're not doing combo strings, you get the blocks to feel like it's a back and forth. Bonuses for blocking and then responding on beat - special combo
 *   modifier SSS tier, you get the idea"]:** a level's `lines` say what shares a line, and `TIERS` is the rank.
 */
import { UNITS, TRAINS, type Monster, type Slots, type UnitId } from './army';
import type { RulerChoice } from './data';
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { packCarts } from './plans';
import { FOE_COUNTS } from './arenafoes';
import { KEEPS, keepScore } from './score';
import type { Outcome } from './facts';
import type { Realm } from './realm';

export type ArenaGame = 'jam' | 'battle' | 'potion' | 'stall' | 'pins';
export const ARENA_GAMES: ArenaGame[] = ['jam', 'battle', 'potion', 'stall', 'pins'];
/**
 * The practice battle's four levels **[Sean 12/31, 2:28 AM: "let the student choose the level of unit, with ascending units being a higher level of difficulty, but
 * the facts remain targeted to them"]**. The student's people's four units, weakest first. A level sets the rhythm (`beat`, one of beat.ts's LEVELS) and which
 * monsters come (`foes`) and how many (`FOE_COUNTS`, measured for every fighter: Auto-battle wins nearly every fight at level 1 and about two in three at level 4,
 * and good drumming tips the close ones). All four are open from the start. Until M5e they were the drum jam's, too: `facts` is how many one had then, and only old
 * saves' records still need it.
 */
export const RANKS: { beat: number; facts: number; strength: Q; foes: [UnitId, UnitId, UnitId] }[] = [
  { beat: 0, facts: 8, strength: Q.int(15), foes: ['mushroom', 'newt', 'wolf'] },
  { beat: 2, facts: 10, strength: Q.int(27), foes: ['goblin', 'golem', 'newt'] },
  { beat: 3, facts: 12, strength: Q.dec('37.5'), foes: ['bandit', 'iron', 'goblin'] },
  { beat: 6, facts: 15, strength: Q.int(54), foes: ['hydra', 'wyrm', 'iron'] },
];
export type Rank = 1 | 2 | 3 | 4;
/** Whose turn it is at a level: the people's own unit. */
export const unitAt = (ruler: Pick<RulerChoice, 'people'>, level: Rank): UnitId => TRAINS[ruler.people][level - 1];
/**
 * **Every arena trophy earned, and any unit can be the fighter [Sean 12/31, 8:49 AM: "if the players master all the arena stuff, they can choose which unit
 * they play that mode with, so they could have the fire wyrm or hydra that way"].** Only in the arena: nobody recruits one.
 */
export const FIGHTERS: UnitId[] = (Object.keys(UNITS) as UnitId[]).filter((u) => !UNITS[u].item);
/** Who fights at a level: the student's own pick, or the people's unit. */
export const fighterAt = (r: Realm, ruler: Pick<RulerChoice, 'people'>, level: Rank): UnitId => (r.arena?.any && r.arena.pick) || unitAt(ruler, level);
export const pickFighter = (r: Realm, pick: UnitId | undefined): Realm => { const { pick: _was, ...a } = r.arena ?? newArena(); return { ...r, arena: pick && a.any ? { ...a, pick } : a }; };
/**
 * Rounds of each game. The drum jam's runs (M5e): `far`, the highest level won, with a beat and at the student's own pace; `high`, their own top three scores;
 * `rank`, the best one reached; `clean`, bouts won without a hit; and `sweet`, the levels played with every fact on the beat. `level`: the fighter picked last, which is
 * the practice battle's level; how many different days they've practiced; and, once every trophy is earned, whether any unit can be the fighter, and which one is.
 * `best`, `rights`, `tiers`, `scores` and `top` are from before M5e, when a jam was one bout at one of four levels. They're kept, and nothing adds to them.
 */
export interface ArenaLog { n: Partial<Record<ArenaGame, number>>; best: [beat: number, own: number][]; rights?: number[]; clean?: number; tiers?: number[]; scores?: number[][]; level: Rank; top: 0 | Rank; days: number; last: string; any?: true; pick?: UnitId; far?: [beat: number, own: number]; high?: number[]; rank?: number; sweet?: number[] }
export const newArena = (): ArenaLog => ({ n: {}, best: RANKS.map(() => [0, 0]), level: 1, top: 0, days: 0, last: '' });
/** The highest level a student has won, either way. */
export const farOf = (a: ArenaLog | undefined): number => Math.max(...(a?.far ?? [0, 0]));
/**
 * A bout. A right number on the beat takes 4 of the opponent's health, and off the beat 3. A miss lets them take one of the student's, and so does a hit that isn't
 * blocked. A block takes nothing from anyone: since M5d the going back is the riposte's (block.ts), a fact of its own, 4 on the beat and 3 off it, after any block at
 * all, and a wrong one costs nothing. **One miss never costs a bout by itself [Sean 12/31, 3:07 PM: "I think one miss should never cost a bout, but there are trophies
 * that you can only get for getting a perfect combo string, all of a specific level of difficulty on beat, perfect battle (no damage taken), etc."].** How much health
 * there is on both sides is the level's (challengers.ts). All of a bout's facts are played either way, because the practice is the point, and the finish comes after
 * the last one. The screen shows bars, and what each blow takes.
 */
export const BLOW = { on: 4, off: 3 } as const;
/**
 * The rank, from nothing up to SSS (M5b) [Sean 12/31, 3:46 PM]. `heat` grows by 1 for a fact on the beat, blocks too, and by 2 for a riposte on the beat
 * after a block on the beat. Right off the beat keeps it. A miss or a hit that gets through starts it over. From S up, every hit on the beat takes that much
 * more. There's no letter below A: it only ever says something good, and it's gone when the bout is.
 */
export const TIERS = [{ at: 0, name: '', says: '' }, { at: 3, name: 'A', says: 'In step!' }, { at: 5, name: 'S', says: 'In bloom!' }, { at: 8, name: 'SS', says: 'Full bloom!' }, { at: 11, name: 'SSS', says: 'Wild growth!' }] as const;
export const tierOf = (heat: number): number => TIERS.filter((x) => heat >= x.at).length - 1;
/** A riposte on the beat, right after a block on the beat. */
export const RIGHT_BACK = 2;
export interface Bout { foe: number; foeMax: number; me: number; meMax: number; run: number; heat: number; ready: boolean; top: number } // ready: the last fact was a block on the beat; top: the best rank so far
/** A block on the beat, and the riposte on the beat too. */
export const rightBack = (b: Bout, out: Outcome): boolean => b.ready && out === 'on';
/** The riposte after a block (M5d): the block's own hit back, and it can't cost anything. */
export function riposteBout(b: Bout, out: Outcome): Bout {
  if (out !== 'on' && out !== 'off') return { ...b, ready: false };
  const on = out === 'on', heat = b.heat + (rightBack(b, out) ? RIGHT_BACK : on ? 1 : 0), tier = tierOf(heat);
  return { ...b, foe: Math.max(0, b.foe - (on ? BLOW.on + Math.max(0, tier - 1) : BLOW.off)), heat, ready: false, top: Math.max(b.top, tier) };
}
/** One fact played, the student's or the opponent's (`block`). `run`: how many in a row have been on the beat. */
export function strikeBout(b: Bout, out: Outcome, block = false): Bout {
  if (out !== 'on' && out !== 'off') return { ...b, me: Math.max(0, b.me - 1), run: 0, heat: 0, ready: false };
  const on = out === 'on', heat = b.heat + (on ? 1 : 0), tier = tierOf(heat), blow = block ? 0 : on ? BLOW.on + Math.max(0, tier - 1) : BLOW.off;
  return { ...b, foe: Math.max(0, b.foe - blow), run: on ? b.run + 1 : 0, heat, ready: on && block, top: Math.max(b.top, tier) };
}
export const wonBout = (b: Bout): boolean => b.foe === 0 && b.me > 0;
/** Who stopped a run, and what it takes to get past them. */
export const boutTakes = (b: Bout, own: boolean, name: string): string => (b.me ? `The ${name} was still standing. ${own ? 'A run without a miss hits harder, and every block hits back.' : 'Hits on the beat take more, and every block hits back.'}` : `The ${name} got too many hits in. When they attack, hit the answer to block.`);
/** Potions in a visit, and pins in a round. */
export const POTIONS_A_ROUND = 3, PINS_A_ROUND = 5;
export const ARENA: Record<ArenaGame, { icon: string; name: string; what: string }> = {
  jam: { icon: '🥁', name: 'Drum jam', what: 'One challenger after another. How far can you go?' },
  battle: { icon: '⚔️', name: 'Practice battle', what: 'A fair fight with pretend monsters. Nobody gets hurt.' },
  potion: { icon: '🧪', name: 'Potion room', what: 'Three potions. Find what happens in each story.' },
  stall: { icon: '🛞', name: 'Hank’s stall', what: 'Three orders. Put each one in the tray that tells its story.' },
  pins: { icon: '📍', name: 'Where does it live?', what: 'Five numbers to pin on the number line.' },
};

/** The games a student has met in the realm, and that their teacher hasn't turned off. */
export function arenaGames(r: Realm): ArenaGame[] {
  const t = r.teacher, met: Record<ArenaGame, boolean> = { jam: !!r.facts, battle: !!r.facts, potion: !t.noPlans && !!r.plans?.read, stall: !t.noPlans && !!r.plans?.cart, pins: !t.noPins && !!r.pins?.n };
  return ARENA_GAMES.filter((g) => met[g]);
}
export const roundsOf = (r: Realm): number => Object.values(r.arena?.n ?? {}).reduce((a, b) => a + b!, 0);
/** One more round played. `score`: a drum jam's. */
export function noteRound(r: Realm, g: ArenaGame, today: string, score = 0): Realm {
  const was = r.arena ?? newArena(), high = keepScore(was.high ?? [], score);
  return { ...r, arena: { ...was, ...(high.length ? { high } : {}), n: { ...was.n, [g]: (was.n[g] ?? 0) + 1 }, days: was.days + (was.last === today ? 0 : 1), last: today } };
}
/** A level of the drum jam is over: saved right then, so a closed tab loses nothing. `sweet`: every fact of it was on the beat. */
export function noteLevel(r: Realm, x: { n: number; own: boolean; won: boolean; rank: number; clean: boolean; sweet: boolean }): Realm {
  const was = r.arena ?? newArena(), far = [...(was.far ?? [0, 0])] as [number, number], rank = Math.max(was.rank ?? 0, x.rank), clean = (was.clean ?? 0) + (x.won && x.clean ? 1 : 0);
  if (x.won) far[x.own ? 1 : 0] = Math.max(far[x.own ? 1 : 0], x.n);
  const sweet = x.sweet ? [...new Set([...(was.sweet ?? []), x.n])].sort((a, b) => a - b).slice(0, 60) : was.sweet;
  return { ...r, arena: { ...was, ...(far.some(Boolean) ? { far } : {}), ...(rank ? { rank } : {}), ...(clean ? { clean } : {}), ...(sweet?.length ? { sweet } : {}) } };
}
export const pickLevel = (r: Realm, level: Rank): Realm => ({ ...r, arena: { ...(r.arena ?? newArena()), level } });
export const arenaProblem = (v: unknown): boolean => {
  const x = v as ArenaLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return !(x && typeof x === 'object' && x.n && typeof x.n === 'object' && Object.entries(x.n).every(([k, n]) => ARENA_GAMES.includes(k as ArenaGame) && whole(n)) && Array.isArray(x.best) && x.best.length === RANKS.length && x.best.every((b, k) => Array.isArray(b) && b.length === 2 && b.every((n) => whole(n) && n <= RANKS[k].facts))
    && (x.rights === undefined || (Array.isArray(x.rights) && x.rights.length === RANKS.length && x.rights.every((n, k) => whole(n) && n <= RANKS[k].facts))) && (x.clean === undefined || whole(x.clean)) && (x.tiers === undefined || (Array.isArray(x.tiers) && x.tiers.length === RANKS.length && x.tiers.every((n) => whole(n) && n < TIERS.length))) && (x.scores === undefined || (Array.isArray(x.scores) && x.scores.length === RANKS.length && x.scores.every((l) => Array.isArray(l) && l.length <= KEEPS && l.every((n) => whole(n) && n < 1e6))))
    && (x.far === undefined || (Array.isArray(x.far) && x.far.length === 2 && x.far.every((n) => whole(n) && n < 1000))) && (x.high === undefined || (Array.isArray(x.high) && x.high.length <= KEEPS && x.high.every(whole))) && (x.rank === undefined || (whole(x.rank) && x.rank < TIERS.length)) && (x.sweet === undefined || (Array.isArray(x.sweet) && x.sweet.length <= 60 && x.sweet.every((n) => whole(n) && n > 0 && n < 1000)))
    && [1, 2, 3, 4].includes(x.level) && [0, 1, 2, 3, 4].includes(x.top) && whole(x.days) && typeof x.last === 'string' && x.last.length <= 10 && (x.any === undefined || x.any === true) && (x.pick === undefined || (x.any === true && FIGHTERS.includes(x.pick))));
};

/** Hank's three orders, sorted for practice: they count for story plans, and that's all. The day's real stall and its silvers are still there. */
export function practiceCarts(r: Realm, step: number, misses: number, packs: string[]): { realm: Realm; line: string } {
  const x = packCarts(r, step, misses, packs), up = /Step \d+ of story plans is done.*$/.exec(x.line)?.[0] ?? '';
  return { realm: { ...r, plans: { ...x.realm.plans!, cart: r.plans?.cart } }, line: up };
}

/** How many of a unit make a level's band: about the same strength, whoever they are. */
export const bandOf = (unit: UnitId, level: Rank): number => Math.max(1, RANKS[level - 1].strength.div(Q.dec(UNITS[unit].strength)).add(Q.of(1, 2)).floor());
/** A practice fight at a level, new each time. */
export function practiceFight(unit: UnitId, level: Rank, seed: number): { army: Slots; monster: Monster } {
  const g = rng(seed), k = g.int(0, 2), many = bandOf(unit, level);
  const army: Slots = [null, null, null, null, null, null, null], left = Math.ceil(many / 2);
  army[2] = { unit, count: left }; if (many - left) army[4] = { unit, count: many - left };
  return { army, monster: { id: 1, kind: 'lair', unit: RANKS[level - 1].foes[k], count: FOE_COUNTS[unit]![level - 1][k], x: 0, y: 0 } };
}

/** What a run came to, in words: never a grade, and next to nobody but the student's own record. `won`: the highest level won this time; `far`: the highest before it; `at`: the level it was stopped in, if it was. */
export function runWords(won: number, far: number, outs: Outcome[], own: boolean, at = 0): string[] {
  const right = outs.filter((x) => x === 'on' || x === 'off').length, on = outs.filter((x) => x === 'on').length;
  return [
    won ? `You won level ${won}${won > far ? (far ? ', your farthest yet!' : '!') : '.'}` : at ? `You stopped partway through level ${at}.` : 'That one got away, and everyone shook hands.',
    `${right} of ${outs.length} right${own ? '' : `, and ${on === right && right > 2 ? `all ${on}` : `${on} of them`} on the beat`}.${far && won <= far ? ` Your farthest is level ${far}.` : ''}`,
  ];
}
