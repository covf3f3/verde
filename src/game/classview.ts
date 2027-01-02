/**
 * Verde · 📨 My class: joining a class with a teacher's code, and sending the numbers (M3l). myclass.ts says where they go and
 * what has to be switched on first; classlink.ts what's in them.
 *
 * Nothing shows until the launcher says class codes are on, so a school that hasn't said yes never sees the button. The screen
 * says in plain words what the teacher will see before a student joins, and a student can leave.
 *
 * A class's own link (M4a) [Sean 12/28, 11:35 PM: the students are all in one Google Classroom already, so "could they just hit a button
 * to connect that way without a code?"]: the teacher posts Verde's address with the class on the end, and Verde asks once, on
 * the way to the title, "Is this your class?" One tap joins. Verde never reads Google Classroom itself: that would put a permission
 * screen in front of every student.
 */
import { h } from './dom';
import { rich } from './fracs';
import { saves, screen, speaker, testHook } from './ui';
import type { Realm } from './realm';
import { today } from '../math/skills';
import { SKILL_ORDER, LOG_DAYS, UNITS_SHOWN, unitTries } from './log';
import { mistakesFixed, stepsPassed } from './mathmove';
import { classNumbers } from './classlink';
import { SHORT, autoDue, bookUrl, formUrl, getsThrough, goesAlone, linkedCode, readClass, tidyCode, type ClassInfo, type ClassMode, type MyClass } from './myclass';

declare const VERDE_VERSION: string;
const version = typeof VERDE_VERSION === 'string' ? VERDE_VERSION : 'dev';
const KEY = 'verde-class'; // the class joined on this Chromebook, so a new realm starts in it

let mode: ClassMode = 'off', lastTry = 0;
export const classMode = (): ClassMode => mode;
/** `link`: joined from a class's link and not in a realm yet, so the next realm that opens takes it, whatever class it had. */
type Kept = MyClass & { link?: boolean };
const remembered = (): Kept | undefined => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null; return x && readable(x) ? x : undefined; } catch { return undefined; } };
const readable = (x: MyClass) => typeof x.code === 'string' && !!x.info?.form;
const remember = (x: Kept | null) => { try { if (x) localStorage.setItem(KEY, JSON.stringify({ code: x.code, info: x.info, ...(x.link ? { link: true } : {}) })); else localStorage.removeItem(KEY); } catch { /* only a convenience */ } };

/** When a realm opens: are class codes on, and has this student's class changed (a new Form, or automatic sending)? `keep` saves what's new. */
export async function checkClass(realm: () => Realm, keep: (m: MyClass) => void): Promise<void> {
  const known = remembered(), mine = known?.link ? known : realm().myClass ?? known;
  const said = await saves.classInfo(mine && SHORT.test(mine.code) ? mine.code : '');
  if (!said) return;
  mode = said.mode;
  if (mode === 'off' || !mine) return;
  const info = said.info ? readClass(said.info) : null;
  if (!realm().myClass || realm().myClass!.code !== mine.code || (info && JSON.stringify(info) !== JSON.stringify(mine.info))) keep({ ...(realm().myClass?.code === mine.code ? realm().myClass : {}), code: mine.code, info: info ?? mine.info });
  if (known?.link) remember({ code: mine.code, info: info ?? mine.info });
}

/** Opened from a class's own link: ask once whether it's their class, before the title. False when there's nothing to ask. */
export async function askToJoin(next: () => void): Promise<boolean> {
  const code = linkedCode((() => { try { return (window.parent as unknown as { VERDE_JOIN?: unknown }).VERDE_JOIN; } catch { return ''; } })()), no = 'verde-join-no';
  if (!code || remembered()?.code === code) return false;
  try { if (sessionStorage.getItem(no) === code) return false; } catch { /* asks again, no harm */ }
  const said = await saves.classInfo(code), info = said?.info ? readClass(said.info) : null;
  if (!said || said.mode === 'off' || !info) return false;
  const ask = `${info.name}: is this your class?`, knows = knowsOf(info), words = [ask, 'Your teachers will see:', ...SEES, knows];
  screen('title classjoin', h('div', { class: 'joincard' },
    h('h1', null, '🏫 ', ask, speaker(() => words.join('. '))),
    h('p', { class: 'lead' }, words[1]), h('ul', { class: 'classsees' }, ...SEES.map((x) => h('li', null, x))), h('p', { class: 'lead' }, knows),
    h('div', { class: 'actions' },
      h('button', { class: 'go big joinbtn', type: 'button', on: { click: () => { remember({ code, info, link: true }); next(); } } }, 'Yes, join my class'),
      h('button', { class: 'quiet nojoin', type: 'button', on: { click: () => { try { sessionStorage.setItem(no, code); } catch { /* asks again */ } next(); } } }, 'Not my class'))));
  return true;
}

export interface ClassCtx { realm(): Realm; commit(r: Realm): void; hud(): HTMLElement; bottom(tip: string, ...buttons: (HTMLElement | null)[]): HTMLElement; back(): void; slot: number }
const dated = (iso?: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '');
const SEES = ['how many problems you solve, and how many you get on the first try', 'about how long you play, and how much of it is on the drums', 'the steps you’ve passed in each skill, and when, and the math facts you know and the ones that are tricky', 'mistakes to work on together'];
/** …and how they go: a student is told before joining when it happens by itself (M4b). */
const knowsOf = (info: ClassInfo): string => `${info.book ? 'Your numbers go by themselves while you play, and you can leave any time. ' : ''}Your school sign-in tells your teachers the numbers are yours. Nobody gets your ruler’s name or your realm’s name.`;

export function classScreen(ctx: ClassCtx, found: { code: string; info: ClassInfo } | null = null, note = ''): void {
  const r = ctx.realm(), mine = r.myClass, words: string[] = [];
  const say = (...x: string[]) => { words.push(...x); return x; };
  let body: (HTMLElement | null)[];
  if (mine) {
    const [a, b] = UNITS_SHOWN.map((u) => unitTries(r, u)).reduce((t, x) => [t[0] + x[0], t[1] + x[1]], [0, 0]), steps = SKILL_ORDER.reduce((n, s) => n + stepsPassed(r, s), 0), fixed = mistakesFixed(r);
    const alone = goesAlone(mode, mine), auto = alone && getsThrough(mine), [lead] = say(`You’re in ${mine.info.name}.`);
    const chips = say(b ? `${a} of ${b} right on the first try in the last ${LOG_DAYS} days` : `No problems yet in the last ${LOG_DAYS} days`, `${steps} ${steps === 1 ? 'step' : 'steps'} passed`, `${fixed} ${fixed === 1 ? 'mistake' : 'mistakes'} fixed`);
    const how = say(auto ? `Your numbers go to your teacher by themselves while you play.${mine.sent ? ` They last went on ${dated(mine.sent)}.` : ''}` : `${alone ? 'Your numbers can’t go by themselves right now, so send them here. ' : ''}A Google page opens with your numbers in it. Press Submit at the bottom, and then close it.`)[0];
    body = [
      h('p', { class: 'classname' }, '🏫 ', lead), h('div', { class: 'realmstrip' }, ...chips.map((c) => h('span', null, c))),
      h('p', { class: 'lead' }, how),
      h('div', { class: 'cardbtns' },
        h('button', { class: `${auto ? 'quiet' : 'go big'} sendclass`, type: 'button', on: { click: () => {
          window.open(formUrl(mine.info, classNumbers(ctx.realm(), ctx.slot, version)), '_blank', 'noopener');
          ctx.commit({ ...ctx.realm(), myClass: { ...ctx.realm().myClass!, asked: today() } });
          classScreen(ctx, null, 'Did the page open? Press Submit there, and then close it.');
        } } }, '📨 Send my numbers'),
        h('button', { class: 'quiet leavebtn', type: 'button', on: { click: () => leave(ctx) } }, 'Leave this class')),
      mine.asked && !auto ? h('p', { class: 'note' }, say(`You last opened the page on ${dated(mine.asked)}.`)[0]) : null];
  } else if (found) {
    const [ask] = say(`${found.info.name}: is this your class?`), [sees] = say('Your teachers will see:');
    body = [h('p', { class: 'classname' }, '🏫 ', ask), h('p', { class: 'lead' }, sees), h('ul', { class: 'classsees' }, ...SEES.map((x) => h('li', null, x))),
      h('p', { class: 'lead' }, say(...SEES, knowsOf(found.info)).at(-1)!),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big joinbtn', type: 'button', on: { click: () => { const m: MyClass = { code: found.code, info: found.info }; remember(m); ctx.commit({ ...ctx.realm(), myClass: m }); sendQuietly({ realm: () => ctx.realm(), slot: ctx.slot, keep: (x) => ctx.commit({ ...ctx.realm(), myClass: x }) }, true); classScreen(ctx, null, 'You joined!'); } } }, '✔ Yes, join'),
        h('button', { class: 'quiet', type: 'button', on: { click: () => classScreen(ctx) } }, 'No, go back'))];
  } else {
    const input = h('input', { type: 'text', class: 'answer classcode', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Class code', placeholder: 'TULIP27', maxlength: '2100' }) as HTMLInputElement;
    const msg = h('p', { class: 'miss', role: 'status' });
    const look = async () => {
      const long = readClass(input.value), code = tidyCode(input.value);
      if (long) { classScreen(ctx, { code: '', info: long }); return; }
      if (!SHORT.test(code)) { msg.textContent = 'A class code is a word and a number, like TULIP27.'; return; }
      msg.textContent = 'Looking…';
      const x = await saves.classInfo(code), info = x?.info ? readClass(x.info) : null;
      if (!input.isConnected) return;
      if (info) classScreen(ctx, { code, info });
      else { msg.textContent = x ? 'No class has that code. Check each letter and number, and try again.' : 'Verde can’t look up codes right now. Try again in a little while.'; input.focus(); }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void look(); } });
    body = [h('p', { class: 'lead' }, say('Did your teacher give you a class code? Type it here.')[0]), h('div', { class: 'answerrow' }, input, h('button', { class: 'go big', type: 'button', on: { click: () => void look() } }, 'Find my class')), msg];
    setTimeout(() => input.focus(), 0);
  }
  screen('play myclass', ctx.hud(),
    h('div', { class: 'classbody' }, h('h2', { class: 'ribbon' }, '📨 My class', speaker(() => `My class. ${note} ${words.join('. ').replace(/([.?:!])\./g, '$1')}`)),
      note ? h('p', { class: 'ok classnote', role: 'status' }, ...rich(note)) : null, ...body),
    ctx.bottom('Only your teachers can see what you send.', h('button', { class: 'quiet backbtn', type: 'button', on: { click: () => ctx.back() } }, '◀ Back')));
}

function leave(ctx: ClassCtx): void {
  const row = document.querySelector('.myclass .cardbtns');
  row?.replaceChildren(h('span', null, 'Leave this class? This realm won’t send numbers anymore.'),
    h('button', { class: 'go', type: 'button', on: { click: () => { const { myClass: _gone, ...rest } = ctx.realm(); remember(null); ctx.commit(rest as Realm); classScreen(ctx, null, 'You left the class.'); } } }, 'Yes, leave'),
    h('button', { class: 'quiet', type: 'button', on: { click: () => classScreen(ctx) } }, 'No, stay'));
}

/* ---------------------------------------------------------------- automatic sending (off until the launcher and the teacher both turn it on) */

let lastLine = ''; // what the class book has already, so the same numbers don't go twice in one sitting
export interface QuietCtx { realm(): Realm; slot: number; keep(m: MyClass): void }
/**
 * While a student plays (M4b: when a realm opens, after a problem, after a round in the practice arena (M5h) and at the end of a day, at most every 15 minutes; `now` skips the
 * wait, for a student who just joined): the numbers go to the teacher's class book in a frame nobody sees, and it answers with one word.
 * They go in the body of a POST: a small form, sent into the frame. Nothing about the student is ever in an address.
 */
export function sendQuietly(ctx: QuietCtx, now = false): void {
  const mine = ctx.realm().myClass, at = Date.now(), gap = testHook()?.classGap as number | undefined;
  if (!mine || ctx.realm().demo || document.querySelector('.classframe') || !autoDue(mode, mine, now || gap !== undefined ? 0 : lastTry, at)) return;
  const numbers = classNumbers(ctx.realm(), ctx.slot, version), line = `${mine.code} ${numbers}`;
  if (line === lastLine) return;
  lastTry = at;
  const name = `verde-class-${at}`, frame = h('iframe', { class: 'classframe', name, title: 'Sending to your teacher', 'aria-hidden': 'true', tabindex: '-1' }) as HTMLIFrameElement;
  const post = h('form', { method: 'post', action: bookUrl(mine.info)!, target: name, enctype: 'application/x-www-form-urlencoded', hidden: true }, h('input', { type: 'hidden', name: 'n', value: numbers })) as HTMLFormElement;
  /** `ok`: the class book said it has them. Anything else is a miss, and after a few of those the button comes back. */
  const done = (ok: boolean) => {
    clearTimeout(timer); window.removeEventListener('message', heard); frame.remove();
    const m = ctx.realm().myClass;
    if (!m || m.code !== mine.code || m.info.book !== mine.info.book) return; // left, or in another class by now
    const { missed, ...rest } = m;
    if (ok) lastLine = line;
    ctx.keep(ok ? { ...rest, sent: today() } : { ...rest, missed: Math.min(999, (missed ?? 0) + 1) });
  };
  const heard = (e: MessageEvent) => {
    const said = (e.data as { verdeClass?: unknown } | null)?.verdeClass;
    if (typeof said !== 'string' || !/^https:\/\/([a-z0-9-]+\.)*(google|googleusercontent)\.com$/.test(e.origin)) return;
    done(said === 'ok');
  };
  const timer = window.setTimeout(() => done(false), 30000); // no answer: the button still works, and it tries again later
  window.addEventListener('message', heard);
  document.body.append(frame, post);
  post.submit();
  post.remove();
}
