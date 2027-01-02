/**
 * Verde · the class dashboard's numbers (M4a) [Sean 12/28, 11:21 PM: "see all the numbers broadly at a glance with the ability to
 * switch views to see if there are trends, target one or more academic standards, expected outcomes given current trajectories,
 * instructional insights like frequent misconceptions appearing"]. No screen code and no Google calls: view.ts draws it,
 * outlook.ts looks ahead, and server.js (verdeDash_) hands it what students sent.
 *
 * What a student sends is running totals (src/game/classlink.ts), so two sends show what happened in between.
 */

/** One skill in one send. `f14` of `n14`: right on the first try in the two weeks before it. */
export interface Skill { step: number; steps: number; n: number; first: number; second: number; helped: number; missed: number; last: string; f14: number; n14: number; rest: number }
export interface Idea { skill: string; idea: string; n: number; lately: number }
export interface Send { on: string; day: number; realm: number; skills: Record<string, Skill>; up?: Record<string, string[]>; ideas: Idea[]; win: number[]; story: number[]; check: number[]; chart: number[]; pins: number[]; sit?: number[]; plan?: number[]; facts?: number[]; fx?: string; time?: number[]; picks?: Record<string, number[]> } // time (M5h): sittings in the two weeks before, their minutes, and how many of those were the practice arena's drums and the realm's own (src/game/drumtime.ts); plan: step, steps, first, second, missed, golden, right of the first ten, out of, right of the latest ten, out of; picks: what a story needed, and how often + − × ÷ was picked first
export interface Student { id: string; name: string; group: string; sends: Send[] }
export interface SkillName { name: string; steps: number; standard: string; unit: number; opens: string; lines: [string, string][] }
export interface Names {
  units: { n: number; name: string; to: string }[];
  order: string[];
  skills: Record<string, SkillName>;
  standards: Record<string, string>; // NBT.7: what to call it
  kinds: Record<string, { name: string; line: string; op: number }>; plans: string[]; // story plans (M4d): the eight kinds with the operation each needs (0 to 3: + − × ÷), and the ladder's steps
  ideas: Record<string, { label: string; from: string; watch: string }>; // `watch`: the habit that fixes it, by "skill:idea" when a skill has its own words
}
/** What the teachers set together: a goal step for a standard (counted over all its skills) and the day to look ahead to. */
export interface Goals { by?: string; steps: Record<string, number> }
export interface Data { cls: string; today: string; demo?: boolean; students: Student[]; unread: number; goals: Goals; names: Names }

/* ---------------------------------------------------------------- days */
export const addDays = (iso: string, n: number): string => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const days = (from: string, to: string): number => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
export const monday = (iso: string): string => { const d = new Date(`${iso}T12:00:00Z`); return addDays(iso, -((d.getUTCDay() + 6) % 7)); };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const nice = (iso: string): string => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
/** A day sent as MMDD: this year's, or last year's when that would be after the day it was sent. */
export function dated(mmdd: string, on: string): string {
  if (!/^\d{4}$/.test(mmdd) || mmdd === '0000') return '';
  const iso = `${on.slice(0, 4)}-${mmdd.slice(0, 2)}-${mmdd.slice(2)}`;
  return iso > on ? `${Number(on.slice(0, 4)) - 1}${iso.slice(4)}` : iso;
}
/** Whole percent, halves up. */
export const pct = (x: number, n: number): number => (n ? Math.floor((200 * x + n) / (2 * n)) : 0);

/* ---------------------------------------------------------------- one student */
/** The cutoffs. Claude's (12/28/2026), not anyone's rule. */
export const LOOK = { few: 5, low: 50, high: 80, same: 2, shared: 3, stale: 7, stuckDays: 14, stuckTries: 12, stories: 15, change: 10, tries: 20, enough: 10 } as const;

export const latest = (s: Student): Send | null => s.sends.at(-1) ?? null;
/** The send that shows how things stood on a day: the last one on or before it. */
export const asOf = (s: Student, day: string): Send | null => { let x: Send | null = null; for (const e of s.sends) if (e.on <= day) x = e; return x; };

/** How many of a skill's steps a student has passed. The day each was passed comes along when it's known. */
export function passed(x: Send | null, skill: string): number {
  if (!x) return 0;
  const k = x.skills[skill], up = x.up?.[skill];
  return Math.min(up ? up.length : k ? Math.max(0, k.step - 1) : 0, k?.steps ?? up?.length ?? 0);
}
/** Every step a student has passed in these skills, with its day (blank: no date was kept). */
export function stepDays(s: Student, skills: string[]): { skill: string; step: number; on: string }[] {
  const x = latest(s);
  if (!x) return [];
  return skills.flatMap((k) => (x.up?.[k] ?? []).map((d, i) => ({ skill: k, step: i + 1, on: dated(d, x.on) })));
}
/** Steps passed by a day. A step with no date counts as passed before the first send. */
export const passedBy = (s: Student, skills: string[], day: string): number => stepDays(s, skills).filter((e) => (e.on || '0') <= day).length;

export interface Tries { first: number; n: number }
const plus = (a: Tries, b: Tries): Tries => ({ first: a.first + b.first, n: a.n + b.n });
export const NONE: Tries = { first: 0, n: 0 };
/** First tries in these skills: the two weeks before the newest send, or since the start. */
export function tries(x: Send | null, skills: string[], lately = true): Tries {
  return x ? skills.reduce<Tries>((t, k) => { const e = x.skills[k]; return e ? plus(t, lately ? { first: e.f14, n: e.n14 } : { first: e.first, n: e.n }) : t; }, NONE) : NONE;
}
/** A newest send older than this says nothing about "lately". */
export const fresh = (x: Send | null, today: string): boolean => !!x && days(x.on, today) <= 14;

/** What happened between sends, by the week it was sent in. The first send speaks for the two weeks before it. */
export function weekly(s: Student, skills: string[]): Record<string, Tries> {
  const out: Record<string, Tries> = {};
  s.sends.forEach((x, i) => {
    const before = i ? s.sends[i - 1] : null, week = monday(x.on);
    for (const k of skills) {
      const now = x.skills[k], old = before?.skills[k];
      if (!now) continue;
      const d = !before ? { first: now.f14, n: now.n14 } : !old || now.n < old.n ? { first: now.first, n: now.n } : { first: now.first - old.first, n: now.n - old.n };
      if (d.n > 0 && d.first >= 0) out[week] = plus(out[week] ?? NONE, d);
    }
  });
  return out;
}
export function weeklyAll(list: Student[], skills: string[]): Record<string, Tries> {
  const out: Record<string, Tries> = {};
  for (const s of list) for (const [w, t] of Object.entries(weekly(s, skills))) out[w] = plus(out[w] ?? NONE, t);
  return out;
}

/* ---------------------------------------------------------------- the class */
export const standardsOf = (n: Names): string[] => [...new Set(Object.values(n.skills).map((k) => k.standard))].sort((a, b) => (a[1] === b[1] ? (a < b ? -1 : 1) : a[1] === 'B' ? -1 : 1));
export const skillsIn = (n: Names, standards: string[]): string[] => n.order.filter((k) => standards.includes(n.skills[k].standard));
export const stepsIn = (n: Names, skills: string[]): number => skills.reduce((t, k) => t + n.skills[k].steps, 0);
/** The skills somebody has met. */
export const taught = (list: Student[], n: Names, today: string): string[] => n.order.filter((k) => n.skills[k].opens <= today || list.some((s) => (latest(s)?.skills[k]?.n ?? 0) > 0));
export const unitNow = (n: Names, today: string): { n: number; name: string; to: string } => n.units.find((u) => u.to >= today) ?? n.units[n.units.length - 1];

export interface Shared { skill: string; idea: string; who: { s: Student; n: number; lately: number }[]; lately: number; times: number }
/** Mistakes that came up twice or more for a student, the ones most students share lately first. */
export function mistakes(list: Student[], skills: string[], today: string): Shared[] {
  const by = new Map<string, Shared>();
  for (const s of list) {
    const x = latest(s);
    for (const i of x?.ideas ?? []) {
      if (!skills.includes(i.skill)) continue;
      const key = `${i.skill}:${i.idea}`, g = by.get(key) ?? { skill: i.skill, idea: i.idea, who: [], lately: 0, times: 0 }, now = fresh(x, today) ? i.lately : 0;
      g.who.push({ s, n: i.n, lately: now }); g.times += i.n; if (now) g.lately += 1;
      by.set(key, g);
    }
  }
  for (const g of by.values()) g.who.sort((a, b) => b.lately - a.lately || b.n - a.n || (a.s.name < b.s.name ? -1 : 1));
  return [...by.values()].sort((a, b) => b.lately - a.lately || b.who.length - a.who.length || b.times - a.times);
}

/** On one step for two weeks or more with plenty of tries: the skill, how long and how many tries since the last step (from the sends, when there are enough). */
export interface Stuck { skill: string; step: number; since: string; n: number }
export function stuck(s: Student, skills: string[], today: string, names: Names): Stuck[] {
  const x = latest(s);
  if (!x || !fresh(x, today)) return [];
  return skills.flatMap((k) => {
    const e = x.skills[k];
    if (!e || passed(x, k) >= e.steps || e.rest) return [];
    const last = stepDays(s, [k]).map((d) => d.on).filter(Boolean).sort().at(-1) ?? '', began = names.skills[k].opens > s.sends[0].on ? names.skills[k].opens : s.sends[0].on, since = last || began, then = asOf(s, since) ?? null;
    const n = then && then !== x ? e.n - (then.skills[k]?.n ?? 0) : e.n14;
    return days(since, today) >= LOOK.stuckDays && n >= LOOK.stuckTries && e.n14 >= LOOK.few ? [{ skill: k, step: e.step, since, n }] : [];
  });
}

/** Story questions: first answers that were right, used another operation, or slipped somewhere else. */
export const stories = (list: Student[]): number[] => list.reduce((t, s) => { const x = latest(s); return x ? t.map((n, i) => n + (x.story[i] ?? 0)) : t; }, [0, 0, 0]);
/** The flowchart's questions: [right, wrong] for "part of what", "the total", "equal parts". */
export const asks = (list: Student[]): number[] => list.reduce((t, s) => { const x = latest(s); return x ? t.map((n, i) => n + (x.chart[i] ?? 0)) : t; }, [0, 0, 0, 0, 0, 0]);

/* ---------------------------------------------------------------- choosing the operation (M4d) */
export const OP_NAMES = ['+', '−', '×', '÷'];
/** First picks for a group: a row for each kind of story that has come up, [+, −, ×, ÷], in the game's order. */
export function picksOf(list: Student[], n: Names): { kind: string; row: number[]; n: number; right: number }[] {
  return Object.keys(n.kinds).map((kind) => { const row = [0, 0, 0, 0]; for (const x of list) (latest(x)?.picks?.[kind] ?? []).forEach((v, i) => { row[i] += v; }); return { kind, row, n: row.reduce((a, b) => a + b, 0), right: row[n.kinds[kind].op] }; }).filter((x) => x.n);
}
/** The mix-ups worth teaching: a wrong operation picked for one kind of story at least a fifth of the time, and at least `least` times. Most first. */
export function mixups(list: Student[], n: Names, least = 5): { kind: string; op: number; times: number; of: number }[] {
  return picksOf(list, n).flatMap((x) => x.row.map((times, op) => ({ kind: x.kind, op, times, of: x.n })).filter((y) => y.op !== n.kinds[x.kind].op && y.times >= least && y.times * 5 >= y.of)).sort((a, b) => b.times / b.of - a.times / a.of);
}
