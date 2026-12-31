/**
 * Verde · what's owed: the Harvest Day taxes, and what BB's festival costs (M4b).
 *
 * Both used to multiply decimals and nothing else (the festival until Lesson 18), every week of a long game. Now the student's
 * own practice picks from several (mathmove.ts, leastPracticed), and the gold stays what it was:
 *
 *   taxes      stalls or acres × gold (KY.5.NBT.7) · two payments to add, or wagons to pay (NBT.7) · the collectors' tally of gold,
 *              silver and copper (NBT.1) · silver into gold, and back (NBT.2) · a sign to round for (NBT.4)
 *   festival   trays × gold (NBT.7) · cakes and lanterns to add up, or money off (NBT.7) · juice to pour together (NF.1) · and, as
 *              their lessons begin, pies to share, recipes to size up and punch to measure out (NF.3, NF.5, NF.6, NF.7)
 *
 * The taxes come to about 0.8 gold a citizen on every step (taxBand), and whatever the problem's numbers can't reach comes in
 * beside it (restOfTaxes), so nobody's realm is richer for the skill or the step they're on.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { generate, nineKind, nineNumber, powerWith, roundWith } from '../math/generators';
import type { Problem, SkillId } from '../math/problem';
import { DEFAULT_PACKS } from '../math/skills';
import { FEST_EACH, FEST_HIGH, FEST_LOW } from './mood';
import { realmCitizens, type Realm } from './realm';
import { askedToday, daySeed, festivalPrice, festivalStory, leastPracticed, openSkills, rungFor, taxBand, taxProblem, taxStory } from './mathmove';
import { plainText, splitFor } from './reports';
import { storyProblem, type EventProblem, type Tales } from './tales';

/** `gold`: what the taxes or the festival come to. */
export interface Due { skill: SkillId; problem: Problem; gold: Q; story: string; words?: EventProblem['words']; twin?: EventProblem['twin'] }

/** The most gold a sum to add, round or trade for silver is about: past this, the numbers would be too big for the early steps. */
const MOST = 18;
export const TAX_SKILLS: SkillId[] = ['mulw', 'addsub', 'pv', 'p10', 'round'];

/** An amount of gold in the band, or near the top of what a problem should ask when the realm is bigger than that. */
function amount(lo: Q, hi: Q, places: 1 | 2, r: ReturnType<typeof rng>): Q {
  const ten = 10 ** places, top = Q.int(MOST), a = lo.gt(Q.int(MOST - 4)) ? Q.int(MOST - 4) : lo, b = hi.gt(top) ? top : hi;
  const from = Math.max(1, -a.mul(Q.int(-ten)).floor()), to = Math.max(from, b.mul(Q.int(ten)).floor());
  return Q.of(r.int(from, to), ten);
}
/** 12.34 as coins: "1 platinum, 2 gold, 3 silver and 4 copper coins". */
function coins(x: string): string {
  const [w, f = ''] = x.split('.'), parts = [[w.slice(0, -1), 'platinum'], [w.slice(-1), 'gold'], [f[0], 'silver'], [f[1], 'copper']].filter(([n]) => n && n !== '0').map(([n, c]) => `${n} ${c}`);
  return `${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]} coins`;
}

function taxDue(realm: Realm, skill: SkillId, packs: string[]): Due | null {
  if (skill === 'mulw') { const problem = taxProblem(realm, packs); return { skill, problem, gold: Q.fromJSON(problem.answer.value!), story: taxStory(problem) }; }
  const rung = rungFor(realm, skill, packs), [lo, hi] = taxBand(realm), base = daySeed(realm, 0x7a5 + skill.length * 0x31 + skill.charCodeAt(0)), r = rng(base || 1);
  if (skill === 'pv') { // the collectors' tally, in the band if the step has such a number, or the nearest one under it
    if (rung < 2) return null;
    let best: { p: Problem; v: Q } | null = null;
    for (let i = 0; i < 260; i++) {
      const p = generate('pv', rung, base + i * 613), x = p.spec.args[0], v = Q.dec(x);
      if ((x.split('.')[1] ?? '').length > 2 || !x.includes('.') || v.gt(hi) || (best && !v.gt(best.v))) continue;
      best = { p, v };
      if (!v.lt(lo)) break;
    }
    return best && { skill, problem: best.p, gold: best.v, story: `The collectors’ tally says ${plainText(best.v)} gold: ${coins(best.p.spec.args[0])}.` };
  }
  for (let i = 0; i < 80; i++) {
    if (skill === 'addsub') {
      const gold = amount(lo, hi, rung <= 2 ? 1 : 2, r), p = splitFor(gold, rung, r, base + i * 53, 4); // (the wagons never take more than 4)
      if (!p) continue;
      const [a, b] = p.spec.args;
      return { skill, problem: p, gold, story: p.spec.op === 'add' ? `The farms pay ${a} gold in taxes, and the market stalls pay ${b} gold. How much gold is that in all?` : `The collectors bring back ${a} gold, but ${b} gold of it pays for their wagons. How much gold is left for the realm?` };
    }
    if (skill === 'round') {
      if (rung === 3) return null; // the coins stop at copper, and this step needs thousandths
      let gold = amount(lo, hi, 2, r);
      if (rung === 4) { const k = nineKind(r); gold = Q.dec(nineNumber(r, String(r.int(Math.max(1, lo.floor()), Math.max(1, hi.floor()))), 1, k === 'next' ? r.pick(['whole', 'stays', 'beside'] as const) : k === 'apart' ? 'stays' : k)); if (gold.lt(lo)) continue; } // (two decimals: the coins stop at copper)
      if (rung === 1 && r.chance(0.4)) gold = Q.int(gold.floor()).add(Q.of(r.int(45, 49), 100)); // where rounding twice goes wrong
      if (gold.gt(hi)) continue;
      const p = roundWith(plainText(gold), rung === 1 ? 0 : 1, rung, base + i * 53);
      if (p) return { skill, problem: p, gold, story: `The collectors bring in ${plainText(gold)} gold. The sign on the Town Hall has room for the nearest ${rung === 1 ? 'whole number' : 'tenth'}.` };
      continue;
    }
    if (rung !== 2 && rung !== 3) return null; // counting by 10s in whole numbers, or with exponents, isn't trading coins
    if (rung === 3 && hi.gt(Q.int(10)) && r.chance(0.6)) { // ten gold to a platinum coin, once there are that many
      const gold = amount(lo.lt(Q.int(10)) ? Q.int(10) : lo, hi, r.pick([1, 2]), r), p = powerWith(plainText(gold), 1, 3, base + i);
      if (p && !gold.gt(hi)) return { skill, problem: p, gold, story: `The taxes come to ${plainText(gold)} gold. Ten gold coins make 1 platinum coin. How much platinum is that?` };
      continue;
    }
    const k = rung === 2 ? r.pick([1, 2]) : 1, gold = amount(lo, hi, k === 1 && rung === 2 ? 1 : 2, r), silver = gold.mul(Q.int(10));
    const p = powerWith(plainText(rung === 2 ? gold : silver), k, rung, base + i);
    if (p) return { skill, problem: p, gold, story: rung === 2 ? `The taxes come to ${plainText(gold)} gold. ${k === 1 ? 'Ten silver' : 'One hundred copper'} coins make 1 gold coin. How many ${k === 1 ? 'silver' : 'copper'} coins is that?` : `The taxes come to ${plainText(silver)} silver. Ten silver coins make 1 gold coin. How much gold is that?` };
  }
  return null;
}

/** This Harvest Day's taxes: the skill practiced longest ago whose step has numbers that fit, and the same all day once it's been seen. */
export function taxAsks(realm: Realm, packs: string[] = DEFAULT_PACKS): Due {
  const open = openSkills(packs), kept = askedToday(realm, 'taxes'), list = leastPracticed(realm, TAX_SKILLS.filter((s) => open.includes(s)), 0x7a5);
  for (const skill of kept ? [kept, ...list] : list) { const x = taxDue(realm, skill, packs); if (x) return x; }
  return taxDue(realm, 'mulw', packs)!;
}

/* ---------------------------------------------------------------- BB's festival */

const FEST_SKILLS: SkillId[] = ['mulw', 'addsub', 'fadd', 'share', 'scale', 'fword', 'udiv'];
/** Two juices for one bowl: the festival's fractions (KY.5.NF.1, NF.2a) before Lesson 18 opens the pies. */
export const PUNCH: Tales = {
  fadd: [
    { on: 'add', kind: 'join', text: 'BB pours {a:gallon} of berry juice and {b:gallon} of apple juice into the punch bowl. How many gallons of punch is that?', unit: 'gallons' },
    { on: 'sub', kind: 'part', text: 'BB mixes {a:gallon} of punch, and the dancers drink {b:gallon} of it. How many gallons are left?', unit: 'gallons' },
  ],
};

/**
 * What BB asks for a festival [Sean 12/22]. When the answer is the price (multiplying, adding or taking away), it lands on 0.2 to
 * 0.3 gold a citizen. When it isn't (pies, recipes and punch), the festival costs 0.25 a citizen, the middle of that.
 */
export function festivalAsks(realm: Realm, packs: string[] = DEFAULT_PACKS): Due {
  const open = openSkills(packs), kept = askedToday(realm, 'festival'), skill = kept && open.includes(kept) ? kept : leastPracticed(realm, FEST_SKILLS.filter((s) => open.includes(s)), 0xfe57)[0] ?? 'mulw', n = Q.int(realmCitizens(realm)), flat = FEST_EACH.mul(n);
  if (skill === 'addsub') {
    const rung = rungFor(realm, skill, packs), base = daySeed(realm, 0xfe59), r = rng(base || 1);
    for (let i = 0; i < 80; i++) {
      const gold = amount(FEST_LOW.mul(n), FEST_HIGH.mul(n), rung <= 2 ? 1 : 2, r), p = splitFor(gold, rung, r, base + i * 53, 4);
      if (!p || gold.gt(FEST_HIGH.mul(n))) continue;
      const [a, b] = p.spec.args;
      return { skill, problem: p, gold, story: p.spec.op === 'add' ? `The honey cakes cost ${a} gold, and the lanterns cost ${b} gold. How much gold is that in all?` : `The cakes and lanterns cost ${a} gold, and the baker takes ${b} gold off for BB. How much gold is left to pay?` };
    }
  }
  if (skill === 'mulw' || skill === 'addsub') { const problem = festivalPrice(realm, packs); return { skill: 'mulw', problem, gold: Q.fromJSON(problem.answer.value!), story: `${festivalStory(problem)} How much gold is that in all?` }; }
  if (skill === 'fadd') return { ...storyProblem(realm, PUNCH, skill, daySeed(realm, 0xfe58), packs), gold: flat, story: '' };
  return { skill, problem: generate(skill, rungFor(realm, skill, packs), daySeed(realm, 0xfe58)), gold: flat, story: '' };
}
