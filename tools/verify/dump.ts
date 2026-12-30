/** Writes generated problems to tools/verify/out/problems.json for the independent Python verifier. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, MISCONCEPTIONS, SKILLS, speakable, twinOf } from '../../src/math';
import type { SkillId } from '../../src/math';
import { realmProblems } from './realm_problems';
import { PIN_STEPS, allBull, allClose, guessSays, landLine, partLine, pinAsk, pinLine, pinLines, pinMiss, wholeLineAsOne, wrongOrder, type PinLine } from '../../src/game/pins';
import { scoutScene, yardScene } from '../../src/game/trail';
import { UNITS, type Monster, type UnitId } from '../../src/game/army';
import type { Words } from '../../src/game/tales';
import { Q } from '../../src/math/rational';
import { CLAIM_SKILLS, makeClaim } from '../../src/math/claims';
import { partText } from '../../src/game/brew';
import { CART_LINES, KINDS, KIND_IDS, OPS, PLAN_STEPS, askPlan, planOf, tellPlain, type KindId, type Told } from '../../src/game/plans';

const PER_RUNG = Number(process.env.PER_RUNG ?? 400);
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

const problems = [];
for (const skill of Object.keys(SKILLS) as SkillId[]) {
  for (const rung of SKILLS[skill].rungs) {
    for (let i = 0; i < PER_RUNG; i++) {
      const p = generate(skill, rung.n, 100003 * i + rung.n * 17 + 1);
      problems.push({ ...p, spoken: [p.ask, p.why, ...p.worked, ...p.choices.map((c) => c.explain), ...(p.traps ?? []).map((t) => t.explain), ...(p.sort?.cards ?? []).flatMap((c) => c.wrong)].map(speakable) });
    }
  }
}
// Problems the realm makes from its own numbers (M2l): Rusty's reports, Hank's orders and Cornelius's potions, on every step.
const before = problems.length;
let stories = 0;
const chart = (w?: Words) => (w?.flow ? [...w.flow.asks.flatMap((q) => [q.q, q.yes, q.no, ...q.options]), w.flow.done] : []); // what the class flowchart says on a hint (M3k)
for (const { p, story, near, from, words, twin, twinWords, gold, brew } of realmProblems()) {
  problems.push({ ...p, story, ...(near ? { near } : {}), ...(gold ? { gold } : {}), ...(from === 'job' || from === 'taxes' ? { every: true } : {}), ...(from === 'event' ? { event: words } : {}), ...(brew ? { brew: brew.parts.map((x) => ({ role: x.role, text: partText(x), nums: x.bits.flatMap((b) => (typeof b === 'string' ? [] : [b.num])) })) } : {}), spoken: [p.ask, p.why, story, words?.setup ?? '', ...chart(words), ...p.worked, ...p.choices.map((c) => c.explain), ...(p.traps ?? []).map((t) => t.explain)].map(speakable) });
  // An event's win-back problem has its own numbers in the same event's words.
  if (twin && twinWords) { stories += 1; problems.push({ ...twin, story: twinWords.ask ?? twinWords.story!, event: twinWords, spoken: [twinWords.ask ?? twinWords.story!, twin.why, ...chart(twinWords)].map(speakable) }); }
}
console.log(`with ${problems.length - before} from the realm: Rusty's reports, Hank's orders, Cornelius's potions, and the events (${stories}, each with a win-back)`);
// "Where does it live?" (M2o): the number line for every comparing, rounding and estimating problem, and what it says about a few made-up pins.
let lines = 0;
for (const p of problems as (Record<string, unknown> & (typeof problems)[number])[]) {
  const l = pinLine(p);
  if (!l) { if (['cmp', 'round', 'fest'].includes(p.skill)) p.pin = null; continue; }
  lines += 1;
  const spots = l.targets.map((t) => t.v.sub(l.lo).div(l.hi.sub(l.lo)).mul(Q.int(PIN_STEPS)).floor());
  const tries = [spots, spots.map((s, k) => (s + 7 + 13 * k + lines) % 101), spots.map((s) => Math.max(0, s - (lines % 12))), spots.map(() => spots[0])].map((ats) => ({
    ats, lines: pinLines(l, ats), miss: ats.map((a, k) => pinMiss(l, k, a).toJSON()), close: allClose(l, ats), order: wrongOrder(l, ats), whole: wholeLineAsOne(l, ats) }));
  p.pin = { lo: l.lo.toJSON(), hi: l.hi.toJSON(), ends: l.ends, ask: pinAsk(l), targets: l.targets.map((t) => ({ name: t.name, v: t.v.toJSON(), exact: t.exact })), marks: l.marks.map((m) => ({ v: m.v.toJSON(), label: m.label })), tries };
  p.spoken = [...(p.spoken as string[]), speakable(pinAsk(l)), ...tries.flatMap((t) => t.lines).map(speakable)];
}
console.log(`with ${lines} number lines`);
// "About where will it land?" (M4c): the line, what stands on it, why the answer makes sense, a few made-up guesses, and what a wrong answer hears.
let guesses = 0;
const foes: UnitId[] = ['wolf', 'fairy', 'newt', 'golem', 'mushroom', 'goblin'], tried = (l: PinLine, ats: number[]) => ({ ats, lines: pinLines(l, ats), miss: ats.map((a, k) => pinMiss(l, k, a).toJSON()), close: allClose(l, ats), bull: allBull(l, ats) });
for (const p of problems as (Record<string, unknown> & (typeof problems)[number])[]) {
  const k = guesses, army = Q.of(15 * (1 + (k % 9)), 10), unit = foes[k % foes.length], scouts = ['read', 'addsub', 'fword'].includes(p.skill) && k % 2 === 0, l = pinLine(p) ? null : landLine(p, scouts ? army : undefined);
  if (!l) continue;
  guesses += 1;
  const s = l.targets[0].v.mul(Q.int(PIN_STEPS)).div(l.hi).floor(), scene = scouts ? scoutScene({ ...l }, { m: { unit, count: 3, kind: 'lair' } as Monster, field: 'meadow', army, armyUnit: 'drone', armyN: 1 + (k % 9) }) : yardScene(l, 'hive', p.skill === 'mulw' || p.skill === 'farea' ? 'area' : ['fadd', 'addsub'].includes(p.skill) ? 'length' : null);
  const tries = [[s], [(s + 7 + k) % 101], [Math.max(0, s - (k % 12))]].map((ats) => tried(l, ats));
  p.land = { hi: l.hi.toJSON(), ends: l.ends, ask: pinAsk({ ...l, scene }), v: l.targets[0].v.toJSON(), exact: l.targets[0].exact, marks: scene.marks.map((m) => ({ v: m.v.toJSON(), label: m.label, note: m.note, pic: m.pic, n: m.n ?? 0, each: m.unit ? UNITS[m.unit].strength : '0' })), tries,
    says: (p.traps ?? []).map((t) => ({ answer: Q.fromJSON(t.value).toMixed(), at: s, said: guessSays(l, [s], Q.fromJSON(t.value).toMixed()) })) };
  p.spoken = [...(p.spoken as string[]), speakable(pinAsk({ ...l, scene })), ...tries.flatMap((t) => t.lines).map(speakable)];
}
console.log(`with ${guesses} guesses at an answer`);
// "How far along?" (M4c): every amount of work a building or a spell can have done, whole and half.
const parts = [];
for (const need of [6, 7, 8, 10, 12, 14, 20, 22, 28, 30, 60, 108, 150]) for (let h = 1; h < need * 2; h += need > 30 ? 7 : 1) { const l = partLine(Q.of(h, 2), Q.int(need)); if (l) parts.push({ done: Q.of(h, 2).toJSON(), need, exact: l.targets[0].exact, v: l.targets[0].v.toJSON(), marks: l.marks.map((m) => ({ v: m.v.toJSON(), label: m.label })), tries: [[(h * 13) % 101], [l.targets[0].v.mul(Q.int(100)).floor()]].map((ats) => tried(l, ats)) }); }
console.log(`with ${parts.length} ways to be partway along`);
// Story plans (M4d): which kind of story each one is, where its numbers go, and what a student on each step would choose from.
const whole = (t: Told) => t.bits.map((b) => (typeof b === 'number' ? `<${b}:${t.vals[b]}>` : b)).join(''); // the story, with each number and its spot marked
let plans = 0;
for (const p of problems.slice(before) as (Record<string, unknown> & (typeof problems)[number])[]) {
  const tail = p.every && p.story && !String(p.story).includes('?') ? 'How much gold is that in all?' : '', x = planOf(p, p.story as string | undefined, p.event as Words | undefined, tail);
  if (!x) continue;
  plans += 1;
  p.plan = { kind: x.kind, text: whole(x.told), vals: x.vals, any: x.any, equation: x.equation, asks: [1, 2, 3, 4, 5].map((rung) => { const a = askPlan(x, rung, plans * 31 + rung); return a && { rung, sign: a.sign, step: a.step, hide: a.hide, moves: a.moves, picks: a.picks }; }) };
}
console.log(`with ${plans} story plans`);
// Hank's wagons: every order he can bring, with every pair of its numbers.
const carts = (Object.entries(CART_LINES) as [KindId, (typeof CART_LINES)[KindId]][]).flatMap(([kind, two]) => two.flatMap((list, small) => list.flatMap(([text, as, bs]) => as.flatMap((a) => bs.map((b) => ({ kind, small, vals: [a, b], text: whole(tellPlain(text.replace('{a}', a).replace('{b}', b), [a, b])!) }))))));
const planWords = [...KIND_IDS.flatMap((k) => [KINDS[k].name, KINDS[k].line, KINDS[k].miss, KINDS[k].swap ?? '', ...KINDS[k].spots, KINDS[k].stem.map((s) => (typeof s === 'string' ? s : 'some')).join('')]), ...PLAN_STEPS.flatMap((s) => [s.name, s.can])];
console.log(`with ${carts.length} orders for Hank's wagons`);
// Win-back twins (M2m): the same kind of problem with new numbers, where the same mistake would show again.
let twins = 0;
for (const p of problems.slice(0, before).filter((_, i) => i % 10 === 0)) {
  const ideas = [...new Set((p.sort?.ideas.map((x) => ({ misconception: x.id })) ?? p.traps ?? p.choices).map((t) => t.misconception).filter((x): x is string => !!x))], idea = ideas[twins % Math.max(1, ideas.length)];
  const q = twinOf(p, idea, twins * 7 + 3);
  problems.push({ ...q, twinOf: { ask: p.ask, answer: p.answer.display, op: p.spec.op, entry: p.entry }, ...(idea ? { idea } : {}), spoken: [q.ask, q.why, ...q.worked].map(speakable) } as (typeof problems)[number]);
  twins += 1;
}
console.log(`with ${twins} win-back twins`);
// An advisor's finished work (Insight, M3a): right, and wrong with every known mistake that makes work worth showing.
const claims = [];
for (const p of problems.slice(0, before).filter((q) => CLAIM_SKILLS.includes(q.skill) && q.entry !== 'choice')) for (const wrong of [false, true]) {
  if (claims.length % 2 && !wrong) continue;
  const c = makeClaim(p, wrong, claims.length * 31 + 7);
  if (c) claims.push({ ...c, p: { id: p.id, skill: p.skill, rung: p.rung, ask: p.ask, entry: p.entry, spec: p.spec, traps: p.traps }, spoken: [...c.lines, ...(c.whys ?? []).map((w) => w.text)].map(speakable) });
}
console.log(`with ${claims.length} pieces of an advisor's work, ${claims.filter((c) => !c.right).length} of them wrong`);
writeFileSync(join(out, 'problems.json'), JSON.stringify({ misconceptions: Object.keys(MISCONCEPTIONS), problems, claims, parts, carts, kinds: Object.fromEntries(KIND_IDS.map((k) => [k, { op: OPS.indexOf(KINDS[k].op), line: KINDS[k].line }])), planWords }));
console.log(`wrote ${problems.length} problems (${PER_RUNG} per rung) to ${join(out, 'problems.json')}`);
