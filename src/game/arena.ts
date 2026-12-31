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
 * a jam has, how many on the beat win it, and which monsters come (`foes`) and how many (`FOE_COUNTS`, measured for every fighter: Auto-battle wins nearly
 * every fight at level 1 and about two in three at level 4, and good drumming tips the close ones). At a student's own pace the rhythm
 * doesn't matter, so a level is longer and its monsters are tougher. **It never changes which facts come up:** those come from the student's own record.
 * And the arena's rhythm never moves the level the drummer plays at in the realm. All four are open from the start.
 */
export const RANKS: { beat: number; facts: number; clear: number; strength: Q; foes: [UnitId, UnitId, UnitId]; says: string; own: string }[] = [
  { beat: 0, facts: 8, clear: 6, strength: Q.int(15), foes: ['mushroom', 'newt', 'wolf'], says: 'Three slow beats', own: 'A short one' },
  { beat: 2, facts: 10, clear: 8, strength: Q.int(27), foes: ['goblin', 'golem', 'newt'], says: 'Say it with the beat', own: 'A little longer' },
  { beat: 3, facts: 12, clear: 9, strength: Q.dec('37.5'), foes: ['bandit', 'iron', 'goblin'], says: 'Four rhythms', own: 'Longer still' },
  { beat: 6, facts: 15, clear: 12, strength: Q.int(54), foes: ['hydra', 'wyrm', 'iron'], says: 'Combo strings', own: 'The longest' },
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
/** Rounds of each game; the most facts right in a whole jam at each level, on the beat and at the student's own pace; the level they picked last, the highest one won, how many different days they've practiced; and, once every trophy is earned, whether any unit can be the fighter, and which one is. */
export interface ArenaLog { n: Partial<Record<ArenaGame, number>>; best: [beat: number, own: number][]; level: Rank; top: 0 | Rank; days: number; last: string; any?: true; pick?: UnitId }
export const newArena = (): ArenaLog => ({ n: {}, best: RANKS.map(() => [0, 0]), level: 1, top: 0, days: 0, last: '' });
/**
 * A bout. The opponent has 3 health for every fact in it. A right number on the beat takes 4, off the beat 3, and a miss lets the opponent take one of the
 * student's. So it's won with `clear` on the beat (6 of 8 at level 1), with every fact right at any speed, or with something between; at a pace the teacher
 * set, right is as good as on the beat. All of the facts are played either way, because the practice is the point, and the finish comes after the last one.
 * Claude's numbers. The screen shows bars, not numbers; the end says what wins one.
 */
export const BLOW = { on: 4, off: 3 } as const;
export interface Bout { foe: number; foeMax: number; me: number; meMax: number; run: number }
export const startBout = (level: Rank): Bout => { const { facts, clear } = RANKS[level - 1]; return { foe: BLOW.off * facts, foeMax: BLOW.off * facts, me: facts - clear + 1, meMax: facts - clear + 1, run: 0 }; };
/** One fact played. `run`: how many in a row have been on the beat. */
export const strikeBout = (b: Bout, out: Outcome): Bout => (out === 'on' || out === 'off' ? { ...b, foe: Math.max(0, b.foe - BLOW[out]), run: out === 'on' ? b.run + 1 : 0 } : { ...b, me: Math.max(0, b.me - 1), run: 0 });
export const wonBout = (b: Bout): boolean => b.foe === 0;
/** What it takes, for the end of one that got away. */
export const boutTakes = (level: Rank, own: boolean): string => { const { facts, clear } = RANKS[level - 1]; return own ? `${clear} of ${facts} right wins it.` : `${clear} on the beat wins it. So does getting all ${facts} right, at any speed.`; };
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
/** One more round played. `jam`: a whole one, and how many facts were right on the beat, or at their own pace. */
export function noteRound(r: Realm, g: ArenaGame, today: string, jam?: { level: Rank; right: number; own: boolean; won: boolean }): Realm {
  const was = r.arena ?? newArena(), best = was.best.map((x) => [...x] as [number, number]);
  let top = was.top;
  if (jam) { const k = jam.own ? 1 : 0; best[jam.level - 1][k] = Math.max(best[jam.level - 1][k], jam.right); if (jam.won) top = Math.max(top, jam.level) as Rank; }
  return { ...r, arena: { ...was, n: { ...was.n, [g]: (was.n[g] ?? 0) + 1 }, best, top, days: was.days + (was.last === today ? 0 : 1), last: today } };
}
export const pickLevel = (r: Realm, level: Rank): Realm => ({ ...r, arena: { ...(r.arena ?? newArena()), level } });
export const arenaProblem = (v: unknown): boolean => {
  const x = v as ArenaLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return !(x && typeof x === 'object' && x.n && typeof x.n === 'object' && Object.entries(x.n).every(([k, n]) => ARENA_GAMES.includes(k as ArenaGame) && whole(n)) && Array.isArray(x.best) && x.best.length === RANKS.length && x.best.every((b, k) => Array.isArray(b) && b.length === 2 && b.every((n) => whole(n) && n <= RANKS[k].facts))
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

/** What a jam came to, in words: never a grade, and next to nobody but the student's own best. */
export function jamWords(outs: Outcome[], own: boolean, best: number, whole: boolean): string {
  const right = outs.filter((x) => x === 'on' || x === 'off').length, on = outs.filter((x) => x === 'on').length, mine = own ? right : on;
  const did = own ? `${right} of ${outs.length} right.` : `${right} of ${outs.length} right, and ${on === right && right > 2 ? `all ${on}` : `${on} of them`} on the beat.`;
  return `${did}${!whole ? '' : mine > best && best ? ` That beats your best, which was ${best}.` : mine > best ? ' That’s your first best to beat.' : best && mine < best ? ` Your best is ${best}.` : best ? ' That ties your best.' : ''}`;
}
