/** Class codes (M3l) [Sean 12/24, 5:40 PM]: the numbers a game sends, the teacher's class book that reads them, and the switches that keep it all off. */
import { afterEach, describe, expect, it } from 'vitest';
import { classNumbers, checkOf } from '../src/game/classlink';
import { autoDue, bookUrl, classOk, getsThrough, goesAlone, formUrl, readClass, tidyCode, type ClassInfo } from '../src/game/myclass';
import { classBook } from '../tools/launcher/build_class_book';
import { newFacts } from '../src/game/facts';
import { drumOn } from '../tools/game/madeup';
import { BOOK, FORM, Tab, book, play, posted, read, ruler } from '../tools/launcher/fake_google';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { MISCONCEPTIONS } from '../src/math/misconceptions';
import { setToday } from '../src/math/skills';

const info: ClassInfo = { name: 'Room 7 Math', form: FORM, entry: '1234567890' };
afterEach(() => setToday('2026-12-23'));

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
    const r = play(24, 5, () => 0.9), drummer = classNumbers({ ...r, facts: drumOn(drumOn(newFacts(), 700, 24, 7, () => 0.02), 900, 24, 7, () => 0.3, 700) }, 1, 'M5a'); // and every math fact met, multiplied and divided (M5a)
    expect(drummer.match(/ fx\.([^ ]+)/)![1].length).toBeGreaterThan(300); expect(formUrl(info, drummer).length).toBeLessThan(2000);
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
    expect(bookUrl(info)).toBeNull();
    expect(bookUrl({ ...info, book: BOOK })).toBe(BOOK); // the address alone: the numbers are never in one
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
  it('numbers go by themselves only when the launcher is on and the class’s line has the book’s address, and not more than every 15 minutes', () => {
    const mine = { code: 'TULIP27', info: { ...info, book: BOOK } }, now = 1e12;
    for (const mode of ['send', 'auto'] as const) expect(autoDue(mode, mine, 0, now)).toBe(true); // (a class’s own link comes through as send: M4b)
    for (const [mode, m, last] of [['off', mine, 0], ['send', { code: 'TULIP27', info }, 0], ['auto', { code: 'TULIP27', info }, 0], ['send', undefined, 0], ['send', mine, now - 14 * 60000]] as const) expect(autoDue(mode, m, last, now)).toBe(false);
  });
  it('after three tries with no answer, the button is the way again', () => {
    const mine = { code: 'TULIP27', info: { ...info, book: BOOK } };
    for (const [missed, ok] of [[undefined, true], [2, true], [3, false], [40, false]] as const) { const m = { ...mine, ...(missed ? { missed } : {}) }; expect(getsThrough(m)).toBe(ok); expect(classOk(m)).toBe(true); expect(goesAlone('send', m)).toBe(true); }
    for (const missed of [0, -1, 1.5, 1000, 'x']) expect(classOk({ ...mine, missed })).toBe(false);
  });
  it('opening the class book’s own address says whether this account can send, and shows nobody else’s', () => {
    const on = book({ auto: true });
    on.as('student.two@school.test');
    on.doGet({ parameter: {} });
    expect(on.served()).toContain('Automatic sending is on');
    expect(on.served()).toContain('student.two@school.test');
    on.as('');
    on.doGet(undefined);
    expect(on.served()).toContain('won’t say who you are');
    expect(on.tab('Automatic')).toBeUndefined();
  });
  it('works as a web app, where Google gives a script no open Sheet, no document lock and no document settings', () => {
    const text = classNumbers(play(6, 9), 1, 'M4b'), b = book({ auto: true });
    b.doGet({ parameter: {} });
    expect(b.served()).toContain('can reach the class book’s Sheet');
    b.post(text);
    expect(b.served()).toContain('verdeClass:"ok"');
    expect(b.tab('Automatic').rows).toHaveLength(2);
    b.props.auto = 'off'; b.verdeTell_(); // turned off in the menu: it stops right away
    b.post(text);
    expect(b.served()).toContain('verdeClass:"off"');
    for (const id of ['', 'SHEET2']) { // it doesn't know its Sheet, or can't open it: it says so, and the game hears it
      Object.assign(b.kept, { auto: 'on', sheet: id });
      b.doGet({ parameter: {} });
      expect(b.served()).toContain('can’t reach the class book’s Sheet');
      b.post(text);
      expect(b.served()).toContain('verdeClass:"error"');
    }
  });
  it('takes the numbers only from the body of a POST, never from an address (M5) [Sean 12/31]', () => {
    const text = classNumbers(play(6, 9), 1, 'M5'), b = book({ auto: true }), rows = () => b.tab('Automatic')?.rows.length ?? 0;
    b.doGet({ parameter: { n: text }, queryString: `n=${encodeURIComponent(text)}` });
    expect(b.served()).not.toContain('verdeClass'); expect(rows()).toBe(0); // opening an address writes nothing, whatever is in it
    const url = posted(text);
    for (const bad of [
      { ...url, postData: { ...url.postData, contents: '' }, queryString: `n=${encodeURIComponent(text)}` }, // posted, but with the line in the address
      { ...url, postData: undefined }, undefined, {},
      { ...url, postData: { ...url.postData, type: 'application/json', contents: JSON.stringify({ n: text }) } },
      { ...url, postData: { ...url.postData, contents: 'n=%E0%A4%A' } }, // not text at all
      posted(text.replace(/day\.\d+/, 'day.999')), posted(text.slice(0, -5)), posted(`${text} <script>`), posted(''), posted('x'.repeat(9000)),
    ]) { b.doPost(bad); expect(b.served(), JSON.stringify(bad)?.slice(0, 120)).toContain('verdeClass:"bad"'); expect(rows()).toBe(0); }
    b.as(''); b.post(text); // nobody Google will name: not signed in, or outside the school
    expect(b.served()).toContain('verdeClass:"who"'); expect(rows()).toBe(0);
    b.as('student.two@school.test'); b.post(text);
    expect(b.served()).toContain('verdeClass:"ok"'); expect(b.tab('Automatic').rows.at(-1)!.slice(1, 3)).toEqual(['student.two@school.test', text]);
    expect(b.served()).not.toContain('student.two'); expect(b.served()).not.toContain('verde1'); // the answer is one word, and nothing from the Sheet
  });
  it('the check page has a test that comes the same way, and saves nothing', () => {
    const b = book({ auto: true });
    b.doGet(undefined);
    expect(b.served()).toContain(`<form method="post" target="_blank" action="${BOOK}">`);
    b.post('test');
    expect(b.served()).toContain('The test got here the way a game’s numbers do'); expect(b.tab('Automatic')).toBeUndefined();
    b.props.auto = 'off'; b.verdeTell_(); b.doGet(undefined);
    expect(b.served()).not.toContain('<form');
  });
  it('the class book turns numbers away until the teacher turns automatic sending on', () => {
    const text = classNumbers(play(6, 9), 1, 'M3l'), off = book();
    off.post(text);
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
    expect(body.map((r) => r[0]).slice(0, 2)).toEqual(['S09', 'eli.f']); // no numbers, then none lately
    expect(of('ana.b')[3]).toBe('2/3'); // the newest line, whatever the email's capitals
  });
  it('shows each skill’s step and first tries, and never says mastered', () => {
    const cells = page('Class').slice(2).flatMap((r) => r.slice(7)).filter(Boolean);
    for (const c of cells) expect(c).toMatch(/^(not yet|\d+ of \d+\nstep \d( 😴)?|\d+% of \d+\*?\nstep \d( 😴)?)$/);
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
