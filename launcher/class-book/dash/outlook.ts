/**
 * Verde · where each student's pace leads, if nothing changes (M4a) [Sean 12/28, 11:21 PM: "expected outcomes given current
 * trajectories"].
 *
 * It plays the game's own rules forward from a student's newest numbers, 300 times: how the ladder moves (src/math/ladder.ts) and
 * which skill comes next (src/game/mathmove.ts), with that student's recent first tries and how many problems they've been doing. What 8 runs in 10 agree on is the range shown.
 *
 * What it can't see, so the page says so: what gets taught between now and then, and how a step in Verde lines up with a test.
 * tools/launcher/outlook_check.ts plays made-up students through the real rules and counts how often the range held.
 */
import { LOOK, dated, days, fresh, latest, passed, type Names, type Student } from './model';

const RUNS = 300, WINDOW = 14;
/**
 * Claude's assumptions. `harder`: a first try gets this much less likely with each new step (picked anew each run, from 0 to this).
 * `shift` and `pace`: how far a student's next weeks might run better, worse, faster or slower than their last two. `prior`: how much
 * a student's own usual counts beside a few recent answers.
 */
export const ASSUME = { harder: 0.12, shift: 0.05, pace: 0.2, prior: 5 };

/** The same small random numbers every time, so a page drawn twice says the same thing. */
export function dice(text: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const normal = (d: () => number) => Math.sqrt(-2 * Math.log(1 - d())) * Math.cos(2 * Math.PI * d());
/** A gamma draw (Marsaglia and Tsang), for the spread around a pace and a chance. */
function gamma(k: number, d: () => number): number {
  if (k < 1) return gamma(k + 1, d) * (1 - d()) ** (1 / k);
  const a = k - 1 / 3, c = 1 / Math.sqrt(9 * a);
  for (;;) { const x = normal(d), v = (1 + c * x) ** 3; if (v > 0 && Math.log(1 - d()) < 0.5 * x * x + a - a * v + a * Math.log(v)) return a * v; }
}
const beta = (a: number, b: number, d: () => number) => { const x = gamma(a, d), y = gamma(b, d); return x / (x + y); };
function poisson(mean: number, d: () => number): number {
  if (mean > 60) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normal(d)));
  const l = Math.exp(-mean); let k = 0, p = 1;
  do { k++; p *= d(); } while (p > l);
  return k - 1;
}

export type Say = 'early' | 'none' | 'done' | 'ok';
export interface Outlook { say: Say; now: number; steps: number; low: number; mid: number; high: number; runs: number[] }
/** Every skill's steps passed at the end of each run. The runs belong together, so any skills can be added up. */
export interface Future { now: Record<string, number>; runs: Record<string, number[]>; enough: boolean }

/**
 * One student, run forward from their newest numbers to a day. Each problem goes to the skill the game would pick (mathmove.ts,
 * leastPracticed): a lesson that just began first, then the class's unit two times in three, and the one practiced longest ago.
 * A skill whose lesson comes before the day begins on its own day.
 */
export function forward(s: Student, names: Names, by: string): Future {
  const x = latest(s), order = names.order, now = Object.fromEntries(order.map((k) => [k, passed(x, k)])), runs: Record<string, number[]> = Object.fromEntries(order.map((k) => [k, []]));
  const all = x ? Object.values(x.skills).reduce((t, k) => ({ f: t.f + k.first, n: t.n + k.n, l: t.l + k.n14, m: t.m + k.missed, w: t.w + k.second + k.helped + k.missed }), { f: 0, n: 0, l: 0, m: 0, w: 0 }) : null;
  const until = x ? days(x.on, by) : 0;
  if (!x || !all || all.l < LOOK.enough || until <= 0) return { now, runs, enough: false };
  const d = dice(`${s.id}|${x.on}|${by}|${all.n}`), span = Math.max(7, Math.min(WINDOW, days(s.sends[0].on, x.on) + 7)); // someone who began last week has had fewer days to practice
  const usual = (all.f + 2) / (all.n + 4), slip = (all.m + 2) / (all.w + 6), top = Math.max(...names.units.filter((u) => order.some((k) => names.skills[k].unit === u.n && names.skills[k].opens <= by)).map((u) => u.n));
  const start = order.filter((k) => names.skills[k].opens <= by || x.skills[k]).map((k) => {
    const e = x.skills[k], n = e?.n ?? 0, own = ((e?.first ?? 0) + 4 * usual) / (n + 4), last = e?.last ? days(dated(e.last, x.on), x.on) : 99;
    return { k, unit: names.skills[k].unit, steps: names.skills[k].steps, from: Math.max(0, days(x.on, names.skills[k].opens)), step: Math.max(1, e?.step ?? 1), got: now[k], seen: n, last: -last, a: (e?.f14 ?? 0) + ASSUME.prior * own, b: (e ? e.n14 - e.f14 : 0) + ASSUME.prior * (1 - own) };
  });
  for (let run = 0; run < RUNS; run++) {
    const pace = (gamma(all.l + 0.5, d) / span) * Math.exp(ASSUME.pace * normal(d)), n = poisson(Math.max(0, pace) * until, d), harder = ASSUME.harder * d(), shift = ASSUME.shift * normal(d);
    const on = start.map((e) => ({ ...e, p: beta(e.a, e.b, d) + shift, at: e.step, up: 0, miss: 0, back: 0 }));
    let latestOne = -1;
    for (let i = 0; i < n; i++) {
      const day = (until * (i + 0.5)) / n, unitFirst = d() < 2 / 3;
      let pick = -1, best = 99, longest = Infinity;
      on.forEach((e, q) => {
        if (e.from > day) return;
        const place = e.got >= e.steps ? 5 : e.from >= 0 && e.unit === top && e.seen < 6 && q !== latestOne ? 0 : (e.unit === top) !== unitFirst ? 3 : q === latestOne ? 4 : 2;
        if (place < best || (place === best && e.last < longest)) { best = place; longest = e.last; pick = q; }
      });
      if (pick < 0) continue;
      const e = on[pick]; latestOne = pick; e.last = day + 1e-3 * i; e.seen++;
      if (d() < Math.min(0.97, Math.max(0.05, e.p - harder * Math.max(0, e.step - e.at)))) {
        e.miss = 0; e.up++;
        if (e.up >= (e.back && e.step < e.back ? 2 : e.seen <= 6 ? 2 : 3)) { e.got = Math.max(e.got, e.step); e.up = 0; if (e.step < e.steps) e.step++; if (e.step >= e.back) e.back = 0; }
      } else {
        e.up = 0;
        if (d() < slip) { if (++e.miss >= 2 && e.step > 1) { e.back = Math.max(e.back, e.step); e.step--; e.miss = 0; } } else e.miss = 0;
      }
    }
    for (const k of order) runs[k].push(on.find((e) => e.k === k)?.got ?? now[k]);
  }
  return { now, runs, enough: true };
}

/** Some skills together (one standard, or a whole unit): their steps added up. What 8 runs in 10 agree on is the range. */
export function ahead(s: Student, names: Names, skills: string[], f: Future, today: string): Outlook {
  const x = latest(s), steps = skills.reduce((t, k) => t + names.skills[k].steps, 0), now = skills.reduce((t, k) => t + (f.now[k] ?? 0), 0), flat = (say: Say): Outlook => ({ say, now, steps, low: now, mid: now, high: now, runs: [] });
  if (!x) return flat('none');
  if (now >= steps) return flat('done');
  if (!f.enough || !fresh(x, today)) return flat('early');
  const runs = Array.from({ length: RUNS }, (_, i) => skills.reduce((t, k) => t + f.runs[k][i], 0)), r = [...runs].sort((a, b) => a - b), at = (q: number) => r[Math.min(RUNS - 1, Math.floor(q * RUNS))];
  return { say: 'ok', now, steps, low: at(0.1), mid: at(0.5), high: at(0.9), runs };
}
/** How likely a goal is, over the runs. */
export const chance = (o: Outlook, goal: number): number => (o.now >= goal ? 1 : o.runs.length ? o.runs.filter((n) => n >= goal).length / o.runs.length : 0);
export type Verdict = 'there' | 'likely' | 'either' | 'not' | 'early';
/** In words that match the picture: likely when the whole range reaches the goal, not at this pace when none of it does. */
export const verdict = (o: Outlook, goal: number): Verdict => (o.now >= goal ? 'there' : o.say !== 'ok' ? 'early' : o.low >= goal ? 'likely' : o.high >= goal ? 'either' : 'not');
