/**
 * Verde · how often an advisor brings finished work to check, and what it earns (M3a, insight.ts), on the real rules.
 *
 *   npx tsx tools/game/checks.ts [game days, 84 if not given] [realms, 60]
 *
 * The player is Claude's assumption, not a measured student (tools/game/lines.ts's player, with Harvest Day trades only
 * or daily ones). Compare settings with each other; don't read a number as what a real class will see.
 */
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import type { Problem, SkillId } from '../../src/math/problem';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { eventDef, rollEvent } from '../../src/game/events';
import { claimProblem, foundationProblem, partProblem, recordMove, taxProblem, type At } from '../../src/game/mathmove';
import { castingAsk } from '../../src/game/brew';
import { rustyReport } from '../../src/game/reports';
import { hankOrder, keepOrders, orderAt } from '../../src/game/orders';
import { eventProblem } from '../../src/game/tales';
import { checkFor, insightOf, noteCheck, sharpEnough, type Call } from '../../src/game/insight';
import { OPENINGS } from '../../src/game/opens';
import { newGuide } from '../../src/game/guide';

const DAYS = Number(process.argv[2] ?? 84), REALMS = Number(process.argv[3] ?? 60);
type Judge = (right: boolean, d: ReturnType<typeof rng>) => Call;
const say = (x: boolean): Call => (x ? 'right' : 'wrong');
const JUDGES: [string, Judge][] = [
  ['catches 3 in 4, trusts 3 in 4', (right, d) => say(d.chance(0.75) ? right : !right)],
  ['guesses', (_r, d) => say(d.chance(0.5))],
  ['always “It’s right”', () => 'right'],
  ['always “I see a mistake”', () => 'wrong'],
];

for (const [who, right, market] of [['trades daily, 8 in 10 right', 0.8, 1], ['trades on Harvest Day only, 8 in 10 right', 0.8, 99], ['trades on Harvest Day only, 6 in 10 right', 0.6, 99]] as const) {
  console.log(`\n${who}: ${DAYS} game days, ${REALMS} realms`);
  for (const [name, judge] of JUDGES) {
    if (name !== JUDGES[0][0] && right !== 0.8) continue;
    let checks = 0, wrong = 0, cards = 0, early = 0, late = 0, sharp = 0, insight = 0, firstDay = 0, none = 0;
    const where: Record<string, number> = {}, skills: Record<string, number> = {}, longest: number[] = [];
    for (let k = 0; k < REALMS; k++) {
      const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
      const dice = rng(k * 7919 + 1);
      let r: Realm = { ...foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), wood: 10, stone: 5, gold: Q.int(30).toJSON(), food: Q.int(10).toJSON(), guide: newGuide() }, clock = 1, first = 0, last = OPENINGS.insight.day, gap = 0, mine = 0;
      const solve = (p: Problem) => {
        const now = Date.now;
        Date.now = () => clock++;
        r = recordMove(r, p.skill, dice.chance(right) ? 'first' : dice.chance(0.6) ? 'second' : 'missed').realm;
        Date.now = now;
        if (r.day >= OPENINGS.insight.day) cards++;
      };
      const card = (place: string, at: string, own: { problem: Problem }, make: (x: At) => { problem: Problem } | null) => {
        const s = own.problem.skill as SkillId, x = checkFor(r, at, s, (rung, salt) => make({ rung, salt }));
        if (!x) { solve(own.problem); return; }
        const call = judge(x.claim.right, dice), good = (call === 'right') === x.claim.right;
        cards++; checks++; mine++; where[place] = (where[place] ?? 0) + 1; skills[s] = (skills[s] ?? 0) + 1;
        if (!x.claim.right) wrong++;
        if (r.day <= 42) early++; else late++;
        first ||= r.day; gap = Math.max(gap, r.day - last); last = r.day;
        r = noteCheck(x.realm, s, { call, right: x.claim.right, ...(good && x.claim.right ? {} : { fix: 'first' as const }), ...(good && !x.claim.right ? { named: dice.chance(name === JUDGES[0][0] ? 0.75 : 1 / 3) } : {}) }, x.claim.idea);
      };
      for (let d = 1; d <= DAYS; d++) {
        r = rollEvent({ ...r, day: d, event: null });
        if (d % 7 === 0) solve(taxProblem(r));
        if ([1, 4, 8, 11, 16, 20, 34].includes(d)) card('foundations', `found:${d}`, { problem: foundationProblem(r, d % 5) }, (at) => ({ problem: foundationProblem(r, d % 5, undefined, at) }));
        if ([31, 33, 35, 47, 51, 56, 70, 76, 82].includes(d)) for (const part of (['beams', 'roof'] as const).slice(d % 2, 1 + (d % 2))) card('big builds', `part:${part}:${d}`, partProblem(r, part), (at) => partProblem(r, part, undefined, at));
        if (r.event && !eventDef(r.event.id)!.reading) solve(eventProblem(r).problem);
        if (d >= 10 && (d % 7 === 0 || market === 1)) { r = keepOrders(r); for (const t of ['wood', 'sell-stone', 'food'] as const) if (d % 7 === 0 || dice.chance(0.4)) card('Hank', `trade:${t}`, hankOrder(r, t), (at) => orderAt(r, t, at)); }
        if (d % 12 === 2) card('claims', `claim:${d}`, claimProblem(r, d), (at) => claimProblem(r, d, undefined, at));
        if (d % 3 === 0 && d >= 8) solve(rustyReport(r, r.monsters[(d * 7 + k) % 12]).problem);
        if (d % 8 === 5 && d >= 12) card('casting', `cast:${d % 15}`, castingAsk(r, d % 15), (at) => castingAsk(r, d % 15, undefined, at));
      }
      if (!mine) none++; else firstDay += first;
      if (sharpEnough(r)) sharp++;
      insight += insightOf(r, ruler).total;
      longest.push(Math.max(gap, DAYS - last));
    }
    const f = (n: number, m = REALMS) => (n / m).toFixed(1);
    console.log(`  ${name}: ${f(checks)} checks (${Math.round((100 * wrong) / checks)}% wrong), ${Math.round((100 * checks) / cards)}% of the math from day ${OPENINGS.insight.day} on; first on day ${f(firstDay, REALMS - none)}; realms with none: ${none}; earns ${f(insight)} Insight (${f(insight / 3)} favors); ready for the current step: ${sharp} of ${REALMS}`);
    if (name === JUDGES[0][0]) console.log(`    by day 42: ${f(early)}, after: ${f(late)}; longest wait ${f(longest.reduce((a, b) => a + b, 0))} days; places: ${Object.entries(where).map(([p, n]) => `${p} ${f(n)}`).join(', ')}; skills: ${Object.entries(skills).map(([p, n]) => `${p} ${f(n)}`).join(', ')}`);
  }
}
