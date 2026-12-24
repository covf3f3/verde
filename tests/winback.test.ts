import { describe, expect, it } from 'vitest';
import { MISCONCEPTIONS, SKILLS, WATCH, evaluate, generate, newSkillState, record, twinOf, watchFor, type Problem, type SkillId } from '../src/math';
import { Q } from '../src/math/rational';
import { speakable } from '../src/math/words';
import { UP_AFTER_DROP, type Outcome, type SkillState, type WinBack } from '../src/math/ladder';
import { closeTried, mathPace, mistakesFixed, noteMiss, noteTried, noteWin, recordMove } from '../src/game/mathmove';
import { nextDay, settleEvent } from '../src/game/events';
import { endDay, foundTown, goldOf, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';

const ruler = (talents: RulerChoice['talents'] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (): Realm => foundTown(newRealm(ruler(), 1766070000000), ruler(), 'Clover Hollow');

const ids = Object.keys(SKILLS) as SkillId[];
const each = (f: (p: Problem) => void, n = 25) => { for (const s of ids) for (const r of SKILLS[s].rungs) for (let i = 0; i < n; i++) f(generate(s, r.n, i * 977 + r.n)); };

describe('recognizing a misconception in a typed answer (M2m) [Sean 12/22]', () => {
  it('knows every wrong choice when it is typed, and more', () => {
    let typed = 0, choices = 0, traps = 0;
    each((p) => {
      if (p.entry === 'choice' || p.entry === 'sort') { expect(p.traps).toBeUndefined(); return; }
      typed++; choices += p.choices.length - 1; traps += p.traps!.length;
      const right = Q.fromJSON(p.answer.value!);
      for (const c of p.choices.filter((x) => !x.correct)) expect(p.traps!.some((t) => t.value === c.value), `${p.ask} ${c.label}`).toBe(true);
      for (const t of p.traps!) {
        const v = Q.fromJSON(t.value);
        expect(v.eq(right), `${p.ask} ${t.value}`).toBe(false);
        expect(MISCONCEPTIONS[t.misconception], t.misconception).toBeDefined();
        const f = evaluate(p, { text: p.entry === 'fraction' ? v.toMixed() : v.toDecimal() });
        expect(f, `${p.ask} ${t.value}`).toMatchObject({ correct: false, misconception: t.misconception, message: t.explain });
      }
    });
    expect(traps / typed).toBeGreaterThan(1.5 * (choices / typed));
  });

  it('names the ideas in sums it was not offering as choices', () => {
    const p = generate('fadd', 3, 1), [a, b] = p.spec.args, sub = p.spec.op === 'sub';
    expect(p.traps!.length).toBeGreaterThan(3);
    expect(`${a}${b}`).toMatch(/\d\/\d/);
    if (sub) expect(p.traps!.some((t) => t.misconception === 'subtract-tops-add-bottoms')).toBe(true);
  });

  it('never says "between 10 and 10" when the answer is a whole number', () => {
    each((p) => { if (p.ballpark) { const [lo, hi] = p.ballpark, v = Q.fromJSON(p.answer.value!); expect(v.gt(Q.int(lo)) && v.lt(Q.int(hi)), `${p.ask} ${lo} ${hi}`).toBe(true); } });
  });

  it('has a "watch for this" line for every idea, in plain words that read aloud', () => {
    for (const id of Object.keys(MISCONCEPTIONS)) {
      const w = watchFor('any', id)!;
      expect(w, id).toBeTruthy();
      expect(w.length, id).toBeLessThan(100);
      expect(speakable(w), id).not.toMatch(/\d/);
      expect(w, id).not.toMatch(/add a zero|move the (decimal )?point|count the (decimal )?places/i);
    }
    expect(Object.keys(WATCH).every((id) => MISCONCEPTIONS[id])).toBe(true);
    expect(watchFor('fest', 'add-across')).not.toBe(watchFor('fadd', 'add-across'));
  });
});

describe('the win-back twin', () => {
  it('is the same kind of problem with new numbers and a new answer, where the same mistake would show', () => {
    each((p) => {
      const ideas = new Set((p.sort ? p.sort.ideas.map((x) => ({ misconception: x.id })) : p.entry === 'choice' ? p.choices : p.traps!).map((x) => x.misconception).filter(Boolean) as string[]);
      for (const idea of ideas) {
        const q = twinOf(p, idea, 5);
        expect(q.sort?.brief ?? q.ask).not.toBe(p.sort?.brief ?? p.ask);
        expect([q.skill, q.rung, q.entry]).toEqual([p.skill, p.rung, p.entry]);
        if (p.entry !== 'choice' && !p.sort) expect(q.answer.value).not.toBe(p.answer.value);
        expect([...(q.traps ?? []), ...q.choices, ...(q.sort?.ideas ?? []).map((x) => ({ misconception: x.id }))].some((x) => x.misconception === idea), `${p.ask} → ${q.ask}: ${idea}`).toBe(true);
      }
      expect(twinOf(p, undefined, 5)).toEqual(twinOf(p, undefined, 5)); // leaving and coming back finds the same one
    }, 6);
  });
});

describe('the ladder with win-backs [Sean 12/22]', () => {
  const run = (moves: (Outcome | [Outcome, WinBack])[], from: Partial<SkillState> = {}) => {
    let s: SkillState = { ...newSkillState(), rung: 3, seen: 20, onRung: 5, ...from }, last: ReturnType<typeof record> | null = null;
    for (const m of moves) { last = record('addsub', s, Array.isArray(m) ? m[0] : m, 5, 0, undefined, Array.isArray(m) ? m[1] : undefined); s = last.state; }
    return { s, last: last! };
  };
  it('a twin won undoes the miss: two misses in a row no longer drop a step', () => {
    expect(run(['missed', 'missed']).s.rung).toBe(2);
    expect(run(['missed', ['missed', 'right']]).s.rung).toBe(3);
    expect(run([['missed', 'right'], 'missed', ['missed', 'right'], 'missed']).s.rung).toBe(3);
  });
  it('a twin missed or skipped is the same as before: never worse', () => {
    for (const w of ['missed', 'skipped'] as const) expect(run([['missed', w], ['missed', w]]).s).toMatchObject({ rung: 2, missStreak: 0 });
    expect(run([['missed', 'missed']]).s.missStreak).toBe(1);
  });
  it('a twin won counts as the first right answer, and never moves a student up by itself', () => {
    expect(run([['missed', 'right']]).s).toMatchObject({ rung: 3, upStreak: 1 });
    expect(run([['missed', 'right'], 'first']).s.rung).toBe(3);
    expect(run([['missed', 'right'], 'first', 'first']).s.rung).toBe(4);
  });
  it('a drop is a short detour: two right in a row is back on the step', () => {
    expect(UP_AFTER_DROP).toBe(2);
    const down = run(['missed', 'missed']);
    expect(down.last).toMatchObject({ moved: 'down' });
    expect(down.s.back).toBe(3);
    const up = run(['missed', 'missed', 'first', 'first']);
    expect(up.last).toMatchObject({ moved: 'up', returned: true });
    expect(up.s.rung).toBe(3);
    expect(up.s.back).toBeUndefined();
    expect(run(['missed', 'missed', 'first', 'first', 'first', 'first']).s.rung).toBe(3); // back to three in a row from there
  });
  it('two drops take two climbs of two', () => {
    const low = run(['missed', 'missed', 'missed', 'missed']);
    expect(low.s).toMatchObject({ rung: 1, back: 3 });
    expect(run(['missed', 'missed', 'missed', 'missed', 'first', 'first', 'first', 'first']).s).toMatchObject({ rung: 3 });
  });
});

describe('mistakes in the save', () => {
  const p = generate('addsub', 3, 7);
  it('counts wrong answers by the idea they fit, and keeps the ones it does not know', () => {
    let r = founded();
    r = noteMiss(r, p, '9.99', undefined);
    r = noteMiss(r, p, '4.2', 'regroup-skip');
    r = noteMiss(r, p, '4.2', 'regroup-skip');
    expect(r.ideas).toEqual({ 'addsub:?': [1, r.day], 'addsub:regroup-skip': [2, r.day] });
    expect(r.strange).toEqual([{ s: 'addsub', r: 3, ask: p.ask, said: '9.99', day: r.day }]);
    for (let i = 0; i < 30; i++) r = noteMiss(r, p, `${i}`, undefined);
    expect(r.strange!.length).toBe(12);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(noteMiss(r, generate('cmp', 3, 1), 'They are equal', undefined).strange).toEqual(r.strange); // a choice isn't a typed answer
  });

  it('counts win-backs, and a twin that was tried as a math move', () => {
    let r = recordMove(founded(), 'addsub', 'missed', undefined, undefined, 'right').realm;
    r = noteWin(r, 'addsub', 'right');
    r = noteWin(recordMove(r, 'addsub', 'missed', undefined, undefined, 'skipped').realm, 'addsub', 'skipped');
    r = recordMove(r, 'addsub', 'second').realm;
    expect(r.wins).toEqual({ addsub: [1, 0, 1] });
    expect(mistakesFixed(r)).toBe(2);
    expect(r.dayMoves).toEqual([4]); // three problems and one twin
    expect(mathPace(endDay(r, ruler()).realm).all.toDecimal(1)).toBe('4.0');
  });

  it('settles a win-back left on offer when the day ends: missed, and skipped', () => {
    const left = noteTried(founded(), 'k', { misses: 2, helped: false, said: '1', skill: 'addsub', rung: 1 });
    expect(realmProblem(JSON.parse(JSON.stringify(left)))).toBeNull();
    const r = closeTried(left);
    expect(r.tally.addsub).toEqual([[0, 0, 0, 1, 0]]);
    expect(r.wins).toEqual({ addsub: [0, 0, 1] });
    expect(closeTried(r)).toBe(r); // once
    expect(nextDay(left, ruler(), 'none').realm.tally.addsub).toEqual([[0, 0, 0, 1, 0]]);
    expect(closeTried(noteTried(founded(), 'k', { misses: 1, helped: false }))).toMatchObject({ tally: {} });
  });

  it('pays a won twin like a first try', () => {
    const r = { ...founded(), day: 5 };
    expect(goldOf(settleEvent(r, ruler(), 'trickster', 'missed').realm).lt(goldOf(settleEvent(r, ruler(), 'trickster', 'first').realm))).toBe(true);
  });

  it('starts a new series in an older save, because second tries changed', () => {
    const { wins: _w, ideas: _i, strange: _s, ...old } = recordMove(founded(), 'cmp', 'second').realm;
    const up = upgradeRealm({ ...old, day: 30 } as Realm);
    expect(up.before).toEqual({ day: 30, tally: old.tally });
    expect(up.wins).toEqual({});
    expect(realmProblem(JSON.parse(JSON.stringify(up)))).toBeNull();
    const later = recordMove(up, 'cmp', 'first').realm;
    expect(upgradeRealm(later).before).toEqual(up.before); // only once
    const { wins: _x, ideas: _y, strange: _z, ...fresh } = founded();
    expect(upgradeRealm(fresh as Realm).before).toBeUndefined(); // nothing counted yet, nothing to keep apart
  });
});
