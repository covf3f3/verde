import { afterEach, describe, expect, it } from 'vitest';
import { generate, type SkillId } from '../src/math';
import { addSubWith } from '../src/math/generators';
import { Q } from '../src/math/rational';
import { SKILLS, setToday } from '../src/math/skills';
import { slotsFrom, type Monster } from '../src/game/army';
import { classNumbers } from '../src/game/classlink';
import type { RulerChoice, TalentId } from '../src/game/data';
import { ENOUGH, GOALS, groupOn, type Facts } from '../src/game/goals';
import { allBull, guessSays, landLine, partLine, pinAsk, pinLine, pinLines, pinPay, settlePins, type PinLine } from '../src/game/pins';
import { foundTown, goldOf, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { recordMove } from '../src/game/mathmove';
import { ALONG_AFTER, buildingAlong, canGuess, lotScene, scoutScene, spellAlong, yardScene } from '../src/game/trail';
import { factsOf, longSits, tick } from '../src/game/sittings';
import { book } from '../tools/launcher/fake_google';

const ruler = (talents: TalentId[] = ['wayfinder', 'sage', 'beloved']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (): Realm => ({ ...foundTown(newRealm(ruler(), 1766070000000), ruler(), 'Clover Hollow'), army: slotsFrom({ drone: 4 }).slots });
const spot = (l: PinLine) => { const s = l.targets[0].v.mul(Q.int(100)).div(l.hi); return Math.round(s.n / s.d); };
const wolves = (count = 4): Monster => ({ unit: 'wolf', count, kind: 'band', id: 1, x: 0, y: 0 }) as unknown as Monster;
const scouting = (l: PinLine, army = '6') => scoutScene(l, { m: wolves(), field: 'forest', army: Q.dec(army), armyUnit: 'drone', armyN: 4 });
afterEach(() => setToday(null));

describe('“About where will it land?” (M4c) [Sean 12/29: "expanding that pre work step of thinking about what a reasonable answer would look like"]', () => {
  it('a line for every answer that’s worked out, with room past it, and none where every answer is a sliver beside 0', () => {
    for (const s of Object.keys(SKILLS) as SkillId[]) for (let r = 1; r <= SKILLS[s].rungs.length; r++) for (let i = 0; i < 25; i++) {
      const p = generate(s, r, i * 977 + r), l = landLine(p);
      if (pinLine(p)) expect(l, p.ask).toBeNull(); // comparing, rounding and estimating keep their own line
      if (!l) continue;
      expect(l.targets[0].v.toJSON()).toBe(p.answer.value);
      expect(l.targets[0].v.gt(l.hi.mul(Q.of(9, 10))), p.ask).toBe(false);
      expect(pinAsk(l)).not.toMatch(/\d|more|less|greater|\+|−|×|÷/); // a story hides its operation, and the line must not tell
    }
    expect(landLine(generate('farea', 2, 5))).toBeNull();
    expect(landLine(generate('udiv', 3, 5))).toBeNull();
    expect(landLine(generate('mulw', 5, 5))).not.toBeNull();
  });

  it('answers land all along the line, so one favorite spot doesn’t pay', () => {
    const spots = Array.from({ length: 300 }, (_, i) => landLine(generate('mulw', 1 + (i % 5), i * 977 + 3))).flatMap((l) => (l ? [spot(l)] : []));
    const best = Math.max(...Array.from({ length: 101 }, (_, at) => spots.filter((s) => Math.abs(s - at) <= 10).length));
    expect(best / spots.length).toBeLessThan(0.45);
    expect(spots.filter((s) => s < 40).length / spots.length).toBeGreaterThan(0.2);
  });

  it('says why the answer makes sense: a quick guess, or what it has to be more or less than', () => {
    const l = landLine(addSubWith('7.56', '3.83', 'sub', 3, 1)!)!;
    expect(l.facts).toEqual(['A quick guess: 7.56 − 3.83 is about 8 − 4 = 4.']);
    expect(pinLines(l, [spot(l)])[1]).toMatch(/^Your guess was/);
  });

  it('a wrong answer hears from a good guess, and only from a good one', () => {
    const p = addSubWith('7.56', '3.83', 'sub', 3, 1)!, l = landLine(p)!, at = spot(l); // 3.73
    expect(guessSays(l, [at], '373')).toBe('Look at your guess: 373 is off the end of the line!');
    expect(guessSays(l, [at], '0.373')).toBe('Look at your guess: 0.373 is far to the left of it.');
    expect(guessSays(l, [at], '3.83')).toBeNull(); // close enough that the guess has nothing to say
    expect(guessSays(l, [Math.min(100, at + 20)], '373')).toBeNull(); // the guess was off too
    expect(guessSays(l, [at], 'eleven')).toBeNull();
  });
});

describe('what stands on the line (M4c) [Sean 12/29: "smaller/larger packs of monsters, buildings at various levels of completion"]', () => {
  const at = (answer: string): PinLine => landLine({ ...generate('addsub', 1, 5), spec: { op: 'sub', args: [Q.dec(answer).add(Q.dec('1.3')).toDecimal(), '1.3'], expect: '' }, answer: { display: answer, value: Q.dec(answer).toJSON(), say: '' } } as never, Q.dec('6'))!;
  it('every pack stands at its own strength, and the army at its own', () => {
    const s = scouting(at('8.6'));
    expect(s.marks.map((m) => [m.pic, m.label, m.note])).toEqual([['army', '6.0', 'Your army'], ['pack', '2.4', '2 Thistle Wolves'], ['pack', '8.4', '7 Thistle Wolves']]);
  });
  it('and none of it depends on the answer: every answer on one line has the same landmarks', () => {
    const by = new Map<string, Set<string>>();
    for (let k = 12; k < 178; k += 1) { const l = at(Q.of(k, 10).toDecimal()); const say = JSON.stringify(scouting(l).marks.map((m) => [m.label, m.note])); by.set(l.ends[1], (by.get(l.ends[1]) ?? new Set()).add(say)); }
    for (const [end, says] of by) expect(says.size, `0 to ${end}`).toBe(1);
    const area = new Set(['mulw'].flatMap((s) => Array.from({ length: 80 }, (_, i) => landLine(generate(s as SkillId, 4, i * 977))!).filter((l) => l?.ends[1] === '50').map((l) => JSON.stringify(yardScene(l, 'hive', 'area').marks))));
    expect(area.size).toBe(1);
  });
  it('a line that places a given number keeps only its ends, so early pins and late ones stay alike', () => {
    for (const s of ['cmp', 'round', 'fest'] as SkillId[]) for (let i = 0; i < 20; i++) { const l = pinLine(generate(s, 1 + (i % 4), i * 977 + 1)); if (l) { expect(scouting(l).marks).toEqual([]); expect(yardScene(l, 'hive', 'length').marks).toEqual([]); } }
  });
  it('a slab four times the number is drawn at that number, in square yards; a plank in yards', () => {
    const l = landLine(generate('mulw', 5, 978))!;
    expect(yardScene(l, 'hive', 'area').marks.map((m) => m.note)).toEqual(['square yards', 'square yards']);
    expect(yardScene(landLine(generate('fadd', 1, 978))!, 'hive', 'length').marks[0].note).toMatch(/^(of a )?yards?$/);
    expect(yardScene(l, 'hive', null).marks).toEqual([]);
  });
});

describe('a bull’s-eye, and Keen Eye (M4c)', () => {
  it('pays two silvers within 2 hundredths, one within a tenth, and Keen Eye doubles both', () => {
    const l = landLine(addSubWith('7.56', '3.83', 'sub', 3, 1)!)!, at = spot(l), r = founded(), gold = (x: Realm) => goldOf(x).sub(goldOf(r)).toDecimal();
    expect([[at, '0.2'], [at + 2, '0.2'], [at + 5, '0.1'], [at + 15, '0']].map(([a, _]) => gold(settlePins(r, ruler(), l, [a as number]).realm))).toEqual(['0.2', allBull(l, [at + 2]) ? '0.2' : '0.1', '0.1', '0']);
    const keen = ruler(['keen-eye', 'sage', 'beloved']);
    expect([gold(settlePins(r, keen, l, [at]).realm), gold(settlePins(r, keen, l, [at + 5]).realm)]).toEqual(['0.4', '0.2']);
    expect(settlePins(r, keen, l, [at]).line).toContain('Bull’s-eye! Your guess is right on the spot: two silvers. Keen Eye doubles it: 2 × 0.2 = 0.4.');
    expect(pinPay(ruler()).toDecimal()).toBe('0.1');
  });
  it('is counted by where the line lies, apart from the first ten pins and the latest ten', () => {
    const l = landLine(generate('mulw', 5, 978))!, r = settlePins(founded(), ruler(), { ...l, scene: scouting(l) }, [spot(l)]).realm, lot = settlePins(r, ruler(), { ...partLine(Q.int(4), Q.int(7))!, scene: lotScene({}) }, [57]).realm;
    expect([lot.pins!.n, lot.pins!.early, lot.pins!.recent]).toEqual([0, [], []]);
    expect([lot.pins!.land!.scout![0], lot.pins!.land!.lot![0], lot.pins!.bull]).toEqual([1, 1, 2]);
    expect(realmProblem(JSON.parse(JSON.stringify(lot)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...lot, pins: { ...lot.pins!, land: { moon: [1, 1, 1, 1] } } })))).toBe('tally');
  });
});

describe('How far along? (M4c) [Sean 12/29: "use number lines to represent progress and magnitude"]', () => {
  const going = (done: number, need = 7): Realm => ({ ...founded(), day: 5, works: [{ id: 'farm', town: 0, start: 3, need, done: Q.of(done * 2, 2).toJSON(), was: '0/1', quick: false }], pins: { day: 1, n: ALONG_AFTER, close: 0, early: [], late: [], by: {}, order: [0, 0], whole: 0, recent: [] } });
  it('asks about a building partway up, once a day, after a few pins', () => {
    const r = going(4);
    expect(buildingAlong(r, 0, 'farm')).toMatchObject({ kind: 'building', id: 'farm' });
    expect([buildingAlong(going(0), 0, 'farm'), buildingAlong({ ...r, howFar: 5 }, 0, 'farm'), buildingAlong({ ...r, pins: undefined }, 0, 'farm'), buildingAlong({ ...r, teacher: { ...r.teacher, noPins: true } }, 0, 'farm')]).toEqual([null, null, null, null]);
    expect(canGuess({ ...r, howFar: 4 })).toBe(true);
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, howFar: 5 })))).toBeNull();
  });
  it('a charging spell too', () => {
    const r = going(4), m = { ...r.magic!, charging: { spell: 'golden-pollen', town: 0, need: 12, done: 8, was: 4, quick: false } } as Realm['magic'];
    expect(spellAlong({ ...r, magic: m })).toMatchObject({ kind: 'spell', id: 'golden-pollen' });
    expect(spellAlong(r)).toBeNull();
  });
  it('cuts a short job into its parts, and holds a long one up against a half', () => {
    expect(partLine(Q.int(3), Q.int(7))!.facts).toEqual(['Cut the line from 0 to 1 into 7 equal parts. 3/7 is 3 parts from 0.']);
    expect(partLine(Q.int(15), Q.int(22))!.facts).toEqual(['Half of 22 is 11, so 15/22 is more than 1/2.']);
    expect(partLine(Q.dec('3.5'), Q.int(7))!.targets[0].exact).toBe('1/2');
    expect([partLine(Q.int(0), Q.int(7)), partLine(Q.int(7), Q.int(7))]).toEqual([null, null]);
  });
});

describe('sittings (M4c) [Sean 12/29: "Problems solved and attempted per game session"]', () => {
  const T = Date.parse('2027-01-12T18:00:00Z'), min = 60_000;
  const solve = (r: Realm, how: 'first' | 'missed' = 'first') => recordMove(r, 'mulw', how).realm;
  it('counts what happened between opening the realm and half an hour of nothing', () => {
    let r = tick(solve(founded()), T); // one problem from before sittings were counted
    for (let k = 1; k <= 9; k++) r = tick(solve(r, k % 4 ? 'first' : 'missed'), T + k * 1.5 * min);
    expect(r.sits!.list).toEqual([[T, 9 * 90, 9, 7, 2, 0, 0, 0]]);
    r = tick(solve(r), T + 24 * 60 * min); // the next day
    expect(r.sits!.list).toHaveLength(2);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, sits: { ...r.sits!, list: [[1, 2]] } })))).toBe('tally');
  });
  it('a Chromebook left open isn’t play: a gap counts as two minutes at most', () => {
    let r = tick(founded(), T);
    r = tick(r, T + 25 * min);
    expect(r.sits!.list[0][1]).toBe(120);
    expect(longSits(r)).toEqual([]);
  });
  it('keeps the last 40, and a long sitting counts by its pace', () => {
    let r = founded();
    for (let k = 0; k < 45; k++) r = tick(r, T + k * 60 * min);
    expect(r.sits!.list).toHaveLength(40);
    const f = factsOf({ ...founded(), sits: { last: T, from: [0, 0, 0, 0, 0, 0], list: [[T, 900, 9, 0, 0, 0, 0, 0], [T, 2400, 18, 0, 0, 0, 0, 0], [T, 1000, 7, 0, 0, 0, 0, 0], [T, 120, 1, 0, 0, 0, 0, 0]] } });
    expect([f.sits, f.typical, f.minutes]).toEqual([3, 9, 17]); // 9, 18 in 40 minutes (9 in 20), and 7
  });
  it('sends three numbers, and never when a student played', () => {
    setToday('2027-01-12');
    const r = { ...founded(), sits: { last: T, from: [0, 0, 0, 0, 0, 0], list: [[T, 900, 9, 0, 0, 0, 0, 0], [T, 1100, 11, 0, 0, 0, 0, 0], [T, 1000, 8, 0, 0, 0, 0, 0]] } }, text = classNumbers(r, 1, 'M4c');
    expect(text).toContain(' sit.3.9.17 ');
    expect(text).not.toContain(String(T));
    expect(book().verdeRead_(text)!.sit).toEqual([3, 9, 17]);
    expect(classNumbers(founded(), 1, 'M4c')).not.toContain('sit.');
  });
});

describe('the goals [Sean 12/29, 9:36 PM: "All of those goals look like reasonable targets to me."]', () => {
  const f = (x: Partial<Facts>): Facts => ({ sits: 5, typical: 9, minutes: 17, first: 30, n: 40, win: [4, 3, 3], pins: [30, 150, 90], ...x }), mark = (id: string, x: Partial<Facts>) => GOALS.find((g) => g.id === id)!.mark(f(x));
  it('are the ones he approved, and a change here has to be a decision', () => {
    expect(GOALS.map((g) => g.goal)).toEqual([
      '8 or more problems in a 15 to 20 minute sitting, for most students', '60% to 85% right on the first try, for most students', 'at least half of the win-backs tried, and half of those right, for most students',
      'the latest ten number line pins closer than the first ten, for 2 in 3 students', '3 of 4 right on four problems from a step they’ve passed']);
    expect([7, 8, 5, 4].map((typical) => mark('practice', { typical }))).toEqual(['between', 'met', 'between', 'look']);
    expect([[24, 40], [23, 40], [34, 40], [35, 40], [19, 40], [37, 40]].map(([first, n]) => mark('level', { first, n }))).toEqual(['met', 'between', 'met', 'between', 'look', 'look']);
    expect([[3, 3, 6], [3, 3, 7], [2, 4, 0], [4, 11, 0]].map((win) => mark('wins', { win }))).toEqual(['met', 'look', 'between', 'look']);
    expect([[20, 100, 99], [20, 100, 100], [19, 0, 0]].map((pins) => mark('sense', { pins }))).toEqual(['met', 'look', 'early']);
  });
  it('say nothing until there’s enough to go on, and count students, not averages', () => {
    for (const g of GOALS) expect(g.mark(f({ sits: ENOUGH.sits - 1, n: ENOUGH.tries - 1, first: 3, win: [1, 1, 1], pins: [3, 0, 0] })), g.id).toBe('early');
    const [practice, , , sense] = GOALS;
    expect(groupOn(practice, [f({}), f({ typical: 6 }), f({ sits: 0 })])).toMatchObject({ of: 2, met: 1, mark: 'between' }); // half isn't most
    expect(groupOn(sense, [f({}), f({}), f({ pins: [20, 5, 9] })])).toMatchObject({ of: 3, met: 2, mark: 'met' });
  });
});
