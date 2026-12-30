import { describe, expect, it } from 'vitest';
import { generate } from '../src/math/generators';
import type { SkillId } from '../src/math/problem';
import { BREWS, EXTRAS, JARS, JAR_NAME, POTIONS, brewOf, brewWords, castingAsk, partText, type Role } from '../src/game/brew';
import { KINDS, OPS, askPlan, newPlans, payPlan, plansOf, planOf, recordPlan, wantsBrew, type Built } from '../src/game/plans';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';
import { sortOfTale } from '../src/game/tales';
import { PACKS } from '../src/math/skills';
import { realmOn } from '../tools/verify/realm_problems';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const founded = (): Realm => foundTown(newRealm(ruler, 1766070000005), ruler, 'Clover Hollow'), saved = (r: Realm): Realm => JSON.parse(JSON.stringify(r)) as Realm;
const OPEN = PACKS.map((p) => p.id), SKILLS = Object.keys(BREWS) as SkillId[];
const each = (f: (p: ReturnType<typeof generate>, seed: number, rung: number, skill: SkillId) => void) => { for (const skill of SKILLS) for (let rung = 1; rung <= 5; rung++) for (let i = 0; i < 25; i++) { const seed = i * 7919 + rung * 101, p = generate(skill, rung, seed); if (!p.sort) f(p, seed, rung, skill); } };

describe('Cornelius’s potion room [Sean 12/30, 1:10 PM: a friend’s idea, “carving up the sentence”]', () => {
  it('cuts every story into both amounts, one phrase that tells what happens, and one part that doesn’t belong', () => {
    let n = 0;
    each((p, seed) => {
      const b = brewOf(p, seed), w = brewWords(p, seed);
      if (!b) return;
      n += 1;
      const role = (r: Role) => partText(b.parts.find((x) => x.role === r)!);
      expect(b.parts.map((x) => x.role).filter(Boolean).sort()).toEqual(['a', 'b', 'h', 'x']);
      expect(b.parts.map(partText).join('').replace(/ {2,}/g, ' ').trim()).toBe(w!.ask);
      expect(role('h').split(' ').length, role('h')).toBeGreaterThanOrEqual(3); // a whole phrase, never a key word [Sean 12/30, 1:12 PM: "Agreed on avoiding keyword habit"]
      expect(role('h')).not.toMatch(/\d/);
      expect(w!.ask!.length, w!.ask).toBeLessThanOrEqual(170);
      expect(b.parts.filter((x) => x.role === null).map(partText).join('')).not.toMatch(/\d/);
    });
    expect(n).toBeGreaterThan(600);
  });
  it('gives every story a kind the game is sure of, and all four operations a turn', () => {
    const ops = new Map<string, number>();
    each((p, seed) => {
      if (!brewOf(p, seed)) return;
      const x = planOf(p, '', brewWords(p, seed));
      expect(x, brewWords(p, seed)!.ask).not.toBeNull();
      ops.set(KINDS[x!.kind].op, (ops.get(KINDS[x!.kind].op) ?? 0) + 1);
    });
    for (const op of OPS) expect(ops.get(op) ?? 0, op).toBeGreaterThan(60);
  });
  it('has words for every problem it can ask, its own win-back too', () => {
    for (const skill of POTIONS) for (let rung = 1; rung <= (skill === 'fest' ? 4 : 5); rung++) for (let s = 0; s < 6; s++) {
      const c = castingAsk({ ...realmOn(rung, skill, s * 19 + rung), plans: newPlans() }, s, OPEN);
      expect(c.skill).toBe(skill);
      if (!BREWS[skill]) { expect(c.words).toBeUndefined(); continue; }
      if (c.words!(c.problem)) { const t = c.twin!(undefined, s * 7 + 3); expect(c.words!(t)?.ask ?? c.words!(t)?.story, t.ask).toBeTruthy(); }
      else expect(sortOfTale(c.problem), c.problem.ask).toBe('size'); // comparing the answer to 1 is about the numbers, and it stays bare
    }
  });
  it('never gives the extra a number from the problem, and never makes it part of the potion', () => {
    each((p, seed) => {
      const b = brewOf(p, seed), x = b && partText(b.parts.find((y) => y.role === 'x')!);
      if (x) for (const n of x.match(/\d+/g) ?? []) expect(p.spec.args).not.toContain(n);
    });
    for (const [text, xs] of EXTRAS) expect(text.includes('{x}')).toBe(xs.length > 0);
  });
  it('has a name for everything on the shelf', () => {
    for (const j of JARS) expect(JAR_NAME[j].length).toBeGreaterThan(3);
    for (const l of Object.values(BREWS).flat()) for (const j of l!.jars) expect(JARS).toContain(j);
  });
});

describe('what a potion counts', () => {
  const b = (read: number): Built => ({ first: '÷', pickMisses: 0, spotMisses: 0, given: true, read });
  it('keeps whether only the parts that matter were picked out, apart from the operation', () => {
    let r = founded();
    for (const n of [0, 1, 0]) r = recordPlan(r, { kind: 'share', step: 1, moves: true }, b(n)).realm;
    const s = plansOf(r);
    expect([s.read, s.by.share, s.spots]).toEqual([[2, 1], [0, 0, 0, 3], [0, 0]]);
    expect(payPlan(r, b(1)).line).toContain('a silver'); // a part that didn’t belong costs nothing
    expect(realmProblem(saved(r))).toBeNull();
    expect(realmProblem(saved({ ...r, plans: { ...s, read: [1] as never } }))).not.toBeNull();
  });
  it('comes with the first potion every time, and about seven in ten after that', () => {
    const r = founded(), later = recordPlan(r, { kind: 'share', step: 1, moves: true }, b(0)).realm, keys = Array.from({ length: 400 }, (_, i) => `k${i}`);
    expect(keys.every((k) => wantsBrew(r, k))).toBe(true);
    expect(keys.filter((k) => wantsBrew(later, k)).length / 400).toBeGreaterThan(0.6);
    expect(keys.filter((k) => wantsBrew(later, k)).length / 400).toBeLessThan(0.8);
  });
  it('asks for the operation on every step, with the numbers under leaves on the first two', () => {
    each((p, seed) => {
      const x = brewOf(p, seed) && planOf(p, '', brewWords(p, seed));
      if (!x) return;
      for (const step of [1, 2, 3, 4, 5]) { const a = askPlan(x, step, seed, true); if (a) expect([a.sign, a.picks.length, a.hide]).toEqual([true, 0, step <= 2]); }
    });
  });
});
