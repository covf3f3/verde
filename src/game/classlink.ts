/**
 * Verde · the numbers a class code sends to the teacher (M3l; myclass.ts says where they go, and why nothing goes until the
 * district says yes). No screen code: classview.ts.
 */
import { SKILLS, rungCaps, today } from '../math/skills';
import type { SkillId } from '../math/problem';
import { addDays } from '../math/calendar';
import { dayOf } from '../math/rest';
import type { Realm } from './realm';
import { packsOf, restNow, skillState, stepsPassed, stepNow } from './mathmove';
import { SKILL_ORDER, UNITS_SHOWN, LOG_DAYS, unitTries } from './log';
import { averageOf } from './pins';
import { KIND_IDS, PLAN_STEPS, picksRight, planCount, plansOf } from './plans';
import { drumsOf, factsOf } from './sittings';
import { TABLE, factsDivided, factsGot, packFacts } from './facts';

/* ---------------------------------------------------------------- the numbers */

/** A small check on the end of the numbers, so a line that was changed or cut off can be told from a whole one (FNV-1a, in base 36). */
export function checkOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}
const mmdd = (ms: number) => dayOf(ms).slice(5).replace('-', '');
const tenths = (x: string) => { const [w, f = '0'] = x.split('.'); return Number(w + f[0]); }; // "10.6" (a percent, already rounded) as 106, so no value has a point in it

/**
 * One student's numbers as a line of words and whole numbers (`mulw.3.5.21.10.6.0.5.0115.4.6.0`), which class-book/server.js reads
 * back. Letters, digits, dots, dashes and spaces only, so it fits in a web address without growing.
 *
 *   skill.step.steps.problems.first.second.helped.missed.lastday(MMDD).first14.n14.rest(0 awake, 1 resting, 2 check due)
 *   plan…, pk.kind…: story plans (M4d), below
 *   up.skill.MMDD.MMDD…: the day each step was passed (0: no date kept), so the dashboard can show growth from one line (M4a)
 */
export function classNumbers(r: Realm, realmNumber: number, version: string): string {
  const packs = packsOf(r), caps = rungCaps(packs), from = addDays(today(), -LOG_DAYS), out: string[] = ['verde1', `on.${today()}`, `day.${r.day}`, `realm.${realmNumber}`, `game.${version.replace(/[^A-Za-z0-9-]/g, '')}`];
  for (const u of UNITS_SHOWN) out.push(`u${u}.${unitTries(r, u).join('.')}`);
  for (const s of SKILL_ORDER) {
    const rows = r.tally[s] ?? [], sum = [0, 1, 2, 3].map((k) => rows.reduce((n, x) => n + (x?.[k] ?? 0), 0)), n = sum.reduce((a, b) => a + b, 0);
    if (!caps[s] && !n) continue; // not taught yet
    const hist = skillState(r, s).history, last14 = hist.filter((a) => dayOf(a.at) > from), at = hist.at(-1)?.at, rest = restNow(r, s).state;
    out.push([s, stepNow(r, s) ?? stepsPassed(r, s), SKILLS[s].rungs.length, n, ...sum, at ? mmdd(at) : 0, last14.filter((a) => a.outcome === 'first').length, last14.length, rest === 'awake' ? 0 : rest === 'resting' ? 1 : 2].join('.'));
  }
  for (const s of SKILL_ORDER) if (r.steps[s]?.length) out.push(`up.${s}.${r.steps[s]!.map((at) => (at ? mmdd(at) : 0)).join('.')}`);
  const ideas = Object.entries(r.ideas ?? {}).filter(([k, v]) => !k.endsWith(':?') && v[0] >= 2).sort((a, b) => b[1][0] - a[1][0]).slice(0, 12);
  for (const [k, v] of ideas) { // idea.skill.idea.ever.last14
    const [s, idea] = k.split(':');
    out.push(`idea.${s}.${idea}.${v[0]}.${skillState(r, s as SkillId).history.filter((a) => a.misconception === idea && dayOf(a.at) > from).length}`);
  }
  const add = (rows: (number[] | undefined)[], n: number) => rows.reduce<number[]>((t, w) => t.map((x, k) => x + (w?.[k] ?? 0)), Array(n).fill(0));
  const first = r.eventCounts?.first ?? [0, 0, 0], apart = r.stories?.out ?? [0, 0, 0], asks = r.stories?.asks ?? {}, c = add(Object.values(r.reviews ?? {}), 4), see = r.insight;
  out.push(`win.${add(Object.values(r.wins ?? {}), 3).join('.')}`, `story.${first[0] + apart[0]}.${first[2] + apart[2]}.${first[1] + apart[1]}`, `check.${c.join('.')}`);
  out.push(`chart.${(['of', 'total', 'equal'] as const).flatMap((k) => [asks[k]?.[0] ?? 0, asks[k]?.[1] ?? 0]).join('.')}`);
  if (r.pins?.n) out.push(`pins.${r.pins.n}.${r.pins.n >= 20 ? `${tenths(averageOf(r.pins.early))}.${tenths(averageOf(r.pins.late))}` : '0.0'}`);
  if (planCount(r)) { // story plans (M4d): plan.step.steps.first.second.missed.golden.right of the first ten.out of.right of the latest ten.out of, and pk.kind.+.−.×.÷ (the first pick, by what the story needed)
    const s = plansOf(r), at = (k: number) => s.tally.reduce((n, x) => n + (x?.[k] ?? 0), 0);
    out.push(`plan.${[s.skill.rung, PLAN_STEPS.length, at(0), at(1), at(2), s.golden, ...picksRight(s.early), ...picksRight(s.late)].join('.')}`);
    for (const k of KIND_IDS) if (s.by[k]) out.push(`pk.${k}.${s.by[k]!.join('.')}`);
  }
  const f = factsOf(r);
  if (f.sits) out.push(`sit.${f.sits}.${f.typical}.${f.minutes}`); // sittings of 10 minutes or more, and the middle one's problems and minutes (M4c)
  const d = drumsOf(r);
  if (d[0]) out.push(`time.${d.join('.')}`); // where the last two weeks went (M5h): sittings of 10 minutes or more, their minutes, and how many of those were the arena's drums and the realm's own
  if (r.facts) { const by = Object.values(r.facts.by), sum = (k: number) => by.reduce((n, x) => n + x[k], 0); out.push(`facts.${factsGot(r.facts)}.${TABLE}.${factsDivided(r.facts)}.${sum(4) + sum(9)}.${sum(5) + sum(10)}`, `fx.${packFacts(r.facts)}`); } // math facts (M5), and each one on its own for the dashboard's table (M5a): come back right away, of how many, divided too, and hidden answers right and missed. Never anything about the beat
  if (see) out.push(`see.${see.wrong.slice(0, 2).join('.')}.${see.right.slice(0, 2).join('.')}`);
  const text = out.join(' ');
  return `${text} end.${checkOf(text)}`;
}
