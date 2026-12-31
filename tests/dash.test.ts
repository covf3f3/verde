/** The class dashboard (M4a): what it counts, what it says, where it says a pace leads, and what may never be in it. No numbers here are any student's. */
import { afterAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { setToday } from '../src/math/skills';
import { book, play, read } from '../tools/launcher/fake_google';
import { classNumbers } from '../src/game/classlink';
import { dashNames } from '../tools/launcher/dash_names';
import { dashPage, demoData } from '../tools/launcher/build_class_book';
import { DEMO_DAY } from '../tools/launcher/demo_class';
import { KINDS, check } from '../tools/launcher/outlook_check';
import { addDays, asOf, dated, latest, mistakes, passed, passedBy, pct, skillsIn, standardsOf, stepsIn, stuck, taught, tries, weekly, type Send, type Student } from '../launcher/class-book/dash/model';
import { UNIT_TIMES as THEIRS, ahead, forward, verdict } from '../launcher/class-book/dash/outlook';
import { UNIT_TIMES } from '../src/game/mathmove';
import { notices } from '../launcher/class-book/dash/notice';
import { groupFacts, squaresGot, starred, tableOf, trickyIn } from '../launcher/class-book/dash/facts';
import { ALL_FACTS, FACTS, FACT_MARK, newFacts, packFacts, readFacts, reviewHelp, seenFact, tricky, type FactLine, type FactSeen } from '../src/game/facts';
import { drumOn } from '../tools/game/madeup';

afterAll(() => setToday(null));
const b = book({ now: DEMO_DAY }), names = dashNames(DEMO_DAY), readLine = b.verdeRead_ as (l: string) => Send;
const demo = demoData(), kids: Student[] = demo.students.map((s) => ({ ...s, sends: s.lines.map(readLine) })), by = (n: string) => kids.find((k) => k.name === n)!;
const all = standardsOf(names), seen = taught(kids, names, DEMO_DAY);

describe('what a game sends for the dashboard', () => {
  const r = play(24, 5, () => 0.9);
  setToday('2027-02-01');
  const line = classNumbers(r, 1, 'M4a'), x = readLine(line);
  it('carries the day each step was passed, as many as the student has passed', () => {
    const some = Object.entries(r.steps).filter(([, d]) => d?.length);
    expect(some.length).toBeGreaterThan(3);
    for (const [s, d] of some) { expect(x.up![s]).toHaveLength(d!.length); expect(passed(x, s)).toBe(d!.length); for (const q of x.up![s]) expect(q).toMatch(/^(0|(0[1-9]|1[0-2])[0-3]\d)$/); }
  });
  it('stays a short line of words and whole numbers, however far a student gets', () => {
    expect(Math.max(...demo.students.flatMap((s) => s.lines.map((l) => l.length)))).toBeLessThan(1800); // it has to fit in the Form's address
    expect(line).toMatch(/^[A-Za-z0-9. -]+$/);
  });
  it('reads a line from a game without the dates, too', () => {
    const old = line.replace(/ up\.[^ ]+/g, '').replace(/ end\..*/, ''), y = readLine(`${old} end.${b.VERDE_NAMES && (() => { let h = 0x811c9dc5; for (const c of old) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36); })()}`);
    expect(passed(y, 'mulw')).toBe(Math.max(0, y.skills.mulw.step - 1));
  });
  it('knows a day from last year when it reads one', () => { expect(dated('1218', '2027-01-08')).toBe('2026-12-18'); expect(dated('0106', '2027-01-08')).toBe('2027-01-06'); expect(dated('0', '2027-01-08')).toBe(''); });
});

describe('the dashboard’s counts', () => {
  it('has a name and every step’s “I can” line for each skill, and a standard for each', () => {
    expect(all).toEqual(['NBT.1', 'NBT.2', 'NBT.3a', 'NBT.3b', 'NBT.4', 'NBT.7', 'NF.1', 'NF.2b', 'NF.3', 'NF.4a', 'NF.4b', 'NF.5', 'NF.6', 'NF.7']);
    for (const s of Object.values(names.skills)) { expect(s.lines).toHaveLength(s.steps); expect(names.standards[s.standard]).toBeTruthy(); }
    expect(stepsIn(names, names.order)).toBe(75);
  });
  it('adds the weeks up to what the totals say', () => {
    for (const s of kids.filter((k) => k.sends.length > 1)) {
      const w = Object.values(weekly(s, seen)).reduce((t, x) => ({ first: t.first + x.first, n: t.n + x.n }), { first: 0, n: 0 }), end = tries(latest(s), seen, false), start = tries(s.sends[0], seen, false), first = tries(s.sends[0], seen);
      expect(w.n).toBe(end.n - start.n + first.n);
      expect(w.first).toBe(end.first - start.first + first.first);
    }
  });
  it('never counts a step backward as time goes on', () => {
    for (const s of kids) { let last = 0; for (let d = '2027-01-04'; d <= DEMO_DAY; d = addDays(d, 3)) { const n = passedBy(s, seen, d); expect(n).toBeGreaterThanOrEqual(last); last = n; } if (latest(s)) expect(last).toBe(seen.reduce((t, k) => t + passed(latest(s), k), 0)); }
  });
  it('finds the send that shows how things stood on a day', () => { const s = by('Acorn'); expect(asOf(s, '2027-01-04')).toBeNull(); expect(asOf(s, s.sends[1].on)).toBe(s.sends[1]); expect(asOf(s, addDays(s.sends[1].on, 1))).toBe(s.sends[1]); });
  it('doesn’t say a student has been on a step since before its lesson began', () => {
    for (const s of kids) for (const k of stuck(s, seen, DEMO_DAY, names)) { expect(k.since >= names.skills[k.skill].opens || k.since >= s.sends[0].on).toBe(true); expect(k.since >= names.skills[k.skill].opens).toBe(true); }
  });
  it('puts the mistakes most students share lately first', () => {
    const m = mistakes(kids, seen, DEMO_DAY).map((g) => g.lately);
    expect(m.length).toBeGreaterThan(5);
    expect(m).toEqual([...m].sort((x, y) => y - x));
    expect(mistakes(kids, ['pv'], DEMO_DAY).every((g) => g.skill === 'pv')).toBe(true);
  });
  it('rounds halves up, exactly', () => { expect([pct(1, 8), pct(1, 200), pct(2, 3), pct(0, 0)]).toEqual([13, 1, 67, 0]); });
});

/** The math facts' table (M5a) [Sean 12/31, 9:26 AM: "a 10x10 grid with all the facts color coded by how secure they are, with especially tricky ones starred"]. */
describe('the math facts’ table', () => {
  const sent = kids.filter((k) => tableOf(k)), one = (over: Partial<FactSeen>): FactSeen => ({ state: 'coming', right: 0, missed: 0, dRight: 0, dMissed: 0, ...over });
  it('sends every fact in one short word, and reads back just what the game has', () => {
    const log = drumOn(newFacts(), 220, 9, 77, (c) => (c.key === '3x7' ? 0.9 : 0.2)), text = packFacts(log), back = readFacts(text)!;
    expect(ALL_FACTS).toHaveLength(66); expect(new Set(ALL_FACTS)).toEqual(new Set(FACTS)); expect(text).toMatch(/^[0-9a-zA-Z]+$/); expect(text.length).toBeLessThanOrEqual(330);
    for (const k of ALL_FACTS) expect(back[k], k).toEqual(seenFact(log, k)); // nobody has 36 of anything yet
    const many = { ...log, by: { ...log.by, '2x5': [1, 9, 2, 0, 400, 3, 9, 1, 3, 50, 0, 1, 1] as FactLine } }; expect(readFacts(packFacts(many))!['2x5']).toEqual(one({ state: 'both', right: 35, missed: 3, dRight: 35 }));
    for (const bad of ['', undefined, text.slice(0, -1), `${text}0`, 'x'.repeat(66), text.replace(/./, '!')]) expect(readFacts(bad)).toBeNull();
    expect(readFacts('0'.repeat(66))!['7x8'].state).toBe('new');
  });
  it('stars a fact that’s been missed twice or more, 1 time in 3 or more, and still doesn’t come back right away', () => {
    expect(tricky(one({ right: 4, missed: 2 }))).toBe('x'); expect(tricky(one({ right: 5, missed: 2 }))).toBe(''); expect(tricky(one({ right: 0, missed: 1 }))).toBe('');
    expect(tricky(one({ state: 'steady', right: 3, missed: 9 }))).toBe(''); expect(tricky(one({ state: 'steady', right: 5, dRight: 1, dMissed: 2 }))).toBe('d'); expect(tricky(one({ state: 'both', missed: 9, dMissed: 9 }))).toBe(''); expect(tricky(one({ state: 'echo', missed: 2, dMissed: 2 }))).toBe('xd');
    expect(reviewHelp('7x8', 'x')).toBe('4 × 7 = 28. Double it: 28 + 28 = 56.'); expect(reviewHelp('7x8', 'd')).toBe('7 × 8 = 56, so 56 ÷ 7 = 8.'); expect(reviewHelp('0x4', 'd')).toBe('4 × 0 = 0, so 0 ÷ 4 = 0.'); // never ÷ 0
  });
  it('counts a group square by square: who’s met it, who has it, and who finds it tricky', () => {
    expect(sent.length).toBe(13); const g = groupFacts(kids);
    for (const k of ALL_FACTS) {
      const f = g[k], there = sent.map((s) => tableOf(s)![k]);
      expect(f.met.length + f.by.new.length).toBe(13); expect(f.got).toHaveLength(there.filter((x) => x.state === 'steady' || x.state === 'both').length); expect(f.hard).toHaveLength(there.filter((x) => tricky(x)).length);
      expect(f.star).toBe(f.hard.length >= 2 && f.hard.length * 5 >= f.met.length);
    }
    const best = starred(g); expect(best.length).toBeGreaterThan(2); expect(best.length).toBeLessThan(15); best.forEach((f, i) => { if (i) expect(f.hard.length).toBeLessThanOrEqual(best[i - 1].hard.length); });
    expect(starred(groupFacts([by('Birch')])).map((f) => f.key).sort()).toEqual([...trickyIn(tableOf(by('Birch'))!)].sort()); // one student: their own stars
    expect(starred(groupFacts([]))).toEqual([]); expect(tableOf(by('Thistle'))).toBeNull(); expect(squaresGot(tableOf(by('Birch'))!)).toBeLessThanOrEqual(121);
  });
  it('says so at a glance, with the facts and the students', () => {
    const n = notices(kids, names, seen, DEMO_DAY).find((x) => x.kind === 'fact')!; expect(n.text).toContain('worth reviewing: 4 × 8'); expect(n.go.page).toBe('facts'); expect(n.more).toMatch(/^Tricky for .+\.$/);
    expect(notices([by('Lichen')], names, seen, DEMO_DAY).some((x) => x.kind === 'fact')).toBe(false);
  });
  it('is on the page with the game’s own words, and the star has one meaning everywhere', () => {
    const page = dashPage(); expect(page).toContain('Math facts'); expect(page).toContain('Review first'); expect(Object.values(FACT_MARK).join('')).not.toContain('★');
  });
});

describe('what stands out', () => {
  const found = notices(kids, names, all, DEMO_DAY);
  it('says a few things, each with its count, and always something going well', () => {
    expect(found.length).toBeGreaterThanOrEqual(3);
    expect(found.length).toBeLessThanOrEqual(6);
    for (const n of found) { expect(`${n.text} ${n.more}`).toMatch(/\d/); expect(n.text).not.toMatch(/undefined|NaN/); }
    expect(found.some((n) => n.kind === 'moving' || n.kind === 'up')).toBe(true);
  });
  it('says nothing about a mistake fewer than three students share, or about nobody', () => {
    const one = notices([by('Acorn')], names, all, DEMO_DAY);
    expect(one.some((n) => n.kind === 'mistake')).toBe(false);
    expect(notices([], names, all, DEMO_DAY)).toEqual([]);
  });
});

describe('where a pace leads', () => {
  it('counts a wait in the class’s unit as the game does', () => expect(THEIRS).toBe(UNIT_TIMES));
  const end = '2027-02-26';
  it('never goes below what’s passed or past the last step, and says the same thing twice', () => {
    for (const s of kids) {
      const f = forward(s, names, end), g = forward(s, names, end);
      for (const c of all) { const ks = skillsIn(names, [c]), o = ahead(s, names, ks, f, DEMO_DAY); expect(o).toEqual(ahead(s, names, ks, g, DEMO_DAY)); expect(o.low).toBeGreaterThanOrEqual(o.now); expect(o.mid).toBeGreaterThanOrEqual(o.low); expect(o.high).toBeGreaterThanOrEqual(o.mid); expect(o.high).toBeLessThanOrEqual(o.steps); }
    }
  });
  it('says it’s too early with too little to go on, or nothing new in two weeks', () => {
    const none = by('Thistle'), old = by('Elderberry'), fresh = by('Lichen');
    expect(ahead(none, names, names.order, forward(none, names, end), DEMO_DAY).say).toBe('none');
    expect(ahead(old, names, names.order, forward(old, names, end), DEMO_DAY).say).toBe('early');
    expect(verdict(ahead(old, names, names.order, forward(old, names, end), DEMO_DAY), 70)).toBe('early');
    expect(ahead(fresh, names, names.order, forward(fresh, names, end), DEMO_DAY).say).toBe('ok');
  });
  it('matches its words to its picture: likely when the whole range is there, not at this pace when none of it is', () => {
    const o = { say: 'ok' as const, now: 3, steps: 15, low: 5, mid: 6, high: 9, runs: [] };
    expect([2, 3, 5, 6, 9, 10].map((g) => verdict(o, g))).toEqual(['there', 'there', 'likely', 'either', 'either', 'not']);
  });
  it('holds for made-up students who play the real rules: most end inside, and “likely” comes true', () => {
    let n = 0, inside = 0; const said = { likely: [0, 0], not: [0, 0] };
    for (const k of Object.values(KINDS)) { const x = check(k, 8); n += x.n; inside += x.inside; for (const w of ['likely', 'not'] as const) { said[w][0] += x.said[w][0]; said[w][1] += x.said[w][1]; } }
    expect(inside / n).toBeGreaterThan(0.85);
    expect(said.likely[0] / said.likely[1]).toBeGreaterThan(0.75);
    expect(said.not[0] / said.not[1]).toBeLessThan(0.1);
  }, 60000);
});

describe('the class book’s dashboard', () => {
  it('gives the page names and lines, never an email address, and one line a day', () => {
    const x = demo.students[0].lines, sent = [{ at: 1, who: 'kid.one@school.test', text: x[0] }, { at: 2, who: 'Kid.One@school.test', text: x[1] }, { at: 3, who: 'kid.one@school.test', text: x[1] }, { at: 4, who: 'odd@school.test', text: 'verde1 day.1 end.0' }];
    const d = b.verdeDashData_(sent, { 'kid.one@school.test': { name: 'S01', group: 'A' }, 'kid.two@school.test': { name: '', group: '' } }, DEMO_DAY, 'Room 7', null);
    expect(d.students.map((s: { name: string }) => s.name).sort()).toEqual(['S01', 'kid.two']);
    expect(d.students.find((s: { name: string }) => s.name === 'S01').lines).toEqual([x[0], x[1]]);
    expect(d.unread).toBe(1);
    expect(JSON.stringify(d)).not.toContain('@');
  });
  it('can’t be broken out of by a name', () => {
    const page = b.verdeDashPage_({ ...demo, cls: '</script><script>alert(1)</script>' }) as string;
    expect(page.match(/<\/script>/g)).toHaveLength(1);
  });
  it('keeps only whole-number goals', () => {
    b.verdeKeepGoals(JSON.stringify({ steps: { 'NF.3': 4, U3: 30, 'NF.4a': 2.5, '<b>': 3, 'NF.5': -1, 'NF.6': 999 }, by: 'x' }));
    expect(JSON.parse(b.props.goals)).toEqual({ steps: { 'NF.3': 4, U3: 30 } });
  });
  it('loads nothing but its font, sends nothing out, and never says mastered, or a percent sign to a student', () => {
    const page = dashPage();
    expect([...page.matchAll(/https?:\/\/[^"'\s)]+/g)].map((m) => new URL(m[0]).host).filter((h) => h !== 'www.w3.org')).toEqual(['fonts.googleapis.com']);
    expect(page).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|master/i);
  });
  it('has no teacher’s or student’s name anywhere in it', () => {
    const dir = new URL('../launcher/class-book/dash/', import.meta.url), all2 = [...readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8').replace(/\[Sean[^\]]*\]/g, '')), read('launcher/class-book/server.js'), dashPage()].join('\n');
    const names2 = ['Obuzna', 'Pubwanpxv', 'Eubaqn'].map((w) => w.replace(/[a-z]/gi, (c) => { const a = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - a + 13) % 26) + a); })); // kept out of this file, too
    expect(all2).not.toMatch(new RegExp(names2.join('|')));
    expect(demo.students.map((s) => s.group)).not.toContain('');
    expect(existsSync(new URL('../launcher/class-book/ClassBook.gs', import.meta.url))).toBe(true);
  });
});
