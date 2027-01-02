/**
 * Verde · a made-up class (M4a): students who play through the real rules on the real calendar, and send the lines a real game
 * would. For the dashboard's demo and for checking its look-ahead. Nobody here is a student, and every name is a plant.
 */
import { SKILL_UNIT, packsBy, setToday } from '../../src/math/skills';
import { addDays, unitOn } from '../../src/math/calendar';
import { rng, type Rng } from '../../src/math/rng';
import { generate } from '../../src/math/generators';
import type { SkillId } from '../../src/math/problem';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import { leastPracticed, noteMiss, noteWin, openSkills, recordMove, rungFor } from '../../src/game/mathmove';
import { countAsk, countStory } from '../../src/game/eventcount';
import { classNumbers } from '../../src/game/classlink';
import { tick } from '../../src/game/sittings';
import { pinLine, settlePins } from '../../src/game/pins';
import { KINDS, KIND_IDS, OPS, baseStep, planCap, planRung, recordPlan, type KindId } from '../../src/game/plans';
import { newFacts } from '../../src/game/facts';
import { drumOn } from '../game/madeup';
import { ruler } from './fake_google';

export interface MadeUp {
  seed: number;
  known: number; fresh: number; // how often a first try is right, on step 1 of a skill taught before January and of a new one
  harder: number; // how much less often with each step
  better: number; // how much more often with each week
  days: number[]; // the days of the week they play (1 is Monday)
  perDay: number; // problems each time
  from?: string; to?: string; // when they started and stopped
  slips?: string[]; // the mistakes they make most ("skill:idea")
  drums?: number; // math facts played on the drums each day they play (12 by default): a battle, or a drum jam in the arena
  arena?: number; // minutes on the practice arena's drums each day they play (0 to 4 by default, by their seed); the realm's own take 1 to 4 (M5h)
  tough?: string[]; // the facts that are hardest for them ("7x8")
  operation?: number; // how many story misses come from another operation, out of 1
}
export interface Played { sends: { on: string; text: string }[]; realm: Realm }

/** Play from one day to another, sending on `sendOn` days of the week (every day they play, by default). */
export function winter(m: MadeUp, from: string, to: string, sendOn: number[] = m.days): Played {
  const real = Date.now, d: Rng = rng(m.seed), out: Played['sends'] = [];
  let r = foundTown(newRealm(ruler, 1766070000000 + m.seed), ruler, 'Clover Hollow');
  try {
    for (let on = m.from ?? from; on <= (m.to ?? to); on = addDays(on, 1)) {
      const [y, mo, x] = on.split('-').map(Number), wd = new Date(Date.UTC(y, mo - 1, x)).getUTCDay();
      if (!m.days.includes(wd)) continue;
      setToday(on);
      let clock = new Date(y, mo - 1, x, 13, 30).getTime(); Date.now = () => (clock += 90000);
      const packs = packsBy(on), weeks = (Date.UTC(y, mo - 1, x) - Date.UTC(2027, 0, 5)) / (7 * 86400000);
      const n = Math.max(1, Math.round(m.perDay * (0.6 + 0.8 * d.next())));
      for (let i = 0; i < n; i++) {
        r = { ...r, day: r.day + (i % 2) };
        const s = leastPracticed(r, openSkills(packs), i * 131 + 7)[0], rung = rungFor(r, s, packs), base = SKILL_UNIT[s] === 2 ? m.known : m.fresh, right = Math.min(0.97, Math.max(0.05, base - m.harder * (rung - 1) + m.better * weeks));
        const p = generate(s, rung, d.int(1, 1e6)), ok = d.chance(right), made = [...(p.traps ?? []).map((t) => t.misconception), ...p.choices.filter((c) => !c.correct).map((c) => c.misconception!)].filter(Boolean), own = made.filter((k) => m.slips?.includes(`${s}:${k}`));
        const idea = ok || !made.length ? undefined : own.length && d.chance(0.75) ? d.pick(own) : d.chance(0.6) ? d.pick(made) : undefined;
        const how = ok ? 'first' : d.chance(0.45) ? 'second' : d.chance(0.25) ? 'helped' : 'missed';
        if (!ok) { r = noteMiss(r, p, '1', idea); if (how === 'missed') r = noteWin(r, s, d.pick(['right', 'right', 'missed', 'skipped'] as const)); }
        const line = pinLine(p); // a pin's miss shrinks with practice, and never quite goes away
        if (line) r = settlePins(r, ruler, line, line.targets.map((t) => { const at = t.v.sub(line.lo).div(line.hi.sub(line.lo)), off = Math.round((d.next() - 0.5) * 2 * (6 + 26 * (1 - m.better * 4) * Math.exp(-(r.pins?.n ?? 0) / 30))); return Math.max(0, Math.min(100, Math.round((100 * at.n) / at.d) + off)); })).realm;
        if (d.chance(0.35)) { // a story's plan (M4d): the last kinds to open are the hardest to tell, and "part of" looks like dividing
          const cap = planRung(r, packs), can = KIND_IDS.filter((k) => baseStep({ kind: k }) <= Math.min(cap, planCap(packs))), kind: KindId = d.pick(can), op = KINDS[kind].op, knows = Math.min(0.96, right + 0.1 - (kind === 'part' ? 0.22 : kind === 'fit' ? 0.12 : 0));
          const first = d.chance(knows) ? op : kind === 'part' && d.chance(0.7) ? '÷' as const : d.pick(OPS.filter((o) => o !== op)), wrong = first !== op, again = wrong && d.chance(0.3), base = baseStep({ kind });
          r = recordPlan(r, { kind, step: cap === 5 ? 5 : Math.max(base, Math.min(cap, 2)), moves: cap === 5 || Math.max(base, Math.min(cap, 2)) === cap || cap === 3 }, { first, pickMisses: wrong ? (again ? 2 : 1) : 0, spotMisses: d.chance(0.15) ? 1 : 0 }, packs).realm;
          if (!wrong && ok) r = { ...r, plans: { ...r.plans!, golden: r.plans!.golden + 1 } };
        }
        r = recordMove(r, s, how, idea, packs).realm;
        r = tick(r, clock);
        if (d.chance(0.22)) { r = countStory(r, 'mul', ok ? 'right' : d.chance(m.operation ?? 0.4) ? 'operation' : 'wrong', false); if (!ok) r = countAsk(r, d.pick(['of', 'total', 'equal'] as const), d.chance(0.45 + right / 3)); }
      }
      const log = r.facts ?? newFacts(), had = log.beat.reduce((a, b) => a + b, 0) + log.own.reduce((a, b) => a + b, 0); // the drums (M5): most facts come easily to some, and everyone has a few that don't
      r = { ...r, facts: drumOn(log, m.drums ?? 12, r.day, m.seed + had, (c) => (m.tough?.includes(c.key) ? 0.8 : Math.max(0.02, (1.05 - m.known) * (c.a > 5 && c.b > 5 ? 1.1 : c.a > 2 && c.b > 2 && c.a !== 5 && c.b !== 5 && c.a !== 10 && c.b !== 10 ? 0.8 : 0.15))), had) };
      for (let k = 0, arena = m.arena ?? (m.seed + x) % 5, own = 1 + ((m.seed + x * 7) % 4); k < arena + own; k++) r = tick(r, (clock += 60000), k < own ? [0, 60000] : [60000, 0]); // and how long that took (M5h): battles first
      if (sendOn.includes(wd)) out.push({ on, text: classNumbers(r, 1, 'M4a') });
    }
  } finally { Date.now = real; setToday(null); }
  return { sends: out, realm: r };
}
