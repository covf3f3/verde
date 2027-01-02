/**
 * Verde · a stand-in for the parts of Google a class book uses, and weeks of made-up play to put in it (M3l), so the built ClassBook.gs
 * runs in the tests and in see_class_book.ts. Nothing here is any student's.
 */
import { readFileSync } from 'node:fs';
import { noteMiss, noteWin, openSkills, recordMove } from '../../src/game/mathmove';
import { countAsk, countStory } from '../../src/game/eventcount';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { generate } from '../../src/math/generators';
import { packsBy, setToday } from '../../src/math/skills';
import { rng } from '../../src/math/rng';

export const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
export const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
export const FORM = '1FAIpQLSd-made-up-form-id-for-the-tests_0123456789', BOOK = 'https://script.google.com/a/macros/school.test/s/AKfycb-made-up-book-id-0123456789/exec';

/** Weeks of made-up play: no student's numbers. `right`: how often the first try is right, by skill. */
export function play(days: number, seed: number, right: (s: string) => number = () => 0.75, from = '2027-01-05'): Realm {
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
        r = recordMove(r, s, ok ? 'first' : d.chance(0.5) ? 'second' : 'missed', ok ? undefined : idea, packsBy()).realm;
      }
      r = countAsk(countStory(r, 'mul', d.pick(['right', 'operation', 'wrong'] as const), false), 'total', d.chance(0.6));
    }
  } finally { Date.now = real; }
  return r;
}

/** What Google hands doPost for a form the game sends (Web Apps, "request parameters"): the line is in the body, and `queryString` has nothing in it. */
export const posted = (n: string, over: object = {}) => {
  const contents = new URLSearchParams({ n }).toString();
  return { queryString: '', parameter: { n }, parameters: { n: [n] }, contentLength: contents.length, postData: { length: contents.length, type: 'application/x-www-form-urlencoded', contents, name: 'postData' }, ...over };
};

/* ---- a stand-in for the parts of Google the class book uses. Like the real one, setValues wants exactly the range's shape. */
export class Tab {
  rows: unknown[][] = []; colors: (string | null)[][] = []; form: string | null = null;
  constructor(public name: string) {}
  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  getFormUrl() { return this.form; }
  getDataRange() { return this.getRange(1, 1, this.rows.length, Math.max(...this.rows.map((r) => r.length))); }
  appendRow(r: unknown[]) { this.rows.push([...r]); }
  deleteRows(at: number, n: number) { this.rows.splice(at - 1, n); }
  clear() { this.rows = []; this.colors = []; }
  setFrozenRows() {} setFrozenColumns() {} setColumnWidth() {}
  getRange(r: number, c: number, nr = 1, nc = 1) {
    if (nr < 1 || nc < 1) throw new Error('The number of rows in the range must be at least 1.');
    const shape = (v: unknown[][]) => { if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error(`data has ${v.length} rows and ${v[0]?.length} columns, but the range has ${nr} and ${nc}`); };
    const range: Record<string, (...a: never[]) => unknown> = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_x, j) => this.rows[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues: (v: never) => { shape(v); (v as unknown[][]).forEach((row, i) => { const t = (this.rows[r - 1 + i] ??= []); row.forEach((x, j) => { t[c - 1 + j] = x; }); }); return proxy; },
      setValue: (v: never) => { (this.rows[r - 1] ??= [])[c - 1] = v; return proxy; },
      setBackgrounds: (v: never) => { shape(v); (v as (string | null)[][]).forEach((row, i) => { this.colors[r - 1 + i] = [...row]; }); return proxy; },
    };
    const proxy: object = new Proxy(range, { get: (t, k) => t[k as string] ?? (() => proxy) });
    return proxy as { getValues(): unknown[][]; setValues(v: unknown[][]): unknown };
  }
}
export function book(opts: { auto?: boolean; email?: string; now?: string } = {}) {
  const tabs: Tab[] = [new Tab('Form Responses 1')], props: Record<string, string> = { form: 'F', formId: FORM, entry: '1234567890', name: 'Room 7 Math', short: 'TULIP27', ...(opts.auto ? { auto: 'on', book: BOOK } : {}) };
  tabs[0].form = 'https://docs.google.com/forms/d/F/edit';
  tabs[0].rows = [['Timestamp', 'Email Address', 'My Verde numbers']];
  const ss = { getSheets: () => tabs, getSheetByName: (n: string) => tabs.find((t) => t.name === n) ?? null, insertSheet: (n: string) => { const t = new Tab(n); tabs.push(t); return t; }, getSpreadsheetTimeZone: () => 'America/New_York', getId: () => 'SHEET1', setActiveSheet() {}, moveActiveSheet() {} };
  let email = opts.email ?? 'student.one@school.test', served = '', web = false;
  /**
   * As strict as Google's own pages (LockService; Container-bound scripts, "run as a web app"): in doGet nothing of the open Sheet
   * is there. Until 12/29/2026 this stand-in always handed over a document lock, and automatic sending passed every test here and
   * crashed on Google.
   */
  const kept: Record<string, string> = {}, store = (o: Record<string, string>) => ({ getProperty: (k: string) => o[k] ?? null, setProperty: (k: string, v: string) => { o[k] = v; }, setProperties: (x: object) => Object.assign(o, x) });
  const lock = () => ({ waitLock() {}, releaseLock() {} });
  const env = {
    SpreadsheetApp: { getActiveSpreadsheet: () => (web ? null : ss), openById: (id: string) => { if (id !== 'SHEET1') throw new Error(`no Sheet ${id}`); return ss; }, flush() {}, getUi: () => { throw new Error('no screen here'); } },
    PropertiesService: { getDocumentProperties: () => (web ? null : store(props)), getScriptProperties: () => store(kept) },
    console: { error: () => { /* expected in the tests that break it */ } },
    Utilities: { formatDate: () => opts.now ?? '2027-02-12', base64EncodeWebSafe: (s: string) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_') },
    Session: { getActiveUser: () => ({ getEmail: () => email }) }, LockService: { getDocumentLock: () => (web ? null : lock()), getScriptLock: lock },
    HtmlService: { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput: (h: string) => { served = h; const o = { setTitle: () => o, setXFrameOptionsMode: () => o }; return o; } },
  };
  const fns = new Function(...Object.keys(env), `${read('launcher/class-book/ClassBook.gs')}; return { verdeRead_, verdeDrums_, verdeBook_, verdeLong_, verdeInfo_, verdeTake_, verdeTell_, verdeRefresh, verdeDashData_, verdeDashPage_, verdeSent_, verdeStudents_, verdeKeepGoals, doGet, doPost, VERDE_NAMES, VERDE_LOOK, VERDE_DEMO };`)(...Object.values(env));
  const online = <A extends unknown[], T>(f: (...a: A) => T) => (...a: A): T => { web = true; try { return f(...a); } finally { web = false; } };
  if (opts.auto) fns.verdeTell_(); // what the menu does when a teacher turns it on
  return { ...fns, doGet: online(fns.doGet), doPost: online(fns.doPost), post: (n: string, over: object = {}) => online(fns.doPost)(posted(n, over)), verdeTake_: online(fns.verdeTake_), kept, tabs, props, tab: (n: string) => tabs.find((t) => t.name === n)!, as: (e: string) => { email = e; }, served: () => served };
}
