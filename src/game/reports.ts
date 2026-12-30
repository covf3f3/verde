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
 *   - as a part of the army's strength, or so many monsters times the strength of one (KY.5.NF.6, once Lesson 22 opens)
 *   - as a number of times the army's own strength, for three bands at once: sort them, without multiplying (KY.5.NF.5, once Lesson 21 opens)
 *   - a close fight, where the whole numbers match: compare the decimals (KY.5.NBT.3b, battle.ts scout)
 *
 * The least recently practiced skill comes up, at the student's own rung, and keeps for that stack all
 * day. Rusty's number lands near the monsters' real strength, as before. Solving the report means the
 * army's first hit lands × 1.5 if the student attacks (fight.ts). Math never locks anyone out: after
 * two misses the report is worked out, and the student still makes the call.
 */
import { Q } from '../math/rational';
import { rng, type Rng } from '../math/rng';
import { addSubWith, fwordWith, nineKind, nineNumber, roundWith, scaleWith, writeWith } from '../math/generators';
import { DEFAULT_PACKS } from '../math/skills';
import type { Problem } from '../math/problem';
import { UNITS, armyStrength, foeName, isMixed, monsterStrength, type Monster } from './army';
import { distance } from './island';
import { fightingArmy } from './magic';
import { scout, type Scouting } from './battle';
import { leastPracticed, openSkills, rungFor } from './mathmove';
import type { Realm } from './realm';
import { wordsFrom, type Tale, type Words } from './tales';

export type ReportSkill = 'cmp' | 'read' | 'addsub' | 'round' | 'scale' | 'fword';
/** Every report but the comparison: the student works out the strength, then makes the call. */
const WORKED: ReportSkill[] = ['read', 'addsub', 'round', 'scale', 'fword'];

export interface Report extends Scouting {
  skill: ReportSkill;
  line: string; // what Rusty says
  story: string; // the report itself, on the card
  how: string; // where the number comes from, on the call screen: "4.6 + 5.0 = 9.6"
  names?: string[]; // three bands to size up at once: who's on each card
  words?: (q: Problem) => Words | null; // a fraction story: the report asks the question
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
  const nines = nineKind(r); // which of step 4's five kinds this one is (M4f)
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
      const p10 = rung === 4 ? (nines === 'next' ? 2 : r.pick([1, 2])) : rung - 1;
      const v = rung === 4 ? Q.dec(nineNumber(r, String(Math.max(1, s.floor() - r.int(0, 1))), p10, nines)) : nearTo(s, p10 + (r.chance(0.7) || p10 === 2 ? 1 : 2), spread, r);
      if (rung === 4 && (v.gt(s.add(ONE)) || v.lt(s.sub(ONE)))) continue;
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
  const them = theirs?.name ?? foeName(m), who = `the ${them}`, open = openSkills(packs);
  const close = scout(realm, m, rungFor(realm, 'cmp', packs), ours, theirs?.total);
  const pinned = m.asked?.day === realm.day ? (m.asked.skill as ReportSkill) : null;
  const decimalsDecide = close.army.floor() === close.foe.floor();
  const compare = (): Report => ({
    ...close, skill: 'cmp',
    line: 'I crept up close. This one is close, so let’s compare. The greater strength has the better chance.',
    story: `Rusty scouted ${who}: their strength today is ${close.foeText}.`, how: READ,
  });
  if (pinned === 'cmp' || (!pinned && decimalsDecide && open.includes('cmp'))) return compare();
  const seed = (realm.seed ^ Math.imul(m.id, 0x2f1b) ^ Math.imul(realm.day, 0x3b9d) ^ (m.count * 0x101)) >>> 0;
  const list = leastPracticed(realm, WORKED.filter((s) => open.includes(s)), m.id * 0x51 + 0x5c0) as ReportSkill[];
  // Scaling comes up in so many places that it's never the one practiced longest ago, and this is where its answer decides something: a third of the time it comes first (M3h).
  const order = list.includes('scale') && seed % 3 === 0 ? ['scale' as const, ...list.filter((s) => s !== 'scale')] : list;
  for (const skill of pinned ? [pinned, ...order.filter((s) => s !== pinned)] : order) {
    const rung = rungFor(realm, skill, packs), r = rng((seed ^ skill.charCodeAt(0)) || 1);
    if (skill === 'scale') { const x = sizedUp(realm, m, rung, theirs?.total ?? monsterStrength(m), ours ?? armyStrength(fightingArmy(realm)), theirs ? 'This town' : `The ${them} here`, m.raid ? 'Our defenders’' : 'Our army’s', r, seed); if (x) return { ...close, form: rung, ...x }; continue; }
    if (skill === 'fword') { const x = partStrong(m, rung, theirs?.total ?? monsterStrength(m), ours ?? armyStrength(fightingArmy(realm)), them, m.raid ? 'our defenders’ strength' : 'our strength', !!theirs, seed); if (x) return { ...close, form: rung, ...x }; continue; }
    const p = workedProblem(skill, rung, theirs?.total ?? monsterStrength(m), ours ?? armyStrength(fightingArmy(realm)), r, (r.next() * 2 ** 31) >>> 0);
    if (!p) continue;
    const foe = Q.fromJSON(p.answer.value!), foeText = p.answer.display.replace(/,/g, '');
    return { ...close, skill, foe, foeText, form: rung, problem: p, ...words(skill, rung, p, them, m.kind === 'lair' || m.kind === 'guard' || m.kind === 'keeper') };
  }
  return compare();
}

/** A strength as a number of times the army's, within half a point of the real one: 7.5 is 5/6 of 9. The bottom number stays 12 or less, and the strength ends in tenths. */
function timesOurs(s: Q, army: Q, rung: number): { front: string; foe: Q } | null {
  let best: { front: string; foe: Q; gap: Q } | null = null;
  for (let d = 2; d <= 12; d++) for (let t = 1; t < d * 2; t++) {
    const f = Q.of(t, d);
    if (f.d !== d && t !== d) continue; // lowest terms, or a name for 1
    const foe = army.mul(f), gap = foe.gt(s) ? foe.sub(s) : s.sub(foe);
    if (10 % foe.d || gap.gt(Q.of(1, 2)) || (best && !gap.lt(best.gap))) continue;
    const ends = 100 % f.d === 0, front = rung === 2 ? `${t}/${d}` : t === d ? '1.0' : ends ? f.toDecimal(1) : f.toMixed();
    best = { front, foe, gap };
  }
  return best;
}

/** This band and the two nearest others of different kinds, each as a number of times the army's strength (M3h). */
function sizedUp(realm: Realm, m: Monster, rung: number, s: Q, army: Q, them: string, us: string, r: Rng, seed: number): Pick<Report, 'skill' | 'foe' | 'foeText' | 'problem' | 'line' | 'story' | 'how' | 'names'> | null {
  if ((rung !== 2 && rung !== 4) || army.lt(Q.int(4)) || (rung === 2 && army.d !== 1)) return null; // the other steps' numbers don't fit an army's strength
  const mine = timesOurs(s, army, rung), base = rung === 2 ? String(army.n) : army.toDecimal(1);
  if (!mine) return null;
  const all = [{ name: them, front: mine.front }], kinds = new Set([m.unit]);
  for (const o of [...realm.monsters].filter((x) => x.id !== m.id).sort((a, b) => distance(a, m) - distance(b, m) || a.id - b.id)) {
    const x = kinds.has(o.unit) ? null : timesOurs(monsterStrength(o), army, rung);
    if (!x || all.some((y) => y.front === x.front)) continue;
    kinds.add(o.unit);
    all.push({ name: UNITS[o.unit].plural, front: x.front });
    if (all.length === 3) break;
  }
  if (all.length < 3) return null;
  const cards = r.shuffle([...all]), problem = scaleWith(base, cards.map((c) => c.front), rung, seed);
  if (!problem) return null;
  return {
    skill: 'scale', problem, names: cards.map((c) => c.name), foe: mine.foe, foeText: mine.foe.toDecimal(1),
    line: 'I sized them up against us, and two more bands down the road. Who’s stronger than we are?',
    story: `${us} strength is ${base}. Rusty wrote down how many times as strong each band is.`,
    how: `${mine.front} × ${base} = ${mine.foe.toDecimal(1)}`,
  };
}

/**
 * A strength told as a fraction story (KY.5.NF.6, M3k), because most of Rusty's reports asked only Unit 2's math: a part of the
 * army's own strength (steps 1 and 4), or so many monsters, each this strong (step 3). The other steps' numbers don't come out in
 * tenths, so another report takes their turn.
 */
function partStrong(m: Monster, rung: number, s: Q, army: Q, them: string, us: string, town: boolean, seed: number): Pick<Report, 'skill' | 'foe' | 'foeText' | 'problem' | 'line' | 'story' | 'how' | 'words'> | null {
  const tell = (a: string, b: string, line: string, tales: [Tale, Tale]) => {
    const problem = fwordWith(a, b, rung, seed);
    if (!problem) return null;
    const foe = Q.fromJSON(problem.answer.value!), ans = problem.answer.display, tenths = foe.toDecimal(1);
    return { skill: 'fword' as const, problem, foe, foeText: tenths, line, story: '', how: `${a} × ${b} = ${ans}${ans.includes('/') ? ` = ${tenths}` : ''}`, words: (q: Problem) => wordsFrom([tales[q.id === problem.id ? 0 : 1]], q) };
  };
  if (rung === 3) {
    const each = Q.dec(UNITS[m.unit].strength);
    if (town || isMixed(m) || each.isInt() || each.lt(ONE) || m.count < 2 || m.count > 6) return null;
    const about = (text: string): Tale => ({ on: 'each', kind: 'groups', unit: '', text });
    return tell(String(m.count), each.toMixed(), 'I counted them twice, and I know how strong just one of them is.', [about(`There are {a} ${them}, and each one’s strength is {b}. How strong are they together?`), about('Another band has {a} monsters, and each one’s strength is {b}. How strong are they together?')]);
  }
  if ((rung !== 1 && rung !== 4) || (rung === 1) !== army.isInt() || army.lt(Q.int(4))) return null;
  let best: { a: string; gap: Q } | null = null;
  for (let d = 2; d <= (rung === 1 ? 10 : 5); d++) for (let t = rung === 1 ? 2 : 1; t < d; t++) {
    const f = Q.of(t, d), foe = army.mul(f), gap = foe.gt(s) ? foe.sub(s) : s.sub(foe);
    if (f.d !== d || (rung === 1 ? foe.d !== 1 || army.n % d : 10 % foe.d) || gap.gt(Q.of(1, 2)) || (best && !gap.lt(best.gap))) continue;
    best = { a: `${t}/${d}`, gap };
  }
  if (!best) return null;
  const part = (text: string): Tale => ({ on: 'of', kind: 'of', unit: '', about: { whole: us, unit: 'point of strength' }, text });
  return tell(best.a, army.toMixed(), 'They’re not as strong as we are, and I know just what part of our strength they have.', [
    part(`${us[0].toUpperCase() + us.slice(1)} is {b}. ${town ? `The strength of ${them}` : `The strength of the ${them}`} is {a} of it. How strong are they?`), part('Another army’s strength is {b}. A band of monsters has {a} of it. How strong is the band?')]);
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
