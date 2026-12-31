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
 */
import { UNITS, TRAINS, type Monster, type Slots, type UnitId } from './army';
import type { RulerChoice } from './data';
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { packCarts } from './plans';
import { FOE_COUNTS } from './arenafoes';
import type { Outcome } from './facts';
import type { Realm } from './realm';

export type ArenaGame = 'jam' | 'battle' | 'potion' | 'stall' | 'pins';
export const ARENA_GAMES: ArenaGame[] = ['jam', 'battle', 'potion', 'stall', 'pins'];
/**
 * The four levels **[Sean 12/31, 2:28 AM: "let the student choose the level of unit, with ascending units being a higher level of difficulty, but the facts
 * remain targeted to them"]**. The student's people's four units, weakest first. A level sets the rhythm (`beat`, one of beat.ts's LEVELS), how many facts
 * a jam has, how many of them are the opponent's to block, and which monsters come (`foes`) and how many (`FOE_COUNTS`, measured for every fighter: Auto-battle wins nearly
 * every fight at level 1 and about two in three at level 4, and good drumming tips the close ones). At a student's own pace the rhythm
 * doesn't matter, so a level is longer and its monsters are tougher. **It never changes which facts come up:** those come from the student's own record.
 * And the arena's rhythm never moves the level the drummer plays at in the realm. All four are open from the start.
 */
export const RANKS: { beat: number; facts: number; blocks: number; strength: Q; foes: [UnitId, UnitId, UnitId]; says: string; own: string }[] = [
  { beat: 0, facts: 8, blocks: 2, strength: Q.int(15), foes: ['mushroom', 'newt', 'wolf'], says: 'Three slow beats', own: 'A short one' },
  { beat: 2, facts: 10, blocks: 3, strength: Q.int(27), foes: ['goblin', 'golem', 'newt'], says: 'Say it with the beat', own: 'A little longer' },
  { beat: 3, facts: 12, blocks: 3, strength: Q.dec('37.5'), foes: ['bandit', 'iron', 'goblin'], says: 'Four rhythms', own: 'Longer still' },
  { beat: 6, facts: 15, blocks: 4, strength: Q.int(54), foes: ['hydra', 'wyrm', 'iron'], says: 'Combo strings', own: 'The longest' },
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
 * Rounds of each game; the most facts right in a whole jam at each level, on the beat and at the student's own pace, and at any speed when there was a beat
 * (`rights`, M5b: one record, "Best: 9", couldn't say which it was); jams won without taking a hit (`clean`); the level they picked last, the highest one won, how many different days they've practiced; and, once every trophy is earned, whether any unit can be the fighter, and which one is.
 */
export interface ArenaLog { n: Partial<Record<ArenaGame, number>>; best: [beat: number, own: number][]; rights?: number[]; clean?: number; level: Rank; top: 0 | Rank; days: number; last: string; any?: true; pick?: UnitId }
export const newArena = (): ArenaLog => ({ n: {}, best: RANKS.map(() => [0, 0]), level: 1, top: 0, days: 0, last: '' });
/**
 * A bout. A right number on the beat takes 4 of the opponent's health, and off the beat 3. They have 3 for every one of the student's attacks but one, so
 * **one miss never costs a bout, at any speed [Sean 12/31, 3:07 PM: "I think one miss should never cost a bout, but there are trophies that you can only
 * get for getting a perfect combo string, all of a specific level of difficulty on beat, perfect battle (no damage taken), etc."].**
 * A miss lets them take one of the student's, and so does a hit that isn't blocked. A block takes nothing from anyone, and one on the beat goes back at them
 * for 4. The student has two more than there are hits to block, so somebody who never blocks can still miss once. All of the facts are played either way,
 * because the practice is the point, and the finish comes after the last one. Claude's numbers. The screen shows bars, not numbers.
 */
export const BLOW = { on: 4, off: 3 } as const;
export interface Bout { foe: number; foeMax: number; me: number; meMax: number; run: number }
export const startBout = (level: Rank): Bout => { const { facts, blocks } = RANKS[level - 1], foe = BLOW.off * (facts - blocks - 1), me = blocks + 2; return { foe, foeMax: foe, me, meMax: me, run: 0 }; };
/** One fact played, the student's or the opponent's (`block`). `run`: how many in a row have been on the beat. */
export const strikeBout = (b: Bout, out: Outcome, block = false): Bout => (out === 'on' || out === 'off' ? { ...b, foe: Math.max(0, b.foe - (block && out === 'off' ? 0 : BLOW[out])), run: out === 'on' ? b.run + 1 : 0 } : { ...b, me: Math.max(0, b.me - 1), run: 0 });
export const wonBout = (b: Bout): boolean => b.foe === 0 && b.me > 0;
/** Whose turn it is: the opponent's are spread out between the student's, and the last one is always the student's, because that's the power fact. */
export const foesTurn = (level: Rank, attacks: number, blocked: number): boolean => { const { facts, blocks } = RANKS[level - 1]; return blocked < blocks && attacks >= Math.min(facts - blocks - 1, Math.round(((facts - blocks) * (blocked + 1)) / (blocks + 1))); };
/** What it takes, for the end of one that got away. */
export const boutTakes = (b: Bout, own: boolean): string => (b.me ? `One miss never costs you a bout.${own ? '' : ' A hit on the beat takes more.'}` : 'Too many hits got through. When they attack, hit the answer to block.');
/** Potions in a visit, and pins in a round. */
export const POTIONS_A_ROUND = 3, PINS_A_ROUND = 5;
export const ARENA: Record<ArenaGame, { icon: string; name: string; what: string }> = {
  jam: { icon: '🥁', name: 'Drum jam', what: 'A bout on the drums. Every right number is a hit, and on the beat hits harder.' },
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
/** The most facts right in a jam at a level when there was a beat to keep. Before M5b only the ones on the beat were kept, and those were all right. */
export const bestRight = (a: ArenaLog | undefined, level: Rank): number => Math.max(a?.rights?.[level - 1] ?? 0, a?.best[level - 1][0] ?? 0);
/** One more round played. `jam`: a whole one, how many facts were right, and how many of those were on the beat. */
export function noteRound(r: Realm, g: ArenaGame, today: string, jam?: { level: Rank; right: number; on: number; own: boolean; won: boolean }): Realm {
  const was = r.arena ?? newArena(), best = was.best.map((x) => [...x] as [number, number]), rights = RANKS.map((_, k) => bestRight(was, (k + 1) as Rank));
  let top = was.top;
  if (jam) { const k = jam.level - 1; if (jam.own) best[k][1] = Math.max(best[k][1], jam.right); else { best[k][0] = Math.max(best[k][0], jam.on); rights[k] = Math.max(rights[k], jam.right); } if (jam.won) top = Math.max(top, jam.level) as Rank; }
  const clean = (was.clean ?? 0) + (jam && jam.won && jam.right === RANKS[jam.level - 1].facts ? 1 : 0);
  return { ...r, arena: { ...was, n: { ...was.n, [g]: (was.n[g] ?? 0) + 1 }, best, ...(rights.some(Boolean) ? { rights } : {}), ...(clean ? { clean } : {}), top, days: was.days + (was.last === today ? 0 : 1), last: today } };
}
export const pickLevel = (r: Realm, level: Rank): Realm => ({ ...r, arena: { ...(r.arena ?? newArena()), level } });
export const arenaProblem = (v: unknown): boolean => {
  const x = v as ArenaLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return !(x && typeof x === 'object' && x.n && typeof x.n === 'object' && Object.entries(x.n).every(([k, n]) => ARENA_GAMES.includes(k as ArenaGame) && whole(n)) && Array.isArray(x.best) && x.best.length === RANKS.length && x.best.every((b, k) => Array.isArray(b) && b.length === 2 && b.every((n) => whole(n) && n <= RANKS[k].facts))
    && (x.rights === undefined || (Array.isArray(x.rights) && x.rights.length === RANKS.length && x.rights.every((n, k) => whole(n) && n <= RANKS[k].facts))) && (x.clean === undefined || whole(x.clean))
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

/** What a jam came to, in words: never a grade, and next to nobody but the student's own records. How many were right and how many were on the beat are two records, and each says which it is (M5b). */
export function jamWords(outs: Outcome[], own: boolean, was: { right: number; on: number }, whole: boolean): string {
  const right = outs.filter((x) => x === 'on' || x === 'off').length, on = outs.filter((x) => x === 'on').length;
  const did = own ? `${right} of ${outs.length} right.` : `${right} of ${outs.length} right, and ${on === right && right > 2 ? `all ${on}` : `${on} of them`} on the beat.`;
  if (!whole) return did;
  const up = [right > was.right ? `${right} right` : '', !own && on > was.on ? `${on} on the beat` : ''].filter(Boolean);
  if (!was.right) return right ? `${did} That’s your first record to beat.` : did;
  return `${did} ${up.length ? `New record: ${up.join(', and ')}!` : own ? `Your record is ${was.right} right.` : `Your records: ${was.right} right, and ${was.on} on the beat.`}`;
}
