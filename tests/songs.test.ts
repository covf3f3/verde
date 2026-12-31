/** Rhythm games outside of battle (M5c, songs.ts) [Sean 12/31, 4:43 PM: "I want the math to follow them wherever"]. */
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { ruler } from '../tools/launcher/fake_google';
import { drummed } from '../tools/game/madeup';
import { newGuide, playedBefore } from '../src/game/guide';
import { ageOf } from '../src/game/opens';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { FACTS, FROM, PAYS, REST, SONG_IDS, lastDrummed, WAITS, linesFor, paySong, songDue, songsProblem, startSong, townSong, type PayId } from '../src/game/songs';
import { lineUp } from '../src/game/lineup';
import { lineBeats } from '../src/game/beat';
import { newFacts } from '../src/game/facts';
import { isHarvestDay } from '../src/game/realm';
import { PLAYERS, follow } from '../tools/game/follow';

const old = foundTown(newRealm(ruler, 1766070000000, playedBefore()), ruler, 'Clover Hollow'), fresh = foundTown(newRealm(ruler, 1766070000000, newGuide()), ruler, 'Clover Hollow');
const on = (r: Realm, day: number, more: Partial<Realm> = {}): Realm => ({ ...r, day, ...more });

describe('one clock, many doors', () => {
  it('waits until day 14 for a new student, a Harvest Day, so the harvest’s own comes first', () => {
    expect(isHarvestDay(FROM)).toBe(true);
    for (let day = 1; day < 40; day++) { const r = on(fresh, day); expect(songDue(r), String(day)).toBe(ageOf(r) >= FROM); }
    expect(songDue(on(old, 3))).toBe(true); // a student who’s played before
    expect(songDue({ ...on(old, 30), towns: [] })).toBe(false);
  });
  it('stays away for two days after any drumming: a battle, the practice arena or another song', () => {
    const r = on(old, 60, { facts: drummed(60, 40) }), last = lastDrummed(r);
    expect(last).toBe(54); // its sixty plays, four a day from day 40
    for (const [day, due] of [[last, false], [last + 1, false], [last + REST, true]] as const) expect(songDue(on(r, day)), String(day)).toBe(due);
    const sung = startSong(on(old, 30), 'build');
    expect([sung.songs!.last, sung.songs!.n.build]).toEqual([30, 1]);
    expect([songDue(sung), songDue(on(sung, 31)), songDue(on(sung, 32))]).toEqual([false, false, true]); // never two in a day, however many things a student does
  });
  it('isn’t held up by the days of an older realm, since facts go from realm to realm', () => {
    const r = on(old, 20, { facts: drummed(60, 103) });
    expect(Math.max(...Object.values(r.facts!.by).map((f) => f[6]))).toBeGreaterThan(100); expect(lastDrummed(r)).toBe(0); expect(songDue(r)).toBe(true);
  });
});

describe('looking in at a town', () => {
  const r = on(old, 60, { towns: [{ ...old.towns[0], built: ['hall', 'farm', 'stage'] }] }), site = { id: 'market' as const, town: 0, start: 59, need: 12, done: '0/1', was: '0/1', quick: false };
  it('waits a day longer than doing something does', () => { const s = startSong(r, 'wand'); expect([2, 3].map((d) => songDue(on(s, 60 + d), WAITS))).toEqual([false, true]); });
  it('brings the game that’s played least, of the ones the town can have', () => {
    expect(townSong({ ...r, works: [site] }, 0)).toBe('build');
    expect(townSong(startSong({ ...r, works: [site] }, 'build'), 0)).toBe('harvest');
    expect(townSong(startSong(startSong({ ...r, works: [site] }, 'build'), 'harvest'), 0)).toBe('dance');
    expect(townSong({ ...r, works: [{ ...site, town: 1 }], towns: [{ ...r.towns[0], built: ['hall'] }] }, 0)).toBeNull(); // nothing going up, no farm and no stage
  });
});

describe('what a song is', () => {
  it('is four facts, whoever plays and at any level', () => {
    for (const id of SONG_IDS) for (let level = 0; level < 7; level++) for (const blocks of [true, false]) expect(linesFor(id, level, blocks).join('').length, `${id} ${level}`).toBe(FACTS);
    expect(linesFor('dance', 5, true).join('')).toBe('fmfM'); // they start two, and the student starts two
    expect(linesFor('build', 0, false)).toEqual(['m', 'm', 'm', 'M']); // a new drummer gets them one at a time
  });
  it('asks for facts the student is working on, never the same one twice on a line, at any pace', () => {
    for (const facts of [newFacts(), drummed(20, 10), drummed(120, 44)]) for (const own of [true, false]) for (let s = 1; s < 60; s++) for (const letters of ['m', 'mm', 'fm', 'fM', 'mM']) {
      const { line } = lineUp(facts, letters, s * 7919, own), keys = line.map((x) => x.card.key);
      expect(line.length).toBe(letters.length); if (Object.keys(facts.by).length > 6) expect(new Set(keys).size, `${letters} ${s}`).toBe(keys.length);
      const b = lineBeats(facts, line, s, { own }); expect(b.hits.length).toBe(b.notes.length);
    }
  });
});

describe('what it pays', () => {
  const site = on(old, 30, { works: [{ id: 'market', town: 0, start: 29, need: 12, done: Q.int(3).toJSON() as string, was: Q.int(0).toJSON() as string, quick: false }] });
  it('is a little for each right one, worked out, the same on the beat or off it', () => {
    const w = paySong(site, 4, 4, { pay: 'work', town: 0, building: 'market' });
    expect([w.sum, Q.fromJSON(w.realm.works[0].done).toDecimal()]).toEqual(['4 × 0.5 = 2', '5']);
    const f = paySong(site, 3, 4, { pay: 'food' }); expect([f.sum, Q.fromJSON(f.realm.food).sub(Q.fromJSON(site.food)).toDecimal()]).toEqual(['3 × 0.5 = 1.5', '1.5']);
    const g = paySong(site, 4, 4, { pay: 'gold' }); expect([g.sum, Q.fromJSON(g.realm.gold).sub(Q.fromJSON(site.gold)).toDecimal()]).toEqual(['4 × 0.1 = 0.4', '0.4']);
    const m = { ...site, magic: { ...site.magic!, charging: { spell: 'blossom-festival' as const, town: 0, need: 20, done: 18, was: 18, quick: false } } } as Realm;
    expect(paySong(m, 4, 4, { pay: 'charge' }).realm.magic!.charging!.done).toBe(20); // never more than it needs
    expect(paySong({ ...site, works: [{ ...site.works[0], done: Q.int(11).toJSON() as string }] }, 4, 4, { pay: 'work', town: 0, building: 'market' }).realm.works[0].done).toEqual(Q.int(12).toJSON());
  });
  it('costs nothing to miss, and counts what was played', () => {
    const none = paySong(site, 0, 4, { pay: 'work', town: 0, building: 'market' });
    expect(none.sum).toBe(''); expect(none.realm.works).toEqual(site.works); expect(none.realm.gold).toEqual(site.gold); expect(none.realm.songs!.got).toEqual([0, 4]);
    expect(paySong(none.realm, 3, 4, { pay: 'food' }).realm.songs!.got).toEqual([3, 8]);
  });
  it('is never much: no more than one of anything for a fact', () => { for (const id of Object.keys(PAYS) as PayId[]) expect(PAYS[id].each.gt(Q.int(1)), id).toBe(false); });
});

describe('the save', () => {
  it('keeps a realm’s songs, and refuses nonsense', () => {
    const r = startSong(on(old, 30), 'dance');
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull(); expect(realmProblem(JSON.parse(JSON.stringify(old)))).toBeNull();
    for (const bad of [null, {}, { last: -1, n: {}, got: [0, 0] }, { last: 1, n: { rap: 1 }, got: [0, 0] }, { last: 1, n: {}, got: [5, 4] }, { last: 1, n: {}, got: [1] }]) expect(songsProblem(bad)).toBe(true);
  });
});

describe('every kind of player (tools/game/follow.ts)', () => {
  it('meets a math fact at least every three days from day 14 on, and about 25 rounds in twelve weeks without a single battle', () => {
    for (const p of PLAYERS) { const x = follow(p, 1); expect(x.gap, p.name).toBeLessThanOrEqual(WAITS); if (!p.fights) { expect(x.early + x.late, p.name).toBeGreaterThanOrEqual(22); expect(x.early + x.late, p.name).toBeLessThanOrEqual(40); } }
  }, 60000);
});
