import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { SkillId } from '../src/math/problem';
import { evaluate } from '../src/math/problem';
import { generate } from '../src/math/generators';
import { SKILLS } from '../src/math/skills';
import { EVENTS, ORDINARY, nextDay } from '../src/game/events';
import { STORY_OPERATION, TALES, eventProblem, eventSkill, eventSkills, storied, tell, withUnit } from '../src/game/tales';
import { cardKey, noteTried, recordMove } from '../src/game/mathmove';
import { countEvent, countFirstAnswer, countPutOff, elsewhere } from '../src/game/eventcount';
import { foundTown, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'sharp-ear', 'keen-eye'] };
const founded = (): Realm => ({ ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), day: 5 });
const at = (r: Realm, id: string, skill?: SkillId): Realm => ({ ...r, event: { id, state: 'waiting', ...(skill ? { skill } : {}) } });

describe('the events’ own problems (M2n) [Sean 12/22]', () => {
  it('gives every event but the reading one its own lines, and at least four kinds of math that are open now', () => {
    for (const e of EVENTS) {
      if (e.reading) { expect(TALES[e.id]).toBeUndefined(); continue; }
      expect(eventSkills(e.id).filter((s) => s !== 'divd').length, e.id).toBeGreaterThanOrEqual(4);
    }
    expect(Object.keys(TALES).filter((id) => !EVENTS.some((e) => e.id === id))).toEqual([]);
    for (const s of Object.keys(SKILLS) as SkillId[]) expect(ORDINARY.filter((e) => TALES[e.id][s]).length, s).toBeGreaterThanOrEqual(4); // the everyday events reach every skill
  });

  it('has a line that fits the numbers often enough on every step, with nothing left unfilled', () => {
    for (const [id, tales] of Object.entries(TALES)) for (const s of Object.keys(tales) as SkillId[]) for (const rung of SKILLS[s].rungs) {
      let hit = 0;
      for (let i = 0; i < 60; i++) {
        const p = generate(s, rung.n, i * 7919 + 11), w = tell(id, p, i);
        if (!w) continue;
        hit += 1;
        const text = w.ask ?? w.story!;
        expect(text, `${id} ${s} ${rung.n}`).not.toMatch(/[{}]|undefined|NaN|\s\s/);
        if (w.ask) expect(text).toMatch(/\?”?$/);
        expect(text.length).toBeLessThanOrEqual(170);
      }
      expect(hit, `${id} ${s} step ${rung.n}`).toBeGreaterThan(8);
    }
  });

  it('asks for the skill practiced longest ago, of the ones that belong in the event, and keeps it', () => {
    let r = founded();
    for (const s of eventSkills('mice').filter((x) => x !== 'fadd' && x !== 'divd')) r = recordMove(r, s, 'first').realm;
    expect(eventSkill(at(r, 'mice'))).toBe('fadd');
    expect(eventSkill(at(r, 'mice', 'cmp'))).toBe('cmp'); // the one it opened with
    expect(eventSkills('mice')).toContain(eventSkill(at(r, 'mice', 'fest'))); // a save from before M2n, whose event kept a skill that doesn't belong
  });

  it('hides the bare problem until help or a miss, and the first step names the operation with the flowchart’s questions', () => {
    const x = eventProblem(at(founded(), 'storm', 'addsub')), w = x.words(x.problem)!;
    expect(w.ask).not.toMatch(/[+−×÷=]/);
    expect(w.setup).toMatch(/total/);
    expect(w.setup).toContain(x.problem.ask.replace(' = ?', ''));
  });

  it('recognizes a different operation, and says what it did without giving the answer', () => {
    const p = storied(generate('addsub', 3, 5)), [a, b] = p.spec.args, other = p.spec.op === 'add' ? Q.dec(a).sub(Q.dec(b)) : Q.dec(a).add(Q.dec(b));
    const v = other.n < 0 ? Q.dec(b).sub(Q.dec(a)) : other, f = evaluate(p, { text: v.toDecimal() });
    expect(f.misconception).toBe(STORY_OPERATION);
    expect(f.message).toMatch(/Do you know the total\?/);
    expect(f.message).not.toContain(p.answer.display);
    expect(f.message).not.toMatch(/sign says/); // there is no sign in a story
    for (const s of ['mulw', 'fadd', 'p10', 'divd'] as SkillId[]) for (let i = 0; i < 40; i++) {
      const q = storied(generate(s, 3, i * 31 + 1));
      if (q.entry === 'choice') continue;
      expect(q.traps!.some((t) => t.misconception === STORY_OPERATION), q.ask).toBe(true);
      expect(q.traps!.some((t) => t.value === q.answer.value), q.ask).toBe(false);
    }
  });

  it('gives a win-back in the same event, with new numbers', () => {
    for (const id of ['mice', 'aliens', 'sphinx']) for (const s of eventSkills(id)) {
      const x = eventProblem(at(founded(), id, s)), q = x.twin(STORY_OPERATION, 9);
      expect(q.ask).not.toBe(x.problem.ask);
      expect(x.words(q), `${id} ${s}`).not.toBeNull();
    }
  });

  it('says an answer with its unit the way a person would', () => {
    expect(withUnit('1', 'tons')).toBe('1 ton');
    expect(withUnit('3/4', 'cups')).toBe('3/4 of a cup');
    expect(withUnit('1/2', 'hours')).toBe('1/2 of an hour');
    expect(withUnit('2 1/4', 'inches')).toBe('2 1/4 inches');
    expect(withUnit('1', 'feet')).toBe('1 foot');
    expect(withUnit('5.9', 'square yards')).toBe('5.9 square yards');
    expect(withUnit('4.6', '')).toBe('4.6');
  });
});

describe('counting event problems apart (M2n) [Sean 12/22]', () => {
  it('counts an event’s problem in its own row, and the same skill elsewhere without it', () => {
    let r = at(founded(), 'storm', 'addsub');
    r = recordMove(r, 'addsub', 'first').realm; // from Hank
    r = countEvent(recordMove(r, 'addsub', 'missed', undefined, undefined, 'right').realm, 'storm', 'addsub', 'missed', 'right');
    expect(r.eventCounts!.by.storm).toEqual([0, 0, 0, 1, 1, 0, 0, 0]);
    expect(r.eventCounts!.skills.addsub).toEqual([0, 0, 0, 1]);
    expect(elsewhere(r, 'addsub')).toEqual([1, 0, 0, 0]);
    r = countFirstAnswer(countFirstAnswer(r, 'operation'), 'right');
    expect(r.eventCounts!.first).toEqual([1, 0, 1]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem({ ...r, eventCounts: { ...r.eventCounts!, first: [1, 2] } })).toBe('tally');
  });

  it('counts “Not now” once, and an event never faced at the day’s end', () => {
    let r = at(founded(), 'mice');
    r = countPutOff(countPutOff(r));
    expect(r.eventCounts!.by.mice[6]).toBe(1);
    r = nextDay({ ...r, harvest: 'none' }, ruler, 'none').realm;
    expect(r.eventCounts!.by.mice[7]).toBe(1);
  });

  it('counts an event left on its win-back offer as missed', () => {
    const r0 = at(founded(), 'storm', 'addsub'), { problem: p } = eventProblem(r0);
    const r = noteTried(r0, cardKey(p.id, p.ask), { misses: 2, helped: false, skill: 'addsub', rung: p.rung });
    const after = nextDay(r, ruler, 'none').realm;
    expect(after.eventCounts!.by.storm.slice(0, 8)).toEqual([0, 0, 0, 1, 0, 0, 0, 0]);
    expect(elsewhere(after, 'addsub')).toEqual([0, 0, 0, 0]);
  });

  it('starts an older save’s count from today, so old event problems don’t mix in', () => {
    let r = recordMove(founded(), 'cmp', 'second').realm;
    r = upgradeRealm({ ...r, eventCounts: undefined, day: 40 }, ruler);
    expect(r.eventCounts!.day).toBe(40);
    expect(elsewhere(r, 'cmp')).toEqual([0, 0, 0, 0]);
  });
});
