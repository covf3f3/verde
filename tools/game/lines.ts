/**
 * Verde · how often a card opens on the number line (M2u) [Sean 12/22: "In playtesting, the number line only
 * came up with Rusty's scouting"]: every math card in the first game days, on the real rules, by who asks it.
 * Before M2u, a ★ worked example took the line's place, and in the first weeks most comparing, rounding and
 * estimating cards away from Rusty open with one.
 *
 *   npx tsx tools/game/lines.ts [game days, 14 if not given] [realms, 200]
 *
 * The player is Claude's assumption, not a measured student: trades every good each day the market is open,
 * claims a spot every fourth day, scouts every other day, casts every sixth, and is right on the first try
 * as often as given. Compare settings with each other; don't read a number as what a real class will see.
 */
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import { support } from '../../src/math/ladder';
import type { Problem, SkillId } from '../../src/math/problem';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { eventDef, rollEvent } from '../../src/game/events';
import { castingProblem, claimProblem, recordMove, skillState, taxProblem } from '../../src/game/mathmove';
import { rustyReport } from '../../src/game/reports';
import { hankOrder, keepOrders } from '../../src/game/orders';
import { slotsFrom } from '../../src/game/army';
import { eventProblem } from '../../src/game/tales';
import { landLine, pinLine } from '../../src/game/pins';
import { firstJob } from '../../src/game/firstjob';

const DAYS = Number(process.argv[2] ?? 14), REALMS = Number(process.argv[3] ?? 200);
const LINED: SkillId[] = ['cmp', 'round', 'fest'], WORLD = ['jobs', 'Rusty', 'casting']; // where a line lies in the world, and every answer that's worked out gets a guess first (M4c)

for (const [who, right, market] of [['every answer right', 1, 1], ['8 in 10 right', 0.8, 1], ['8 in 10 right, market on Harvest Day only', 0.8, 99]] as const) {
  const n: Record<string, { cards: number; fits: number; star: number; close: number; line: number; bySkill: Record<string, number> }> = {};
  let none = 0, only = 0;
  for (let k = 0; k < REALMS; k++) {
    const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
    const dice = rng(k * 7919 + 1), seen = new Set<string>();
    let r: Realm = { ...foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), wood: 10, stone: 5, gold: Q.int(10).toJSON(), food: Q.int(10).toJSON() };
    let clock = 1;
    const card = (place: string, p: Problem) => {
      const x = (n[place] ??= { cards: 0, fits: 0, star: 0, close: 0, line: 0, bySkill: {} }), star = support(skillState(r, p.skill)) === 'example', line = pinLine(p) ?? (WORLD.includes(place) ? landLine(p) : null);
      x.cards++;
      x.bySkill[p.skill] = (x.bySkill[p.skill] ?? 0) + 1;
      if (LINED.includes(p.skill) || line) { x.fits++; if (!line) x.close++; else { x.line++; if (star) x.star++; seen.add(place); } }
      const now = Date.now;
      Date.now = () => clock++;
      r = recordMove(r, p.skill, dice.chance(right) ? 'first' : dice.chance(0.6) ? 'second' : 'missed').realm;
      Date.now = now;
    };
    for (let d = 1; d <= DAYS; d++) {
      r = rollEvent({ ...r, day: d, event: null, army: slotsFrom({ [k % 2 ? 'drone' : 'squirrel']: 3 + Math.floor(d / 4) }).slots } as Realm);
      if (d % 7 === 0) card('taxes', taxProblem(r));
      if ([1, 4, 8, 11, 16].includes(d)) card('jobs', firstJob(d > 1 ? { ...r, towns: r.towns.map((t) => ({ ...t, built: ['hall', 'farm'] })) } : r, 0, d === 1 ? 'farm' : 'dwelling').problem);
      if (r.event && !eventDef(r.event.id)!.reading) card('events', eventProblem(r).problem);
      if (d % 7 === 0 || d >= market) { r = keepOrders(r); for (const t of ['wood', 'sell-stone', 'food'] as const) card('Hank', hankOrder(r, t).problem); }
      if (d % 4 === 2) card('claims', claimProblem(r, d).problem);
      if (d % 2 === 0) card('Rusty', rustyReport(r, r.monsters[(d * 7 + k) % 12]).problem);
      if (d % 6 === 5) card('casting', castingProblem(r, d % 15).problem);
    }
    if (!seen.size) none++;
    if (seen.size === 1 && seen.has('Rusty')) only++;
  }
  console.log(`\n${who}: ${DAYS} game days, a realm on average (${REALMS} realms). Saw no line at all: ${none}. Saw one only with Rusty: ${only}.`);
  console.log('place'.padEnd(13), 'cards', ' a line fits', ' too close', ' line shown', ' of those, after a ★ example');
  const f = (x: number) => (x / REALMS).toFixed(1);
  for (const [p, x] of Object.entries(n)) console.log(p.padEnd(13), f(x.cards).padStart(5), f(x.fits).padStart(12), f(x.close).padStart(10), f(x.line).padStart(11), f(x.star).padStart(28), ' ', Object.entries(x.bySkill).map(([s, c]) => `${s} ${f(c)}`).join(', '));
}
