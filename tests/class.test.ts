/** Class codes (M3l) [Sean 12/24, 5:40 PM]: the numbers a game sends, the teacher's class book that reads them, and the switches that keep it all off. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { classNumbers, checkOf } from '../src/game/classlink';
import { autoDue, bookUrl, classOk, formUrl, readClass, tidyCode, type ClassInfo } from '../src/game/myclass';
import { classBook } from '../tools/launcher/build_class_book';
import { noteMiss, noteWin, openSkills, recordMove } from '../src/game/mathmove';
import { countAsk, countStory } from '../src/game/eventcount';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';
import { MISCONCEPTIONS } from '../src/math/misconceptions';
import { generate } from '../src/math/generators';
import { packsBy, setToday } from '../src/math/skills';
import { rng } from '../src/math/rng';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const FORM = '1FAIpQLSd-made-up-form-id-for-the-tests_0123456789', BOOK = 'https://script.google.com/a/macros/school.test/s/AKfycb-made-up-book-id-0123456789/exec';
const info: ClassInfo = { name: 'Room 7 Math', form: FORM, entry: '1234567890' };
afterEach(() => setToday('2026-12-23'));

/** Weeks of made-up play: no student's numbers. `right`: how often the first try is right, by skill. */
function play(days: number, seed: number, right: (s: string) => number = () => 0.75, from = '2027-01-05'): Realm {
  const real = Date.now, d = rng(seed), start = new Date(`${from}T15:00:00`).getTime();
  let r = foundTown(newRealm(ruler, 1766070000000 + seed), ruler, 'Clover Hollow');
  try {
    for (let k = 0; k < days; k++) {
      const at = start + k * 86400000, iso = new Date(at).toISOString().slice(0, 10);
      setToday(iso); Date.now = () => at;
      r = { ...r, day: r.day + 3 };
      for (let i = 0; i < 4; i++) {
        const s = d.pick(openSkills(packsBy())), ok = d.chance(right(s)), p = generate(s, 1, d.int(1, 1e6)), idea = p.traps?.[0]?.misconception ?? p.choices.find((c) => !c.correct)?.misconception;
        if (!ok) { r = noteMiss(r, p, p.traps?.length ? '1' : p.choices.find((c) => !c.correct)?.label ?? '1', idea); if (d.chance(0.5)) r = noteWin(r, s, d.pick(['right', 'missed', 'skipped'] as const)); }
        r = recordMove(r, s, ok ? 'first' : d.chance(0.5) ? 'second' : 'missed', idea, packsBy()).realm;
      }
      r = countAsk(countStory(r, 'mul', d.pick(['right', 'operation', 'wrong'] as const), false), 'total', d.chance(0.6));
    }
  } finally { Date.now = real; }
  return r;
}

/* ---- a stand-in for the parts of Google the class book uses. Like the real one, setValues wants exactly the range's shape. */
class Tab {
  rows: unknown[][] = []; form: string | null = null;
  constructor(public name: string) {}
  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  getFormUrl() { return this.form; }
  getDataRange() { return this.getRange(1, 1, this.rows.length, Math.max(...this.rows.map((r) => r.length))); }
  appendRow(r: unknown[]) { this.rows.push([...r]); }
  deleteRows(at: number, n: number) { this.rows.splice(at - 1, n); }
  clear() { this.rows = []; }
  setFrozenRows() {} setFrozenColumns() {} setColumnWidth() {}
  getRange(r: number, c: number, nr = 1, nc = 1) {
    if (nr < 1 || nc < 1) throw new Error('The number of rows in the range must be at least 1.');
    const shape = (v: unknown[][]) => { if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error(`data has ${v.length} rows and ${v[0]?.length} columns, but the range has ${nr} and ${nc}`); };
    const range: Record<string, (...a: never[]) => unknown> = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_x, j) => this.rows[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues: (v: never) => { shape(v); (v as unknown[][]).forEach((row, i) => { const t = (this.rows[r - 1 + i] ??= []); row.forEach((x, j) => { t[c - 1 + j] = x; }); }); return proxy; },
      setValue: (v: never) => { (this.rows[r - 1] ??= [])[c - 1] = v; return proxy; },
      setBackgrounds: (v: never) => { shape(v); return proxy; },
    };
    const proxy: object = new Proxy(range, { get: (t, k) => t[k as string] ?? (() => proxy) });
    return proxy as { getValues(): unknown[][]; setValues(v: unknown[][]): unknown };
  }
}
function book(opts: { auto?: boolean; email?: string; now?: string } = {}) {
  const tabs: Tab[] = [new Tab('Form Responses 1')], props: Record<string, string> = { form: 'F', formId: FORM, entry: '1234567890', name: 'Room 7 Math', short: 'TULIP27', ...(opts.auto ? { auto: 'on', book: BOOK } : {}) };
  tabs[0].form = 'https://docs.google.com/forms/d/F/edit';
  tabs[0].rows = [['Timestamp', 'Email Address', 'My Verde numbers']];
  const ss = { getSheets: () => tabs, getSheetByName: (n: string) => tabs.find((t) => t.name === n) ?? null, insertSheet: (n: string) => { const t = new Tab(n); tabs.push(t); return t; }, getSpreadsheetTimeZone: () => 'America/New_York', setActiveSheet() {}, moveActiveSheet() {} };
  let email = opts.email ?? 'student.one@school.test', served = '';
  const env = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => { throw new Error('no screen here'); } },
    PropertiesService: { getDocumentProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; }, setProperties: (o: object) => Object.assign(props, o) }) },
    Utilities: { formatDate: () => opts.now ?? '2027-02-12', base64EncodeWebSafe: (s: string) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_') },
    Session: { getActiveUser: () => ({ getEmail: () => email }) }, LockService: { getDocumentLock: () => ({ waitLock() {}, releaseLock() {} }) },
    HtmlService: { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput: (h: string) => { served = h; const o = { setTitle: () => o, setXFrameOptionsMode: () => o }; return o; } },
  };
  const fns = new Function(...Object.keys(env), `${read('launcher/class-book/ClassBook.gs')}; return { verdeRead_, verdeBook_, verdeLong_, verdeInfo_, verdeTake_, verdeRefresh, doGet, VERDE_NAMES, VERDE_LOOK };`)(...Object.values(env));
  return { ...fns, tabs, props, tab: (n: string) => tabs.find((t) => t.name === n)!, as: (e: string) => { email = e; }, served: () => served };
}

describe('the numbers a game sends', () => {
  const r = play(30, 5), text = classNumbers(r, 2, 'M3l');
  it('has no name in it, and only letters, digits, dots, dashes and spaces', () => {
    for (const x of ['Marigold', 'Mossmere', 'Queen', 'Clover', 'Hollow']) expect(text.toLowerCase()).not.toContain(x.toLowerCase());
    expect(text).toMatch(/^[A-Za-z0-9. -]+$/);
  });
  it('is read back by the class book, number for number', () => {
    const x = book().verdeRead_(text);
    expect([x.on, x.day, x.realm]).toEqual(['2027-02-03', r.day, 2]);
    for (const [s, k] of Object.entries(x.skills) as [string, Record<string, number>][]) {
      const sum = [0, 1, 2, 3].map((j) => (r.tally[s as 'mulw'] ?? []).reduce((n, row) => n + row[j], 0));
      expect([k.first, k.second, k.helped, k.missed], s).toEqual(sum);
      expect(k.n).toBe(sum.reduce((a, b) => a + b, 0));
      expect(k.f14 <= k.n14 && k.n14 <= k.n).toBe(true);
    }
    expect(Object.keys(x.skills).length).toBeGreaterThanOrEqual(12);
    expect(x.story.reduce((a: number, b: number) => a + b, 0)).toBe(30);
    expect(x.ideas.length).toBeGreaterThan(0);
    for (const i of x.ideas) expect(MISCONCEPTIONS[i.idea], i.idea).toBeTruthy();
  });
  it('tells a changed or cut-off line from a whole one', () => {
    const b = book();
    expect(checkOf('verde1')).toMatch(/^[a-z0-9]+$/);
    expect(b.verdeRead_(text.replace(/day\.\d+/, 'day.999'))).toBeNull();
    expect(b.verdeRead_(text.slice(0, -5))).toBeNull();
    for (const x of ['', 'hello', '<b>verde1</b> end.1', null]) expect(b.verdeRead_(x)).toBeNull();
  });
  it('fits in a web address, even with everything in it', () => {
    expect(formUrl(info, text).length).toBeLessThan(2000);
    expect(decodeURIComponent(formUrl(info, text).split(`entry.${info.entry}=`)[1].replace(/\+/g, ' '))).toBe(text);
  });
});

describe('a class code', () => {
  it('goes from the class book to the game, with any class name', () => {
    const b = book({ auto: true });
    b.props.name = 'Señora Ruiz’s 5th Grade 🌻';
    expect(readClass(b.verdeLong_(b.verdeInfo_()))).toEqual({ name: 'Señora Ruiz’s 5th Grade 🌻', form: FORM, entry: '1234567890', book: BOOK });
    b.props.auto = 'off';
    expect(readClass(b.verdeLong_(b.verdeInfo_()))!.book).toBeUndefined();
  });
  it('can only open a Google Form or a Google script', () => {
    const code = (o: object) => `VC1.${Buffer.from(JSON.stringify(o)).toString('base64url')}`, ok = { n: 'A', f: FORM, e: '1234567890' };
    expect(readClass(code(ok))).toBeTruthy();
    for (const bad of [{ ...ok, f: '../../evil?x=' }, { ...ok, e: '1&x=2' }, { ...ok, b: 'https://evil.test/macros/s/AKfycb-made-up-book-id-0123456789/exec' }, { ...ok, b: 'javascript:alert(1)' }, { ...ok, n: '' }, { ...ok, n: 5 }]) expect(readClass(code(bad)), JSON.stringify(bad)).toBeNull();
    for (const bad of ['', 'TULIP27', 'VC1.', 'VC1.not-json-at-all-just-letters']) expect(readClass(bad)).toBeNull();
    expect(formUrl(info, 'x')).toMatch(/^https:\/\/docs\.google\.com\/forms\/d\/e\//);
    expect(bookUrl(info, 'x')).toBeNull();
  });
  it('is easy to type, and a save keeps the class only when it’s a real one', () => {
    expect(tidyCode(' tulip 27 ')).toBe('TULIP27');
    const r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), mine = { code: 'TULIP27', info, asked: '2027-01-15' };
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, myClass: mine })))).toBeNull();
    for (const bad of [{ ...mine, asked: 'yesterday' }, { ...mine, info: { ...info, form: 'https://evil.test' } }, 'TULIP27']) { expect(classOk(bad)).toBe(false); expect(realmProblem(JSON.parse(JSON.stringify({ ...r, myClass: bad })))).toBe('class'); }
  });
});

describe('the switches: nothing starts before the district says yes', () => {
  const launcher = (props: Record<string, string>) => new Function('PropertiesService', 'HtmlService', 'PAGE', `${read('launcher/apps-script/server.js')}; return { verdeClass };`)({ getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null }), getUserProperties: () => ({}) }, {}, '');
  it('the launcher says off until its owner adds the property, and never says what a code stands for while it’s off', () => {
    const long = `VC1.${'A'.repeat(40)}`;
    for (const p of [{}, { classes: 'off' }, { classes: 'yes please' }]) expect(launcher({ ...p, 'class-TULIP27': long } as Record<string, string>).verdeClass('TULIP27')).toEqual({ mode: 'off', info: null });
    expect(launcher({ classes: 'send', 'class-TULIP27': long }).verdeClass('tulip27')).toEqual({ mode: 'send', info: long });
    expect(launcher({ classes: 'auto' }).verdeClass('ROSE11')).toEqual({ mode: 'auto', info: null });
    expect(launcher({ classes: 'send', 'class-X': 'https://evil.test' }).verdeClass('X')).toEqual({ mode: 'send', info: null });
  });
  it('students can look a code up, and can’t add or change one', () => {
    const src = read('launcher/apps-script/server.js');
    expect(src.match(/getScriptProperties/g)).toHaveLength(1);
    expect(src.slice(src.indexOf('function verdeClass')).split('\n}')[0]).not.toMatch(/setPropert|deletePropert/);
    expect(read('launcher/apps-script/Code.gs')).toContain('function verdeClass(code)'); // built
  });
  it('numbers go by themselves only when the launcher and the class both say so, and not more than every 15 minutes', () => {
    const mine = { code: 'TULIP27', info: { ...info, book: BOOK } }, now = 1e12;
    expect(autoDue('auto', mine, 0, now)).toBe(true);
    for (const [mode, m, last] of [['off', mine, 0], ['send', mine, 0], ['auto', { code: 'TULIP27', info }, 0], ['auto', undefined, 0], ['auto', mine, now - 14 * 60000]] as const) expect(autoDue(mode, m, last, now)).toBe(false);
  });
  it('the class book turns numbers away until the teacher turns automatic sending on', () => {
    const text = classNumbers(play(6, 9), 1, 'M3l'), off = book();
    off.doGet({ parameter: { n: text } });
    expect(off.served()).toContain('verdeClass:"off"');
    expect(off.tab('Automatic')).toBeUndefined();
    const on = book({ auto: true });
    expect(on.verdeTake_(text)).toBe('ok');
    expect(on.verdeTake_(text)).toBe('ok'); // the same day: the row is replaced, not added
    on.as('student.two@school.test');
    expect(on.verdeTake_(text)).toBe('ok');
    expect(on.tab('Automatic').rows).toHaveLength(3); // the headings and two students
    on.as('');
    expect(on.verdeTake_(text)).toBe('who');
    expect(on.verdeTake_('verde1 day.1 end.0')).toBe('bad');
  });
});

describe('the class book’s pages', () => {
  const b = book({ now: '2027-02-05' }), rows: unknown[][] = [];
  const send = (who: string, r: Realm, day: string) => { setToday(day); rows.push([new Date(`${day}T15:30:00`), who, classNumbers(r, 1, 'M3l')]); };
  const early = play(12, 21, () => 0.8), strong = play(30, 21, () => 0.95), weak = play(30, 33, (s) => (s === 'mulw' || s === 'share' ? 0.1 : 0.7)), gone = play(5, 44);
  send('Ana.B@school.test', early, '2027-01-16'); send('ana.b@school.test', strong, '2027-02-03'); send('cy.d@school.test', weak, '2027-02-04'); send('eli.f@school.test', gone, '2027-01-09');
  rows.push([new Date(), 'odd.one@school.test', 'verde1 on.2027-02-04 day.5 end.zzz']);
  b.tab('Form Responses 1').rows.push(...rows);
  b.tabs.push(Object.assign(new Tab('Students'), { rows: [['Email', 'Name or code', 'Group'], ['cy.d@school.test', 'S02', 'Section B'], ['not.yet@school.test', 'S09', 'Section B']] }));
  b.verdeRefresh();
  const page = (n: string) => b.tab(n).rows as string[][];
  it('puts the students to look at first on top, and says why in words', () => {
    const [top, head, ...body] = page('Class');
    expect(top[0]).toContain('not a grade');
    expect(top[0]).toContain('1 line(s) were changed or cut off');
    expect(head.slice(0, 5)).toEqual(['Student', 'Group', 'Look at', 'Last sent', 'Game day']);
    const of = (n: string) => body.find((r) => r[0] === n)!;
    expect(of('S02')[2]).toMatch(/Multiplying decimals: \d of \d+ right on the first try|Fair shares: \d of \d+ right on the first try/);
    expect(of('eli.f')[2]).toContain('No new numbers since 1/9');
    expect(of('S09')[2]).toBe('Has not sent any numbers yet');
    expect(body.map((r) => !!r[2])).toEqual([...body.map((r) => !!r[2])].sort((a, c) => Number(c) - Number(a)));
    expect(of('ana.b')[3]).toBe('2/3'); // the newest line, whatever the email's capitals
  });
  it('shows each skill’s step and first tries, and never says mastered', () => {
    const cells = page('Class').slice(2).flatMap((r) => r.slice(7)).filter(Boolean);
    for (const c of cells) expect(c).toMatch(/^Step \d of \d( 😴)?\n(not yet|\d+ of \d+|\d+% of \d+( in all)?)$/);
    expect(JSON.stringify(b.tabs.map((t: Tab) => t.rows))).not.toMatch(/master/i);
  });
  it('groups the students who share a mistake, and says what that does and doesn’t mean', () => {
    const [top, , ...body] = page('Mistakes');
    expect(top[0]).toContain('doesn’t prove what a student was thinking');
    expect(body.length).toBeGreaterThan(0);
    expect(body.map((r) => Number(r[2]))).toEqual(body.map((r) => Number(r[2])).sort((x, y) => y - x));
    for (const r of body) expect(r[3].split(', ')).toHaveLength(Number(r[2]));
  });
  it('keeps one Log row a student a week, in the data log’s order', () => {
    const [, head, ...body] = page('Log');
    expect(head.slice(0, 6)).toEqual(['Week of', 'Student', 'Group', 'Game day', 'Unit 2 first tries', 'Unit 3 first tries']);
    expect(body.map((r) => `${r[0]} ${r[1]}`)).toEqual(['2/1 ana.b', '2/1 S02', '1/11 ana.b', '1/4 eli.f']);
  });
  it('adds new students to the list once, for the teacher to name', () => {
    expect(page('Students').map((r) => r[0])).toEqual(['Email', 'cy.d@school.test', 'not.yet@school.test', 'ana.b@school.test', 'eli.f@school.test']);
    b.verdeRefresh();
    expect(page('Students')).toHaveLength(5);
  });
  it('is built from the game’s own names', () => { expect(read('launcher/class-book/ClassBook.gs')).toBe(classBook()); });
});
