/**
 * Verde · Rusty's reports (M2l) [Sean 12/21, 11:35 PM: "get started with… recommendation #1"].
 *
 * Scouting used to ask the same thing every time: compare two strengths. In about 19 of 20 calls the
 * whole numbers settled it, so it hardly practiced decimals. Now the report itself comes in different
 * shapes, and the student works out the monsters' strength before making the call:
 *
 *   - in words or in pieces: "fourteen and eight tenths", 10 + 4 + 0.8  (KY.5.NBT.3a, written as a number)
 *   - in parts: two groups to add, or shadows to take away               (KY.5.NBT.7)
 *   - measured finely: round it for the war map                          (KY.5.NBT.4)
 *   - a close fight, where the whole numbers match: compare the decimals (KY.5.NBT.3b, battle.ts scout)
 *
 * The least recently practiced skill comes up, at the student's own rung, and keeps for that stack all
 * day. Rusty's number lands near the monsters' real strength, as before. Solving the report means the
 * army's first hit lands × 1.5 if the student attacks (fight.ts). Math never locks anyone out: after
 * two misses the report is worked out, and the student still makes the call.
 */
import { Q } from '../math/rational';
import { rng, type Rng } from '../math/rng';
import { addSubWith, roundWith, writeWith } from '../math/generators';
import { DEFAULT_PACKS } from '../math/skills';
import type { Problem } from '../math/problem';
import { UNITS, armyStrength, monsterStrength, type Monster } from './army';
import { fightingArmy } from './magic';
import { scout, type Scouting } from './battle';
import { leastPracticed, openSkills, rungFor } from './mathmove';
import type { Realm } from './realm';

export type ReportSkill = 'cmp' | 'read' | 'addsub' | 'round';
/** Every report but the comparison: the student works out the strength, then makes the call. */
const WORKED: ReportSkill[] = ['read', 'addsub', 'round'];

export interface Report extends Scouting {
  skill: ReportSkill;
  line: string; // what Rusty says
  story: string; // the report itself, on the card
  how: string; // where the number comes from, on the call screen: "4.6 + 5.0 = 9.6"
}

const ONE = Q.int(1);

/** A decimal with exactly k places, up to `spread` away from s. */
function nearTo(s: Q, k: number, spread: Q, r: Rng): Q {
  const unit = Q.of(1, 10 ** k), steps = spread.div(unit).floor();
  return truncated(s, k).add(unit.mul(Q.int(r.int(-steps, steps))));
}
const truncated = (q: Q, k: number): Q => Q.of(q.mul(Q.int(10 ** k)).floor(), 10 ** k);

/** Two decimals that make a total: a + b, or a − b, in the shape of an adding step. `biggest`: the most wholes in b. Null if none turned up. */
export function splitFor(total: Q, rung: number, r: Rng, seed: number, biggest = 9): Problem | null {
  for (let i = 0; i < 40; i++) {
    const op = rung === 5 || !r.chance(0.5) ? 'sub' : 'add';
    const most = op === 'add' ? Math.min(biggest, total.floor()) : biggest;
    let a: Q, b: Q;
    if (rung === 5) {
      a = Q.int(total.floor() + 1 + r.int(biggest < 9 ? 0 : 1, Math.min(6, biggest)));
      b = a.sub(total);
    } else {
      const k = rung <= 2 ? 1 : rung === 3 ? 2 : r.pick([1, 2]);
      b = Q.int(r.int(0, most)).add(Q.of(r.int(1, 10 ** k - 1), 10 ** k));
      a = op === 'add' ? total.sub(b) : total.add(b);
    }
    if (!a.gt(Q.int(0)) || !b.gt(Q.of(1, 5))) continue;
    const p = addSubWith(plainText(a), plainText(b), op, rung, seed + i);
    if (p) return p;
  }
  return null;
}
export const plainText = (q: Q): string => q.toDecimal().replace(/,/g, '');

/** A problem whose answer is a strength near the monsters', at the student's step. */
function workedProblem(skill: ReportSkill, rung: number, s: Q, army: Q, r: Rng, seed: number): Problem | null {
  for (let i = 0; i < 160; i++) {
    const spread = i < 60 ? Q.of(1, 2) : ONE; // close to their real strength, and a little wider if the step needs it
    if (skill === 'read') {
      const k = [1, 2, 2, 3][rung - 1];
      // Step 2 is about the zero that holds a place, so more than half the time the number has one: 15.04
      const t = rung === 2 && r.chance(0.6) ? Q.int(s.floor() + r.int(0, 1)).add(Q.of(r.int(1, 9), 100)) : nearTo(s, k, spread, r);
      if (!t.gt(Q.of(1, 5)) || t.sub(s).gt(ONE) || s.sub(t).gt(ONE)) continue;
      const p = writeWith(plainText(t), rung, seed + i);
      if (p) return p;
    } else if (skill === 'addsub') {
      const t = nearTo(s, rung <= 2 ? 1 : 2, spread, r);
      if (!t.gt(ONE)) continue;
      const p = splitFor(t, rung, r, seed + i * 41);
      if (p) return p;
    } else {
      const p10 = rung === 4 ? r.pick([1, 2]) : rung - 1, v = nearTo(s, p10 + (r.chance(0.7) || p10 === 2 ? 1 : 2), rung === 4 ? ONE : spread, r);
      const gap = v.gt(army) ? v.sub(army) : army.sub(v);
      if (!v.gt(ONE) || !gap.gt(ONE)) continue; // a rounded number shouldn't be what decides a close fight
      const p = roundWith(plainText(v), p10, rung, seed + i);
      if (p) return p;
    }
  }
  return null;
}

const READ = 'strength today, in Rusty’s report';
/** The place a rounding problem rounds to, in words. */
const ROUND_TO = ['whole number', 'tenth', 'hundredth'];

/** Rusty's report on a stack. */
export function rustyReport(realm: Realm, m: Monster, packs: string[] = DEFAULT_PACKS, ours?: Q, theirs?: { total: Q; name: string }): Report { // `ours`: a town's defenders, for raiders at its gate; `theirs`: a neighbor's town with its towers counted (M3e)
  const u = UNITS[m.unit], them = theirs?.name ?? u.plural, who = `the ${them}`, open = openSkills(packs);
  const close = scout(realm, m, rungFor(realm, 'cmp', packs), ours, theirs?.total);
  const pinned = m.asked?.day === realm.day ? (m.asked.skill as ReportSkill) : null;
  const decimalsDecide = close.army.floor() === close.foe.floor();
  const compare = (): Report => ({
    ...close, skill: 'cmp',
    line: 'I crept up close. This one is close, so let’s compare. The greater strength has the better chance.',
    story: `Rusty scouted ${who}: their strength today is ${close.foeText}.`, how: READ,
  });
  if (pinned === 'cmp' || (!pinned && decimalsDecide && open.includes('cmp'))) return compare();
  const order = leastPracticed(realm, WORKED.filter((s) => open.includes(s)), m.id * 0x51 + 0x5c0) as ReportSkill[];
  const seed = (realm.seed ^ Math.imul(m.id, 0x2f1b) ^ Math.imul(realm.day, 0x3b9d) ^ (m.count * 0x101)) >>> 0;
  for (const skill of pinned ? [pinned, ...order.filter((s) => s !== pinned)] : order) {
    const rung = rungFor(realm, skill, packs), r = rng((seed ^ skill.charCodeAt(0)) || 1);
    const p = workedProblem(skill, rung, theirs?.total ?? monsterStrength(m), ours ?? armyStrength(fightingArmy(realm)), r, (r.next() * 2 ** 31) >>> 0);
    if (!p) continue;
    const foe = Q.fromJSON(p.answer.value!), foeText = p.answer.display.replace(/,/g, '');
    return { ...close, skill, foe, foeText, form: rung, problem: p, ...words(skill, rung, p, them, m.kind === 'lair' || m.kind === 'guard') };
  }
  return compare();
}

/** Rusty's words for each kind of report, using the problem's own numbers. */
function words(skill: ReportSkill, rung: number, p: Problem, plural: string, lair: boolean): { line: string; story: string; how: string } {
  const [a, b] = p.spec.args;
  if (skill === 'read') {
    return rung === 3
      ? { line: 'I counted their strength in pieces, biggest first. Put the pieces together for me.', story: `Rusty’s count of the ${plural}’ strength today is in pieces.`, how: READ }
      : { line: 'Shh! I wrote their strength down in words, so they couldn’t read my numbers.', story: `Rusty’s note has the ${plural}’ strength today, in words.`, how: READ };
  }
  if (skill === 'round') {
    return { line: 'My spyglass measures too finely! The war map needs a simpler number.', story: `Rusty’s spyglass says the ${plural}’ strength is ${a}. The war map has room for the nearest ${ROUND_TO[Number(b)]}.`, how: `${a}, rounded to the nearest ${ROUND_TO[Number(b)]}` };
  }
  const how = `${a} ${p.spec.op === 'add' ? '+' : '−'} ${b} = ${p.answer.display}`;
  return p.spec.op === 'add'
    ? { line: 'They’re in two groups, so I counted each one. Add them up for me.', story: `Rusty counted ${a} strength ${lair ? 'out front' : 'by the road'} and ${b} strength ${lair ? 'around the back' : 'behind the trees'}. How strong are the ${plural} together?`, how }
    : { line: 'I counted too many! Some of what I saw was only shadows.', story: `Rusty first counted ${a} strength. Then he saw that ${b} of it was only shadows. How strong are the ${plural} really?`, how };
}

/** Keep today's kind of report for this stack, so walking away and coming back doesn't change it. */
export function rememberAsked(realm: Realm, id: number, skill: ReportSkill): Realm {
  return { ...realm, monsters: realm.monsters.map((m) => (m.id === id && !(m.asked?.day === realm.day && m.asked.skill === skill) ? { ...m, asked: { day: realm.day, skill } } : m)) };
}

/** What the student already worked out about this stack today, or null: then the call comes with no second problem. */
export function knownToday(realm: Realm, m: Monster): { text: string; foe: Q } | null {
  return m.scouted && m.scouted.day === realm.day ? { text: m.scouted.text, foe: Q.dec(m.scouted.text) } : null;
}
