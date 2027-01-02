/** The school calendar, resting skills and the unit the class is in (M3k) [Sean 12/24, 4:27 PM: "I agree with building both the rest and the more frequent focus on the current unit"]. */
import { afterEach, describe, expect, it } from 'vitest';
import { YEARS, addDays, daysBetween, schoolYear, unitOn } from '../src/math/calendar';
import { REST, dayOf, restOf } from '../src/math/rest';
import { DEFAULT_PACKS, LATER_SKILLS, PACKS, SKILLS, SKILL_UNIT, currentUnit, packOpens, packsBy, setToday } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';
import type { Attempt, SkillState } from '../src/math/ladder';
import { NEW_SKILL, leastPracticed, openSkills, recordMove, restNow } from '../src/game/mathmove';
import { newRealm, realmProblem, type Realm } from '../src/game/realm';
import { logRows } from '../src/game/log';
import type { RulerChoice } from '../src/game/data';
import { winter } from '../tools/game/winter';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const noon = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const tries = (list: [string, Attempt['outcome'], ('right' | 'missed')?][], rung = 5): SkillState => ({ rung, upStreak: 0, missStreak: 0, seen: list.length, onRung: 5, history: list.map(([day, outcome, won]) => ({ at: noon(day), rung, outcome, ...(won ? { won } : {}) })) });
const steady: [string, Attempt['outcome']][] = [['2027-01-05', 'first'], ['2027-01-05', 'second'], ['2027-01-05', 'first'], ['2027-01-06', 'first'], ['2027-01-07', 'first']];
afterEach(() => setToday('2026-12-23'));

describe('the calendar', () => {
  it('has every pack on a day inside its own unit, and the packs open in order', () => {
    for (const y of YEARS) {
      expect(Object.keys(y.opens).sort()).toEqual(PACKS.map((p) => p.id).sort());
      for (const p of PACKS) { const u = y.units.find((x) => x.n === p.unit)!; expect(y.opens[p.id] >= u.from && y.opens[p.id] <= u.to, p.id).toBe(true); }
      y.units.forEach((u, i) => { expect(u.from < u.to).toBe(true); if (i) expect(u.from > y.units[i - 1].to).toBe(true); });
      for (const day of Object.values(y.opens)) expect([0, 6]).not.toContain(new Date(`${day}T12:00:00Z`).getUTCDay()); // a school day
    }
  });
  it('opens each January and February lesson on its day, and not the day before', () => {
    const opens: [string, string][] = [['decdiv', '2027-01-11'], ['shares', '2027-01-19'], ['fracmul', '2027-01-25'], ['fracarea', '2027-01-28'], ['scaling', '2027-02-03'], ['fracwords', '2027-02-08'], ['mixedarea', '2027-02-12'], ['unitdiv', '2027-02-12']];
    for (const [id, day] of opens) { expect(packOpens(id)).toBe(day); expect(packsBy(day)).toContain(id); expect(packsBy(addDays(day, -1))).not.toContain(id); }
    expect(packsBy('2026-12-23').sort()).toEqual([...DEFAULT_PACKS].sort());
  });
  it('knows the unit through breaks and the summer', () => {
    for (const [day, n] of [['2026-09-01', 1], ['2026-10-02', 1], ['2026-12-24', 3], ['2027-02-27', 3], ['2027-03-01', 4], ['2027-04-08', 4], ['2027-07-04', 5]] as const) expect(unitOn(day).n, day).toBe(n);
  });
  it('makes next year from this one until it has its own table, on the same weekdays, and says it’s a guess', () => {
    const y = schoolYear('2027-10-20');
    expect([y.guess, y.name, y.starts]).toEqual([true, '2027–28', '2027-08-11']);
    expect(schoolYear('2027-08-10').name).toBe('2026–27');
    expect(schoolYear('2027-05-01').guess).toBe(false);
    for (const [id, day] of Object.entries(y.opens)) expect(daysBetween(YEARS[0].opens[id], day)).toBe(364);
    expect(packsBy('2027-10-20')).toEqual(['unit2']); // the new class starts over, one lesson at a time
    expect(packsBy('2027-08-20')).toEqual(['unit2']); // nothing for Unit 1 yet, and a card always has something to ask
    expect(schoolYear('2030-01-15').name).toBe('2029–30');
  });
  it('names a unit for every skill, and a skill the game knows for every pack', () => {
    for (const s of Object.keys(SKILLS) as SkillId[]) expect(PACKS.some((p) => p.unit === SKILL_UNIT[s] && p.skills[s]), s).toBe(true);
    expect(currentUnit(openSkills(), '2027-01-15')).toBe(3);
    expect(currentUnit(['pv', 'read'], '2027-01-15')).toBe(2); // Unit 3 closed for this student: the newest one with something open
    expect(currentUnit(openSkills(), '2027-03-10')).toBe(3); // Unit 4 has nothing in Verde yet
  });
});

describe('resting a skill', () => {
  it('starts after 4 of 5 right on the top step, over 2 days, ending with a right one, and waits a week', () => {
    const r = restOf(tries(steady), 5, '2027-01-08');
    expect(r).toEqual({ state: 'resting', since: '2027-01-07', due: '2027-01-14', checks: 0 });
    expect(restOf(tries(steady), 5, '2027-01-14').state).toBe('due');
    expect(restOf(tries(steady.map(([, o]) => ['2027-01-05', o])), 5, '2027-01-08').state).toBe('awake'); // all in one day
    expect(restOf(tries([...steady.slice(0, 4), ['2027-01-07', 'second']]), 5, '2027-01-08').state).toBe('awake');
    expect(restOf(tries(steady.slice(1)), 5, '2027-01-08').state).toBe('awake'); // only four tries
  });
  it('never starts below the top step, and wakes when a new step opens', () => {
    expect(restOf(tries(steady, 4), 5, '2027-01-08').state).toBe('awake');
    expect(restOf(tries(steady, 4), 4, '2027-01-08').state).toBe('resting');
  });
  it('waits one week, then two, then four, while the checks come out right', () => {
    let list = [...steady]; const due: string[] = [];
    for (let k = 0; k < 4; k++) { const d = restOf(tries(list), 5, '2027-01-08').due!; due.push(d); list = [...list, [d, 'first']]; }
    expect(due).toEqual(['2027-01-14', '2027-01-28', '2027-02-25', '2027-03-25']);
    expect([...REST.waits]).toEqual([7, 14, 28]);
  });
  it('starts the waits over after a second try or 💡, and wakes after a miss until 2 in a row are right', () => {
    const second = restOf(tries([...steady, ['2027-01-14', 'first'], ['2027-01-28', 'second']]), 5, '2027-01-29');
    expect([second.state, second.due, second.checks]).toEqual(['resting', '2027-02-04', 0]);
    const miss: [string, Attempt['outcome'], ('right' | 'missed')?][] = [...steady, ['2027-01-14', 'missed', 'missed']];
    expect(restOf(tries(miss), 5, '2027-01-15').state).toBe('awake');
    expect(restOf(tries([...miss, ['2027-01-15', 'first']]), 5, '2027-01-15').state).toBe('awake');
    expect(restOf(tries([...miss, ['2027-01-15', 'first'], ['2027-01-15', 'first']]), 5, '2027-01-15')).toMatchObject({ state: 'resting', due: '2027-01-22' });
    expect(restOf(tries([...steady, ['2027-01-14', 'missed', 'right']]), 5, '2027-01-15').state).toBe('resting'); // won back
  });
  it('a problem that comes up early, between checks, changes nothing unless it’s missed', () => {
    expect(restOf(tries([...steady, ['2027-01-09', 'second']]), 5, '2027-01-10')).toMatchObject({ state: 'resting', due: '2027-01-14' });
    expect(restOf(tries([...steady, ['2027-01-09', 'missed']]), 5, '2027-01-10').state).toBe('awake');
  });
  it('counts each check once for the teacher, the first apart from the later ones, and a teacher can turn resting off', () => {
    let r = { ...newRealm(ruler, 1766070000000), skills: { mulw: tries(steady) } } as Realm;
    const now = Date.now, on = (day: string, how: 'first' | 'second') => { setToday(day); Date.now = () => noon(day); r = recordMove(r, 'mulw', how).realm; };
    try {
      setToday('2027-01-10');
      expect(restNow(r, 'mulw').state).toBe('resting');
      on('2027-01-10', 'first'); // early: not a check
      expect(r.reviews).toBeUndefined();
      on('2027-01-14', 'first'); on('2027-01-14', 'first'); on('2027-01-28', 'second');
      expect(r.reviews).toEqual({ mulw: [1, 0, 0, 1] });
    } finally { Date.now = now; }
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(restNow({ ...r, teacher: { ...r.teacher, noRest: true } }, 'mulw').state).toBe('awake');
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, reviews: { mulw: [1, 2] } })))).toBe('tally');
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, reviews: { cooking: [1, 0, 0, 0] } })))).toBe('tally');
  });
  it('uses the Chromebook’s own day', () => { expect(dayOf(noon('2027-02-08'))).toBe('2027-02-08'); });
});

describe('which skill comes next', () => {
  const st = (at: string, seen = 20): SkillState => ({ rung: 2, upStreak: 0, missStreak: 0, seen, onRung: 1, history: [{ at: noon(at), rung: 2, outcome: 'first' }] });
  const realm = (skills: Partial<Record<SkillId, SkillState>>): Realm => ({ ...newRealm(ruler, 1766070000000), skills }) as Realm;
  const firsts = (r: Realm, list: SkillId[]) => { const n: Partial<Record<SkillId, number>> = {}; for (let salt = 0; salt < 600; salt++) { const s = leastPracticed(r, list, salt)[0]; n[s] = (n[s] ?? 0) + 1; } return n; };
  it('counts a wait three times over in the class’s unit, so each of its skills comes up about twice as often as an older one', () => {
    // Three problems since addsub, two since cmp and one since mulw (Unit 3, since December 7): 1 × 3 ties 3, and the one practiced longest ago goes first.
    const list: SkillId[] = ['mulw', 'addsub', 'cmp'], r = realm({ mulw: st('2026-12-20'), addsub: st('2026-12-18'), cmp: st('2026-12-19'), read: st('2026-12-21') });
    expect(leastPracticed(r, list, 1)).toEqual(['addsub', 'mulw', 'cmp']);
    expect(leastPracticed({ ...r, skills: { ...r.skills, pv: st('2026-12-22') } }, list, 1)).toEqual(['mulw', 'addsub', 'cmp']); // 2 × 3 = 6 beats 4
    // Played out: every skill Unit 2 had, and one from Unit 3, answered in the order the rule picks them.
    let now = realm({}), at = noon('2026-12-10');
    const all: SkillId[] = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'fadd', 'fest'], n: Partial<Record<SkillId, number>> = {};
    for (let i = 0; i < 330; i++) {
      const s = leastPracticed(now, all, i)[0], old = now.skills[s] ?? { ...st('2026-12-10', 0), history: [] };
      n[s] = (n[s] ?? 0) + 1;
      now = { ...now, skills: { ...now.skills, [s]: { ...old, history: [...old.history, { at: (at += 60000), rung: 1, outcome: 'second' as const }].slice(-40) } } };
    }
    for (const s of all) if (s !== 'mulw') { expect(n.mulw! / n[s]!, s).toBeGreaterThan(1.7); expect(n.mulw! / n[s]!, s).toBeLessThan(2.4); } // (it was about 5 times as often)
  });
  it('never asks the skill practiced last again while another is awake', () => {
    const n = firsts(realm({ mulw: st('2026-12-22'), addsub: st('2026-12-18') }), ['mulw', 'addsub']);
    expect(n).toEqual({ addsub: 600 });
  });
  it('brings a skill that’s resting back when its check is due, and keeps it last until then', () => {
    setToday('2027-01-10');
    const r = realm({ read: { ...tries(steady.map(([d, o]) => [d, o]), 4) }, cmp: st('2027-01-08'), addsub: st('2027-01-09') });
    expect(leastPracticed(r, ['read', 'cmp', 'addsub'], 1).at(-1)).toBe('read');
    setToday('2027-01-14');
    for (let salt = 0; salt < 30; salt++) expect(leastPracticed(r, ['read', 'cmp', 'addsub'], salt)[0]).toBe('read');
  });
  it('still puts a lesson that just began ahead of everything until it’s been practiced 6 times', () => {
    setToday('2027-02-08');
    const r = realm({ mulw: st('2027-02-01'), addsub: st('2027-02-05'), fword: st('2027-02-02', NEW_SKILL - 1) });
    for (let salt = 0; salt < 30; salt++) expect(leastPracticed(r, ['mulw', 'addsub', 'fword'], salt)[0]).toBe('fword');
  });
});

describe('January to March on the real calendar (tools/game/winter.ts)', () => {
  it.each([['still learning', 99], ['on the way', 1], ['nearly there', 99]] as const)('%s, market every %i days: each new skill at least 6 times in six game weeks, each older one at least twice, and Unit 3 more than half of February', (who, market) => {
    const x = winter(who, market, 8);
    for (const [s, n] of Object.entries(x.least)) expect(n, s).toBeGreaterThanOrEqual(LATER_SKILLS.includes(s as SkillId) ? 6 : 2);
    expect(Object.keys(x.least)).toHaveLength(16);
    expect(x.unit3Feb).toBeGreaterThan(0.5);
  }, 60000);
});

describe('the Log (the January data log’s own order) [Sean 12/24, 4:34 PM]', () => {
  it('has no names, counts only the last 14 days, and says not yet before there are 20 pins', () => {
    setToday('2027-01-20');
    const r = { ...newRealm(ruler, 1766070000000), day: 31, skills: { mulw: tries([['2027-01-05', 'missed'], ['2027-01-07', 'first'], ['2027-01-19', 'second']]), cmp: tries([['2027-01-18', 'first']]) }, wins: { mulw: [2, 1, 0] }, reviews: { cmp: [1, 0, 2, 1] }, stories: { day: 25, by: {}, asks: { total: [3, 1] }, out: [2, 1, 1] }, eventCounts: { day: 1, events: {}, skills: {}, first: [4, 1, 2] } } as unknown as Realm;
    const rows = logRows(r), text = rows.flat().join(' ');
    expect(rows.map((x) => x[1])).toEqual(['31', '1 of 1', '1 of 2', '2 / 1 / 0', '6 / 3 / 2', '1 of 1, then 2 of 3', 'not yet (0 of 20 pins)', 'not yet (0 of 20 plans)', '0 of 0 / 3 of 4 / 0 of 0', 'not yet']);
    for (const name of ['Marigold', 'Mossmere', 'Queen']) expect(text).not.toContain(name);
  });
});
