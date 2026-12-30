/**
 * Verde · what stands on a number line (M4c) [Sean 12/29, 9:27 PM: "with Rusty's scouting the number line could be almost more built
 * into a landscape or minigame like the player is actually scouting. And the benchmark points on the line could be smaller/larger
 * packs of monsters, buildings at various levels of completion, a spell less/more charged, etc."].
 *
 * The rules, with no screen code (trailview.ts draws them). Two promises the pictures have to keep:
 *
 * - **Everything stands at its real number.** 4 wolves are at 4.8, because 4 × 1.2 = 4.8. A slab of 8 square yards is at 8, and drawn
 *   four times as big as one of 2. Every one has its number under it, so nobody has to count wolves to read the line (in a study of
 *   younger students, pictures to count pulled eyes off the axis: Kaminski & Sloutsky 2013).
 * - **They never give the answer away.** Where landmarks stand depends on the line, not on the answer, and the army stays on the line
 *   however close the monsters turn out to be.
 *
 * Lines that place a given number (comparing, rounding, one fraction) keep only their ends labeled, as on the class's paper number line,
 * so a student's early pins and late ones can be compared: the scenery changes there, and nothing else does.
 */
import { Q } from '../math/rational';
import { UNITS, foeName, isMixed, type Monster, type UnitId } from './army';
import type { PeopleId } from './data';
import type { Field } from './fields';
import { partLine, type Landmark, type PinLine, type PinScene } from './pins';
import { partDue } from './halls';
import type { Realm, Works } from './realm';

const plural = (n: number, u: UnitId) => `${n} ${n === 1 ? UNITS[u].name : UNITS[u].plural}`;
const say = (l: PinLine, q: Q) => (l.decimal ? q.toDecimal() : q.toMixed());

/** Two places to stand something, one low and one high: 2 tenths and 8 tenths of the way along, or 1/4 and 3/4 on a short line of fractions. */
export const lowHigh = (l: PinLine): [Q, Q] => (l.decimal || !l.hi.lt(Q.int(5)) ? [l.hi.mul(Q.of(1, 5)), l.hi.mul(Q.of(4, 5))] : [l.hi.mul(Q.of(1, 4)), l.hi.mul(Q.of(3, 4))]);

export interface Scouted { m: Monster; field: Field; army: Q; armyUnit: UnitId; armyN: number; foes?: string; ours?: string; town?: boolean }
/** Rusty's trail: the army at its strength, and a small and a large pack of the same monsters at theirs. A mixed band, or a town with towers, has no "each one" to count by. */
export function scoutScene(l: PinLine, s: Scouted): PinScene {
  const foes = s.foes ?? foeName(s.m), who = l.targets.map((t) => (l.targets.length > 1 && t.v.eq(s.army) && (t !== l.targets[1] || !l.targets[0].v.eq(s.army)) ? { pic: 'army' as const, unit: s.armyUnit, n: s.armyN, name: s.ours ?? 'Your army' } : { pic: 'foe' as const, unit: s.m.unit, n: s.m.count, name: foes }));
  const marks: Landmark[] = [];
  if (l.land) {
    const room = l.hi.mul(Q.of(1, 8)), onLine = !s.army.gt(l.hi.mul(Q.of(19, 20)));
    if (onLine) marks.push({ v: s.army, label: s.army.toDecimal(1), note: s.ours ?? 'Your army', pic: 'army', unit: s.armyUnit, n: s.armyN });
    if (!s.town && !isMixed(s.m)) {
      const each = Q.dec(UNITS[s.m.unit].strength);
      for (const at of lowHigh(l)) {
        const n = Math.max(1, at.div(each).add(Q.of(1, 2)).floor()), v = each.mul(Q.int(n));
        if (v.gt(l.hi.mul(Q.of(9, 10))) || marks.some((k) => (k.v.gt(v) ? k.v.sub(v) : v.sub(k.v)).lt(room))) continue;
        marks.push({ v, label: v.toDecimal(1), note: plural(n, s.m.unit), pic: 'pack', unit: s.m.unit, n });
      }
    }
  }
  return { kind: 'scout', field: s.field, marks, who };
}

/** The building site: slabs of stone for an area, a plank for a length. Anything else has the site itself. */
export function yardScene(l: PinLine, people: PeopleId, shows: 'area' | 'length' | null): PinScene {
  const marks: Landmark[] = !l.land || !shows ? [] : (shows === 'area' ? lowHigh(l) : [l.hi.mul(Q.of(1, 2))]).map((v) => ({ v, label: say(l, v), note: `${v.lt(Q.int(1)) && !l.decimal ? 'of a ' : ''}${shows === 'area' ? 'square ' : ''}yard${v.eq(Q.int(1)) || (v.lt(Q.int(1)) && !l.decimal) ? '' : 's'}`, pic: shows === 'area' ? 'pad' : 'plank' }));
  return { kind: 'yard', people, marks, ...(shows ? { unit: shows } : {}) };
}

/** Cornelius's shelf: an empty flask at 0, and a full one at the end. */
export const shelfScene = (): PinScene => ({ kind: 'shelf', marks: [] });
/** Something on its way: a building from an empty lot to its opening day, or a spell from dark to full. */
export const lotScene = (x: { people?: PeopleId; building?: string }): PinScene => ({ kind: 'lot', marks: [], ...x });

/* ---------------------------------------------------------------- how far along? (one guess a day) */

/** Something going up or gathering, and how much of it is done: 4 of 7 work, or 8 of 12 charge. */
export interface Along { kind: 'building' | 'spell'; id: string; town: number; done: Q; need: Q; work?: Works }
/** How many lines a student has pinned: the daily guess waits until the number line is an old friend. */
const pinned = (r: Realm) => (r.pins?.n ?? 0) + Object.values(r.pins?.land ?? {}).reduce((n, x) => n + x![0], 0);
export const ALONG_AFTER = 3;
/** The day's one guess is still there: a silver for a close one, so a realm of twelve towns pays the same as a realm of one. */
export const canGuess = (r: Realm): boolean => !r.teacher.noPins && r.howFar !== r.day && pinned(r) >= ALONG_AFTER;
const along = (x: Along): Along | null => (partLine(x.done, x.need) ? x : null);
/** A building in this town that's partway up. One with a part to work out keeps its gold button instead. */
export const buildingAlong = (r: Realm, town: number, id: string): Along | null => {
  const w = canGuess(r) ? r.works.find((z) => z.town === town && z.id === id) : undefined;
  return !w || partDue(w, r.day) ? null : along({ kind: 'building', id, town, done: Q.fromJSON(w.done), need: Q.int(w.need), work: w });
};
export const spellAlong = (r: Realm): Along | null => {
  const c = canGuess(r) ? r.magic?.charging : undefined;
  return !c ? null : along({ kind: 'spell', id: c.spell, town: c.town, done: Q.int(c.done), need: Q.int(c.need) });
};
