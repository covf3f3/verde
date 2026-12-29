/**
 * Verde · does the dashboard's look-ahead hold? (M4a) Made-up students play the real rules from January 5 to February 26. On a day
 * partway, the dashboard says where each one's pace leads. Then this counts how often they ended up inside the range.
 *
 *   npx tsx tools/launcher/outlook_check.ts [students, 60]
 *
 * About 8 in 10 should land inside, for students who get a little better each week and for ones who find new steps much harder.
 * The students are Claude's inventions: this checks the arithmetic, not whether real 5th graders behave like them.
 */
import { dashNames } from './dash_names';
import { winter, type MadeUp } from './made_up_class';
import { book } from './fake_google';
import { rng } from '../../src/math/rng';
import { ahead, chance, forward, verdict } from '../../launcher/class-book/dash/outlook';
import { passed, skillsIn, standardsOf, type Send, type Student } from '../../launcher/class-book/dash/model';

export const KINDS: Record<string, Partial<MadeUp>> = {
  'steady': { harder: 0.05, better: 0 }, 'getting better': { harder: 0.05, better: 0.02 }, 'steps get much harder': { harder: 0.11, better: 0 }, 'steps no harder': { harder: 0, better: 0 },
};
export interface Held { n: number; inside: number; under: number; over: number; off: number; width: number; said: Record<'likely' | 'either' | 'not', [number, number]> }
export function check(kind: Partial<MadeUp>, students: number, on = '2027-01-29', end = '2027-02-26', level: 'skill' | 'standard' | 'unit' = 'standard'): Held & { sure: [number, number][] } {
  const names = dashNames(on), read = book().verdeRead_ as (t: string) => Send, out: Held & { sure: [number, number][] } = { n: 0, inside: 0, under: 0, over: 0, off: 0, width: 0, said: { likely: [0, 0], either: [0, 0], not: [0, 0] }, sure: Array.from({ length: 5 }, () => [0, 0]) };
  for (let i = 0; i < students; i++) {
    const d = rng(i * 7919 + 3), m: MadeUp = { seed: i * 101 + 9, known: 0.55 + 0.4 * d.next(), fresh: 0.4 + 0.45 * d.next(), harder: 0.05, better: 0, days: d.pick([[2, 4], [1, 3, 5], [2, 3, 4]]), perDay: d.int(6, 16), ...kind };
    const sends = winter(m, '2027-01-05', end).sends.map((x) => read(x.text)), then: Student = { id: `s${i}`, name: `s${i}`, group: '', sends: sends.filter((x) => x.on <= on) }, last = sends.at(-1)!;
    const f = forward(then, names, end);
    for (const ks of level === 'skill' ? names.order.map((k) => [k]) : level === 'unit' ? [names.order.filter((k) => names.skills[k].unit === 3)] : standardsOf(names).map((c) => skillsIn(names, [c]))) {
      const o = ahead(then, names, ks, f, on), got = ks.reduce((t, k) => t + passed(last, k), 0);
      if (o.say !== 'ok') continue;
      out.n++; out.width += o.high - o.low; out.off += got - o.mid;
      if (got < o.low) out.under++; else if (got > o.high) out.over++; else out.inside++;
      for (let g = o.now + 1; g <= o.steps; g++) { const c = chance(o, g), b = out.sure[Math.min(4, Math.floor(c * 5))]; b[1]++; if (got >= g) b[0]++; const w = out.said[verdict(o, g) as 'likely']; w[1]++; if (got >= g) w[0]++; }
    }
  }
  return out;
}
if (process.argv[1]?.endsWith('outlook_check.ts')) {
  const n = Number(process.argv[2] ?? 60), p = (a: number, b: number) => `${Math.round((100 * a) / Math.max(1, b))}%`;
  for (const level of ['standard', 'unit'] as const) for (const [on, end] of [['2027-01-19', '2027-02-26'], ['2027-01-29', '2027-02-26'], ['2027-02-12', '2027-02-26']] as const) for (const [name, kind] of Object.entries(KINDS)) {
    const x = check(kind, n, on, end, level);
    console.log(`${level}, ${on} to ${end}, ${name}: ${x.n} looks, inside ${p(x.inside, x.n)}, ended under ${p(x.under, x.n)}, over ${p(x.over, x.n)}, ${(x.width / x.n).toFixed(1)} steps wide, off by ${(x.off / x.n).toFixed(2)}. Goals reached: ${Object.entries(x.said).map(([k, [a, b]]) => `${k} ${p(a, b)}`).join(', ')}. When it said 0–20–40–60–80–100%: ${x.sure.map(([a, b]) => p(a, b)).join(', ')}`);
  }
}
