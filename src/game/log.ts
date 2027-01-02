/** The Log's rows (M3k): one student's numbers, in the order the January data log asks for them. No screen code; growth.ts shows them. */
import { SKILL_UNIT, today } from '../math/skills';
import type { SkillId } from '../math/problem';
import { addDays } from '../math/calendar';
import { dayOf } from '../math/rest';
import type { Realm } from './realm';
import { skillState } from './mathmove';
import { averageOf } from './pins';
import { picksRight, planCount, plansOf } from './plans';
import { drumsOf } from './sittings';
import { restOf } from './drumtime';

export const SKILL_ORDER: SkillId[] = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'];
/** The units with a skill in Verde, in order: a page each on Look What I Can Do, and a group each in the teacher's lists. */
export const UNITS_SHOWN = [...new Set(SKILL_ORDER.map((s) => SKILL_UNIT[s]))].sort((a, b) => a - b);

/**
 * This student's numbers in the order Sean's January data log asks for them (M3k) [Sean 12/24, 4:34 PM: "make sure I am bringing
 * back data in an actionable format"]. No names on it, so a photo of the screen is safe to work from: ruler and realm names stay
 * off this tab, because a student may have typed their own.
 */
export const LOG_DAYS = 14;
/** A unit's problems in the last LOG_DAYS days: how many were right on the first try, and how many there were. */
export function unitTries(r: Realm, unit: number): [number, number] {
  const from = addDays(today(), -LOG_DAYS), all = SKILL_ORDER.filter((s) => SKILL_UNIT[s] === unit).flatMap((s) => skillState(r, s).history.filter((a) => dayOf(a.at) > from));
  return [all.filter((a) => a.outcome === 'first').length, all.length];
}
export function logRows(r: Realm): [string, string][] {
  const pv = (n: number) => unitTries(r, n).join(' of ');
  const wins = Object.values(r.wins ?? {}).reduce((t, w) => t.map((n, k) => n + (w?.[k] ?? 0)), [0, 0, 0]), ev = r.eventCounts?.first ?? [0, 0, 0], out = r.stories?.out ?? [0, 0, 0];
  const checks = Object.values(r.reviews ?? {}).reduce((t, w) => t.map((n, k) => n + (w?.[k] ?? 0)), [0, 0, 0, 0]), pins = r.pins, asks = r.stories?.asks ?? {}, ask = (k: 'of' | 'total' | 'equal') => `${asks[k]?.[0] ?? 0} of ${(asks[k]?.[0] ?? 0) + (asks[k]?.[1] ?? 0)}`;
  const time = drumsOf(r);
  return [
    ['Game day', String(r.day)],
    ...UNITS_SHOWN.map((n): [string, string] => [`Unit ${n} first tries, last ${LOG_DAYS} days`, pv(n)]),
    ['Win-backs: right / missed / skipped', wins.join(' / ')],
    ['Stories: right / other operation / other mistake', [ev[0] + out[0], ev[2] + out[2], ev[1] + out[1]].join(' / ')],
    ['Checks right on the first try: first ones, then later ones', `${checks[0]} of ${checks[0] + checks[1]}, then ${checks[2]} of ${checks[2] + checks[3]}`],
    ['Number line: first ten pins / latest ten', pins && pins.n >= 20 ? `${averageOf(pins.early)}% / ${averageOf(pins.late)}% off` : `not yet (${pins?.n ?? 0} of 20 pins)`],
    ['Story plans: first picks right, first ten / latest ten', planCount(r) >= 20 && plansOf(r).early.length + plansOf(r).late.length >= 20 ? `${picksRight(plansOf(r).early)[0]} of 10 / ${picksRight(plansOf(r).late)[0]} of 10` : `not yet (${planCount(r)} of 20 plans)`],
    ['Flowchart taps right: part of what / the total / equal parts', `${ask('of')} / ${ask('total')} / ${ask('equal')}`],
    [`Minutes, last ${LOG_DAYS} days: arena drums / realm drums / the rest`, time[0] ? `${time[2]} / ${time[3]} / ${restOf(time)}` : 'not yet'],
  ];
}
