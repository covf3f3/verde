/**
 * Verde · the student's own math, carried from realm to realm [Sean 12/27: "Is there a way for the game to keep track of the
 * player's math levels across plays? … I don't want the math level matching to reset every time"].
 *
 * A realm is the game's; the math is the student's. Every realm keeps its own copy of the student's math (CARRIED), and one more
 * copy sits beside the realms on the device and in the student's account, in a slot of its own ('math': save.ts). It stays when
 * realms are removed. Opening or planting a realm takes on the newest copy, by the clock (`at`), so a student with two realms has
 * one set of steps, and so does a student who removed the last one.
 *
 * Whose math it is (`id`): realms from one player share an id. A realm someone else plays (a teacher trying the game, a brother or
 * sister at home) has an id of its own, and neither reads nor writes the shared copy: the teacher's Settings set that. A realm from
 * before this, when a shared copy already exists, also stays on its own, because it may be somebody else's.
 *
 * No screen code, and nothing here leaves the device and the student's own account.
 */
import type { Realm } from './realm';

/** What belongs to the student and not to the realm: the ladder, the steps and what they earned, the teacher's settings for this student, and the counts for the teacher view. */
export const CARRIED = ['skills', 'steps', 'gifts', 'keepsakes', 'title', 'teacher', 'tally', 'wins', 'ideas', 'strange', 'reading', 'eventCounts', 'stories', 'reviews', 'pins', 'trophies', 'unveiled', 'facts', 'arena'] as const;
export type Carried = Pick<Realm, (typeof CARRIED)[number]>;

/** On a realm: whose math it holds, when that math last changed, and how many realms it has been through. */
export interface MathLink { id: number; at: number; realms: number }
/** The shared copy. */
export interface MathRecord extends MathLink { v: 1; math: Partial<Carried> }

const LINK_KEYS = ['id', 'at', 'realms'] as const;
export const linkOk = (x: unknown): x is MathLink => !!x && typeof x === 'object' && LINK_KEYS.every((k) => Number.isInteger((x as MathLink)[k]) && (x as MathLink)[k] >= 0);
/** Whether this looks like a shared copy. What's inside is checked on a realm (realmProblem), after it's taken on. */
export const recordOk = (x: unknown): x is MathRecord => linkOk(x) && (x as MathRecord).v === 1 && !!(x as MathRecord).math && typeof (x as MathRecord).math === 'object' && Object.keys((x as MathRecord).math).every((k) => (CARRIED as readonly string[]).includes(k));

const mathOf = (r: Realm): Partial<Carried> => Object.fromEntries(CARRIED.filter((k) => r[k] !== undefined).map((k) => [k, r[k]])) as Partial<Carried>;
/** The shared copy as this realm has it, or null for a realm that isn't linked yet. */
export const recordOf = (r: Realm): MathRecord | null => (r.math?.id && !r.demo ? { v: 1, ...r.math, math: mathOf(r) } : null);

/** Whether the student's math is any different in `b`. Realms are never changed in place, so a part that's the same is the same object. */
export const mathChanged = (a: Realm, b: Realm): boolean => CARRIED.some((k) => a[k] !== b[k]);
/** `b` after `a`, with the time on it if the student's math changed. */
export const stamped = (a: Realm, b: Realm, now: number): Realm => (b.math && a !== b && mathChanged(a, b) ? { ...b, math: { ...b.math, at: Math.max(now, b.math.at + 1) } } : b);

/** Whether a student has done any math here yet: a problem counted, a step begun or passed, or a pin. */
export const hasMath = (r: Partial<Carried>): boolean => Object.values(r.tally ?? {}).some((rows) => rows!.some((row) => row.some((n) => n > 0)))
  || Object.values(r.skills ?? {}).some((s) => s!.seen > 0 || s!.rung > 1) || Object.values(r.steps ?? {}).some((d) => d!.length > 0) || !!r.pins?.n;

/** This realm's math moves so far, as its own counts have them: right for a realm nobody's math has been carried into. */
export const movesSoFar = (r: Realm): number => Object.values(r.tally ?? {}).flat().reduce((n, row) => n + row[0] + row[1] + row[2] + row[3], 0) + Object.values(r.wins ?? {}).reduce((n, w) => n + (w ? w[0] + w[1] : 0), 0)
  + (r.insight ? [...r.insight.right, ...r.insight.wrong].reduce((n, x) => n + x, 0) : 0); // an advisor's work checked is a math move too (M3a)

/** This realm with the shared copy's math in place of its own. `before` (the counts from before 12/22) belongs to the realm's own old counts, so it goes. */
function takeOn(r: Realm, rec: MathRecord, realms = rec.realms): Realm {
  const { before: _old, ...rest } = r;
  return { ...rest, ...rec.math, math: { id: rec.id, at: rec.at, realms } };
}

/**
 * A realm as it opens, with the newest copy of its player's math. `rec`: the shared copy; null when there is none; undefined when
 * the account couldn't be asked, so nobody knows (then nothing is decided, and the next opening tries again).
 */
export function joined(r0: Realm, rec: MathRecord | null | undefined, now: number): Realm {
  const r = r0.mathMoves === undefined ? { ...r0, mathMoves: movesSoFar(r0) } : r0;
  if (rec === undefined || r.demo) return r; // a demo's math is made up: it neither gives nor takes
  if (!r.math?.id) {
    if (!rec) return { ...r, math: { id: now, at: now, realms: 1 } }; // the first one: its math becomes the shared copy
    if (r.math || !hasMath(r)) return takeOn(r, rec, rec.realms + 1); // planted while the account was away, or nothing to lose
    return { ...r, math: { id: now, at: now, realms: 1 } }; // from before this, and maybe somebody else's: it stays on its own
  }
  return rec && rec.id === r.math.id && rec.at > r.math.at ? takeOn(r, rec) : r;
}
/** A new realm for the player whose math this is. */
export const planted = (r: Realm, rec: MathRecord | null | undefined, now: number): Realm =>
  rec ? { ...takeOn(r, rec, rec.realms + 1), math: { id: rec.id, at: Math.max(now, rec.at + 1), realms: rec.realms + 1 } } : { ...r, math: rec === null ? { id: now, at: now, realms: 1 } : { id: 0, at: 0, realms: 1 } };

/** Someone else plays this realm: math of its own from step 1. The teacher's settings stay, since they were made here. */
export const onItsOwn = (r: Realm, fresh: Realm, now: number): Realm => {
  const { stories: _s, reviews: _r, pins: _p, before: _b, trophies: _t, unveiled: _u, facts: _f, arena: _a, ...rest } = r;
  return { ...rest, ...Object.fromEntries(CARRIED.filter((k) => fresh[k] !== undefined).map((k) => [k, fresh[k]])), teacher: r.teacher, ...(fresh.eventCounts ? { eventCounts: { ...fresh.eventCounts, day: r.day } } : {}), math: { id: now, at: now, realms: 1 } };
};
/** This realm goes back to sharing the student's math: the shared copy replaces its own. */
export const sharing = (r: Realm, rec: MathRecord): Realm => takeOn(r, rec, rec.realms + 1);

/** Counts in the teacher view that say "since day 12" can cover several realms: then they say so. */
export const sinceWords = (r: Realm, day: number): string => ((r.math?.realms ?? 1) > 1 ? `In all ${r.math!.realms} realms` : `Since day ${day}`);
