import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXPLAINS_ITSELF, LESSONS, MOST, again, due, keepUp, learned, lesson, newGuide, notNow, oldGuide, openRecord, playedBefore, type LessonId, type TipPlace } from '../src/game/guide';
import { BUILDING_OPENS, FEATURES, OPENINGS, ageOf, buildingOpen, isOpen, openedToday } from '../src/game/opens';
import { BUILDINGS, HARVEST_EVERY, YARD, foodDay, foodOf, runsOutTonight, build, buildProblem, building, endDay, foundTown, goldOf, goodsNews, newRealm, realmProblem, train, trainProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { nextDay } from '../src/game/events';
import { Q } from '../src/math/rational';
import { countsOf } from '../src/game/army';
import { ADVISOR_NAME } from '../src/game/mathmove';
import type { RulerChoice } from '../src/game/data';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'coin-keeper', 'beloved'] };
const bramble: RulerChoice = { ...ruler, people: 'bramble' };
const fresh = (r = ruler): Realm => newRealm(r, 1766070000000, newGuide());
const town = (r = ruler): Realm => foundTown(fresh(r), r, 'Clover Hollow');
const morning = (r: Realm): Realm => ({ ...nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler, 'none').realm, harvest: 'done' });
const words = (s: string) => s.trim().split(/\s+/).length;

describe('a tip waits its turn on the map (M5j) [the 1/2/2027 playtest: a tip about gear while a Seedling was walking]', () => {
  it('while a Seedling is walking, only the tips about walking one come', () => {
    const shown = new Set(['gear']);
    for (const l of LESSONS.filter((x) => x.on === 'island')) expect(notNow(l.id, { sprout: true }, shown), l.id).toBe(!['seedling', 'plant', 'sprout'].includes(l.id));
  });
  it('with somewhere else picked, a new one waits, and one that’s up already stays', () => {
    expect(notNow('gear', { going: true }, new Set())).toBe(true); expect(notNow('gear', { going: true }, new Set(['gear']))).toBe(false);
    expect(notNow('plant', { going: true }, new Set())).toBe(false); expect(notNow('gear', {}, new Set())).toBe(false);
  });
});

describe('what opens when (M2q) [Sean 12/22: "The complexity needs to build gradually"]', () => {
  it('opens one thing at a time: never two on a day, at least two days apart, and never on Harvest Day', () => {
    const days = FEATURES.map((f) => OPENINGS[f].day).sort((a, b) => a - b);
    for (let k = 1; k < days.length; k++) expect(days[k] - days[k - 1]).toBeGreaterThanOrEqual(2);
    for (const d of days) expect(d % HARVEST_EVERY, `day ${d}`).not.toBe(0);
  });
  it('keeps the first week to one new thing beyond the town, the farm, the map, battles and Harvest Day', () => {
    expect(FEATURES.filter((f) => OPENINGS[f].day <= 7)).toEqual(['battles', 'goods']); // battles on day 1 [Sean 1/1/2027: "players will want to engage in battle right away"]
  });
  it('shows a new student only the farm on day 1, and each building on its day', () => {
    let r = town();
    const seen: Record<string, number> = {};
    for (let k = 0; k < 25; k++) { for (const id of YARD) if (buildingOpen(r, id)) seen[id] ??= ageOf(r); r = morning(r); }
    expect(seen).toEqual({ farm: 1, lumber: 4, quarry: 4, dwelling: 8, market: 10, stage: 20 });
    expect(new Set(Object.keys(BUILDING_OPENS))).toEqual(new Set(BUILDINGS.map((b) => b.id)));
  });
  it('counts from the day the first town is planted, so a slow start isn’t rushed', () => {
    let r = fresh();
    for (let k = 0; k < 5; k++) r = morning(r);
    expect(FEATURES.some((f) => isOpen(r, f))).toBe(false);
    r = foundTown({ ...r, seedling: r.seedling }, ruler, 'Latefield');
    expect(ageOf(r)).toBe(1);
    expect(isOpen(r, 'goods')).toBe(false);
  });
  it('says so in the news on the morning something opens, first line, once', () => {
    let r = town(), said = 0;
    for (let k = 0; k < Math.max(...FEATURES.map((f) => OPENINGS[f].day)); k++) {
      const next = morning(r), now = openedToday(r, next);
      const lines = next.news.filter((n) => n.startsWith('✨'));
      const says = now.map((f) => (f === 'goods' ? goodsNews(next) : OPENINGS[f].news)); // day 4's names only what this town's land can have (M3v)
      expect(lines).toEqual(says);
      if (now.length) { said++; expect(next.news[0]).toBe(says[0]); }
      r = next;
    }
    expect(said).toBe(FEATURES.length - 1); // battles are open before there's a morning
  });
  it('makes no Power, mana or Lore until the Lore Tree sprouts, so nothing piles up unseen', () => {
    let r = town();
    while (ageOf(r) < OPENINGS.lore.day) { expect([r.magic!.mana, r.magic!.lore]).toEqual([0, 0]); r = morning(r); }
    expect(r.magic!.mana).toBe(0);
    expect(morning(r).magic!.mana).toBe(14); // no spell is chosen yet, so the Lore share makes mana too (M3w)
  });
  it('chips in enough gold the morning troops open for a nest and one soldier, shown worked out', () => {
    let r: Realm = { ...town(), gold: Q.int(0).toJSON(), wood: 5 };
    while (!isOpen(r, 'troops')) r = morning(r);
    expect(goldOf(r).toDecimal()).toBe('2');
    expect(r.news[1]).toBe('🪙 Rusty chips in for them: 0 + 2 = 2 gold.');
    expect(buildProblem(r, r.towns[0], building('dwelling'))).toBeNull();
    r = build(r, ruler, 0, 'dwelling', false);
    while (!r.towns[0].built.includes('dwelling')) r = morning(r);
    expect(trainProblem(r, ruler, 0, 1)).toBeNull();
    expect(train(r, ruler, 0, 1).realm.towns[0].training).toBeTruthy();
  });
  it('leaves everything open, with no gift, for older realms and students who’ve played before', () => {
    for (const g of [undefined, playedBefore()]) {
      let r = foundTown(newRealm(ruler, 1766070000000, g), ruler, 'Clover Hollow');
      expect(FEATURES.every((f) => isOpen(r, f))).toBe(true);
      const gold = goldOf(r).toDecimal();
      for (let k = 0; k < 9; k++) r = endDay({ ...r, harvest: 'done' }, ruler).realm;
      expect(r.news.some((n) => n.startsWith('✨') || n.includes('chips in'))).toBe(false);
      expect(goldOf(r).toDecimal()).toBe(gold);
      expect(r.magic!.mana).toBeGreaterThan(0);
    }
  });
});

describe('just-in-time tips (M2q) [Sean 12/22: "avoid over explaining at any point but especially early on"]', () => {
  const realms = [fresh(), town(), town(bramble), { ...town(), day: 30 }];
  it('keeps every tip to 20 words, one idea, plain sentences', () => {
    for (const l of LESSONS) for (const who of [ruler, bramble]) for (const r of realms.slice(1)) {
      const t = l.text(r, who);
      expect(words(t), `${l.id}: ${t}`).toBeLessThanOrEqual(20);
      expect(t.split(/[.!?]\s/).length, t).toBeLessThanOrEqual(3);
      expect(t, t).not.toMatch(/undefined|excellent|perfect|amazing|great job|good job/i);
      expect(ADVISOR_NAME[l.who]).toBeTruthy();
    }
  });
  it('asks a new student to read about a page less than a rule book: 55 words on day 1, 170 in the first week', () => {
    const day1: LessonId[] = ['seedling', 'plant', 'farm', 'night'], week: LessonId[] = [...day1, 'farmers', 'explore', 'ruler', 'claim', 'goods', 'gift', 'numbers', 'caravan', 'foe', 'battle'];
    const count = (ids: LessonId[]) => ids.reduce((n, id) => n + words(lesson(id)!.text(town(), ruler)), 0);
    expect(count(day1)).toBeLessThanOrEqual(55);
    expect(count(week)).toBeLessThanOrEqual(170);
    // …and nothing else can show in the first week: every other tip belongs to something that opens later, or waits for 40 quiet seconds
    for (const l of LESSONS) if (!week.includes(l.id) && l.id !== 'help' && l.id !== 'realm' && l.id !== 'platinum') expect(l.feature && OPENINGS[l.feature].day, l.id).toBeGreaterThan(7);
    for (const day of [1, 4, 8, 9]) expect(lesson('realm')!.when({ ...town(), day }, ruler), `day ${day}`).toBe(day >= 9); // the ruler's picture waits for the second week (M4e)
    for (const [day, gold, shows] of [[5, '12/1', false], [9, '9/1', false], [9, '10/1', true]] as const) expect(lesson('platinum')!.when({ ...town(), day, gold }, ruler), `day ${day}, ${gold}`).toBe(shows); // and so does the platinum coin
  });
  it('has a tip for everything that opens, and never shows one before its thing is open', () => {
    for (const f of FEATURES) expect(LESSONS.some((l) => l.feature === f), f).toBe(true);
    const places: TipPlace[] = ['island', 'town', 'yard', 'market', 'troops', 'tree', 'book', 'card', 'fight'];
    let r = town();
    for (let k = 0; k < 20; k++) {
      for (const on of places) for (const l of due(r, ruler, on, new Set())) if (l.feature) expect(isOpen(r, l.feature), `${l.id} on day ${ageOf(r)}`).toBe(true);
      r = morning(r);
    }
  });
  it('every realm screen either has a tip or a reason it explains itself [standing rule, Sean 12/22]', () => {
    const src = readFileSync(join(__dirname, '../src/game/city.ts'), 'utf8');
    const views = [...src.match(/type View = ([^;]+);/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(views.length).toBeGreaterThan(5);
    for (const v of views) expect(LESSONS.some((l) => l.on === v) || !!EXPLAINS_ITSELF[v], `the ${v} screen needs a tip in guide.ts, or a line in EXPLAINS_ITSELF`).toBe(true);
    for (const id of YARD) expect(BUILDING_OPENS[id] ? LESSONS.some((l) => l.feature === BUILDING_OPENS[id]) : LESSONS.some((l) => l.id === id), `${id} needs a tip`).toBe(true);
  });
  it('shows a few a day at most, and one at a time in order', () => {
    const r: Realm = { ...town(), day: 9, guide: newGuide(), towns: [{ ...town().towns[0], built: ['hall', 'farm'] }] };
    expect(due(r, ruler, 'town', new Set()).length).toBeGreaterThan(0);
    expect(due(r, ruler, 'town', new Set(['x', 'y', 'z'])).length).toBe(0);
    expect(MOST.later).toBeLessThanOrEqual(3);
  });
  it('never tells a student to do what they’ve already done, or what they can’t pay for yet', () => {
    let r: Realm = { ...town(), day: 4 };
    expect(due(r, ruler, 'town', new Set()).map((l) => l.id)).toContain('farm');
    r = build({ ...r, gold: Q.int(9).toJSON(), wood: 9 }, ruler, 0, 'farm', false);
    expect(due(r, ruler, 'town', new Set()).map((l) => l.id)).not.toContain('farm');
    expect(keepUp(r, ruler).guide!.seen.farm).toEqual([0, 4]); // done with no tip: the day it was done
    const poor: Realm = { ...town(), day: 10, gold: Q.int(1).toJSON(), wood: 0 };
    expect(due(poor, ruler, 'town', new Set()).map((l) => l.id)).not.toContain('market');
  });
  it('remembers a tip once it’s done or "Got it", and can show it again on ❔', () => {
    let r = town();
    r = learned(r, 'farm', false);
    expect(r.guide!.seen.farm).toEqual([1, 0]);
    expect(due(r, ruler, 'town', new Set()).map((l) => l.id)).not.toContain('farm');
    expect(again(r, 'town').map((l) => l.id)).toEqual(['farm']);
    expect(again(town(), 'town')).toEqual([]);
  });
  it('welcomes an older realm: what the student knows counts as met, and the first days’ tips are past', () => {
    const old = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), g = oldGuide({ ...old, day: 40 }, ruler);
    expect(g.all).toBe(true);
    for (const id of ['seedling', 'plant', 'farm', 'farmers', 'explore']) expect(g.seen[id], id).toBeTruthy();
    expect(g.seen.research, 'never tried the Lore Tree, so its tip still comes').toBeUndefined();
  });
  it('lives in the save: checked in a save code, untouched by the upgrade', () => {
    const r = learned(town(), 'farm', true), copy = JSON.parse(JSON.stringify(r)) as Realm;
    expect(realmProblem(copy)).toBeNull();
    expect(upgradeRealm(copy, ruler).guide).toEqual(r.guide);
    expect(realmProblem({ ...copy, guide: { seen: { farm: [1] } } })).toBe('guide');
    expect(realmProblem({ ...copy, guide: { all: 1, seen: {} } })).toBe('guide');
  });
  it('tells the teacher the day each thing was first used', () => {
    const r = keepUp(build({ ...town(), day: 9, gold: Q.int(9).toJSON(), wood: 9 }, ruler, 0, 'dwelling', false), ruler), rec = openRecord(r);
    expect(rec.map((x) => x.id)).toEqual(FEATURES);
    expect(rec.find((x) => x.id === 'troops')).toMatchObject({ open: true, used: 9, opens: 8 });
    expect(rec.find((x) => x.id === 'lore')).toMatchObject({ open: false, used: 0 });
    // everything open from the start: still the real day, not day 1
    const vet = foundTown(newRealm(ruler, 1766070000000, playedBefore()), ruler, 'Clover Hollow');
    expect(openRecord(keepUp(vet, ruler)).every((x) => x.open && x.used === 0)).toBe(true);
    expect(due(vet, ruler, 'town', new Set())).toEqual([]);
    const built = keepUp(build({ ...vet, day: 5, gold: Q.int(9).toJSON(), wood: 9 }, ruler, 0, 'dwelling', false), ruler);
    expect(openRecord(built).find((x) => x.id === 'troops')).toMatchObject({ used: 5, by: false });
    // a realm older than the guide says "by day 40"
    const old = { ...build({ ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), day: 40, gold: Q.int(9).toJSON(), wood: 9 }, ruler, 0, 'dwelling', false) };
    expect(openRecord({ ...old, guide: oldGuide(old, ruler) }).find((x) => x.id === 'troops')).toMatchObject({ used: 40, by: true });
  });
});

describe('an army from the first day (M5h) [Sean 1/1/2027: "give their ruler an army of 3 level 1 units, a slight boost to starting food"]', () => {
  it('is three of the ruler’s own people, and their food until the first Harvest Day', () => {
    for (const [who, unit] of [[ruler, 'drone'], [bramble, 'squirrel']] as const) {
      const r = town(who);
      expect(countsOf(r.army)).toEqual({ [unit]: 3 }); expect(foodOf(r).toDecimal()).toBe('23');
      expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    }
    expect(countsOf(newRealm(ruler, 1766070000000, playedBefore()).army)).toEqual({ drone: 3 }); // a student who's played before has them, too
  });
  it('keeps everybody fed for a student who builds the farm and follows its tip, and the tip stays until the food arrow points up', () => {
    for (const who of [ruler, bramble]) {
      let r = build(town(who), who, 0, 'farm', false);
      for (let k = 0; k < 20; k++) {
        if (r.towns[0].built.includes('farm') && !r.opened.length) {
          const tip = lesson('farmers')!; let n = 0;
          while (!tip.done(r, who) && n < r.towns[0].citizens) { expect(foodDay(r).makes.lt(foodDay(r).eats)).toBe(true); n++; r = { ...r, towns: [{ ...r.towns[0], jobs: { farmer: n } }] }; }
          expect(n).toBeLessThanOrEqual(3);
        }
        r = { ...r, opened: [] };
        expect(runsOutTonight(r), `day ${r.day}`).toBe(false);
        r = morning(r);
      }
    }
  });
  it('hides the garrison and the Troops screen until there’s somebody to train or to stand guard', () => {
    const src = readFileSync(join(__dirname, '../src/game/city.ts'), 'utf8');
    expect(src.match(/isOpen\(r, 'troops'\) \|\| guarded\(r\)/g)).toHaveLength(2);
  });
  it('still teaches the nest, the training and the garrison when their day comes', () => {
    let r: Realm = { ...town(), wood: 9 };
    while (!isOpen(r, 'troops')) r = morning(r);
    expect(due(r, ruler, 'town', new Set()).map((l) => l.id)).toContain('nest');
    r = { ...r, towns: [{ ...r.towns[0], built: ['hall', 'farm', 'dwelling'], recruits: 3 }] };
    expect(lesson('train')!.when(r, ruler) && !lesson('train')!.done(r, ruler)).toBe(true);
    r = { ...r, towns: [{ ...r.towns[0], garrison: [{ unit: 'drone', count: 1 }, null, null, null, null, null, null] }], hero: { x: r.towns[0].x, y: r.towns[0].y } };
    expect(lesson('take')!.when(r, ruler) && !lesson('take')!.done(r, ruler)).toBe(true);
  });
  it('loses a day, never the army: knocked-out soldiers with no nest to go to catch up in the morning, worked out', () => {
    let r: Realm = { ...town(), army: [{ unit: 'drone', count: 1 }, null, null, null, null, null, null], dizzy: { drone: 2 } };
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, dizzy: { nobody: 2 } })))).toBe('army');
    r = morning(r);
    expect(countsOf(r.army)).toEqual({ drone: 3 }); expect(r.dizzy).toBeUndefined();
    expect(r.news).toContain('🐝 Back on their feet: 1 + 2 = 3 Drone Fighters in your army.');
  });
});
