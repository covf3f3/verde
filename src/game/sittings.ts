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

/** [start (ms), seconds of play, finished, right the first time, missed, win-backs tried, win-backs right, pins and guesses] */
export type Sit = number[];
export interface Sits { last: number; from: number[]; list: Sit[] } // `from`: the totals when this sitting began
export const SIT_GAP = 30 * 60_000, IDLE = 2 * 60_000, SITS_KEPT = 40;

const sum = (rows: (number[] | undefined)[], k: number) => rows.reduce((n, r) => n + (r?.[k] ?? 0), 0);
/** Everything the realm has counted so far: finished, first, missed, twins tried, twins right, pins. A missed problem that was won back is finished and still missed. */
export function totals(r: Realm): number[] {
  const rows = Object.values(r.tally).flatMap((x) => x ?? []), outcomes = [0, 1, 2, 3].map((k) => sum(rows, k)), w = Object.values(r.wins ?? {});
  return [outcomes.reduce((a, b) => a + b, 0), outcomes[0], outcomes[3], sum(w, 0) + sum(w, 1), sum(w, 0), (r.pins?.n ?? 0) + sum(Object.values(r.pins?.land ?? {}), 0)];
}
/** A save at this moment: the sitting goes on, or a new one begins. */
export function tick(r: Realm, at: number): Realm {
  const s = r.sits, now = totals(r), goes = !!s && at - s.last < SIT_GAP && at >= s.last;
  const from = goes ? s.from : now, row = goes ? s.list[s.list.length - 1] : [at, 0];
  const next: Sit = [row[0], row[1] + (goes ? Math.round(Math.min(at - s.last, IDLE) / 1000) : 0), ...now.map((n, k) => Math.max(0, n - from[k]))];
  return { ...r, sits: { last: at, from, list: [...(goes ? s.list.slice(0, -1) : s?.list ?? []), next].slice(-SITS_KEPT) } };
}
/** The sittings long enough to say something: 10 minutes or more. */
export const longSits = (r: Realm): Sit[] => (r.sits?.list ?? []).filter((x) => x[1] >= ENOUGH.minutes * 60);
const middle = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[k] : Math.floor((s[k - 1] + s[k]) / 2); };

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
