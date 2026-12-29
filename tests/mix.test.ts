/** Which math comes up, and what asks for it (M4b) [Sean 12/29, 8:11 AM: 216 multiplying problems, and 79 of the next highest]. */
import { afterEach, describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { DEFAULT_PACKS, PACKS, setToday } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';
import { BUILDINGS, endDay, foundTown, newRealm, realmProblem, type BuildingId, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';
import { festivalMost } from '../src/game/realm';
import { askedToday, keepAsk, recordMove, restOfTaxes, taxBand } from '../src/game/mathmove';
import { FIRST_JOBS, firstJob, jobKey, jobKind, jobSkills, jobStory, jobWords } from '../src/game/firstjob';
import { TAX_SKILLS, festivalAsks, taxAsks } from '../src/game/dues';
import { countPlace, placesOf } from '../src/game/eventcount';
import { ASKS, ORDER_SKILLS } from '../src/game/orders';
import { autoFight, startFight } from '../src/game/fight';
import { emptySlots } from '../src/game/army';
import { SHOOTERS } from '../src/game/halls';
import { PLAYERS, mix, sumOf } from '../tools/game/mix';
import { realmOn } from '../tools/verify/realm_problems';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
const OPEN = [...new Set([...DEFAULT_PACKS, ...PACKS.map((p) => p.id)])];
const town = (built: BuildingId[] = ['hall', 'farm'], citizens = 12): Realm => { const r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'); return { ...r, day: 25, towns: [{ ...r.towns[0], built, citizens }] }; };
afterEach(() => setToday(null));

describe('the crew’s first job', () => {
  it('is always the foundation for a realm’s very first building, and for a big build', () => {
    for (let day = 1; day <= 40; day++) {
      expect(firstJob({ ...town(['hall']), day }, 0, 'farm').kind).toBe('foundation');
      for (const id of ['hall', 'palace'] as const) expect(firstJob({ ...town(), day }, 0, id, OPEN).kind).toBe('foundation');
    }
  });
  it('can be five things after that, each with an advisor, and makes sense for the building', () => {
    expect(new Set(jobSkills(town(), 'market').map(jobKind))).toEqual(new Set(Object.keys(FIRST_JOBS)));
    for (const id of ['farm', 'quarry', 'stage', 'wall'] as const) expect(jobSkills(town(), id).map(jobKind), id).not.toContain('roof');
    expect(jobSkills(town(), 'wall').map(jobKind)).not.toContain('beams');
    for (const j of Object.values(FIRST_JOBS)) { expect(j.line).toMatch(/the crew can start/); expect(j.line.split(' ').length).toBeLessThanOrEqual(22); }
  });
  it('takes turns: a dozen buildings ask for at least six kinds of math', () => {
    let r = town(), at = 1;
    const seen: Partial<Record<SkillId, number>> = {}, now = Date.now;
    try {
      Date.now = () => (at += 60000);
      for (let k = 0; k < 12; k++) { const x = firstJob(r, 0, (['market', 'dwelling', 'lumber'] as const)[k % 3]); seen[x.skill] = (seen[x.skill] ?? 0) + 1; r = recordMove(r, x.skill, 'first').realm; }
    } finally { Date.now = now; }
    expect(Object.keys(seen).length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...Object.values(seen))).toBeLessThanOrEqual(4);
  });
  it('tells every skill’s numbers on every step, in every building it can be asked for', () => {
    for (const b of BUILDINGS.filter((x) => x.id !== 'hall' && x.id !== 'palace')) for (const s of jobSkills(town(), b.id)) for (let rung = 1; rung <= 5; rung++) {
      const r0 = realmOn(rung, s, rung * 3), r = { ...r0, towns: [{ ...r0.towns[0], built: ['hall', 'farm'] as BuildingId[] }], asks: { day: r0.day, by: { [jobKey(b.id, 0)]: s } } }, x = firstJob(r, 0, b.id, OPEN), w = jobWords(x.problem, 'market');
      expect(x.skill, `${b.id} ${s}`).toBe(s);
      expect((w?.ask ?? w?.story ?? jobStory(x.problem, 'market')).length, `${s} ${rung}`).toBeGreaterThan(30);
    }
  });
});

describe('a card keeps its question for the day', () => {
  it('whatever the student practices in between, and lets it go tomorrow', () => {
    const r = town(), x = firstJob(r, 0, 'market'), kept = recordMove(keepAsk(r, jobKey('market', 0), x.skill), x.skill, 'missed').realm;
    expect(firstJob(kept, 0, 'market').skill).toBe(x.skill);
    expect(firstJob(kept, 0, 'market').problem.ask).toBe(x.problem.ask);
    expect(realmProblem(JSON.parse(JSON.stringify(kept)))).toBeNull();
    expect(realmProblem({ ...kept, asks: { day: 25, by: { taxes: 'cooking' as never } } })).toBe('tally');
    expect(askedToday(endDay(kept, ruler).realm, jobKey('market', 0))).toBeUndefined();
    const t = taxAsks(r), later = recordMove(keepAsk(r, 'taxes', t.skill), t.skill, 'missed').realm;
    expect(taxAsks(later).problem.ask).toBe(t.problem.ask);
  });
});

describe('taxes and festivals', () => {
  it('bring in the same gold whatever they ask, on every step, from 4 citizens to 60', () => {
    const met = new Set<string>();
    for (const skill of TAX_SKILLS) for (let rung = 1; rung <= 5; rung++) for (const citizens of [4, 7, 12, 18, 30, 60]) for (let s = 0; s < 4; s++) {
      const r0 = realmOn(rung, skill, s), r: Realm = { ...r0, towns: [{ ...r0.towns[0], citizens }], asks: { day: r0.day, by: { taxes: skill } } }, x = taxAsks(r), [lo, hi] = taxBand(r), all = x.gold.add(restOfTaxes(r, x.gold));
      met.add(x.skill);
      expect(all.lt(lo) || all.gt(hi), `${x.skill} ${rung}, ${citizens} citizens: ${all.toDecimal()}`).toBe(false);
      expect(x.gold.mul(Q.int(100)).isInt()).toBe(true);
    }
    expect([...met].sort()).toEqual([...TAX_SKILLS].sort());
  });
  it('never charge more for a festival than the panel said', () => {
    for (const skill of ['mulw', 'addsub', 'fadd'] as const) for (let rung = 1; rung <= 5; rung++) for (const citizens of [10, 14, 26, 60, 140]) {
      const r0 = realmOn(rung, skill, citizens), r: Realm = { ...r0, towns: [{ ...r0.towns[0], citizens }], asks: { day: r0.day, by: { festival: skill } } }, x = festivalAsks(r);
      expect(x.skill, `${skill} ${rung} ${citizens}`).toBe(skill);
      expect(x.gold.gt(festivalMost(r)), `${skill} ${rung} ${citizens}: ${x.gold.toDecimal()}`).toBe(false);
      expect(x.gold.gt(Q.int(0))).toBe(true);
    }
  });
  it('Hank asks for reading and rounding too', () => {
    for (const s of ORDER_SKILLS) expect(ASKS[s], s).toBeTruthy();
    expect(ORDER_SKILLS).toEqual(expect.arrayContaining(['read', 'round']));
  });
});

describe('the mix (tools/game/mix.ts) [Sean 12/29: "balance out some of our problem types"]', () => {
  it.each(Object.keys(PLAYERS))('%s: no kind of math is more than 3 in 10 of December’s, and none is left out', (who) => {
    const x = mix(PLAYERS[who], 84, '2026-12-28', 4), shares = Object.fromEntries(Object.entries(x.skills).map(([s, row]) => [s, sumOf(row) / x.total]));
    expect(Object.keys(shares)).toHaveLength(9);
    for (const [s, v] of Object.entries(shares)) { expect(v, s).toBeLessThan(0.3); expect(v, s).toBeGreaterThan(0.03); }
  }, 60000);
  it('building everywhere no longer means multiplying everywhere: at most twice the next highest', () => {
    const x = mix(PLAYERS['builds everywhere, trades when a build needs it'], 112, '2026-12-28', 4), all = Object.values(x.skills).map((row) => sumOf(row)).sort((a, b) => b - a);
    expect(all[0] / all[1]).toBeLessThan(2); // it was 3 to 1
  }, 60000);
});

describe('a rival’s Lightning Bolt with nobody to aim at', () => {
  it('doesn’t stop the battle when only the towers are left', () => { // found by mix.ts: End Day stopped working in a town with towers and no soldiers
    const f = startFight({ seed: 7, army: emptySlots(), fights: () => true, monster: { id: 1, kind: 'raider', unit: 'drone', count: 6, x: 0, y: 0 }, gate: { wall: true, thorns: null, towers: SHOOTERS, ruler: false }, rival: { name: 'Count Antonio', icon: '🦇', magic: { known: ['lightning'], casting: 12, mana: 12 } } });
    expect(['won', 'lost', 'fled']).toContain(autoFight(f).over);
  });
});

describe('where the problems came from, for the teacher (eventcount.ts)', () => {
  it('counts by place and skill, most first, and loads again', () => {
    let r: Realm = town();
    expect(placesOf(r, 'mulw')).toEqual({ n: 0, words: '' });
    for (const [p, s] of [['taxes', 'mulw'], ['jobs', 'mulw'], ['jobs', 'mulw'], ['hank', 'cmp']] as const) r = countPlace(r, p, s);
    expect(placesOf(r, 'mulw')).toEqual({ n: 3, words: 'starting a building 2, Harvest Day taxes 1' });
    expect(r.places!.day).toBe(25);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem({ ...r, places: { day: 25, by: { taxes: { cooking: 1 } as never } } })).toBe('tally');
  });
});
