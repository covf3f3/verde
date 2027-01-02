/**
 * Verde · what stands out in a class's numbers (M4a): a few sentences, each with its count and the page that shows more. Every one
 * needs enough behind it to be worth a teacher's minute (LOOK in model.ts), and says what was counted, never what a student thinks.
 */
import { factWords, groupFacts, starred } from './facts';
import { drumLook } from '../../../src/game/drumtime';
import { LOOK, addDays, asOf, fresh, latest, mistakes, passedBy, pct, skillsIn, stories, stuck, tries, type Names, type Student } from './model';

export type Page = 'class' | 'trends' | 'standards' | 'mistakes' | 'facts' | 'student';
export interface Notice { kind: 'mistake' | 'drums' | 'fact' | 'story' | 'down' | 'up' | 'stuck' | 'quiet' | 'moving'; text: string; more: string; go: { page: Page; standard?: string; idea?: string; student?: string; at?: string }; weight: number } // at: the part of the page to scroll to
const list = (x: string[], most = 4): string => (x.length <= 1 ? x[0] ?? '' : x.length <= most ? `${x.slice(0, -1).join(', ')} and ${x.at(-1)}` : `${x.slice(0, most).join(', ')} and ${x.length - most} more`);
const are = (n: number) => (n === 1 ? '1 student' : `${n} students`);

export function notices(all: Student[], names: Names, standards: string[], today: string): Notice[] {
  const out: Notice[] = [], skills = skillsIn(names, standards), who = (x: Student[]) => list(x.map((s) => s.name)), skill = (k: string) => names.skills[k];
  // A mistake several students share lately
  for (const g of mistakes(all, skills, today).filter((m) => m.lately >= LOOK.shared).slice(0, 2)) {
    const now = g.who.filter((w) => w.lately);
    out.push({ kind: 'mistake', text: `The same mistake turned up for ${are(now.length)} in the last two weeks: ${names.ideas[g.idea].label.replace(/\s*\(.*?\)/g, '')}.`, more: `${skill(g.skill).name}: ${who(now.map((w) => w.s))}.`, go: { page: 'mistakes', idea: `${g.skill}:${g.idea}` }, weight: 60 + g.lately * 4 });
  }
  // More than half of somebody's time on the practice arena's drums (M5h) [Sean 1/1/2027]: first on the list, because it's the one thing the other numbers hide. Facts aren't problems, so these students only look quiet
  const drums = all.flatMap((s) => { const x = latest(s); return x?.time && fresh(x, today) && drumLook(x.time) ? [{ s, t: x.time }] : []; }).sort((a, b) => b.t[2] / b.t[1] - a.t[2] / a.t[1]);
  if (drums.length) out.push({ kind: 'drums', text: `${drums.length === 1 ? `${drums[0].s.name} spent` : `${drums.length} students spent`} more than half of Verde on the practice arena’s drums in the last two weeks.`, more: `${list(drums.map(({ s, t }) => `${drums.length === 1 ? '' : `${s.name}: `}${t[2]} of ${t[1]} minutes`))}. The drums practice math facts, and no unit problems come up there.`, go: { page: 'facts', at: 'time' }, weight: 95 });
  // Math facts that are tricky for a few students at once (M5a)
  const hard = starred(groupFacts(all)).filter((f) => f.hard.length >= 2);
  if (hard.length) { const kids = [...new Set(hard.slice(0, 4).flatMap((f) => f.hard))]; out.push({ kind: 'fact', text: `${hard.length === 1 ? 'One math fact is' : `${hard.length} math facts are`} worth reviewing: ${list(hard.map((f) => factWords(f.key)))}.`, more: `Tricky for ${who(kids)}.`, go: { page: 'facts' }, weight: 58 + hard[0].hard.length * 3 }); }
  // Story questions: the operation, or the working out?
  const [right, other, slip] = stories(all), missed = other + slip;
  if (missed >= LOOK.stories) {
    const op = other / missed >= 0.5;
    if (op || other / missed <= 0.3) out.push({ kind: 'story', text: op ? `Missed story problems are mostly about the operation: ${other} of ${missed}.` : `Missed story problems are mostly about the working out: ${slip} of ${missed}. The operation is usually right.`, more: `${right} of ${right + missed} story problems were right on the first answer, since the start.`, go: { page: 'mistakes' }, weight: op ? 72 : 48 });
  }
  // A standard going up or down: the two weeks before each student's newest send against the two weeks before that
  for (const c of standards) {
    const ks = skillsIn(names, [c]), pairs = all.flatMap((s) => { const x = latest(s), y = x && fresh(x, today) ? asOf(s, addDays(x.on, -13)) : null; return x && y ? [[tries(x, ks), tries(y, ks)]] : []; });
    const [a, b] = [0, 1].map((i) => pairs.reduce((t, p) => ({ first: t.first + p[i].first, n: t.n + p[i].n }), { first: 0, n: 0 }));
    const d = pct(a.first, a.n) - pct(b.first, b.n);
    if (a.n < LOOK.tries || b.n < LOOK.tries || Math.abs(d) < LOOK.change) continue;
    const climbed = all.reduce((t, s) => t + passedBy(s, ks, today) - passedBy(s, ks, addDays(today, -14)), 0);
    out.push({ kind: d < 0 ? 'down' : 'up', text: `${c}, ${names.standards[c].toLowerCase()}: first tries went ${d < 0 ? 'down' : 'up'} from ${pct(b.first, b.n)}% to ${pct(a.first, a.n)}% in two weeks.`, more: d < 0 && climbed > 0 ? `Students also passed ${climbed} ${climbed === 1 ? 'step' : 'steps'} here in that time, so some of this is harder problems.` : `${a.first} of ${a.n} right, after ${b.first} of ${b.n}.`, go: { page: 'trends', standard: c }, weight: 40 + Math.abs(d) / 2 + (d < 0 && !climbed ? 15 : 0) });
  }
  // On one step for a while, with plenty of tries
  const held = new Map<string, Student[]>();
  for (const s of all) for (const k of stuck(s, skills, today, names)) held.set(k.skill, [...(held.get(k.skill) ?? []), s]);
  const [top] = [...held].sort((a, b) => b[1].length - a[1].length);
  if (top) out.push({ kind: 'stuck', text: `${top[1].length === 1 ? `${top[1][0].name} has` : `${top[1].length} students have`} been on the same step of ${skill(top[0]).name.toLowerCase()} for two weeks or more.`, more: `${top[1].length === 1 ? 'With' : `${who(top[1])}, each with`} ${LOOK.stuckTries} or more tries there.`, go: { page: 'standards', standard: skill(top[0]).standard }, weight: 55 + top[1].length * 5 });
  // Nothing new lately
  const quiet = all.filter((s) => { const x = latest(s); return !x || x.on < addDays(today, -LOOK.stale); });
  if (quiet.length) out.push({ kind: 'quiet', text: `${quiet.length === 1 ? `${quiet[0].name} hasn’t` : `${quiet.length} students haven’t`} sent new numbers in a week.`, more: quiet.length === 1 ? 'The last numbers may be out of date.' : `${who(quiet)}. Their last numbers may be out of date.`, go: { page: 'class' }, weight: 45 + quiet.length * 2 });
  // Who has moved the most: there's always something going well
  const [best] = all.map((s) => ({ s, n: passedBy(s, skills, today) - passedBy(s, skills, addDays(today, -14)) })).sort((a, b) => b.n - a.n);
  const steps = all.reduce((t, s) => t + passedBy(s, skills, today) - passedBy(s, skills, addDays(today, -14)), 0);
  if (best && best.n >= 2) out.push({ kind: 'moving', text: `${best.s.name} passed ${best.n} steps in the last two weeks, the most in the group.`, more: `Together, everyone passed ${steps}.`, go: { page: 'student', student: best.s.id }, weight: 50 });
  const first = out.sort((a, b) => b.weight - a.weight).slice(0, 6), good = (n: Notice) => n.kind === 'moving' || n.kind === 'up', well = out.find(good);
  return well && !first.some(good) ? [...first.slice(0, 5), well] : first; // however much there is to look at, one of them is something going well
}
