/**
 * Verde · the class dashboard's screens (M4a) [Sean 12/28, 11:21 PM]. The same page runs in two places: a window over the teacher's
 * class book (ClassBook.gs, "Open the dashboard"), and the demo, whose class is made up. It loads nothing but its font, and sends nothing
 * anywhere: the only thing it can write is the teachers' own goals, back into the same Sheet.
 *
 * Colors by job: green is growth (steps passed), blue and orange are first tries and math facts (more, fewer), gray is practice. A color
 * always comes with its number or its mark. A name or a class is only ever set as text, never as HTML.
 */
import {
  LOOK, NONE, addDays, asOf, asks, days, fresh, latest, mistakes, monday, nice, passed, passedBy, pct, skillsIn, standardsOf, stepDays, stepsIn, stories, stuck, taught, tries, unitNow, weekly, weeklyAll,
  type Data, type Names, type Send, type Student, type Tries, OP_NAMES, mixups, picksOf } from './model';
import { ahead, chance, forward, verdict, type Future, type Outlook, type Verdict } from './outlook';
import { notices, type Notice, type Page } from './notice';
import { FACT_LOOK, factWords, groupFacts, productOf, squaresGot, starred, tableOf, trickyIn, type GroupFact, type Table } from './facts';
import { ALL_FACTS, FACT_MARK, TABLE, TOP, keyOf, reviewHelp, tricky, type FactState } from '../../../src/game/facts';
import { DRUM_LOOK, drumLook, restOf, type DrumTime } from '../../../src/game/drumtime';
import { GOALS, GOALS_CHECK, GOALS_SET, MARKS, groupOn, type Facts, type Goal, type Mark } from '../../../src/game/goals';

declare const DASH_NAMES: Names;
interface Raw { cls: string; today: string; demo?: boolean; unread: number; goals: Data['goals']; students: { id: string; name: string; group: string; lines: string[] }[] }
interface Win extends Window { VERDE_DATA?: Raw; verdeRead?: (line: string) => Send | null; google?: { script?: { run?: Record<string, (x: unknown) => void> } } }
const win = window as unknown as Win;

/* ---------------------------------------------------------------- small pieces */
type Kid = Node | string | null | undefined | false;
type Attrs = Record<string, unknown> | null;
const SVG = 'http://www.w3.org/2000/svg';
function put(e: Element, a: Attrs, kids: Kid[]): void {
  for (const [k, v] of Object.entries(a ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on') for (const [t, f] of Object.entries(v as Record<string, EventListener>)) e.addEventListener(t, f);
    else if (k === 'style') (e as HTMLElement).style.cssText = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) e.append(c);
}
const h = (tag: string, a: Attrs, ...kids: Kid[]): HTMLElement => { const e = document.createElement(tag); put(e, a, kids); return e; };
const s = (tag: string, a: Attrs, ...kids: Kid[]): SVGElement => { const e = document.createElementNS(SVG, tag); put(e, a, kids); return e; };
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/* ---------------------------------------------------------------- what's being looked at */
const names = DASH_NAMES;
let D: Data;
const S = { page: 'class' as Page | 'ahead' | 'goals' | 'plans', fact: '', whose: '', group: '', pick: [] as string[], unit: 0, student: '', idea: '', cell: 'steps' as 'steps' | 'tries' | 'practice', measure: 'steps' as 'steps' | 'tries' | 'practice', sort: 'look', by: '', hide: false, open: '' };
const PAGES: [Page | 'ahead' | 'goals' | 'plans', string][] = [['class', 'At a glance'], ['trends', 'Trends'], ['standards', 'Standards'], ['ahead', 'Looking ahead'], ['goals', 'Goals'], ['mistakes', 'Mistakes'], ['plans', 'Operations'], ['facts', 'Math facts'], ['student', 'One student']];
const root = (): HTMLElement => document.getElementById('app')!;
/** A student's name, or a number when names are hidden (for a projector, or a photo to share). The numbers don't follow the alphabet. */
const nm = (x: Student): string => (S.hide ? `Student ${[...D.students].sort((a, b) => (a.id < b.id ? -1 : 1)).findIndex((y) => y.id === x.id) + 1}` : x.name);
const kids = (): Student[] => D.students.filter((x) => !S.group || x.group === S.group);
const met = (): string[] => taught(D.students, names, D.today);
const seenStandards = (): string[] => { const k = met(); return standardsOf(names).filter((c) => k.some((x) => names.skills[x].standard === c)); };
/** The words for what's picked: one unit's skills only, when a unit is. NBT.7 has skills in two units, so a standard alone can't say it. */
const scope = (): Names => (S.unit ? { ...names, order: names.order.filter((k) => names.skills[k].unit === S.unit) } : names);
const of = (c: string): string[] => skillsIn(scope(), [c]);
const standards = (): string[] => { const all = seenStandards(); return S.unit ? all.filter((c) => of(c).some((k) => met().includes(k))) : S.pick.length ? all.filter((c) => S.pick.includes(c)) : all; };
const skills = (): string[] => { const k = met(); return skillsIn(scope(), standards()).filter((x) => k.includes(x)); };
const futures = new Map<string, Future>();
const future = (x: Student, by: string): Future => { const k = `${x.id}|${by}`; let f = futures.get(k); if (!f) futures.set(k, (f = forward(x, names, by))); return f; };
const go = (x: Partial<typeof S>, at = ''): void => { Object.assign(S, x); draw(); (document.getElementById(at) ?? root()).scrollIntoView({ block: 'start' }); };

/* ---------------------------------------------------------------- the tip that follows the pointer */
let tip: HTMLElement;
type Line = [string, string, string?]; // value, what it is, a color
function showTip(e: Event, title: string, lines: Line[]): void {
  tip.replaceChildren(h('b', null, title), ...lines.map(([v, l, c]) => h('div', { class: 'tl' }, c ? h('i', { style: `background:${c}` }) : null, h('strong', null, v), h('span', null, l))));
  tip.hidden = false;
  const at = e instanceof PointerEvent ? { x: e.clientX, y: e.clientY } : (() => { const r = (e.target as Element).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; })();
  const r = tip.getBoundingClientRect(), W = document.documentElement.clientWidth;
  tip.style.left = `${Math.max(8, Math.min(W - r.width - 8, at.x + 14))}px`;
  tip.style.top = `${at.y - r.height - 12 < 8 ? at.y + 18 : at.y - r.height - 12}px`;
}
const hideTip = () => { tip.hidden = true; };
const tipped = (title: string, lines: () => Line[]): Record<string, EventListener> => ({ pointermove: (e) => showTip(e, title, lines()), pointerleave: hideTip, focus: (e) => showTip(e, title, lines()), blur: hideTip });

/* ---------------------------------------------------------------- numbers as words */
/** First tries as a percent, or as a count when there are too few for one. */
const triesText = (t: Tries): string => (!t.n ? '–' : t.n < LOOK.few ? `${t.first} of ${t.n}` : `${pct(t.first, t.n)}%`);
/** The last two weeks, or everything since the start when there's too little lately. */
function bestTries(x: Send | null, ks: string[]): Tries & { old: boolean } {
  const now = tries(x, ks), all = tries(x, ks, false), old = now.n < LOOK.few && all.n > now.n;
  return { ...(old ? all : now), old };
}
const band = (t: Tries): string => (t.n < LOOK.few ? 'b0' : pct(t.first, t.n) < LOOK.low ? 'b1' : pct(t.first, t.n) < 65 ? 'b2' : pct(t.first, t.n) < LOOK.high ? 'b3' : 'b4');
const tint = (x: number, of: number): string => (of <= 0 || x <= 0 ? 'g0' : `g${Math.min(5, Math.ceil((5 * x) / of))}`);

/* ---------------------------------------------------------------- at a glance */
function tile(big: string, label: string, small: string): HTMLElement { return h('div', { class: 'tile' }, h('strong', null, big), h('span', null, label), h('small', null, small)); }
function tiles(): HTMLElement {
  const list = kids(), ks = skills(), week = addDays(D.today, -LOOK.stale), sent = list.filter((x) => (latest(x)?.on ?? '') >= week).length;
  const now = list.reduce<Tries>((t, x) => { const e = latest(x); return fresh(e, D.today) ? add(t, tries(e, ks)) : t; }, NONE);
  const old = list.reduce<Tries>((t, x) => { const e = latest(x), y = e && fresh(e, D.today) ? asOf(x, addDays(e.on, -13)) : null; return add(t, tries(y, ks)); }, NONE);
  const back = addDays(D.today, -14), steps = list.reduce((t, x) => t + passedBy(x, ks, D.today) - passedBy(x, ks, back), 0), before = list.reduce((t, x) => t + passedBy(x, ks, back) - passedBy(x, ks, addDays(back, -14)), 0), diff = pct(now.first, now.n) - pct(old.first, old.n);
  return h('div', { class: 'tiles' },
    tile(`${sent} of ${list.length}`, 'sent numbers this week', sent < list.length ? `${many(list.length - sent, 'student has', 'students have')} nothing new` : 'Everyone is up to date'),
    tile(String(now.n), 'problems in two weeks', list.length ? `About ${Math.round(now.n / Math.max(1, list.filter((x) => fresh(latest(x), D.today)).length))} a student` : ''),
    tile(now.n ? `${pct(now.first, now.n)}%` : '–', 'right on the first try', now.n >= LOOK.tries && old.n >= LOOK.tries ? (diff ? `${diff > 0 ? 'Up' : 'Down'} ${many(Math.abs(diff), 'point')} from two weeks before` : 'The same as two weeks before') : 'Too early to compare'),
    tile(String(steps), 'steps passed in two weeks', `${before} in the two weeks before`));
}
const add = (a: Tries, b: Tries): Tries => ({ first: a.first + b.first, n: a.n + b.n });
const KIND: Record<Notice['kind'], string> = { drums: 'M3 6c0-3 10-3 10 0v5c0 3-10 3-10 0zM3 6c0 3 10 3 10 0M10 4l4-3', fact: 'M8 2l1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.4l-3.7 2.1.8-4.2L2 6.4l4.2-.5z', mistake: 'M4 4l8 8M12 4l-8 8', story: 'M3 4h10M3 8h10M3 12h6', down: 'M3 5l4 4 2-2 4 5', up: 'M3 12l4-5 2 2 4-5', stuck: 'M5 4v8M11 4v8', quiet: 'M8 3a5 5 0 1 0 0 10A5 5 0 0 0 8 3M8 5v3l2 2', moving: 'M8 13V4M4 8l4-4 4 4' };
function noticeList(): HTMLElement {
  const found = notices(kids().map((x) => ({ ...x, name: nm(x) })), scope(), standards(), D.today);
  return h('section', { class: 'notices', 'aria-label': 'What stands out' }, h('h2', null, 'What stands out'),
    found.length ? h('ul', null, ...found.map((n) => h('li', null, s('svg', { viewBox: '0 0 16 16', class: `ni ${n.kind}`, 'aria-hidden': 'true' }, s('path', { d: KIND[n.kind] })),
      h('div', null, h('p', null, n.text), h('p', { class: 'dim' }, n.more)),
      h('button', { class: 'link', type: 'button', 'aria-label': `Show me: ${n.text}`, on: { click: () => go({ page: n.go.page, ...(n.go.standard ? { pick: [n.go.standard], unit: 0, open: n.go.standard } : {}), ...(n.go.idea ? { idea: n.go.idea } : {}), ...(n.go.student ? { student: n.go.student } : {}), ...(n.go.page === 'facts' ? { fact: '', whose: '' } : {}) }, n.go.at) } }, 'Show me')))) : h('p', { class: 'dim' }, 'Nothing yet has enough problems behind it to be worth your time. Check back after a few more days of play.'));
}
/** Why a student is worth a look first, in words. The same reasons the Sheet's Class page gives. */
function reasons(x: Student): { text: string; weight: number }[] {
  const e = latest(x), ks = skills(), out: { text: string; weight: number }[] = [];
  if (!e) return [{ text: 'Hasn’t sent any numbers yet', weight: 9 }];
  if (days(e.on, D.today) > LOOK.stale) out.push({ text: `Nothing new since ${nice(e.on)}`, weight: 5 });
  if (e.time && drumLook(e.time)) out.push({ text: `Practice arena drums: ${e.time[2]} of ${e.time[1]} minutes lately`, weight: 3 });
  for (const k of stuck(x, ks, D.today, names)) out.push({ text: `On step ${k.step} of ${names.skills[k.skill].name.toLowerCase()} since ${nice(k.since)}`, weight: 2 });
  for (const c of standards()) { const t = tries(e, of(c)); if (t.n >= LOOK.few && pct(t.first, t.n) < LOOK.low) out.push({ text: `${c}: ${t.first} of ${t.n} right on the first try lately`, weight: 1.5 + (LOOK.low - pct(t.first, t.n)) / 50 }); }
  const [a, b, c] = e.story, n = a + b + c;
  if (n >= 6 && b * 3 >= n) out.push({ text: `Stories: ${b} of ${n} first answers used another operation`, weight: 1.2 });
  return out.sort((p, q) => q.weight - p.weight);
}
function grid(): HTMLElement {
  const cs = standards(), list = [...kids()], score = new Map(list.map((x) => [x.id, reasons(x).reduce((t, r) => t + r.weight, 0)]));
  const val = (x: Student, c: string): number => { const e = latest(x), ks = of(c); if (!e) return -1; if (S.cell === 'steps') return ks.reduce((t, k) => t + passed(e, k), 0) / stepsIn(names, ks); const t = S.cell === 'tries' ? bestTries(e, ks) : tries(e, ks); return S.cell === 'tries' ? (t.n ? t.first / t.n : -1) : t.n; };
  list.sort((a, b) => (S.sort === 'name' ? (nm(a) < nm(b) ? -1 : 1) : S.sort === 'look' ? score.get(b.id)! - score.get(a.id)! || (nm(a) < nm(b) ? -1 : 1) : val(a, S.sort) - val(b, S.sort)));
  const head = (key: string, ...inside: Kid[]) => h('button', { class: `sort${S.sort === key ? ' on' : ''}`, type: 'button', on: { click: () => go2({ sort: key }) } }, ...inside);
  const unitOf = (c: string) => Math.max(...of(c).map((k) => names.skills[k].unit));
  const cell = (x: Student, c: string): HTMLElement => {
    const e = latest(x), ks = of(c), got = ks.reduce((t, k) => t + passed(e, k), 0), all = stepsIn(names, ks), t = bestTries(e, ks), lately = tries(e, ks), open = e && ks.some((k) => e.skills[k]?.n);
    const cls = !open ? 'na' : S.cell === 'steps' ? tint(got, all) : S.cell === 'tries' ? band(t) : lately.n ? `p${Math.min(4, Math.ceil(lately.n / 4))}` : 'p0';
    const text = !open ? '·' : S.cell === 'steps' ? `${got}` : S.cell === 'tries' ? triesText(t) + (t.old ? '*' : '') : String(lately.n);
    return h('td', { class: `cell ${cls}`, tabindex: '0', role: 'button', 'aria-label': `${nm(x)}, ${c}: ${open ? `${got} of ${all} steps passed, ${t.first} of ${t.n} right on the first try` : 'no problems yet'}`,
      on: { ...tipped(`${nm(x)} · ${c}`, () => (open ? [[`${got} of ${all}`, 'steps passed'], [`${lately.first} of ${lately.n}`, 'right first, last two weeks'], [`${tries(e, ks, false).first} of ${tries(e, ks, false).n}`, 'right first, since the start']] : [['None', 'problems yet']])), click: () => go({ page: 'student', student: x.id }), keydown: ((v: KeyboardEvent) => { if (v.key === 'Enter') go({ page: 'student', student: x.id }); }) as EventListener } },
      h('b', null, text), S.cell === 'steps' && open ? h('small', null, `of ${all}`) : null);
  };
  const key = S.cell === 'steps' ? [['g1', 'just started'], ['g3', 'about halfway'], ['g5', 'nearly all the steps']] : S.cell === 'tries' ? [['b1', `under ${LOOK.low}%`], ['b2', `${LOOK.low} to 64%`], ['b3', `65 to ${LOOK.high - 1}%`], ['b4', `${LOOK.high}% and up`], ['b0', `fewer than ${LOOK.few} problems`]] : [['p0', 'none'], ['p1', '1 to 4'], ['p2', '5 to 8'], ['p3', '9 to 12'], ['p4', '13 or more']];
  return h('section', { class: 'gridwrap' },
    h('div', { class: 'row' }, h('h2', null, 'Every student, every standard'), seg('Show', [['steps', 'Steps passed'], ['tries', 'First tries'], ['practice', 'Problems done']], S.cell, (v) => go2({ cell: v as typeof S.cell }))),
    h('p', { class: 'dim' }, S.cell === 'steps' ? 'How many of the standard’s steps each student has passed since the start.' : S.cell === 'tries' ? 'How often a first try is right, over the last two weeks. An asterisk (*) counts every problem since the start, because there were too few lately.' : 'How many problems each student did in the last two weeks.', ' Students to look at first are on top. Click a name or a number for that student.'),
    h('div', { class: 'scroll' }, h('table', { class: 'grid' },
      h('thead', null, h('tr', null, h('th', { class: 'who' }, h('div', { class: 'order' }, head('look', 'Look at first'), head('name', 'By name'))), ...cs.map((c) => h('th', { class: `u${unitOf(c)}`, title: names.standards[c] }, head(c, h('b', null, c), h('span', null, names.standards[c])))))),
      h('tbody', null, ...list.map((x) => { const why = reasons(x)[0]; return h('tr', null, h('th', { class: 'who', scope: 'row' }, h('button', { class: 'name', type: 'button', on: { click: () => go({ page: 'student', student: x.id }) } }, nm(x)), h('small', null, why ? why.text : x.group)), ...cs.map((c) => cell(x, c))); }),
        h('tr', { class: 'sum' }, h('th', { class: 'who', scope: 'row' }, 'All together'), ...cs.map((c) => { const ks = of(c), on = list.filter((x) => latest(x)), t = on.reduce<Tries>((a, x) => add(a, tries(latest(x), ks)), NONE), got = on.reduce((a, x) => a + ks.reduce((q, k) => q + passed(latest(x), k), 0), 0); return h('td', null, h('b', null, S.cell === 'steps' ? (on.length ? (got / on.length).toFixed(1) : '–') : S.cell === 'tries' ? triesText(t) : String(t.n)), S.cell === 'steps' ? h('small', null, 'average') : null); }))))),
    h('div', { class: 'key' }, ...key.map(([c, l]) => h('span', null, h('i', { class: c }), l))));
}
const go2 = (x: Partial<typeof S>): void => { const y = window.scrollY; Object.assign(S, x); draw(); window.scrollTo(0, y); };
function seg(label: string, opts: [string, string][], now: string, pick: (v: string) => void): HTMLElement {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === now), on: { click: () => pick(v) } }, l)));
}

/* ---------------------------------------------------------------- trends */
interface Pt { x: string; y: number; n?: number; text: string }
interface Series { name: string; color: string; pts: Pt[] }
/** Lines over the weeks, with a rule that finds the week under the pointer and reads out every line. */
function lines(series: Series[], weeks: string[], o: { w: number; h: number; max: number; unit?: string; small?: boolean }): SVGElement {
  const L = o.small ? 4 : 40, R = o.small ? 4 : 104, T = o.small ? 6 : 14, B = o.small ? 4 : 26, w = o.w, H = o.h, X = (d: string) => L + (weeks.length < 2 ? 0.5 : weeks.indexOf(d) / (weeks.length - 1)) * (w - L - R), Y = (v: number) => H - B - (v / o.max) * (H - T - B);
  const g: Kid[] = [];
  if (!o.small) {
    const step = [1, 2, 5, 10, 20, 25, 50, 100].find((k) => o.max / k <= 5) ?? 200;
    for (let v = 0; v <= o.max + 1e-9; v += step) g.push(s('line', { x1: L, x2: w - R, y1: Y(v), y2: Y(v), class: 'gl' }), s('text', { x: L - 8, y: Y(v) + 4, class: 'ax', 'text-anchor': 'end' }, `${v}${o.unit ?? ''}`));
    const every = Math.ceil(weeks.length / Math.max(2, Math.floor((w - L - R) / 70)));
    weeks.forEach((d, i) => { if (i % every === 0) g.push(s('text', { x: X(d), y: H - 8, class: 'ax', 'text-anchor': 'middle' }, nice(d))); });
  }
  const ends: { y: number; x: number; q: Series }[] = [];
  for (const q of series) {
    const d = q.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
    g.push(s('path', { d, class: 'ln', style: `stroke:${q.color}` }));
    if (!o.small) q.pts.forEach((p) => g.push(s('circle', { cx: X(p.x), cy: Y(p.y), r: 4, class: 'pt', style: `fill:${q.color}` })));
    const last = q.pts.at(-1);
    if (last && o.small && q.color !== 'var(--soft)') g.push(s('circle', { cx: X(last.x), cy: Y(last.y), r: 3.5, class: 'pt', style: `fill:${q.color}` }));
    if (last && !o.small) ends.push({ y: Y(last.y), x: X(last.x) + 10, q });
  }
  ends.sort((a, b) => a.y - b.y).forEach((e, i) => { if (i && e.y - ends[i - 1].y < 17) e.y = ends[i - 1].y + 17; g.push(s('line', { x1: e.x, x2: e.x + 12, y1: e.y, y2: e.y, class: 'ln', style: `stroke:${e.q.color}` }), s('text', { x: e.x + 17, y: e.y + 4.5, class: 'end' }, e.q.name)); });
  const rule = s('line', { y1: T, y2: H - B, class: 'rule', visibility: 'hidden' }), svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'img', 'aria-label': series.map((q) => `${q.name}: ${q.pts.map((p) => `${nice(p.x)} ${p.text}`).join(', ')}`).join('. ') }, ...g, rule);
  if (!o.small) {
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), at = ((e as PointerEvent).clientX - r.left) * (w / r.width), d = weeks.reduce((a, b) => (Math.abs(X(b) - at) < Math.abs(X(a) - at) ? b : a));
      rule.setAttribute('x1', String(X(d))); rule.setAttribute('x2', String(X(d))); rule.setAttribute('visibility', 'visible');
      showTip(e, `Week of ${nice(d)}`, series.map((q) => { const p = q.pts.find((z) => z.x === d); return [p ? p.text : 'Too few', q.name, q.color] as Line; }));
    });
    svg.addEventListener('pointerleave', () => { rule.setAttribute('visibility', 'hidden'); hideTip(); });
  }
  return svg;
}
const allWeeks = (): string[] => { const first = kids().flatMap((x) => x.sends.slice(0, 1).map((e) => e.on)).sort()[0] ?? D.today, out: string[] = []; for (let d = monday(first); d <= D.today; d = addDays(d, 7)) out.push(d); return out; };
function curve(list: Student[], ks: string[], weeks: string[], least = LOOK.few): Pt[] {
  const on = list.filter((x) => x.sends.length);
  if (S.measure === 'steps') return weeks.map((d) => { const end = addDays(d, 6), y = on.length ? on.reduce((t, x) => t + passedBy(x, ks, end), 0) / on.length : 0; return { x: d, y, text: list.length === 1 ? many(y, 'step') : `${y.toFixed(1)} steps` }; });
  const by = list.length === 1 ? weekly(list[0], ks) : weeklyAll(list, ks);
  if (S.measure === 'tries') return weeks.flatMap((d) => (by[d] && by[d].n >= least ? [{ x: d, y: pct(by[d].first, by[d].n), n: by[d].n, text: `${pct(by[d].first, by[d].n)}% (${by[d].first} of ${by[d].n})` }] : []));
  return weeks.map((d) => { const n = (by[d]?.n ?? 0) / Math.max(1, on.length); return { x: d, y: n, text: list.length === 1 ? many(n, 'problem') : `${n.toFixed(1)} problems` }; });
}
function trends(): Kid[] {
  const ks = skills(), weeks = allWeeks(), list = kids().filter((x) => x.sends.length), units = names.units.filter((u) => ks.some((k) => names.skills[k].unit === u.n)), w = Math.max(320, Math.min(1240, root().clientWidth - 40)), COLORS = ['var(--blue)', 'var(--orange)', 'var(--aqua)'];
  const few = standards().length <= 3 && S.pick.length > 0, series: Series[] = (few ? standards().map((c) => ({ name: c, ks: of(c).filter((k) => ks.includes(k)) })) : units.map((u) => ({ name: `Unit ${u.n}`, ks: ks.filter((k) => names.skills[k].unit === u.n) }))).map((q, i) => ({ name: q.name, color: COLORS[few ? i : units.length === 1 ? 0 : units.length - 1 - i] ?? COLORS[2], pts: curve(list, q.ks, weeks, 10) }));
  const max = S.measure === 'tries' ? 100 : Math.max(4, Math.ceil(Math.max(...series.flatMap((q) => q.pts.map((p) => p.y)), 1) * 1.1)), unit = S.measure === 'tries' ? '%' : '';
  const group = curve(list, ks, weeks, 10), mine = list.map((x) => ({ x, pts: curve([x], ks, weeks, LOOK.few) })), top = S.measure === 'tries' ? 100 : Math.max(1, ...mine.flatMap((m) => m.pts.map((p) => p.y)), ...group.map((p) => p.y));
  const said = S.measure === 'steps' ? 'Steps passed since the start, for the average student.' : S.measure === 'tries' ? 'First tries that were right each week. A week with fewer than 10 problems is left out.' : 'Problems each week, for the average student.';
  const mw = 190, card = (m: (typeof mine)[number]) => { const a = m.pts.at(-1), b = m.pts.at(-3) ?? m.pts[0]; return h('button', { class: 'mini', type: 'button', on: { click: () => go({ page: 'student', student: m.x.id }) } }, h('b', null, nm(m.x)), h('span', { class: 'dim' }, a ? a.text : 'Too few problems'), lines([{ name: 'Group', color: 'var(--soft)', pts: group }, { name: nm(m.x), color: S.measure === 'steps' ? 'var(--green)' : 'var(--blue)', pts: m.pts }], weeks, { w: mw, h: 64, max: top, small: true }), h('small', null, a && b && a !== b ? change(a.y - b.y) : ' ')); };
  return [
    h('div', { class: 'row' }, h('h2', null, S.unit ? `Unit ${S.unit} over time` : S.pick.length ? `${standards().join(', ')} over time` : 'The group over time'), seg('Measure', [['steps', 'Steps passed'], ['tries', 'First tries'], ['practice', 'Problems a week']], S.measure, (v) => go2({ measure: v as typeof S.measure }))),
    h('p', { class: 'dim' }, said, S.measure === 'tries' ? ' Problems get harder as students climb, so a flat line with rising steps is still progress.' : ''),
    h('div', { class: 'chart' }, series.some((q) => q.pts.length) ? lines(series, weeks, { w, h: 280, max, unit }) : h('p', { class: 'dim' }, 'Too few problems to draw yet.')),
    h('details', { class: 'nums' }, h('summary', null, 'Show the numbers'), h('div', { class: 'scroll' }, h('table', { class: 'plain' }, h('tr', null, h('th', null, 'Week of'), ...series.map((q) => h('th', null, q.name))), ...weeks.map((d) => h('tr', null, h('td', null, nice(d)), ...series.map((q) => h('td', null, q.pts.find((p) => p.x === d)?.text ?? '–'))))))),
    h('h2', null, 'Each student'), h('p', { class: 'dim' }, 'The gray line is the group’s average. Click a student to see more.'),
    h('div', { class: 'minis' }, ...mine.sort((a, b) => (a.pts.at(-1)?.y ?? -1) - (b.pts.at(-1)?.y ?? -1)).map(card))];
}
const change = (d: number): string => { const n = Math.round(d), what = S.measure === 'tries' ? 'point' : S.measure === 'steps' ? 'step' : 'problem'; return n === 0 ? 'The same as two weeks ago' : `${n > 0 ? '▲' : '▼'} ${many(Math.abs(n), what)} in two weeks`; };

/* ---------------------------------------------------------------- standards: who's on which step */
function board(k: string): HTMLElement {
  const q = names.skills[k], list = kids(), cols: { title: string; line: [string, string] | null; who: Student[] }[] = q.lines.map((l, i) => ({ title: `Step ${i + 1}`, line: l, who: [] }));
  const done: Student[] = [], none: Student[] = [];
  for (const x of list) { const e = latest(x); if (!e?.skills[k]?.n) none.push(x); else if (passed(e, k) >= q.steps) done.push(x); else cols[Math.min(q.steps, Math.max(1, e.skills[k].step)) - 1].who.push(x); }
  const chip = (x: Student) => { const e = latest(x)!, t = bestTries(e, [k]), held = stuck(x, [k], D.today, names).length > 0; return h('button', { class: `chip${held ? ' held' : ''}`, type: 'button', on: { ...tipped(nm(x), () => [[triesText(t), t.old ? 'right first, since the start' : 'right first, last two weeks'], [String(e.skills[k].n), 'problems since the start'], ...(held ? [['2 weeks+', 'on this step'] as Line] : [])]), click: () => go({ page: 'student', student: x.id }) } }, nm(x)); };
  return h('div', { class: 'board' }, h('h3', null, q.name), h('div', { class: 'scroll' }, h('div', { class: 'cols', style: `--n:${q.steps + 1}` },
    ...cols.map((c) => h('div', { class: 'col' }, h('div', { class: 'ct' }, h('b', null, c.title), h('span', null, String(c.who.length))), h('p', null, `I can ${c.line![0]}`), h('p', { class: 'eg' }, c.line![1]), h('div', { class: 'chips' }, ...c.who.map(chip)))),
    h('div', { class: 'col done' }, h('div', { class: 'ct' }, h('b', null, 'All steps passed'), h('span', null, String(done.length))), h('p', null, 'The game brings this back now and then to check it.'), h('div', { class: 'chips' }, ...done.map(chip))))),
    none.length ? h('p', { class: 'dim' }, `No problems yet: ${none.map(nm).join(', ')}.`) : null);
}
function standardsPage(): Kid[] {
  const cs = standards(), open = cs.includes(S.open) ? S.open : cs.length === 1 ? cs[0] : [...cs].sort((a, b) => lastOpen(b) - lastOpen(a))[0];
  return [h('h2', null, 'Who’s on which step'), h('p', { class: 'dim' }, 'Pick a standard to see where everyone is. Students on the same step can make a small group. A gold edge means two weeks or more on that step, with plenty of tries.'),
    h('div', { class: 'pickrow', role: 'tablist' }, ...cs.map((c) => { const ks = of(c), on = kids().filter((x) => latest(x)), got = on.reduce((t, x) => t + ks.reduce((q, k) => q + passed(latest(x), k), 0), 0), all = stepsIn(names, ks) * Math.max(1, on.length); return h('button', { class: 'std', type: 'button', role: 'tab', 'aria-selected': String(c === open), on: { click: () => go2({ open: c }) } }, h('b', null, c), h('span', null, names.standards[c]), h('i', { class: 'bar' }, h('i', { style: `width:${pct(got, all)}%` })), h('small', null, `${(got / Math.max(1, on.length)).toFixed(1)} of ${stepsIn(names, ks)} steps`)); })),
    ...(open ? of(open).filter((k) => skills().includes(k)).map(board) : [])];
}
const lastOpen = (c: string): number => Math.max(...of(c).map((k) => Date.parse(names.skills[k].opens)).filter((t) => t <= Date.parse(D.today)), 0);

/* ---------------------------------------------------------------- looking ahead */
const SAY: Record<Verdict, [string, string]> = { there: ['There now', 'v4'], likely: ['Likely', 'v3'], either: ['Could go either way', 'v2'], not: ['Not at this pace', 'v1'], early: ['Too early to say', 'v0'] };
const goalKey = (cs: string[]): string => cs.join('+');
function days2(): [string, string][] {
  const u = unitNow(names, D.today), out: [string, string][] = [];
  if (days(D.today, u.to) >= 3) out.push([u.to, `${nice(u.to)}, the end of Unit ${u.n}`]);
  for (const w of [2, 4]) { const d = addDays(D.today, w * 7); if (!out.some(([x]) => x === d)) out.push([d, `${nice(d)}, ${w} weeks from now`]); }
  return out;
}
function save(): void { try { if (D.demo) localStorage.setItem('verde-dash-goals', JSON.stringify(D.goals)); else win.google?.script?.run?.verdeKeepGoals?.(JSON.stringify(D.goals)); } catch { /* the goal still works until the page closes */ } }
function aheadPage(): Kid[] {
  const cs = standards(), ks = skillsIn(scope(), cs), choices = days2(), by = choices.some(([d]) => d === S.by) ? S.by : choices[0][0], key = S.unit ? `U${S.unit}` : goalKey(cs), all = stepsIn(names, ks), goal = Math.min(all, D.goals.steps[key] ?? 0);
  const rows = kids().map((x) => ({ x, o: ahead(x, names, ks, future(x, by), D.today) })), count = (v: Verdict) => rows.filter((r) => verdict(r.o, goal) === v).length;
  rows.sort((a, b) => (goal ? chance(b.o, goal) - chance(a.o, goal) || b.o.mid - a.o.mid : b.o.mid - a.o.mid) || (nm(a.x) < nm(b.x) ? -1 : 1));
  const what = S.unit ? `Unit ${S.unit}` : cs.length === seenStandards().length ? 'every standard so far' : cs.join(', '), input = h('input', { type: 'number', min: '0', max: String(all), value: goal ? String(goal) : '', id: 'goal', placeholder: 'none', on: { change: (e: Event) => { const v = Math.max(0, Math.min(all, Math.round(Number((e.target as HTMLInputElement).value) || 0))); if (v) D.goals.steps[key] = v; else delete D.goals.steps[key]; save(); go2({}); } } }) as HTMLInputElement;
  const at = (n: number) => `${(100 * n) / all}%`;
  const row = ({ x, o }: { x: Student; o: Outlook }) => { const v = verdict(o, goal), text = o.say === 'none' ? 'No numbers yet' : o.say === 'early' ? 'Too few lately' : o.low === o.high ? `About ${o.mid}` : `${o.low} to ${o.high}`; return h('div', { class: 'arow', tabindex: '0', on: { ...tipped(nm(x), () => [[`${o.now}`, 'steps passed now'], ...(o.say === 'ok' ? [[text, `steps by ${nice(by)}, if nothing changes`] as Line, ...(goal && o.now < goal ? [[`${Math.round(chance(o, goal) * 20) * 5}%`, `of the runs reached ${goal}`] as Line] : [])] : [[text, ''] as Line])]), click: () => go({ page: 'student', student: x.id }) } },
    h('b', null, nm(x)), h('div', { class: 'track' }, h('i', { class: 'now', style: `width:${at(o.now)}` }), o.say === 'ok' ? h('i', { class: 'will', style: `left:${at(o.now)};width:${at(o.low - o.now)}` }) : null, o.say === 'ok' ? h('i', { class: 'may', style: `left:${at(o.low)};width:max(4px,${at(o.high - o.low)})` }) : null, goal ? h('i', { class: 'goal', style: `left:${at(goal)}` }) : null),
    h('span', { class: 'num' }, text), goal ? h('span', { class: `say ${SAY[v][1]}` }, SAY[v][0]) : null); };
  return [h('h2', null, 'Where this pace leads'),
    h('p', { class: 'dim' }, `Steps passed in ${what}, by the day you pick, if nothing changes. What you teach between now and then can change it.`),
    h('div', { class: 'ctrl' }, h('label', null, 'Look ahead to ', h('select', { on: { change: (e: Event) => go2({ by: (e.target as HTMLSelectElement).value }) } }, ...choices.map(([d, l]) => h('option', { value: d, selected: d === by }, l)))), h('label', { for: 'goal' }, 'Goal: '), input, h('span', { class: 'dim' }, `of ${all} steps. You set this; Verde doesn’t.`)),
    goal ? h('div', { class: 'verdicts' }, ...(['there', 'likely', 'either', 'not', 'early'] as Verdict[]).map((v) => h('div', { class: SAY[v][1] }, h('strong', null, String(count(v))), h('span', null, SAY[v][0])))) : h('p', { class: 'ask' }, 'Type a goal to see who’s likely to reach it.'),
    h('div', { class: 'arows' }, ...rows.map(row)),
    h('div', { class: 'key' }, h('span', null, h('i', { class: 'k-now' }), 'passed now'), h('span', null, h('i', { class: 'k-will' }), 'likely by then'), h('span', null, h('i', { class: 'k-may' }), 'possible by then'), goal ? h('span', null, h('i', { class: 'k-goal' }), 'your goal') : null),
    h('details', { class: 'how' }, h('summary', null, 'How this works, and what it can’t tell you'),
      h('p', null, 'For each student, the page plays Verde’s own rules forward 300 times: the same way the game picks a skill and moves a student up or down. It uses that student’s first tries and number of problems from their last two weeks. New lessons begin on their planned days.'),
      h('p', null, 'It was checked on made-up students, not real ones. About 9 in 10 ended inside the range it gave, and goals it called “likely” were reached about 9 times in 10. Real students may be harder to predict.'),
      h('p', null, 'It counts steps in Verde. It does not predict a test score, and nobody has compared the two yet. The Unit 3 assessment is the first chance to.'))];
}

/* ---------------------------------------------------------------- is Verde working? (M4c) */
/** A student's newest numbers, for the goals set before anyone played (src/game/goals.ts). The game's own teacher view judges the same way. */
export const factsOf = (x: Student): Facts => { const e = latest(x), t = tries(e, names.order), [sits = 0, typical = 0, minutes = 0] = e?.sit ?? []; return { sits, typical, minutes, first: t.first, n: t.n, win: e?.win ?? [0, 0, 0], pins: e?.pins ?? [0, 0, 0] }; };
const MCLASS: Record<Mark, string> = { met: 'v4', between: 'v2', look: 'v1', early: 'v0' };
function goalsPage(): Kid[] {
  const list = kids().map((x) => ({ x, f: factsOf(x) })), facts = list.map((y) => y.f), said = (g: Goal) => { const r = groupOn(g, facts); return { ...r, words: g.id === 'paper' ? 'Verde can’t see this one. It’s the check on all the others.' : !r.of ? 'Nobody has enough to go on yet.' : `${r.met} of ${many(r.of, 'student')} ${r.met === 1 ? 'meets' : 'meet'} it${r.look ? `, and ${r.look} ${r.look === 1 ? 'needs' : 'need'} a closer look` : ''}.${facts.length > r.of ? ` Too early for ${facts.length - r.of}.` : ''}` }; };
  return [h('h2', null, 'Is Verde working?'),
    h('p', { class: 'dim' }, `These goals were set on ${GOALS_SET}, before anyone in class had played, and they’re checked on ${GOALS_CHECK}. They judge the game, not a student.`),
    h('div', { class: 'goals' }, ...GOALS.map((g) => { const r = said(g); return h('div', { class: 'goalcard' }, h('h3', null, g.name), h('p', null, h('b', null, 'Goal: '), `${g.goal}.`), h('p', null, r.words), h('span', { class: `say ${g.id === 'paper' ? 'v0' : MCLASS[r.mark]}` }, g.id === 'paper' ? 'Check on paper' : MARKS[r.mark]), h('p', { class: 'dim' }, `Look closer if it’s ${g.look}.`)); })),
    h('h2', null, 'By student'),
    h('div', { class: 'scroll' }, h('table', { class: 'plain goaltable' }, h('thead', null, h('tr', null, h('th', null, 'Student'), ...GOALS.filter((g) => g.id !== 'paper').map((g) => h('th', null, g.name)))),
      h('tbody', null, ...list.sort((a, b) => (nm(a.x) < nm(b.x) ? -1 : 1)).map(({ x, f }) => h('tr', null, h('td', null, h('button', { class: 'name', type: 'button', on: { click: () => go({ page: 'student', student: x.id }) } }, nm(x))), ...GOALS.filter((g) => g.id !== 'paper').map((g) => h('td', null, h('span', { class: `say ${MCLASS[g.mark(f)]}` }, MARKS[g.mark(f)]), h('small', null, g.says(f))))))))),
    h('p', { class: 'dim' }, 'Practice counts sittings of 10 minutes or more, and a sitting longer than 20 minutes counts by its pace. A sitting ends after half an hour with nothing done.')];
}

/* ---------------------------------------------------------------- mistakes */
const idea = (skill: string, id: string) => names.ideas[`${skill}:${id}`] ?? names.ideas[id];
function mistakesPage(): Kid[] {
  const list = mistakes(kids(), skills(), D.today), most = Math.max(1, ...list.map((g) => g.who.length)), key = (g: (typeof list)[number]) => `${g.skill}:${g.idea}`, now = list.find((g) => key(g) === S.idea) ?? list[0];
  const [right, other, slip] = stories(kids()), n = right + other + slip, a = asks(kids()), part = (x: number, cls: string, label: string) => (x ? h('i', { class: cls, style: `flex:${x}`, tabindex: '0', on: tipped(label, () => [[`${x} of ${n}`, `story problems, ${pct(x, n)}%`]]) }, pct(x, n) >= 12 ? `${pct(x, n)}%` : '') : null);
  const opKids = kids().flatMap((x) => { const e = latest(x); if (!e) return []; const [p, q, r] = e.story, m = q + r; return m >= 5 && q / m >= 0.6 ? [{ x, q, m }] : []; }).sort((p, q) => q.q / q.m - p.q / p.m);
  const names2 = now ? now.who.map((w) => nm(w.s)) : [];
  return [h('h2', null, 'Mistakes students share'), h('p', { class: 'dim' }, 'Wrong answers that fit a known mistake, two times or more for a student. The dark part made it in the last two weeks. An answer that fits a mistake doesn’t prove what a student was thinking.'),
    list.length ? h('div', { class: 'two' },
      h('ol', { class: 'rank' }, ...list.slice(0, 14).map((g) => h('li', null, h('button', { type: 'button', 'aria-pressed': String(g === now), on: { click: () => go2({ idea: key(g) }) } }, h('span', { class: 'lab' }, names.ideas[g.idea].label), h('small', null, `${names.skills[g.skill].standard} · ${names.skills[g.skill].name}`), h('span', { class: 'hb' }, h('i', { class: 'lately', style: `width:${(100 * g.lately) / most}%` }), h('i', { class: 'ever', style: `width:${(100 * (g.who.length - g.lately)) / most}%` }), h('em', null, many(g.who.length, 'student'))))))),
      now ? h('div', { class: 'detail' }, h('h3', null, names.ideas[now.idea].label), h('p', { class: 'dim' }, `${names.skills[now.skill].name} · ${names.skills[now.skill].standard}`),
        h('div', { class: 'chips' }, ...now.who.map((w) => h('button', { class: `chip${w.lately ? ' hot' : ''}`, type: 'button', on: { ...tipped(nm(w.s), () => [[String(w.n), 'times since the start'], [String(w.lately), 'in the last two weeks']]), click: () => go({ page: 'student', student: w.s.id }) } }, `${nm(w.s)} · ${w.n}`))),
        idea(now.skill, now.idea).watch ? h('div', { class: 'say2' }, h('b', null, 'What Verde tells students'), h('p', null, `“${idea(now.skill, now.idea).watch}”`)) : null,
        h('p', { class: 'dim' }, `Where this mistake comes from: ${names.ideas[now.idea].from}.`),
        h('button', { class: 'btn', type: 'button', on: { click: (e: Event) => copy(names2.join(', '), e.target as HTMLElement) } }, 'Copy these names')) : null) : h('p', { class: 'dim' }, 'No mistake has come up twice for anyone yet.'),
    h('h2', null, 'Story problems: the operation, or the working out?'),
    n ? h('div', null, h('div', { class: 'stack' }, part(right, 's1', 'Right on the first answer'), part(other, 's2', 'Used a different operation'), part(slip, 's3', 'Right operation, another slip')),
      h('div', { class: 'key' }, h('span', null, h('i', { class: 's1' }), `right on the first answer (${right})`), h('span', null, h('i', { class: 's2' }), `used a different operation (${other})`), h('span', null, h('i', { class: 's3' }), `right operation, another slip (${slip})`)),
      h('p', { class: 'dim' }, 'Every story problem since the start, for all standards.'),
      opKids.length ? h('p', null, h('b', null, 'Mostly the operation: '), ...opKids.flatMap(({ x, q, m }, i) => [i ? ', ' : '', h('button', { class: 'link', type: 'button', on: { click: () => go({ page: 'student', student: x.id }) } }, nm(x)), ` (${q} of ${m} misses)`]), '.') : null,
      a[0] + a[1] + a[2] + a[3] + a[4] + a[5] >= 10 ? h('div', { class: 'flow' }, h('b', null, 'The class flowchart’s questions, answered right the first time'), ...([['What is it a part of?', 0], ['Do you know the total?', 2], ['Are there equal groups?', 4]] as [string, number][]).filter(([, i]) => a[i] + a[i + 1]).map(([l, i]) => h('div', { class: 'fq' }, h('span', null, l), h('span', { class: 'hb' }, h('i', { class: 'lately', style: `width:${pct(a[i], a[i] + a[i + 1])}%` })), h('em', null, `${a[i]} of ${a[i] + a[i + 1]}`)))) : null) : h('p', { class: 'dim' }, 'No story problems yet.')];
}
/* ---------------------------------------------------------------- choosing the operation (M4d) */
function plansPage(): Kid[] {
  const rows = picksOf(kids(), names), all = rows.reduce((t, x) => t + x.n, 0), good = rows.reduce((t, x) => t + x.right, 0), mix = mixups(kids(), names).slice(0, 3);
  const words = [h('h2', null, 'Choosing the operation'), h('p', { class: 'dim' }, 'Before they solve a story, students pick the picture or the sentence that tells it. This counts the first pick only, apart from whether the answer was right. Every wrong choice uses a different operation.')];
  if (!all) return [...words, h('p', { class: 'dim' }, 'No story plans yet. They started in version M4d of the game.')];
  const cell = (x: (typeof rows)[number], v: number, i: number) => { const ok = names.kinds[x.kind].op === i, p = pct(v, x.n); return h('td', { class: `pc ${ok ? 'pok' : p >= 20 && v >= 5 ? 'phot' : ''}` }, v ? `${ok ? '✓ ' : ''}${p}%` : '–', v ? h('small', null, `${v} of ${x.n}`) : null); };
  const each = kids().flatMap((x) => { const e = latest(x), p = e?.plan; if (!p || !(p[2] + p[3] + p[4])) return []; const m = mixups([x], names, 3)[0]; return [{ x, p, m, late: p[9] ? p[8] / p[9] : 0 }]; }).sort((a, b) => a.late - b.late || (nm(a.x) < nm(b.x) ? -1 : 1));
  const said = (m: { kind: string; op: number; times: number; of: number }) => `${names.kinds[m.kind].name}: picked ${OP_NAMES[m.op]} ${m.times} of ${m.of} times`;
  return [...words,
    h('div', { class: 'tiles' }, tile(`${pct(good, all)}%`, 'of first picks are right', `${good} of ${all}`), tile(String(each.reduce((t, y) => t + y.p[5], 0)), 'golden plans', 'the plan and the answer, both right the first time')),
    mix.length ? h('div', { class: 'ask' }, h('b', null, 'Mix-ups to teach next: '), mix.map(said).join('. '), '.') : null,
    h('h3', null, 'What the story needed, and what students picked first'),
    h('div', { class: 'scroll' }, h('table', { class: 'plain picks' }, h('thead', null, h('tr', null, h('th', null, 'The story needs'), ...OP_NAMES.map((o) => h('th', null, `Picked ${o}`)))),
      h('tbody', null, ...rows.map((x) => h('tr', null, h('td', null, h('b', null, `${names.kinds[x.kind].name} (${OP_NAMES[names.kinds[x.kind].op]})`), h('small', null, names.kinds[x.kind].line)), ...x.row.map((v, i) => cell(x, v, i))))))),
    h('p', { class: 'dim' }, '✓ is the operation the story needs. A shaded wrong pick is one that was made at least 5 times, and at least 1 time in 5.'),
    h('h3', null, 'By student'), h('p', { class: 'dim' }, 'Stories get harder with every step, so a latest ten that looks like the first ten can still be growth.'),
    h('div', { class: 'scroll' }, h('table', { class: 'plain' }, h('thead', null, h('tr', null, ...['Student', 'Latest ten picks', 'First ten', 'Step', 'Golden', 'Most common mix-up'].map((z) => h('th', null, z)))),
      h('tbody', null, ...each.map(({ x, p, m }) => h('tr', null, h('td', null, h('button', { class: 'name', type: 'button', on: { click: () => go({ page: 'student', student: x.id }) } }, nm(x))), h('td', null, `${p[8]} of ${p[9]} right`), h('td', null, `${p[6]} of ${p[7]}`), h('td', null, `${p[0]} of ${p[1]}`, h('small', null, names.plans[p[0] - 1] ?? '')), h('td', null, String(p[5])), h('td', null, m ? said(m) : '–'))))))];
}
function copy(text: string, from: HTMLElement): void {
  const t = h('textarea', { style: 'position:fixed;opacity:0' }) as HTMLTextAreaElement; t.value = text; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* said below */ } t.remove();
  const was = from.textContent; from.textContent = ok ? 'Copied' : 'Copying is blocked here'; setTimeout(() => { from.textContent = was; }, 1600);
}

/* ---------------------------------------------------------------- math facts (M5a) */
const FSAY: Record<FactState, string> = { both: 'Right away, multiplied and divided', steady: 'Right away', coming: 'Working on it, with the product hidden', echo: 'Still playing it with the whole fact showing', new: 'Hasn’t met it yet' };
const FBAND: Record<FactState, string> = { both: 'f4', steady: 'f3', coming: 'f2', echo: 'f1', new: 'f0' };
const shareBand = (f: GroupFact): string => { const p = f.got.length / Math.max(1, f.met.length); return p < 0.25 ? 'f1' : p < 0.5 ? 'f2' : p < 0.75 ? 'f3' : 'f4'; };
/** The table, 0 × 0 to 10 × 10. `cell` says how one square looks; both squares of a fact are the same one. */
function factTable(cell: (key: string) => { cls: string; small: string; star: boolean; tip: () => Line[] }, on: string, pick: ((key: string) => void) | null): HTMLElement {
  const nums = Array.from({ length: TOP + 1 }, (_, k) => k);
  return h('div', { class: 'scroll' }, h('table', { class: 'facts', 'aria-label': 'Multiplication table, 0 to 10' }, h('thead', null, h('tr', null, h('th', { 'aria-hidden': 'true' }, '×'), ...nums.map((n) => h('th', { scope: 'col' }, String(n))))),
    h('tbody', null, ...nums.map((a) => h('tr', null, h('th', { scope: 'row' }, String(a)), ...nums.map((b) => {
      const key = keyOf(a, b), c = cell(key), lines = c.tip(), inside = [h('b', null, String(a * b)), h('small', null, c.small || '\u00a0'), c.star ? h('i', { 'aria-hidden': 'true' }, '★') : null], said = `${a} × ${b} = ${a * b}. ${c.star ? 'Tricky. ' : ''}${lines.map(([v, l]) => `${v} ${l}`).join('. ')}`;
      return h('td', { class: `${c.cls}${c.star ? ' star' : ''}${key === on ? ' on' : ''}${a * b > 99 ? ' wide' : ''}` }, pick ? h('button', { type: 'button', 'aria-label': said, 'aria-pressed': String(key === on), on: { ...tipped(`${a} × ${b} = ${a * b}`, () => lines), click: () => pick(key) } }, ...inside) : h('span', { tabindex: '0', role: 'img', 'aria-label': said, on: tipped(`${a} × ${b} = ${a * b}`, () => lines) }, ...inside));
    }))))));
}
const kidTable = (t: Table, on: string, pick: ((key: string) => void) | null): HTMLElement => factTable((k) => { const f = t[k]; return { cls: FBAND[f.state], small: FACT_MARK[f.state], star: !!tricky(f), tip: () => [[FSAY[f.state], ''], ...(f.right + f.missed ? [[`${f.right} of ${f.right + f.missed}`, 'right with the product hidden'] as Line] : []), ...(f.dRight + f.dMissed ? [[`${f.dRight} of ${f.dRight + f.dMissed}`, 'right when it was divided'] as Line] : [])] }; }, on, pick);
const kidKey = (): HTMLElement => h('div', { class: 'key fkeys' }, h('span', null, h('i', { class: 'f4' }), `${FACT_MARK.both} right away, divided too`), h('span', null, h('i', { class: 'f3' }), `${FACT_MARK.steady} right away`), h('span', null, h('i', { class: 'f2' }), `${FACT_MARK.coming} product hidden`), h('span', null, h('i', { class: 'f1' }), `${FACT_MARK.echo} whole fact showing`), h('span', null, h('i', { class: 'f0' }), 'not met yet'), h('span', null, h('b', null, '★'), 'tricky'));
const TRICKY = 'A star (★) means the hidden answer was missed twice or more, at least 1 time in 3, and the fact still doesn’t come back right away.';
const why = (t: Table, k: string): string => { const f = t[k], how = tricky(f); return [how.includes('x') ? `missed ${f.missed} of ${f.right + f.missed}` : '', how.includes('d') ? `divided, missed ${f.dMissed} of ${f.dRight + f.dMissed}` : ''].filter(Boolean).join('; '); };
/**
 * Where the time went (M5h) [Sean 1/1/2027: "time spent on the drum screens versus other screens"]: one bar, three parts that add up to the minutes played. Beside it
 * the same three numbers in words, so a color never says it alone.
 */
const TIMES: [cls: string, name: string, of: (t: DrumTime) => number][] = [['t1', 'practice arena drums', (t) => t[2]], ['t2', 'realm drums', (t) => t[3]], ['t3', 'everything else', restOf]];
const timed = (x: Student): DrumTime | null => { const t = latest(x)?.time; return t && t[0] && t[1] ? t : null; };
const timeBar = (t: DrumTime): HTMLElement => h('span', { class: 'tbar', role: 'img', 'aria-label': TIMES.map(([, n, f]) => `${f(t)} minutes of ${n}`).join(', ') }, ...TIMES.filter(([, , f]) => f(t)).map(([c, n, f]) => h('i', { class: c, style: `width:${(100 * f(t)) / t[1]}%`, on: tipped(n[0].toUpperCase() + n.slice(1), () => [[`${f(t)} of ${t[1]}`, 'minutes']]) })));
const timeKey = (): HTMLElement => h('div', { class: 'key' }, ...TIMES.map(([c, n]) => h('span', null, h('i', { class: c }), n)));
const TIME_SAYS = `From the sittings of ${DRUM_LOOK.minutes} minutes or more in the two weeks before each student’s newest numbers. The practice arena’s drums are drum jams and practice battles. The realm’s drums come up in battles and songs, along with its math.`;
function timeTable(list: Student[]): Kid[] {
  const rows = list.flatMap((x) => { const t = timed(x); return t ? [{ x, t }] : []; }).sort((a, b) => b.t[2] / b.t[1] - a.t[2] / a.t[1] || (nm(a.x) < nm(b.x) ? -1 : 1));
  if (!rows.length) return [h('h3', null, 'Where the time goes'), h('p', { class: 'dim' }, `Nothing yet. It comes with version M5h of the game, after a sitting of ${DRUM_LOOK.minutes} minutes or more.`)];
  return [h('h3', { id: 'time' }, 'Where the time goes'), h('p', { class: 'dim' }, TIME_SAYS), timeKey(),
    h('div', { class: 'scroll' }, h('table', { class: 'plain timekids' }, h('thead', null, h('tr', null, ...['Student', 'Share of the time', 'Arena drums', 'Realm drums', 'Everything else', 'Sittings'].map((z) => h('th', null, z)))),
      h('tbody', null, ...rows.map(({ x, t }) => h('tr', null, h('td', null, h('button', { class: 'name', type: 'button', on: { click: () => go({ page: 'student', student: x.id }) } }, nm(x)), drumLook(t) ? h('span', { class: 'say v1' }, 'Worth a look') : null), h('td', { class: 'tcell' }, timeBar(t)), ...TIMES.map(([, , f]) => h('td', null, `${f(t)} min`)), h('td', null, String(t[0]))))))),
    h('p', { class: 'dim' }, `“Worth a look” means more than half of the time was the practice arena’s drums, over ${DRUM_LOOK.sits} sittings or more. It isn’t a mark against anyone: facts are worth practicing, and you may have asked for it.`)];
}
function factsPage(): Kid[] {
  const list = [...kids()].sort((a, b) => (nm(a) < nm(b) ? -1 : 1)), sent = list.flatMap((x) => { const t = tableOf(x); return t ? [{ x, t }] : []; }), one = sent.find((y) => y.x.id === S.whose), g = groupFacts(one ? [one.x] : list), best = starred(g);
  const top = [h('h2', null, 'Math facts'), h('p', { class: 'dim' }, `Multiplication, 0 × 0 to 10 × 10, from the drums in battles and the practice arena. It’s practice, not a timed test: a right answer off the beat counts the same. ${one ? '' : 'Each square shows how many students the fact comes back right away for, out of the ones who’ve met it.'}`)];
  if (!sent.length) return [...top, h('p', { class: 'ask' }, 'Nobody’s newest numbers have their facts yet. They come with version M5a of the game, once a student has played the drums.'), ...timeTable(list)];
  const whose = h('div', { class: 'ctrl' }, h('label', null, 'Whose facts: ', h('select', { id: 'whose', on: { change: (e: Event) => go2({ whose: (e.target as HTMLSelectElement).value }) } }, h('option', { value: '' }, S.group ? `Everyone in ${S.group}` : 'Everyone'), ...sent.map(({ x }) => h('option', { value: x.id, selected: x.id === S.whose }, nm(x))))), sent.length < list.length && !one ? h('span', { class: 'dim' }, `${many(list.length - sent.length, 'student hasn’t', 'students haven’t')} sent any facts yet.`) : null);
  const mine = one ? trickyIn(one.t) : best.map((f) => f.key), at = ALL_FACTS.includes(S.fact) ? S.fact : mine[0] ?? '7x8', f = g[at], pick = (k: string) => { go2({ fact: k }); (document.querySelector('.facts .on button') as HTMLElement | null)?.focus({ preventScroll: true }); hideTip(); };
  const table = one ? kidTable(one.t, at, pick) : factTable((k) => { const c = g[k], few = c.met.length < Math.min(FACT_LOOK.few, sent.length); return { cls: few ? 'f0' : shareBand(c), small: c.met.length ? `${c.got.length}/${c.met.length}` : '', star: c.star, tip: () => (c.met.length ? [[`${c.got.length} of ${c.met.length}`, 'come back right away'], ...(c.hard.length ? [[`★ ${c.hard.length}`, `${c.hard.length === 1 ? 'student finds' : 'students find'} it tricky`] as Line] : []), ...(c.by.new.length ? [[String(c.by.new.length), `${c.by.new.length === 1 ? 'hasn’t' : 'haven’t'} met it`] as Line] : [])] : [['Nobody', 'has met it yet']]) }; }, at, pick);
  const say = mine.slice(0, 8).map((k) => `${factWords(k)}${one ? '' : ` (${g[k].hard.length})`}`), chips = (l: string, who: Student[], hot = false) => (who.length ? h('div', { class: 'fwho' }, h('b', null, l), h('div', { class: 'chips' }, ...who.map((x) => h('button', { class: `chip${hot ? ' hot' : ''}`, type: 'button', on: { click: () => go2({ whose: x.id, fact: at }) } }, nm(x))))) : null);
  const need = [...new Set([...f.hard, ...f.by.echo, ...f.by.coming])], rest = (who: Student[]) => who.filter((x) => !f.hard.includes(x));
  return [...top, whose,
    h('div', { class: 'ask' }, h('b', null, mine.length ? '★ Review first: ' : 'Nothing is starred. '), mine.length ? `${say.join(', ')}${mine.length > 8 ? `, and ${mine.length - 8} more` : ''}.` : one ? 'No fact has been missed often enough to call it tricky.' : 'No fact is tricky for enough students yet.', mine.length && !one ? ' The number is how many students find it tricky.' : ''),
    h('div', { class: 'two factsrow' }, h('div', { class: 'gridwrap' }, table, one ? kidKey() : h('div', { class: 'key fkeys' }, h('b', null, 'Comes back right away for'), ...([['f1', 'under 1 in 4'], ['f2', 'under half'], ['f3', 'half or more'], ['f4', '3 in 4 or more']] as const).map(([c, l]) => h('span', null, h('i', { class: c }), l)), h('span', null, h('i', { class: 'f0' }), `fewer than ${Math.min(FACT_LOOK.few, sent.length)} have met it`), h('span', null, h('b', null, '★'), 'tricky')),
      h('p', { class: 'dim' }, one ? TRICKY : `${TRICKY} Here it means that’s true for at least ${FACT_LOOK.star} students, and 1 in ${FACT_LOOK.share} of those who’ve met the fact.`)),
    h('div', { class: 'detail' }, h('h3', null, `${f.star || (one && tricky(one.t[at])) ? '★ ' : ''}${factWords(at)} = ${productOf(at)}`), h('div', { class: 'say2' }, h('b', null, 'What Verde tells students'), h('p', null, `“${reviewHelp(at, one ? tricky(one.t[at]) : '')}”`)),
      ...(one ? [h('p', null, `${FSAY[one.t[at].state]}. ${why(one.t, at) ? `Tricky: ${why(one.t, at)}.` : one.t[at].right + one.t[at].missed ? `Right ${one.t[at].right} of ${one.t[at].right + one.t[at].missed} times with the product hidden.` : ''}`)]
        : [chips('★ Tricky for', f.hard, true), chips(FSAY.echo, rest(f.by.echo)), chips(FSAY.coming, rest(f.by.coming)), chips(FSAY.steady, rest(f.by.steady)), chips(FSAY.both, f.by.both), f.by.new.length ? h('p', { class: 'dim' }, `${many(f.by.new.length, 'student hasn’t', 'students haven’t')} met it yet.`) : null, need.length ? h('button', { class: 'btn', type: 'button', on: { click: (e: Event) => copy(need.map(nm).join(', '), e.target as HTMLElement) } }, 'Copy the names still working on it') : null]))),
    h('h3', null, 'By student'),
    h('div', { class: 'scroll' }, h('table', { class: 'plain factkids' }, h('thead', null, h('tr', null, ...['Student', 'Right away', 'Divided, too', '★ Tricky ones'].map((z) => h('th', null, z)))),
      h('tbody', null, ...sent.map(({ x, t }) => { const hard = trickyIn(t); return h('tr', null, h('td', null, h('button', { class: 'name', type: 'button', on: { click: () => go2({ whose: x.id, fact: '' }) } }, nm(x))), h('td', null, `${squaresGot(t)} of ${TABLE}`), h('td', null, String(squaresGot(t, (y) => y.state === 'both'))), h('td', null, hard.length ? `${hard.slice(0, 6).map(factWords).join(', ')}${hard.length > 6 ? `, and ${hard.length - 6} more` : ''}` : '–')); })))),
    ...timeTable(one ? [one.x] : list)];
}

/* ---------------------------------------------------------------- one student */
function studentPage(): Kid[] {
  const list = [...kids()].sort((a, b) => (nm(a) < nm(b) ? -1 : 1)), x = list.find((y) => y.id === S.student) ?? list[0];
  if (!x) return [h('p', { class: 'dim' }, 'Nobody is in this group yet.')];
  const i = list.indexOf(x), e = latest(x), step = (d: number) => () => go2({ student: list[(i + d + list.length) % list.length].id });
  const top = h('div', { class: 'row' }, h('div', { class: 'who2' }, h('button', { class: 'btn', type: 'button', 'aria-label': 'The student before', on: { click: step(-1) } }, '◀'), h('select', { 'aria-label': 'Student', on: { change: (v: Event) => go2({ student: (v.target as HTMLSelectElement).value }) } }, ...list.map((y) => h('option', { value: y.id, selected: y === x }, nm(y)))), h('button', { class: 'btn', type: 'button', 'aria-label': 'The next student', on: { click: step(1) } }, '▶')), h('span', { class: 'dim' }, e ? `${x.group ? `${x.group} · ` : ''}numbers from ${nice(e.on)} · game day ${e.day}` : x.group));
  if (!e) return [top, h('p', { class: 'ask' }, 'This student hasn’t sent any numbers yet. They press 📨 Send my numbers on Look What I Can Do.')];
  const ks = skills(), t = tries(e, ks), all = tries(e, ks, false), got = ks.reduce((q, k) => q + passed(e, k), 0), by = days2()[0][0], f = future(x, by), o = ahead(x, names, ks, f, D.today), weeks = allWeeks(), [p, q, r] = e.story, [c0, c1, c2, c3] = e.check;
  const why = reasons(x), units = names.units.filter((u) => ks.some((k) => names.skills[k].unit === u.n)).reverse(), w = Math.min(560, Math.max(300, root().clientWidth - 60)), keep = S.measure;
  S.measure = 'steps'; const grow = curve([x], ks, weeks), avg = curve(kids().filter((y) => y.sends.length), ks, weeks); S.measure = keep;
  const ladder = (k: string) => { const n = names.skills[k], m = passed(e, k), at = stepDays(x, [k]), b = bestTries(e, [k]), mine = ahead(x, names, [k], f, D.today); return h('tr', null, h('td', null, h('b', null, n.name), h('small', null, `${n.standard}${e.skills[k]?.rest ? ' · resting' : ''}`)),
    h('td', null, h('span', { class: 'rungs' }, ...n.lines.map((l, j) => h('i', { class: j < m ? 'on' : j + 1 === e.skills[k]?.step && m < n.steps ? 'here' : '', tabindex: '0', on: tipped(`Step ${j + 1}: I can ${l[0]}`, () => [[j < m ? 'Passed' : j + 1 === e.skills[k]?.step ? 'Working on it' : 'Not yet', j < m && at[j]?.on ? nice(at[j].on) : l[1]]]) })))), h('td', null, `${m} of ${n.steps}`), h('td', null, e.skills[k]?.n ? `${triesText(b)}${b.old ? '*' : ''}` : '–'), h('td', null, mine.say === 'done' ? 'All passed' : mine.say === 'ok' ? (mine.low === mine.high ? String(mine.mid) : `${mine.low} to ${mine.high}`) : '–')); };
  const mine = e.ideas.filter((z) => ks.includes(z.skill)).slice(0, 6);
  return [top, why.length ? h('div', { class: 'ask' }, h('b', null, 'Worth a look: '), why.slice(0, 3).map((z) => z.text).join('. '), '.') : null,
    h('div', { class: 'tiles' }, tile(`${got}`, 'steps passed', `of ${stepsIn(names, ks)} so far`), tile(triesText(t), 'right on the first try', `${t.first} of ${t.n} in two weeks; ${pct(all.first, all.n)}% since the start`), tile(String(t.n), 'problems in two weeks', `${all.n} since the start`), tile(o.say === 'ok' ? (o.low === o.high ? String(o.mid) : `${o.low} to ${o.high}`) : '–', `steps by ${nice(by)}`, o.say === 'ok' ? 'if nothing changes' : 'too few problems to say')),
    h('div', { class: 'two' }, h('div', null, h('h3', null, 'Steps passed over time'), h('p', { class: 'dim' }, 'The gray line is the group’s average.'), lines([{ name: 'Group', color: 'var(--soft)', pts: avg }, { name: nm(x), color: 'var(--green)', pts: grow }], weeks, { w, h: 320, max: Math.max(4, Math.ceil(Math.max(...grow.map((z) => z.y), ...avg.map((z) => z.y)) * 1.15)) })),
      h('div', null, h('h3', null, 'Mistakes to work on together'), mine.length ? h('ul', { class: 'mlist' }, ...mine.map((z) => h('li', null, h('b', null, names.ideas[z.idea].label), h('small', null, `${names.skills[z.skill].name}: ${many(z.n, 'time')}${z.lately ? `, ${z.lately} in two weeks` : ', none lately'}`)))) : h('p', { class: 'dim' }, 'No mistake has come up twice.'),
        h('h3', null, 'Other signs'), h('ul', { class: 'mlist' }, e.facts && e.facts[1] ? h('li', null, h('b', null, `Math facts: ${tableOf(x) ? squaresGot(tableOf(x)!) : e.facts[0]} of ${e.facts[1]} come back right away`), h('small', null, `${tableOf(x) ? squaresGot(tableOf(x)!, (y) => y.state === 'both') : e.facts[2]} of them divided, too · ${e.facts[3]} of ${e.facts[3] + e.facts[4]} hidden answers right, in the drum battles`)) : null, e.plan && e.plan[9] ? h('li', null, h('b', null, `Choosing the operation: ${e.plan[8]} of the latest ${e.plan[9]} first picks right`), h('small', null, `${e.plan[6]} of the first ${e.plan[7]} · step ${e.plan[0]} of ${e.plan[1]}`)) : null, p + q + r ? h('li', null, h('b', null, `Stories: ${p} of ${p + q + r} right on the first answer`), h('small', null, `${q} used a different operation, ${r} slipped somewhere else`)) : null, c0 + c1 ? h('li', null, h('b', null, `Skills that rested: ${c0 + c2} of ${c0 + c1 + c2 + c3} checks right`), h('small', null, 'the first try when a rested skill comes back')) : null, e.win[0] + e.win[1] + e.win[2] ? h('li', null, h('b', null, `Won back ${e.win[0]} of ${e.win[0] + e.win[1] + e.win[2]} misses`), h('small', null, `${e.win[2]} skipped`)) : null, e.pins[0] >= 20 ? h('li', null, h('b', null, `Number line: ${e.pins[2] / 10}% off lately`), h('small', null, `${e.pins[1] / 10}% off on the first ten`)) : null))),
    ...((t) => (t ? [h('h3', null, 'Where the time goes'), h('div', { class: 'timeone' }, timeBar(t), h('p', null, TIMES.map(([, n, f]) => `${f(t)} minutes of ${n}`).join(', '), `, over ${many(t[0], 'sitting')} in two weeks.`)), timeKey()] : []))(timed(x)),
    ...((t) => (t ? [h('div', { class: 'row' }, h('h3', null, 'Math facts'), h('button', { class: 'link', type: 'button', on: { click: () => go({ page: 'facts', whose: x.id, fact: '' }) } }, 'More about these')), h('p', { class: 'dim' }, trickyIn(t).length ? `★ Review first: ${trickyIn(t).slice(0, 8).map(factWords).join(', ')}.` : 'Nothing is tricky enough to star.'), kidTable(t, '', null), kidKey()] : []))(tableOf(x)),
    h('h3', null, 'Every ladder'), h('p', { class: 'dim' }, `Point at a step to see what it is and when it was passed. First tries are from the last two weeks; an asterisk (*) counts every problem since the start.`),
    h('div', { class: 'scroll' }, h('table', { class: 'plain ladders' }, h('tr', null, h('th', null, 'Skill'), h('th', null, 'Steps'), h('th', null, 'Passed'), h('th', null, 'First tries'), h('th', null, `By ${nice(by)}`)), ...units.flatMap((u) => [h('tr', { class: 'unit' }, h('td', { colspan: '5' }, `Unit ${u.n}: ${u.name}`)), ...ks.filter((k) => names.skills[k].unit === u.n).map(ladder)])))];
}

/* ---------------------------------------------------------------- the frame */
let menu = false;
function filters(): HTMLElement {
  const groups = [...new Set(D.students.map((x) => x.group).filter(Boolean))].sort(), all = seenStandards(), units = names.units.filter((u) => all.some((c) => skillsIn(names, [c]).some((k) => names.skills[k].unit === u.n)));
  const label = S.unit ? `Unit ${S.unit}` : !S.pick.length ? 'All standards' : S.pick.length <= 3 ? S.pick.join(', ') : `${S.pick.length} standards`;
  const quick = (l: string, unit: number) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(S.unit === unit && !S.pick.length), on: { click: () => go2({ pick: [], unit }) } }, l);
  return h('div', { class: 'filters' },
    h('label', null, h('span', null, 'Group'), h('select', { on: { change: (e: Event) => go2({ group: (e.target as HTMLSelectElement).value }) } }, h('option', { value: '' }, 'Everyone'), ...groups.map((g) => h('option', { value: g, selected: g === S.group }, g)))),
    h('div', { class: 'picker' }, h('button', { class: 'pickbtn', type: 'button', 'aria-expanded': String(menu), on: { click: () => { menu = !menu; go2({}); } } }, h('span', null, 'Standards'), h('b', null, label), ' ▾'),
      menu ? h('div', { class: 'menu' }, h('div', { class: 'chips' }, quick('All', 0), ...units.map((u) => quick(`Unit ${u.n}`, u.n))), h('div', { class: 'boxes' }, ...all.map((c) => h('label', null, h('input', { type: 'checkbox', checked: S.pick.includes(c), on: { change: () => go2({ unit: 0, pick: S.pick.includes(c) ? S.pick.filter((y) => y !== c) : [...S.pick, c].sort((a, b) => all.indexOf(a) - all.indexOf(b)) }) } }), h('b', null, c), names.standards[c]))), h('button', { class: 'btn', type: 'button', on: { click: () => { menu = false; go2({}); } } }, 'Done')) : null),
    h('label', { class: 'tog' }, h('input', { type: 'checkbox', checked: S.hide, on: { change: () => go2({ hide: !S.hide }) } }), 'Hide names'));
}
function draw(): void {
  hideTip();
  const newest = D.students.flatMap((x) => (latest(x) ? [latest(x)!.on] : [])).sort().at(-1), any = !!newest, on = S.page;
  const page: Kid[] = !any ? [h('div', { class: 'empty' }, h('h2', null, 'No numbers yet'), h('p', null, 'When a student presses 📨 Send my numbers in Verde and then Submit, they show up here.'), h('p', { class: 'dim' }, 'To see what this will look like, choose 🌱 Verde → See a made-up class.'))]
    : on === 'class' ? [tiles(), noticeList(), grid()] : on === 'trends' ? trends() : on === 'standards' ? standardsPage() : on === 'ahead' ? aheadPage() : on === 'goals' ? goalsPage() : on === 'mistakes' ? mistakesPage() : on === 'plans' ? plansPage() : on === 'facts' ? factsPage() : studentPage();
  root().replaceChildren(
    h('header', null, h('div', { class: 'in' }, h('div', { class: 'title' }, s('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' }, s('path', { d: 'M16 29V15' }), s('path', { class: 'leaf', d: 'M16 16C6 17 3 10 4 4c7 0 12 4 12 12Z' }), s('path', { class: 'leaf2', d: 'M16 19c8 1 12-4 12-10-7 0-12 4-12 10Z' })), h('div', null, h('h1', null, D.cls), h('p', null, any ? `Verde numbers through ${nice(newest!)}` : 'Verde class dashboard'))), D.demo ? h('p', { class: 'demo' }, 'This class is made up. Nobody here is a real student.') : null),
      any ? h('nav', { class: 'in', 'aria-label': 'Pages' }, ...PAGES.map(([p, l]) => h('button', { type: 'button', 'aria-current': p === on ? 'page' : null, on: { click: () => go({ page: p }) } }, l))) : null),
    any ? filters() : '', h('main', null, ...page),
    h('footer', null, 'These numbers are a place to start, not a grade. Whether a student has learned something is your call.', D.unread ? ` ${many(D.unread, 'line was', 'lines were')} changed or cut off, and left out.` : ''));
  const nav = root().querySelector('nav'), cur = nav?.querySelector<HTMLElement>('[aria-current]');
  if (nav && cur && cur.offsetLeft + cur.offsetWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - 60; // on a narrow screen, the page you're on stays in sight
}

/** Read what the class book sent, and draw. */
export function start(raw: Raw): void {
  const read = win.verdeRead!, students = raw.students.map((x) => { const byDay = new Map<string, Send>(); for (const l of x.lines) { const e = read(l); if (e) byDay.set(`${e.on}`, e); } return { id: x.id, name: x.name, group: x.group, sends: [...byDay.values()].sort((a, b) => (a.on < b.on ? -1 : 1)) }; });
  D = { cls: raw.cls, today: raw.today, demo: raw.demo, students, unread: raw.unread, goals: { steps: { ...raw.goals?.steps } }, names };
  if (D.demo) try { const g = JSON.parse(localStorage.getItem('verde-dash-goals') ?? 'null') as Data['goals'] | null; if (g?.steps) D.goals = g; } catch { /* no goals kept */ }
  tip = h('div', { id: 'tip', hidden: true, role: 'status' }); document.body.append(tip);
  draw();
  let w = innerWidth, t = 0; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = window.setTimeout(() => go2({}), 120); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { hideTip(); if (menu) { menu = false; go2({}); } } });
}
if (win.VERDE_DATA) start(win.VERDE_DATA);
