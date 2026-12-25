/**
 * Verde · the second half of Unit 3 on the real calendar: which math comes up, for three made-up students (M3k).
 *
 *   npx tsx tools/game/winter.ts [realms, 30]
 *
 * January 4 to March 5, 2027, three sittings a week and 5 game days a sitting, with every skill opening on its own day, skills
 * resting (math/rest.ts) and the unit the class is in coming first (mathmove.ts, leastPracticed) [Sean 12/24, 4:27 PM: "based
 * on that data, I agree with building both the rest and the more frequent focus on the current unit"].
 *
 * The students, the days and the pace are Claude's assumptions, not anyone's real numbers. Compare settings; don't read a
 * number as a real class. The gates (tests/calendar.test.ts): from the day it opens, every new skill comes up at least 6 times
 * in six game weeks, and every older one at least twice.
 */
import { rng } from '../../src/math/rng';
import type { SkillId } from '../../src/math/problem';
import { LATER_SKILLS, SKILL_UNIT, packsBy, setToday } from '../../src/math/skills';
import { addDays, schoolYear, unitOn } from '../../src/math/calendar';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { openSkills, recordMove, restNow } from '../../src/game/mathmove';
import { playedBefore } from '../../src/game/guide';
import { mathDay } from './shares';

/** How often a first try is right, on a skill taught before January and on one just taught. */
export const STUDENTS: Record<string, [number, number]> = { 'still learning': [0.65, 0.55], 'on the way': [0.88, 0.65], 'nearly there': [0.93, 0.85] };
export interface Winter { total: number; first: number; unit3Feb: number; skills: Partial<Record<SkillId, number>>; least: Partial<Record<SkillId, number>>; rested: Partial<Record<SkillId, number>>; checks: number[] }

/** `rest` and `unit` off compare the rules with the game as it was before M3k. */
export function winter(student: string, market: 1 | 99, realms = 30, noRest = false): Winter {
  const [known, now] = STUDENTS[student], out: Winter = { total: 0, first: 0, unit3Feb: 0, skills: {}, least: {}, rested: {}, checks: [0, 0, 0, 0] }, real = Date.now, opens = schoolYear('2027-01-04').opens;
  const opened: Partial<Record<SkillId, string>> = { divd: opens.decdiv, share: opens.shares, fmul: opens.fracmul, farea: opens.fracarea, scale: opens.scaling, fword: opens.fracwords, udiv: opens.unitdiv };
  let feb = 0, feb3 = 0;
  try {
    for (let k = 0; k < realms; k++) {
      const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'wayfinder'] }, dice = rng(k * 7919 + 11);
      let r: Realm = { ...foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), guide: playedBefore() }, d = 20, clock = 0;
      r = { ...r, teacher: { ...r.teacher, noRest }, towns: r.towns.map((t) => ({ ...t, citizens: 12 })) };
      const at: Partial<Record<SkillId, number[]>> = {}, openDay: Partial<Record<SkillId, number>> = {};
      for (let week = 0; week < 9; week++) for (const off of [0, 2, 4]) {
        const day = addDays('2027-01-04', week * 7 + off), [y, m, x] = day.split('-').map(Number);
        setToday(day);
        clock = new Date(y, m - 1, x, 10).getTime();
        Date.now = () => (clock += 60000);
        const packs = packsBy(day);
        for (const s of openSkills(packs)) openDay[s] ??= d + 1;
        for (let i = 0; i < 5; i++) r = mathDay(r, ++d, k, packs, market, dice, (r1, _place, p) => {
          const s = p.skill, right = dice.chance(LATER_SKILLS.includes(s) ? now : known);
          (at[s] ??= []).push(d);
          out.total++; out.first += right ? 1 : 0; out.skills[s] = (out.skills[s] ?? 0) + 1;
          if (day >= '2027-02-01') { feb++; if (SKILL_UNIT[s] === unitOn(day).n) feb3++; }
          return recordMove(r1, s, right ? 'first' : dice.chance(0.6) ? 'second' : 'missed', undefined, packs).realm;
        });
      }
      for (const s of openSkills(packsBy())) {
        const from = openDay[s]!, n = (at[s] ?? []).filter((x) => x >= from && x < from + 42).length, whole = !opened[s] || from + 42 <= d; // the last lessons have fewer days left
        if (whole) out.least[s] = Math.min(out.least[s] ?? Infinity, n);
        if (restNow(r, s).state !== 'awake') out.rested[s] = (out.rested[s] ?? 0) + 1;
      }
      for (const c of Object.values(r.reviews ?? {})) c!.forEach((n, i) => { out.checks[i] += n; });
    }
  } finally { Date.now = real; setToday(null); }
  for (const s of Object.keys(out.skills) as SkillId[]) out.skills[s]! /= realms;
  return { ...out, total: out.total / realms, first: out.first / realms, unit3Feb: feb3 / feb };
}

if (process.argv[1]?.endsWith('winter.ts')) {
  const n = Number(process.argv[2] ?? 30), f = (x: number) => x.toFixed(1), list = (o: Partial<Record<SkillId, number>>, g: (x: number) => string = f) => Object.entries(o).sort((a, b) => b[1]! - a[1]!).map(([a, b]) => `${a} ${g(b!)}`).join(', ');
  for (const who of Object.keys(STUDENTS)) for (const [how, market] of [['trades daily', 1], ['trades on Harvest Day only', 99]] as const) {
    const x = winter(who, market, n), y = winter(who, market, n, true);
    console.log(`\n${who}, ${how}: ${f(x.total)} problems, ${Math.round((100 * x.first) / x.total)}% right on the first try. In February, ${Math.round(100 * x.unit3Feb)}% were Unit 3 (${Math.round(100 * y.unit3Feb)}% with no resting).`);
    console.log(`  each skill: ${list(x.skills)}\n  the fewest in any realm, in the six game weeks after it opened: ${list(x.least, String)}\n  resting on March 5, of ${n}: ${list(x.rested, String)}; checks right the first time, not, later right, not: ${x.checks.join(', ')}`);
  }
}
