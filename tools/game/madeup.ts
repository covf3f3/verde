/**
 * Verde · a made-up student's play, for looking at the teacher view (see_teacher.ts) and for the demo realm (demo_realm.ts).
 * Every count comes from a random number maker, never from a student.
 */
import type { RulerChoice } from '../../src/game/data';
import { evaluate, generate, packsBy, type SkillId } from '../../src/math';
import { CLAIM_SKILLS } from '../../src/math/claims';
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import type { Realm } from '../../src/game/realm';
import { noteMiss, noteWin, openSkills, recordMove, rungFor } from '../../src/game/mathmove';
import { countAsk, countEvent, countFirstAnswer, countPutOff, countStory, countUnfaced } from '../../src/game/eventcount';
import { rollEvent } from '../../src/game/events';
import { eventProblem, eventSkills } from '../../src/game/tales';
import { pinLine, pinMiss, settlePins } from '../../src/game/pins';
import { checkFor, noteCheck } from '../../src/game/insight';
import { KINDS, KIND_IDS, OPS, baseStep, goldPlan, packCarts, planRung, recordPlan } from '../../src/game/plans';
import { factCard, markSteps, newFacts, recordFact, type FactCard, type FactLog } from '../../src/game/facts';
import { settleTempo } from '../../src/game/beat';

/** Made-up play: `days` days, three problems a day, with some of the known wrong answers and some that fit nothing. */
export function play(r: Realm, days: number, seed: number, ruler: RulerChoice, later: (hours: number) => void): Realm {
  const d = rng(seed), strong: SkillId[] = ['read', 'addsub', 'fadd', 'cmp'];
  for (let k = 0; k < days; k++) {
    later(17);
    const open = openSkills(packsBy());
    r = { ...r, day: r.day + 1 };
    const c = d.pick(CLAIM_SKILLS), w = checkFor(r, `claim:${k}`, c, (rung, salt) => ({ problem: generate(c, rung, k * 977 + salt) })); // an advisor's work, called right 3 times in 4
    if (w) { const good = d.chance(0.75), call = (w.claim.right === good ? 'right' : 'wrong') as 'right' | 'wrong'; r = noteCheck(w.realm, c, { call, right: w.claim.right, ...(good && w.claim.right ? {} : { fix: d.pick(['first', 'first', 'second', 'missed'] as const) }), ...(good && !w.claim.right ? { named: d.chance(0.7) } : {}) }, w.claim.idea); }
    for (let i = 0; i < 3; i++) {
      const s = d.pick(open), p = generate(s, rungFor(r, s), d.int(1, 1e6)), miss = () => {
        const known = d.chance(0.7), t = known && p.traps?.length ? p.traps[d.int(0, Math.min(1, p.traps.length - 1))] : null;
        const said = p.entry === 'choice' ? null : t ? (p.entry === 'fraction' ? Q.fromJSON(t.value).toMixed() : Q.fromJSON(t.value).toDecimal()) : p.entry === 'fraction' ? `${d.int(1, 9)}/${d.int(10, 19)}` : `${d.int(1, 90)}.${d.int(1, 9)}`;
        const c = p.choices.find((x) => !x.correct)!, f = said ? evaluate(p, { text: said }) : evaluate(p, { choice: p.choices.indexOf(c) });
        if (!f.correct) r = noteMiss(r, p, said ?? c.label, f.misconception);
        return f.misconception;
      };
      const line = pinLine(p); // pins that start loose and get closer
      if (line) r = settlePins(r, ruler, line, line.targets.map((_, t) => { const spot = Array.from({ length: 101 }, (_x, a) => a).reduce((a, b) => (pinMiss(line, t, b).lt(pinMiss(line, t, a)) ? b : a)); return Math.max(0, Math.min(100, spot + d.int(-1, 1) * d.int(0, Math.max(6, 30 - k)))); })).realm;
      const roll = strong.includes(s) ? d.int(1, 6) : d.int(1, 10);
      if (s === 'fword' || s === 'udiv') { r = countStory(r, d.pick(s === 'fword' ? ['mul', 'mul', 'add', 'sub'] : ['div', 'div', 'match', 'mul']), roll <= 6 ? 'right' : d.chance(0.5) ? 'operation' : 'wrong', false); if (roll > 6) for (const q of ['of', 'total', 'equal'] as const) r = countAsk(r, q, d.chance(0.65)); }
      if (roll <= 6) r = recordMove(r, s, 'first', undefined, packsBy()).realm;
      else { const idea = miss(); if (roll <= 8) r = recordMove(r, s, 'second', idea, packsBy()).realm; else { const won = d.pick(['right', 'right', 'missed', 'skipped'] as const); miss(); r = noteWin(recordMove(r, s, 'missed', idea, packsBy(), won).realm, s, won); } }
    }
  }
  return r;
}

/** Made-up events: the game's own schedule, faced or put off, with made-up answers. */
export function meet(r: Realm, days: number, seed: number): Realm {
  const d = rng(seed);
  for (let k = 0; k < days; k++) {
    r = rollEvent({ ...r, day: r.day + 1, event: null });
    if (!r.event || !eventSkills(r.event.id).length) continue;
    const id = r.event.id, { skill, problem, words } = eventProblem(r), roll = d.int(1, 10);
    if (d.chance(0.15)) r = countPutOff(r);
    if (d.chance(0.05)) { r = countUnfaced(r, id); continue; }
    if (words(problem)?.ask) r = countFirstAnswer(r, roll <= 6 ? 'right' : d.chance(0.5) ? 'operation' : 'wrong');
    const how = roll <= 6 ? 'first' : roll <= 8 ? 'second' : 'missed', won = how === 'missed' ? d.pick(['right', 'missed', 'skipped'] as const) : undefined;
    r = countEvent(recordMove(r, skill, how, undefined, undefined, won).realm, id, skill, how, won);
    if (won) r = noteWin(r, skill, won);
  }
  return { ...r, event: null };
}

/** Facts in rhythm (M5): easy ones come back, and the 7s and 8s take longer. */
export const drummed = (plays: number, day: number): FactLog => drumOn(newFacts(), plays, day, 41, (c) => (c.a > 5 && c.b > 5 ? 0.42 : 0.09));
/** More plays for a made-up student. `miss`: how often this one misses a fact with the answer hidden. `from`: how many plays there were before. */
export function drumOn(l: FactLog, plays: number, day: number, seed: number, miss: (c: FactCard) => number, from = 0): FactLog {
  const d = rng(seed);
  for (let k = from; k < from + plays; k++) {
    const c = factCard(l, k * 31 + 5 + (seed === 41 ? 0 : seed * 7)), wrong = d.chance(c.mode === 'recall' ? miss(c) : 0.09), out = d.chance(0.04) ? 'pass' : wrong ? 'flub' : d.chance(0.66) ? 'on' : 'off';
    l = markSteps(settleTempo(recordFact(l, c, out, { at: d.chance(0.8) ? 2 : 0, own: k < 14, day: day + (k >> 2) }), { out, offs: [40, 60, 30] }), Date.UTC(2027, 0, 11 + (k >> 3), 15));
  }
  return l;
}
/** Story plans (M4d): some kinds told apart well, and “part of” taken for sharing. */
export function planned(r: Realm): Realm {
  const d = rng(77);
  for (let k = 0; k < 70; k++) { const kind = d.pick(KIND_IDS.filter((x) => baseStep({ kind: x }) <= planRung(r, packsBy()))), op = KINDS[kind].op, ok = d.chance(kind === 'part' ? 0.5 : 0.78), rung = planRung(r, packsBy()), slip = d.chance(0.2); r = recordPlan(r, { kind, step: rung, moves: true }, { first: ok ? op : kind === 'part' ? '÷' : d.pick(OPS.filter((o) => o !== op)), pickMisses: ok ? 0 : 1, spotMisses: slip ? 1 : 0 }, packsBy()).realm; if (ok && !slip && d.chance(0.6)) r = goldPlan(r).realm; if (k % 9 === 0) r = packCarts(r, 2, d.pick([0, 0, 1, 2]), packsBy()).realm; }
  return r;
}
