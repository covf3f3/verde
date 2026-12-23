/** Verde · moods, entertainers and BB's festivals (M2v) [Sean 12/22]. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { newSkillState } from '../src/math/ladder';
import { FEST_NIGHTS, FEST_REST, MOODS, SHOWS, cheerNeeded, cheerSum, moodOf, moodText, ownMood, usualTax, type Mood } from '../src/game/mood';
import {
  BUILD_WORK, GIFT_NIGHTS, buildProblem, building, buildingFor, endDay, festivalMost, festivalProblem, fitJobs, foundTown, goldOf, growSeedling, harvest, holdFestival, jobProblem, magicView, moodIn, newRealm,
  opensOn, realmCitizens, realmProblem, setJob, townFood, townWork, trainsAtOnce, upgradeRealm, type Realm, type Town,
} from '../src/game/realm';
import { festivalPrice, festivalStory, restOfTaxes, taxBand, taxProblem } from '../src/game/mathmove';
import { due, newGuide } from '../src/game/guide';
import { OPENINGS, isOpen } from '../src/game/opens';
import { detail, detailText, detailWords } from '../src/game/ledger';
import type { RulerChoice } from '../src/game/data';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

const R: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'keen-eye', 'beast-friend'] };
const at = (t: Partial<Town>, more: Partial<Realm> = {}): Realm => {
  const r = foundTown(newRealm(R, 1766070000000), R, 'Clover Hollow');
  return { ...r, day: 30, gold: Q.int(50).toJSON(), food: Q.int(500).toJSON(), wood: 50, stone: 50, towns: [{ ...r.towns[0], built: ['hall', 'farm', 'stage'], ...t }], ...more };
};
const night = (r: Realm) => endDay({ ...r, event: null, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, R).realm;
const mood = (r: Realm): Mood | null => moodIn(r.towns[0], magicView(r));

describe('a town’s mood', () => {
  it('needs 1 cheer for each citizen past the 8th', () => {
    expect([1, 8, 9, 12, 20].map((citizens) => cheerNeeded(at({ citizens }).towns[0]))).toEqual([0, 0, 1, 4, 12]);
  });
  it('makes 2 from the stage and 3 from each entertainer', () => {
    const c = (t: Partial<Town>) => cheerSum(at(t).towns[0]).total.floor();
    expect([c({ built: ['hall'] }), c({}), c({ jobs: { entertainer: 1 } }), c({ jobs: { entertainer: 3, farmer: 2 } })]).toEqual([0, 2, 5, 11]);
  });
  it('is gloomy when it’s short and content when it has enough, and more entertainers never make it joyful [Sean 12/23]', () => {
    const m = (citizens: number, entertainer: number, stage = true) => mood(at({ citizens, jobs: { entertainer }, built: stage ? ['hall', 'stage'] : ['hall'] }));
    expect([m(9, 0, false), m(9, 0), m(11, 0), m(8, 0, false), m(8, 0), m(12, 1), m(11, 1), m(14, 1), m(14, 2), m(12, 9)]).toEqual(['gloomy', 'content', 'gloomy', 'content', 'content', 'content', 'content', 'gloomy', 'content', 'content']);
  });
  it('scales the work: × 1 1/4 grows it, × 3/4 shrinks it, × 1 leaves it, always exact', () => {
    const work = (r: Realm) => townWork(r.towns[0], false, magicView(r)).toDecimal(), festival = { from: 29, until: 32 };
    expect([work(at({ citizens: 11, jobs: { entertainer: 1 } }, { festival })), work(at({ citizens: 12, jobs: { entertainer: 1 } })), work(at({ citizens: 14, jobs: { entertainer: 1, farmer: 5 } }))]).toEqual(['12.5', '11', '7.875']);
    for (const m of Object.keys(MOODS) as Mood[]) for (const w of ['4', '7.5', '16.5', '0.5']) expect(checkSums(moodText(Q.dec(w), m))).toEqual([]);
    expect(moodText(Q.int(16), 'joyful')).toBe('16 × 1 1/4 = 20');
  });
  it('a hungry town does half its work, whatever its mood, and moods never change the food', () => {
    const r = at({ citizens: 12, jobs: { entertainer: 3 } }), t = r.towns[0], m = magicView(r);
    expect(townWork(t, true, m).toDecimal()).toBe('4.5');
    expect(townFood(t, m).makes.eq(townFood(t).makes)).toBe(true);
  });
  it('a tip suggests an entertainer only while one would help, and a festival until one is on', () => {
    const tips = (t: Partial<Town>, more: Partial<Realm> = {}) => due({ ...at(t, more), guide: newGuide() }, R, 'town', new Set()).map((l) => l.id).filter((x) => x === 'show' || x === 'festival');
    expect([tips({ citizens: 8 }), tips({ citizens: 9 }), tips({ citizens: 12 }), tips({ citizens: 12, jobs: { entertainer: 1 } }), tips({ citizens: 12, jobs: { entertainer: 1 } }, { festival: { from: 29, until: 32 } })]).toEqual([[], [], ['show', 'festival'], ['festival'], []]);
  });
  it('changes nothing until it opens, and then the news says when it changes', () => {
    let r: Realm = { ...at({ citizens: 9, built: ['hall', 'farm'], jobs: { farmer: 6 } }), day: 15, guide: newGuide() };
    expect([mood(r), r.towns[0].mood]).toEqual([null, undefined]);
    expect(townWork(r.towns[0], false, magicView(r)).toDecimal()).toBe('6');
    while (!isOpen(r, 'cheer')) r = night(r);
    expect(r.day).toBe(OPENINGS.cheer.day);
    expect([mood(r), r.towns[0].mood]).toEqual(['gloomy', 'gloomy']);
    r = night({ ...r, towns: [{ ...r.towns[0], built: ['hall', 'farm', 'stage'] }] });
    expect(r.towns[0].mood).toBe('content');
    expect(r.news.join(' ')).toContain('Clover Hollow is content today');
  });
});

describe('entertainers', () => {
  it('need a stage, make no food and no work, and eat like everyone else', () => {
    const r = at({ citizens: 10, built: ['hall', 'farm'] });
    expect(jobProblem(r, 0, 'entertainer', 1)).toMatch(/Build a stage first/);
    const a = at({ citizens: 10 }), b = setJob(a, 0, 'entertainer', 1), food = (x: Realm) => townFood(x.towns[0]);
    expect(food(a).makes.sub(food(b).makes).toDecimal()).toBe('0.5');
    expect(food(a).eats.eq(food(b).eats)).toBe(true);
    expect(townWork(a.towns[0]).sub(townWork(b.towns[0])).toDecimal()).toBe('1');
  });
  it('have their own name, and their stage does too', () => {
    expect([buildingFor('stage', 'hive').name, buildingFor('stage', 'bramble').name, SHOWS.hive.many, SHOWS.bramble.many]).toEqual(['Dance Floor', 'Bandstand', 'dancers', 'musicians']);
    expect(buildingFor('stage', 'bramble').text).toContain('musicians');
  });
  it('fit a town that got smaller: a Seedling takes workers first', () => {
    expect(fitJobs({ farmer: 4, entertainer: 2 }, 8)).toEqual({ farmer: 4, entertainer: 2 });
    expect(fitJobs({ farmer: 4, entertainer: 2 }, 5)).toEqual({ farmer: 3, entertainer: 2 });
    const r = growSeedling(at({ citizens: 6, jobs: { farmer: 3, entertainer: 2 } }), R, 0);
    expect([r.towns[0].citizens, r.towns[0].jobs]).toEqual([4, { farmer: 2, entertainer: 2 }]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
  });
  it('a stage costs no stone, so a town with no hills can always cheer itself up', () => {
    expect(building('stage').cost.stone).toBe(0);
    expect(buildProblem({ ...at({ built: ['hall'] }), stone: 0 }, at({ built: ['hall'] }).towns[0], building('stage'))).toBeNull();
  });
});

describe('Harvest Day', () => {
  it('a joyful town adds a quarter of its usual taxes, a gloomy one keeps a quarter, and the news works it out', () => {
    const h = (m: Mood) => harvest(at({ citizens: 12, mood: m }), R, Q.int(10));
    expect([goldOf(h('joyful').realm).toDecimal(), goldOf(h('content').realm).toDecimal(), goldOf(h('gloomy').realm).toDecimal()]).toEqual(['62.4', '60', '57.6']); // 12 × 0.8 = 9.6, and 1/4 of it is 2.4
    for (const m of ['joyful', 'gloomy'] as const) expect(checkSums(h(m).news.join('\n'))).toEqual([]);
    expect(h('joyful').news.join(' ')).toContain('12 × 0.8 = 9.6, and 1/4 × 9.6 = 2.4 more came in: 60 + 2.4 = 62.4 gold');
    expect(usualTax(at({ citizens: 12 }).towns[0]).toDecimal()).toBe('9.6');
  });
  it('follows the mood the town woke up in, so putting everyone on stage for the taxes does nothing [Sean 12/21: no switching trick]', () => {
    let r = at({ citizens: 12, mood: 'gloomy' });
    for (let k = 0; k < 6; k++) r = setJob(r, 0, 'entertainer', 1);
    expect(mood(r)).toBe('content');
    expect(goldOf(harvest(r, R, Q.int(10)).realm).toDecimal()).toBe('57.6');
  });
  it('says so when a town grows past the 8th citizen', () => {
    expect(harvest(at({ citizens: 8, mood: 'content' }), R, Q.int(5)).news.join(' ')).toContain('9 − 8 = 1 needs cheering up');
    expect(harvest(at({ citizens: 9, mood: 'content' }), R, Q.int(5)).news.join(' ')).not.toContain('needs cheering up');
  });
  it('brings the same taxes to a big realm whatever the student’s step', () => {
    for (const rung of [1, 2, 3, 4, 5]) for (const citizens of [4, 9, 20, 45]) for (const day of [28, 35, 42]) {
      const r = at({ citizens }, { day, skills: { mulw: { ...newSkillState(), rung } } }), p = taxProblem(r), a = Q.fromJSON(p.answer.value!), all = a.add(restOfTaxes(r, a)), [lo, hi] = taxBand(r);
      expect(!all.lt(lo) && !all.gt(hi), `step ${rung}, ${citizens} citizens: ${all.toDecimal()}`).toBe(true);
    }
  });
});

describe('BB’s festivals', () => {
  it('cost a price the student works out, about 0.2 to 0.3 gold a citizen, and never more than the card says', () => {
    for (const rung of [1, 2, 3, 4, 5]) for (const citizens of [10, 11, 14, 24, 40, 90]) for (const day of [30, 31, 38, 45]) {
      const r = at({ citizens }, { day, skills: { mulw: { ...newSkillState(), rung } } }), p = festivalPrice(r), v = Q.fromJSON(p.answer.value!);
      expect([p.skill, p.rung]).toEqual(['mulw', rung]);
      expect(v.gt(festivalMost(r)), `step ${rung}, ${citizens} citizens: ${v.toDecimal()}`).toBe(false);
      for (const x of p.spec.args) expect(festivalStory(p)).toContain(`${x} `);
    }
  });
  it('lift every town one step for three nights, gloomy to content and content to joyful, then it’s over, with a week from one to the next [Sean 12/23]', () => {
    let r = at({ citizens: 14 }, { day: 29 });
    expect(mood(r)).toBe('gloomy');
    r = holdFestival(r, Q.dec('3.5'));
    expect(goldOf(r).toDecimal()).toBe('46.5');
    expect(festivalProblem(r)).toMatch(/on until day 32/);
    const moods: (Mood | null)[] = [];
    for (let k = 0; k < FEST_NIGHTS + 1; k++) { moods.push(mood(r)); r = night(r); }
    expect(moods).toEqual(['content', 'content', 'content', 'gloomy']);
    const two = holdFestival({ ...at({ citizens: 14 }), towns: [at({ citizens: 14 }).towns[0], at({ citizens: 12, jobs: { entertainer: 1 } }).towns[0], at({ citizens: 3, built: ['hall'] }).towns[0]] }, Q.int(4));
    expect(two.towns.map(ownMood)).toEqual(['gloomy', 'content', 'content']);
    expect(two.towns.map((t) => moodIn(t, magicView(two)))).toEqual(['content', 'joyful', 'joyful']);
    expect(festivalProblem(r)).toMatch(/can start on day 36/);
    while (r.day < 29 + FEST_REST) r = night(r);
    expect(festivalProblem(r)).toBeNull();
  });
  it('need a crowd and the gold for the most it could cost', () => {
    expect(festivalProblem(at({ citizens: 9 }))).toMatch(/crowd of 10 citizens, and the realm has 9/);
    const poor = festivalProblem(at({ citizens: 20 }, { gold: Q.int(4).toJSON() }))!;
    expect(poor).toContain('20 × 0.3 = 6: 6 − 4 = 2 more');
    expect(checkSums(poor)).toEqual([]);
    expect(festivalProblem({ ...at({ citizens: 20 }), day: 22, guide: newGuide() })).toMatch(/isn’t ready/);
  });
  it('a building still opens on the morning the screen says when a festival ends partway', () => {
    for (const citizens of [10, 14, 18]) for (const need of [30, 55]) {
      let r = holdFestival(at({ citizens, jobs: { farmer: 4 }, built: ['hall', 'farm'] }), Q.int(1));
      r = { ...r, works: [{ id: 'market', town: 0, start: 30, need, done: '0/1', was: '0/1', quick: false }] };
      const says = opensOn(r, r.works[0]);
      while (r.works.length && r.day < 60) r = night(r);
      expect(r.day, `${citizens} citizens, ${need} work`).toBe(says);
    }
    expect(BUILD_WORK.stage).toBe(8);
  });
});

describe('realms from before moods', () => {
  const old = (t: Partial<Town>) => { const r = at(t) as Partial<Realm>; delete r.festival; return upgradeRealm(r as Realm, R); };
  it('with big towns get BB’s first festival free, and time to build a stage', () => {
    const r = old({ citizens: 16, built: ['hall', 'farm'] });
    expect(r.festival).toEqual({ from: 30, until: 30 + GIFT_NIGHTS, gift: true });
    expect([mood(r), realmProblem(JSON.parse(JSON.stringify(r)))]).toEqual(['content', null]);
    expect(upgradeRealm(r, R).festival).toEqual(r.festival); // only once
    expect(festivalProblem({ ...r, day: 37 })).toBeNull(); // the gift doesn’t make the student wait
  });
  it('with small towns just start', () => {
    expect(old({ citizens: 8 }).festival).toBeNull();
  });
  it('a save code with a made-up mood or an endless festival is turned away', () => {
    const r = JSON.parse(JSON.stringify(at({ citizens: 9 })));
    expect(realmProblem({ ...r, towns: [{ ...r.towns[0], mood: 'bored' }] })).toBe('mood');
    expect(realmProblem({ ...r, festival: { from: 3, until: 900 } })).toBe('mood');
  });
});

describe('the mood panel', () => {
  it('works out the cheer made, the cheer needed, the gap and what it does', () => {
    for (const people of ['hive', 'bramble'] as const) for (const [citizens, entertainer] of [[5, 0], [9, 0], [12, 1], [12, 3], [20, 1]]) for (const f of [null, { from: 29, until: 32 }]) {
      const r = at({ citizens, jobs: { entertainer } }, { festival: f }), d = detail(r, { ...R, people }, 'mood');
      expect(checkSums(`${detailText(d)}\n${detailWords(d)}`), detailText(d)).toEqual([]);
      expect(d.name).toMatch(/^Clover Hollow is (joyful|content|gloomy)$/);
    }
    const d = detail(at({ citizens: 14, jobs: { entertainer: 1 } }), R, 'mood');
    expect(d.ends[0]).toBe('6 − 5 = 1 short, so the town is gloomy.');
    expect(d.ends.at(-1)).toBe('🎪 A festival would lift it to content: work would be 13 × 1 = 13.');
    const happy = detail(at({ citizens: 12, jobs: { entertainer: 1 } }), R, 'mood');
    expect(happy.ends).toEqual(['5 − 4 = 1 to spare, so the town is content.', 'Work a day: 11 × 1 = 11.', '🎪 Only a festival makes a town joyful: work would be 11 × 1 1/4 = 13.75, and taxes 1/4 more on Harvest Day.']);
    const on = detail(at({ citizens: 14 }, { festival: { from: 29, until: 32 } }), R, 'mood');
    expect(on.ends.slice(0, 2)).toEqual(['6 − 2 = 4 short, so the town would be gloomy on its own.', '🎪 BB’s festival lifts it one step, to content, until day 32.']);
    expect(detailWords(d)).toContain('14 − 8');
  });
  it('a City’s quick training counts the mood it woke up in', () => {
    const r = night(at({ citizens: 15, jobs: { farmer: 6, entertainer: 3 }, built: ['hall', 'farm', 'stage', 'dwelling'], recruits: 3 }, { festival: { from: 30, until: 33 } }));
    expect(r.towns[0].dawn).toBe(Q.dec('11.25').toJSON()); // 6 + 6 × 0.5 = 9, and 9 × 1 1/4
    expect([trainsAtOnce(r, R, 0), moodOf(r.towns[0], { nights: 0 }), mood(r), realmCitizens(r)]).toEqual([true, 'content', 'joyful', 15]);
  });
});
