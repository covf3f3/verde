/**
 * Verde · sittings (M4c) [Sean 12/29: "Problems solved and attempted per game session"]. A sitting starts when a realm opens and ends
 * after half an hour with nothing done. Nothing here watches the clock on its own: each save says "still here", and a gap of more than
 * two minutes counts as two, so a Chromebook left open during lunch doesn't look like an hour of play.
 *
 * What a sitting holds is the realm's own totals now, less its totals when the sitting began, so nothing is counted twice and no card
 * has to report here. They stay in the save, like everything else. The class line sends three numbers (classlink.ts), never the times.
 */
import { skillState } from './mathmove';
import type { SkillId } from '../math/problem';
import type { Realm } from './realm';
import { ENOUGH, type Facts } from './goals';
import { dayOf } from '../math/rest';
import { addDays } from '../math/calendar';
import { SKILLS, today } from '../math/skills';
import { averageOf } from './pins';
import { DRUM_LOOK, type DrumTime } from './drumtime';

/** [start (ms), seconds of play, finished, right the first time, missed, win-backs tried, win-backs right, pins and guesses] */
export type Sit = number[];
/** `from`: the totals when this sitting began. `drums` (M5h): [start, seconds on the arena's drums, seconds on the realm's], for each sitting that began since drum time was
 * counted. It's apart from `list` on purpose: an older game checks every row there for eight numbers, and a Chromebook can be a version behind for half a day. */
export interface Sits { last: number; from: number[]; list: Sit[]; drums?: number[][] }
export const SIT_GAP = 30 * 60_000, IDLE = 2 * 60_000, SITS_KEPT = 40;

const sum = (rows: (number[] | undefined)[], k: number) => rows.reduce((n, r) => n + (r?.[k] ?? 0), 0);
/** Everything the realm has counted so far: finished, first, missed, twins tried, twins right, pins. A missed problem that was won back is finished and still missed. */
export function totals(r: Realm): number[] {
  const rows = Object.values(r.tally).flatMap((x) => x ?? []), outcomes = [0, 1, 2, 3].map((k) => sum(rows, k)), w = Object.values(r.wins ?? {});
  return [outcomes.reduce((a, b) => a + b, 0), outcomes[0], outcomes[3], sum(w, 0) + sum(w, 1), sum(w, 0), (r.pins?.n ?? 0) + sum(Object.values(r.pins?.land ?? {}), 0)];
}
/** A save at this moment: the sitting goes on, or a new one begins. `beat`: milliseconds on the drums since the last save (drumtime.ts), the arena's and the realm's. */
export function tick(r: Realm, at: number, beat: readonly [number, number] = [0, 0]): Realm {
  const s = r.sits, now = totals(r), goes = !!s && at - s.last < SIT_GAP && at >= s.last;
  const from = goes ? s.from : now, row = goes ? s.list[s.list.length - 1] : [at, 0];
  const gap = goes ? at - s.last : 0, secs = Math.round(Math.min(gap, IDLE) / 1000), part = (ms: number) => (gap ? Math.round((Math.min(ms, gap) * Math.min(gap, IDLE)) / gap / 1000) : 0); // a long gap counts as two minutes, and the drums' share of it shrinks the same way
  const next: Sit = [row[0], row[1] + secs, ...now.map((n, k) => Math.max(0, n - from[k]))], list = [...(goes ? s.list.slice(0, -1) : s?.list ?? []), next].slice(-SITS_KEPT);
  const was = goes ? s.drums?.find((d) => d[0] === row[0]) : [row[0], 0, 0], arena = Math.min(secs, part(beat[0])), kept = new Set(list.map((x) => x[0]));
  const drums = [...(s?.drums ?? []).filter((d) => d[0] !== row[0] && kept.has(d[0])), ...(was ? [[row[0], was[1] + arena, was[2] + Math.min(secs - arena, part(beat[1]))]] : [])]; // a sitting an older game began stays unknown
  return { ...r, sits: { last: at, from, list, ...(drums.length ? { drums } : {}) } };
}
/** The sittings long enough to say something: 10 minutes or more. */
export const longSits = (r: Realm): Sit[] => (r.sits?.list ?? []).filter((x) => x[1] >= ENOUGH.minutes * 60);
const middle = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[k] : Math.floor((s[k - 1] + s[k]) / 2); };

/** Where the last two weeks' time went, from the sittings long enough to say something (M5h): what the class line sends, and the teacher view shows. */
export function drumsOf(r: Realm): DrumTime {
  const from = addDays(today(), -DRUM_LOOK.days), by = new Map((r.sits?.drums ?? []).map((d) => [d[0], d])), rows = longSits(r).filter((x) => by.has(x[0]) && dayOf(x[0]) > from);
  const mins = (f: (x: Sit) => number) => Math.round(rows.reduce((n, x) => n + f(x), 0) / 60), all = mins((x) => x[1]), arena = mins((x) => by.get(x[0])![1]);
  return [rows.length, all, arena, Math.min(all - arena, mins((x) => by.get(x[0])![2]))];
}

const tenths = (x: string) => { const [w, f = '0'] = x.split('.'); return Number(w + f[0]); };
/** One student's numbers for the goals (goals.ts). */
export function factsOf(r: Realm): Facts {
  const from = addDays(today(), -14), hist = (Object.keys(SKILLS) as SkillId[]).flatMap((s) => skillState(r, s).history.filter((a) => dayOf(a.at) > from)), long = longSits(r), w = Object.values(r.wins ?? {}), p = r.pins;
  return {
    sits: long.length, typical: middle(long.map((x) => (x[1] > ENOUGH.most * 60 ? Math.floor((x[2] * ENOUGH.most * 60) / x[1]) : x[2]))), // the goal is for 15 to 20 minutes, so a longer sitting counts by its pace
    minutes: Math.round(middle(long.map((x) => x[1])) / 60),
    first: hist.filter((a) => a.outcome === 'first').length, n: hist.length, win: [sum(w, 0), sum(w, 1), sum(w, 2)],
    pins: p && p.n >= ENOUGH.pins ? [p.n, tenths(averageOf(p.early)), tenths(averageOf(p.late))] : [p?.n ?? 0, 0, 0],
  };
}
