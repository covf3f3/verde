/**
 * Verde · the practice arena (M5) [Sean 12/31, 2:12 AM: "Include a practice arena mode where players can go to focus purely on the fluency mechanics or
 * other minigames. Sometimes they might just have 5 minutes to jam some practice battle"]. The rules, with no screen code: arenaview.ts shows it.
 *
 * - **It's the student's own math:** the same facts, story plans and pins as in the realm, on the same steps, so practice counts and plants grow.
 * - **Nothing in the realm changes:** no gold, no soldiers, no day. Practice that paid would be the best way to play Verde, and the realm would stop
 *   being where the math matters (design doc §2.1).
 * - **Only games the student has met in the realm,** so the arena is never where something is explained for the first time, and a new student doesn't see it.
 * - A round is short and has an end. It can be stopped any time, and what was played still counts.
 */
import { UNITS, TRAINS, type Monster, type Slots, type UnitId } from './army';
import type { RulerChoice } from './data';
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { packCarts } from './plans';
import type { Outcome } from './facts';
import type { Realm } from './realm';

export type ArenaGame = 'jam' | 'battle' | 'potion' | 'stall' | 'pins';
export const ARENA_GAMES: ArenaGame[] = ['jam', 'battle', 'potion', 'stall', 'pins'];
/**
 * The four levels **[Sean 12/31, 2:28 AM: "let the student choose the level of unit, with ascending units being a higher level of difficulty, but the facts
 * remain targeted to them"]**. The student's people's four units, weakest first. A level sets the rhythm (`beat`, one of beat.ts's LEVELS), how many facts
 * a jam has, how many right clears it, and which monsters come and how many (`foes`; measured: Auto-battle wins nearly every fight at level 1 and about
 * two in three at level 4, and good drumming tips the close ones). At a student's own pace the rhythm
 * doesn't matter, so a level is longer and its monsters are tougher. **It never changes which facts come up:** those come from the student's own record.
 * And the arena's rhythm never moves the level the drummer plays at in the realm. All four are open from the start.
 */
export const RANKS: { beat: number; facts: number; clear: number; strength: Q; foes: Record<RulerChoice['people'], [UnitId, number][]>; says: string; own: string }[] = [
  { beat: 0, facts: 8, clear: 6, strength: Q.int(15), foes: { hive: [['mushroom', 13], ['newt', 10], ['wolf', 10]], bramble: [['mushroom', 13], ['newt', 10], ['wolf', 10]] }, says: 'Slow and even', own: 'A short one' },
  { beat: 2, facts: 10, clear: 8, strength: Q.int(27), foes: { hive: [['goblin', 18], ['golem', 9], ['newt', 22]], bramble: [['goblin', 16], ['golem', 7], ['newt', 19]] }, says: 'Three rhythms', own: 'A little longer' },
  { beat: 3, facts: 12, clear: 9, strength: Q.dec('37.5'), foes: { hive: [['bandit', 26], ['iron', 7], ['goblin', 31]], bramble: [['bandit', 29], ['iron', 6], ['goblin', 26]] }, says: 'Quicker', own: 'Longer still' },
  { beat: 5, facts: 15, clear: 12, strength: Q.int(54), foes: { hive: [['hydra', 9], ['wyrm', 7], ['iron', 11]], bramble: [['hydra', 7], ['wyrm', 6], ['iron', 9]] }, says: 'The fastest beat', own: 'The longest' },
];
export type Rank = 1 | 2 | 3 | 4;
/** Whose turn it is at a level: the people's own unit. */
export const unitAt = (ruler: Pick<RulerChoice, 'people'>, level: Rank): UnitId => TRAINS[ruler.people][level - 1];
/** Rounds of each game; the most facts right in a whole jam at each level, on the beat and at the student's own pace; the level they picked last, the highest one cleared, and how many different days they've practiced. */
export interface ArenaLog { n: Partial<Record<ArenaGame, number>>; best: [beat: number, own: number][]; level: Rank; top: 0 | Rank; days: number; last: string }
export const newArena = (): ArenaLog => ({ n: {}, best: RANKS.map(() => [0, 0]), level: 1, top: 0, days: 0, last: '' });
/** Potions in a visit, and pins in a round. */
export const POTIONS_A_ROUND = 3, PINS_A_ROUND = 5;
export const ARENA: Record<ArenaGame, { icon: string; name: string; what: string }> = {
  jam: { icon: '🥁', name: 'Drum jam', what: 'Math facts in a row with the cricket. Just you and the drums.' },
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
/** One more round played. `jam`: a whole one, and how many facts were right on the beat, or at their own pace. */
export function noteRound(r: Realm, g: ArenaGame, today: string, jam?: { level: Rank; right: number; own: boolean; known: number }): Realm {
  const was = r.arena ?? newArena(), best = was.best.map((x) => [...x] as [number, number]);
  let top = was.top;
  if (jam) { const k = jam.own ? 1 : 0; best[jam.level - 1][k] = Math.max(best[jam.level - 1][k], jam.right); if (jam.known >= RANKS[jam.level - 1].clear) top = Math.max(top, jam.level) as Rank; }
  return { ...r, arena: { ...was, n: { ...was.n, [g]: (was.n[g] ?? 0) + 1 }, best, top, days: was.days + (was.last === today ? 0 : 1), last: today } };
}
export const pickLevel = (r: Realm, level: Rank): Realm => ({ ...r, arena: { ...(r.arena ?? newArena()), level } });
export const arenaProblem = (v: unknown): boolean => {
  const x = v as ArenaLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return !(x && typeof x === 'object' && x.n && typeof x.n === 'object' && Object.entries(x.n).every(([k, n]) => ARENA_GAMES.includes(k as ArenaGame) && whole(n)) && Array.isArray(x.best) && x.best.length === RANKS.length && x.best.every((b, k) => Array.isArray(b) && b.length === 2 && b.every((n) => whole(n) && n <= RANKS[k].facts))
    && [1, 2, 3, 4].includes(x.level) && [0, 1, 2, 3, 4].includes(x.top) && whole(x.days) && typeof x.last === 'string' && x.last.length <= 10);
};

/** Hank's three orders, sorted for practice: they count for story plans, and that's all. The day's real stall and its silvers are still there. */
export function practiceCarts(r: Realm, step: number, misses: number, packs: string[]): { realm: Realm; line: string } {
  const x = packCarts(r, step, misses, packs), up = /Step \d+ of story plans is done.*$/.exec(x.line)?.[0] ?? '';
  return { realm: { ...r, plans: { ...x.realm.plans!, cart: r.plans?.cart } }, line: up };
}

/** A practice fight at a level, new each time. */
export function practiceFight(ruler: Pick<RulerChoice, 'people'>, level: Rank, seed: number): { army: Slots; monster: Monster } {
  const g = rng(seed), L = RANKS[level - 1], unit = unitAt(ruler, level), s = (u: UnitId) => Q.dec(UNITS[u].strength), many = L.strength.div(s(unit)).add(Q.of(1, 2)).floor();
  const army: Slots = [null, null, null, null, null, null, null], left = Math.ceil(many / 2);
  army[2] = { unit, count: left }; if (many - left) army[4] = { unit, count: many - left };
  const [foe, count] = g.pick(L.foes[ruler.people]);
  return { army, monster: { id: 1, kind: 'lair', unit: foe, count, x: 0, y: 0 } };
}

/** What a jam came to, in words: never a grade, and next to nobody but the student's own best. */
export function jamWords(outs: Outcome[], own: boolean, best: number, whole: boolean): string {
  const right = outs.filter((x) => x === 'on' || x === 'off').length, on = outs.filter((x) => x === 'on').length, mine = own ? right : on;
  const did = own ? `${right} of ${outs.length} right.` : `${right} of ${outs.length} right, and ${on === right && right > 2 ? `all ${on}` : `${on} of them`} on the beat.`;
  return `${did}${!whole ? '' : mine > best && best ? ` That beats your best, which was ${best}.` : mine > best ? ' That’s your first best to beat.' : best && mine < best ? ` Your best is ${best}.` : best ? ' That ties your best.' : ''}`;
}
