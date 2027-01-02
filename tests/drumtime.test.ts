/** Time on the drums (M5h) [Sean 1/1/2027: "So a teacher could see if a student is spending all their time on drum arena and it would be flagged?"]. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arenaDrums, drumLook, drumWords, newScreen, pauseDrums, restOf, takeDrums, trackUp } from '../src/game/drumtime';
import { drumsOf, factsOf, longSits, tick } from '../src/game/sittings';
import { logRows } from '../src/game/log';
import { classNumbers } from '../src/game/classlink';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { setToday } from '../src/math/skills';
import { book, ruler } from '../tools/launcher/fake_google';
import { latest, type Names, type Send, type Student } from '../launcher/class-book/dash/model';
import { notices } from '../launcher/class-book/dash/notice';

const T = Date.parse('2027-01-20T18:30:00Z'), sec = 1000, min = 60 * sec, day = 24 * 60 * min;
const realm = (): Realm => foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
/** A realm with these sittings: [days ago, minutes, minutes on the arena's drums, minutes on the realm's]. */
const sat = (...rows: [number, number, number, number][]): Realm => ({ ...realm(), sits: { last: T, from: [0, 0, 0, 0, 0, 0], list: rows.map(([ago, m]) => [T - ago * day, m * 60, 5, 4, 0, 0, 0, 0]), drums: rows.map(([ago, , a, b]) => [T - ago * day, a * 60, b * 60]) } });
beforeEach(() => { setToday('2027-01-20'); newScreen(T - day); takeDrums(T - day); });
afterEach(() => setToday(null));

describe('the clock', () => {
  it('counts the arena from its start to the next screen, and a drum track inside it only once', () => {
    newScreen(T); arenaDrums(T + 5 * sec);
    const close = trackUp(T + 10 * sec); close(T + 30 * sec);
    newScreen(T + 65 * sec); // back to the map
    expect(takeDrums(T + 90 * sec)).toEqual([60 * sec, 0]);
    expect(takeDrums(T + 99 * sec)).toEqual([0, 0]);
  });
  it('counts a realm’s drums only while a track is up', () => {
    newScreen(T);
    const close = trackUp(T + 10 * sec); close(T + 18 * sec); close(T + 50 * sec); // closing twice is closing once
    expect(takeDrums(T + 60 * sec)).toEqual([0, 8 * sec]);
  });
  it('a track nobody closed ends with its screen, and can’t end the next one’s', () => {
    newScreen(T);
    const lost = trackUp(T); newScreen(T + 10 * sec); const now = trackUp(T + 20 * sec); lost(T + 25 * sec);
    now(T + 40 * sec);
    expect(takeDrums(T + 90 * sec)).toEqual([0, 30 * sec]);
  });
  it('leaves out a pause (M5j), and a screen that goes away under one doesn’t stop the clock', () => {
    newScreen(T); const close = trackUp(T); pauseDrums(true, T + 4 * sec); pauseDrums(false, T + 600 * sec); close(T + 610 * sec);
    expect(takeDrums(T + 620 * sec)).toEqual([0, 14 * sec]);
    arenaDrums(T + 700 * sec); pauseDrums(true, T + 710 * sec); newScreen(T + 720 * sec); arenaDrums(T + 720 * sec);
    expect(takeDrums(T + 725 * sec)).toEqual([15 * sec, 0]);
  });
  it('gives each save only what’s new, in the middle of a jam too', () => {
    newScreen(T); arenaDrums(T);
    expect(takeDrums(T + 7 * sec)).toEqual([7 * sec, 0]);
    expect(takeDrums(T + 19 * sec)).toEqual([12 * sec, 0]);
  });
});

describe('a sitting’s drums', () => {
  it('add up beside its minutes, and never to more than them', () => {
    let r = tick(realm(), T);
    for (let k = 1; k <= 12; k++) r = tick(r, T + k * min, k <= 7 ? [min, 0] : k <= 9 ? [0, 20 * sec] : [0, 0]);
    expect(r.sits!.list[0][1]).toBe(12 * 60);
    expect(r.sits!.drums).toEqual([[T, 7 * 60, 40]]);
    expect(drumsOf(r)).toEqual([1, 12, 7, 1]);
    for (let k = 0, at = T + 12 * min; k < 200; k++) r = tick(r, (at += 1499), [1499, 1499]); // rounding can't push the drums past the time itself
    const [, a, b] = r.sits!.drums![0];
    expect(a + b).toBeLessThanOrEqual(r.sits!.list[0][1]);
  });
  it('a Chromebook left open on a waiting drum counts as two minutes at most, like anywhere else', () => {
    let r = tick(realm(), T);
    r = tick(r, T + 25 * min, [25 * min, 0]);
    expect([r.sits!.list[0][1], r.sits!.drums![0][1]]).toEqual([120, 120]);
    r = tick(r, T + 45 * min, [5 * min, 0]); // 5 of 20 minutes: a quarter of the two that count
    expect([r.sits!.list[0][1], r.sits!.drums![0][1]]).toEqual([240, 150]);
  });
  it('a sitting that an older game began stays unknown, and an older game can still open the save', () => {
    const old = { ...realm(), sits: { last: T, from: [0, 0, 0, 0, 0, 0], list: [[T, 900, 5, 4, 0, 0, 0, 0]] } }, r = tick(old, T + min, [min, 0]);
    expect(r.sits!.drums).toBeUndefined(); expect(drumsOf(r)).toEqual([0, 0, 0, 0]);
    const next = tick(r, T + day, [min, 0]);
    expect(next.sits!.drums).toEqual([[T + day, 0, 0]]);
    expect(next.sits!.list.every((x) => x.length === 8)).toBe(true); // what M5g and before check
    expect(realmProblem(JSON.parse(JSON.stringify(next)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...next, sits: { ...next.sits!, drums: [[1, 2]] } })))).toBe('tally');
  });
  it('keeps as many as the sittings themselves', () => {
    let r = realm();
    for (let k = 0; k < 45; k++) r = tick(r, T + k * 60 * min);
    expect(r.sits!.drums!.map((x) => x[0])).toEqual(r.sits!.list.map((x) => x[0]));
  });
});

describe('the flag', () => {
  it('needs more than half of the time, over three sittings of ten minutes or more, in the last two weeks', () => {
    expect(drumLook(drumsOf(sat([1, 20, 14, 1], [3, 20, 13, 2], [6, 20, 15, 0])))).toBe(true);
    expect(drumLook(drumsOf(sat([1, 20, 10, 5], [3, 20, 10, 5], [6, 20, 10, 5])))).toBe(false); // half isn't more than half, and the realm's own drums don't count against anyone
    expect(drumLook(drumsOf(sat([1, 20, 20, 0], [3, 20, 20, 0])))).toBe(false); // two sittings
    expect(drumLook(drumsOf(sat([1, 20, 20, 0], [3, 20, 20, 0], [4, 9, 9, 0])))).toBe(false); // the third is too short
    expect(drumLook(drumsOf(sat([1, 20, 20, 0], [3, 20, 20, 0], [15, 20, 20, 0])))).toBe(false); // and this one too long ago
    expect(drumLook(drumsOf(realm()))).toBe(false); expect(drumLook([])).toBe(false);
  });
  it('says the numbers it went by, and the three parts add up', () => {
    const t = drumsOf(sat([1, 20, 14, 1], [3, 20, 13, 2], [6, 20, 15, 0]));
    expect(t).toEqual([3, 60, 42, 3]); expect(t[2] + t[3] + restOf(t)).toBe(t[1]);
    expect(drumWords(t)).toBe('42 of 60 minutes in the last two weeks went to the practice arena’s drums (3 sittings).');
  });
  it('leaves the goals Sean set on December 29 alone', () => {
    const r = sat([1, 20, 14, 1], [3, 20, 13, 2], [6, 20, 15, 0]);
    expect(longSits(r)).toHaveLength(3);
    expect(factsOf(r)).toEqual(factsOf({ ...r, sits: { ...r.sits!, drums: undefined } }));
  });
});

describe('where a teacher sees it', () => {
  const r = () => sat([1, 20, 14, 1], [3, 20, 13, 2], [6, 20, 15, 0]);
  it('the Log has the three parts, and says so when there’s nothing yet', () => {
    const row = (x: Realm) => logRows(x).find(([a]) => a.startsWith('Minutes'))![1];
    expect([row(r()), row(realm())]).toEqual(['42 / 3 / 15', 'not yet']);
  });
  it('the class line sends four numbers, never when a student played, and the class book reads them', () => {
    const text = classNumbers(r(), 1, 'M5h'), b = book();
    expect(text).toContain(' time.3.60.42.3 '); expect(text).not.toContain(String(T).slice(0, 8));
    expect(b.verdeRead_(text)!.time).toEqual([3, 60, 42, 3]);
    expect(classNumbers(realm(), 1, 'M5h')).not.toContain('time.');
    expect(b.verdeRead_(classNumbers(realm(), 1, 'M5h'))!.time).toEqual([0, 0, 0, 0]);
  });
  it('the Sheet puts them near the top with the reason, and its rule is the game’s', () => {
    const b = book(), line = (x: Realm) => classNumbers(x, 1, 'M5h'), sent = [{ at: 1, who: 'fern@x.test', text: line(r()) }, { at: 2, who: 'moss@x.test', text: line(sat([1, 20, 3, 4], [3, 20, 2, 5], [6, 20, 4, 4])) }];
    const out = b.verdeBook_(sent, {}, '2027-01-20');
    expect(out.classRows[0].name).toBe('fern'); expect(out.classRows[0].why[0]).toBe('Practice arena drums: 42 of 60 minutes, last 2 weeks'); expect(out.classRows[1].why).toEqual([]);
    for (const t of [[3, 60, 31, 0], [3, 60, 30, 0], [2, 60, 60, 0], [0, 0, 0, 0], [9, 200, 101, 50]]) expect(b.verdeDrums_(t), t.join()).toBe(drumLook(t));
  });
  it('the dashboard says it first, names who, and forgets it when the numbers are old', () => {
    const names = { order: [], skills: {}, standards: {}, ideas: {}, kinds: {}, plans: [], units: [] } as unknown as Names;
    const kid = (name: string, time?: number[], on = '2027-01-19'): Student => ({ id: name, name, group: '', sends: [{ on, day: 9, realm: 1, skills: {}, ideas: [], win: [0, 0, 0], story: [0, 0, 0], check: [0, 0, 0, 0], chart: [], pins: [0, 0, 0], time } as Send] });
    const say = (...x: Student[]) => notices(x, names, [], '2027-01-20').filter((n) => n.kind === 'drums');
    const [one] = say(kid('Fern', [3, 60, 42, 3]), kid('Moss', [3, 60, 9, 13]), kid('Ivy'));
    expect(one.text).toBe('Fern spent more than half of Verde on the practice arena’s drums in the last two weeks.'); expect(one.more).toContain('42 of 60 minutes');
    const [two] = say(kid('Fern', [3, 60, 42, 3]), kid('Moss', [4, 80, 70, 3]));
    expect(two.text).toMatch(/^2 students spent/); expect(two.more).toContain('Moss: 70 of 80 minutes and Fern: 42 of 60 minutes');
    expect(say(kid('Fern', [3, 60, 42, 3], '2026-12-30'))).toEqual([]); expect(say(kid('Ivy'))).toEqual([]);
    expect(latest(kid('Fern', [3, 60, 42, 3]))!.time![2]).toBe(42);
  });
});
