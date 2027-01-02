import { describe, expect, it } from 'vitest';
import { evaluate, generate, MISCONCEPTIONS, Q, SKILLS, newSkillState, record, MIN_RIGHT_ON_RUNG, rungCaps, support, DEFAULT_PACKS, speakable } from '../src/math';
import type { SkillId } from '../src/math';

const ALL = (Object.keys(SKILLS) as SkillId[]).flatMap((k) => SKILLS[k].rungs.map((r) => [k, r.n] as const));
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 101 + 7);

/** Phrases that must never reach a student (AI Values; FCPS Unit 2 and 3 frameworks). */
export const BANNED = [/add(ing)? (a )?zeros?/i, /move the decimal/i, /count(ing)? the decimal places/i, /decimal places/i, /\bexcellent\b/i, /\bperfect\b/i, /\bamazing\b/i, /\bawesome\b/i, /great job/i, /good job/i];

function texts(p: ReturnType<typeof generate>): string[] {
  return [p.ask, p.say, p.why, ...p.worked, ...p.choices.flatMap((c) => [c.label, c.say, c.explain])];
}

describe.each(ALL)('%s rung %i', (skill, rung) => {
  it('makes well-formed problems', () => {
    for (const seed of SEEDS) {
      const p = generate(skill, rung, seed);
      if (!p.sort) expect(p.choices.filter((c) => c.correct)).toHaveLength(1);
      expect(new Set(p.choices.map((c) => c.label)).size).toBe(p.choices.length);
      expect(p.sort ? p.sort.cards.length : p.choices.length).toBeGreaterThanOrEqual(3);
      if (!p.sort) expect(p.choices[p.answer.index!].correct).toBe(true);
      for (const c of p.choices) {
        if (!c.correct && c.misconception) expect(MISCONCEPTIONS[c.misconception], c.misconception).toBeDefined();
        expect(c.say.length).toBeGreaterThan(0);
      }
      // read-aloud coverage: every spoken string, and every on-screen line once spoken, is words only
      for (const t of [p.say, p.answer.say, ...p.choices.map((c) => c.say)]) expect(t, `${p.id} say: ${t}`).not.toMatch(/\d/);
      for (const t of [p.ask, p.why, ...p.worked, ...p.choices.map((c) => c.explain)]) expect(speakable(t), `${p.id} speakable: ${t}`).not.toMatch(/\d/);
      for (const t of texts(p)) {
        for (const b of BANNED) expect(t, `${p.id}: ${t}`).not.toMatch(b);
        expect(t, `${p.id}: float artifact in "${t}"`).not.toMatch(/\d\.\d*0000000|\d\.\d*9999999|NaN|undefined|\[object/);
      }
    }
  });

  it('grades its own answer as right and its wrong choices as wrong', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const p = generate(skill, rung, seed);
      if (p.sort) { expect(evaluate(p, { lanes: p.sort.cards.map((c) => c.lane) }).correct).toBe(true); continue; } // its wrong lanes: tests/scaling.test.ts
      expect(evaluate(p, { choice: p.answer.index }).correct).toBe(true);
      p.choices.forEach((c, i) => {
        if (!c.correct) {
          const f = evaluate(p, { choice: i });
          expect(f.correct).toBe(false);
          expect(f.misconception).toBe(c.misconception);
          // Redirect without giving the answer away. Small whole numbers are skipped: they turn up as counts ("10 tenths").
          const ans = p.answer.display;
          const small = /^\d+$/.test(ans) && Number(ans) <= 20;
          if (!small && !p.ask.includes(ans)) {
            const esc = ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            expect(f.message, `${p.id} gives away ${ans}`).not.toMatch(new RegExp(`(^|[^\\d.,/])${esc}([^\\d/]|\\.(\\s|$)|$)`));
          }
        }
      });
      if (p.answer.value && p.entry !== 'choice') {
        expect(evaluate(p, { text: p.answer.display }).correct, `${p.id} typed ${p.answer.display}`).toBe(true);
        const wrong = p.choices.find((c) => !c.correct && c.value);
        if (wrong) {
          const f = evaluate(p, { text: wrong.label });
          expect(f.correct).toBe(false);
          if (!Q.fromJSON(wrong.value!).eq(Q.fromJSON(p.answer.value))) expect(f.misconception).toBe(wrong.misconception);
        }
      }
    }
  });
});

describe('typed answers', () => {
  it('accepts any equivalent form', () => {
    const p = generate('fadd', 3, 1);
    const a = Q.fromJSON(p.answer.value!);
    expect(evaluate(p, { text: `${a.n * 2}/${a.d * 2}` }).correct).toBe(true);
    expect(evaluate(p, { text: a.toFraction() }).correct).toBe(true);
  });
  it('accepts 4 for a rounding answer of 4.0, and $ and commas', () => {
    const p = generate('round', 4, 3);
    const a = Q.fromJSON(p.answer.value!);
    expect(evaluate(p, { text: a.toDecimal() }).correct).toBe(true);
    const m = generate('p10', 1, 5);
    expect(evaluate(m, { text: m.answer.display }).correct).toBe(true);
    expect(evaluate(m, { text: m.answer.display.replace(/,/g, '') }).correct).toBe(true);
  });
  it('says plainly when it cannot read an answer', () => {
    const p = generate('addsub', 3, 1);
    const f = evaluate(p, { text: 'banana' });
    expect(f.readable).toBe(false);
    expect(f.correct).toBe(false);
  });
});

describe('the ladder', () => {
  const cap = 5;
  it('starts every skill on rung 1', () => {
    expect(newSkillState().rung).toBe(1);
    expect(support(newSkillState())).toBe('example');
  });
  it('moves up after 2 in a row during placement, then needs 3', () => {
    let s = newSkillState();
    s = record('addsub', s, 'first', cap, 1).state;
    const up = record('addsub', s, 'first', cap, 2);
    expect(up.moved).toBe('up');
    expect(up.state.rung).toBe(2);
    s = up.state;
    for (let i = 0; i < 4; i++) s = record('addsub', s, 'second', cap, 3 + i).state; // placement window passes
    let moved = null;
    for (let i = 0; i < 2; i++) moved = record('addsub', s, 'first', cap, 10 + i).moved, (s = record('addsub', s, 'first', cap, 10 + i).state);
    expect(moved).toBe(null);
    const third = record('addsub', s, 'first', cap, 20);
    expect(third.moved).toBe('up');
    expect(third.state.rung).toBe(3);
  });
  it('needs two right on a rung: the one right after the worked example counts, but never alone (Sean, 12/18)', () => {
    expect(MIN_RIGHT_ON_RUNG).toBe(2);
    // Every way onto a new rung: a fresh skill, moving up in placement, moving up later, moving down.
    const fresh = newSkillState();
    const upEarly = record('cmp', record('cmp', fresh, 'first', cap, 1).state, 'first', cap, 2).state;
    const upLate = { ...newSkillState(), rung: 2, seen: 30, onRung: 0 };
    const down = record('cmp', record('cmp', { ...newSkillState(), rung: 3, seen: 30, onRung: 4 }, 'missed', cap, 1).state, 'missed', cap, 2).state;
    for (const start of [fresh, upEarly, upLate, down]) {
      expect(support(start)).toBe('example');
      const one = record('cmp', start, 'first', cap, 100);
      expect(one.moved).toBe(null);
      expect(one.state.upStreak).toBe(1); // the answer after the example still counts toward moving up
    }
    expect(record('cmp', record('cmp', fresh, 'first', cap, 1).state, 'first', cap, 2).moved).toBe('up');
  });
  it('never punishes help, and steps down only after 2 misses in a row', () => {
    let s = { ...newSkillState(), rung: 3, seen: 20 };
    s = record('addsub', s, 'helped', cap, 1).state;
    expect(s.rung).toBe(3);
    s = record('addsub', s, 'missed', cap, 2).state;
    expect(s.rung).toBe(3);
    s = record('addsub', s, 'helped', cap, 3).state; // a helped answer breaks the miss streak
    s = record('addsub', s, 'missed', cap, 4).state;
    expect(s.rung).toBe(3);
    const down = record('addsub', s, 'missed', cap, 5);
    expect(down.moved).toBe('down');
    expect(down.state.rung).toBe(2);
  });
  it('never goes below rung 1 or above the pack cap', () => {
    let s = newSkillState();
    for (let i = 0; i < 5; i++) s = record('mulw', s, 'missed', 4, i).state;
    expect(s.rung).toBe(1);
    for (let i = 0; i < 40; i++) s = record('mulw', s, 'first', rungCaps(DEFAULT_PACKS.filter((p) => p !== 'decmul-dd')).mulw, 10 + i).state;
    expect(s.rung).toBe(4); // with the decimal x decimal pack closed, the ladder stops at rung 4
    expect(rungCaps(DEFAULT_PACKS).mulw).toBe(5); // open by default since 12/18
  });
  it('offers the worked example on the first problem of a new rung', () => {
    let s = newSkillState();
    s = record('cmp', s, 'first', cap, 1).state;
    expect(support(s)).toBe('help-available');
    s = record('cmp', s, 'first', cap, 2).state;
    expect(s.rung).toBe(2);
    expect(support(s)).toBe('example');
  });
});

describe('Unit 3 EOU items stay out', () => {
  it('never generates an EOU item', async () => {
    const { isEouItem } = await import('../src/math/eou');
    for (const [skill, rung] of ALL) {
      for (const seed of SEEDS) {
        const p = generate(skill, rung, seed);
        if (['add', 'sub', 'mul', 'div'].includes(p.spec.op)) {
          const a = Q.parse(p.spec.args[0])!, b = Q.parse(p.spec.args[1])!;
          expect(isEouItem(p.spec.op as 'add', a, b), p.id).toBe(false);
        }
      }
    }
  });
});

describe('dividing decimals (Lesson 17)', () => {
  const many = (rung: number, n = 300) => Array.from({ length: n }, (_, i) => generate('divd', rung, 5000 + i * 31));

  it('stays closed until the dividing pack opens, then opens all five rungs together', () => {
    expect(rungCaps(DEFAULT_PACKS).divd).toBe(0);
    expect(rungCaps([...DEFAULT_PACKS, 'decdiv']).divd).toBe(5);
  });

  it('never uses the Unit 3 EOU division items', () => {
    const eou = new Set(['3.6/0.6', '4.8/0.8', '39.2/4']);
    for (let r = 1; r <= 5; r++) for (const p of many(r)) expect(eou.has(p.spec.args.join('/'))).toBe(false);
  });

  it('dividing by a decimal less than 1 always gives more than the number divided', () => {
    for (const r of [4, 5]) for (const p of many(r)) {
      if (p.spec.op !== 'div') continue;
      const [a, b] = p.spec.args.map((x) => Q.parse(x)!);
      expect(b.lt(Q.int(1))).toBe(true);
      expect(a.div(b).gt(a)).toBe(true);
    }
  });

  it('offers the unconfirmed wrong answers, labeled as unconfirmed', () => {
    const seen = new Set(many(3).flatMap((p) => p.choices.map((c) => c.misconception)).concat(many(2).flatMap((p) => p.choices.map((c) => c.misconception))));
    for (const id of ['zero-dropped', 'div-reversed', 'quotient-place', 'partial-quotient']) expect(seen.has(id), id).toBe(true);
    expect(MISCONCEPTIONS['zero-dropped'].source).toEqual(['claude']);
    expect(MISCONCEPTIONS['div-smaller'].source).toEqual(['framework', 'im']);
  });

  it('asks "more or less than the start?" on rung 5 only', () => {
    expect(many(5).some((p) => p.spec.op === 'div-size')).toBe(true);
    for (let r = 1; r <= 4; r++) expect(many(r).some((p) => p.spec.op === 'div-size')).toBe(false);
  });
});

describe('help leads to the answer, and stops before saying it (12/21 audit)', () => {
  it('benchmark estimates add up to the answer, with no part halfway between two benchmarks', () => {
    for (let i = 0; i < 1500; i++) {
      const p = generate('fest', 3, 900 + i * 37), m = /is about ([\d/ ]+), and .+ is about ([\d/ ]+)\./.exec(p.worked[0])!;
      const est = Q.parse(m[1].trim())!.add(Q.parse(m[2].trim())!);
      expect(`About ${est.toMixed()}`, p.ask).toBe(p.answer.display);
      for (const f of p.spec.args) expect(['1/4', '3/4']).not.toContain(f);
    }
  });

  it('a sum against 1 is settled by its steps, even with a part on each side of 1/2 [Sean 1/2/2027]', () => {
    const n = { one: 0, whole: 0 }, says: Record<string, number> = {};
    for (let i = 0; i < 1200; i++) {
      const p = generate('fest', 2, 300 + i * 37), [x, y] = p.spec.args.map((a) => Q.parse(a)!), half = Q.of(1, 2), one = x.gt(half) === y.gt(half), last = p.worked.at(-1)!;
      n[one ? 'one' : 'whole'] += 1;
      if (one) { expect(last, p.ask).toMatch(/^Both parts are (more|less) than 1\/2/); continue; }
      const m = /^Make a whole instead\. (\S+) needs (\S+) more to make 1\. Is (\S+) more than that, less, or the same\?$/.exec(p.worked[1])!;
      const [hi, need, lo] = m.slice(1).map((t) => Q.parse(t)!);
      expect(hi.add(need).eq(Q.int(1)), p.ask).toBe(true); expect(hi.gt(lo)).toBe(true);
      expect(lo.d === need.d || lo.n === need.n, `${p.ask}: seen without working it out`).toBe(true);
      expect(p.spec.expect).toBe(['less', 'same', 'more'][lo.cmp(need) + 1]);
      expect(p.worked.slice(0, -1).join(' ')).not.toMatch(/Together|so they|make 1\.$/);
      for (const c of p.choices!.filter((c) => !c.correct)) expect(c.explain).toContain(`What does ${m[1]} need to make 1 whole?`);
      says[p.spec.expect!] = (says[p.spec.expect!] ?? 0) + 1;
    }
    expect(n.whole / 1200).toBeGreaterThan(0.25); // still plenty of the kind that takes a second look
    expect(says.more / says.less, 'neither answer is the one to guess').toBeGreaterThan(0.7); expect(says.more / says.less).toBeLessThan(1.4); expect(says.same).toBeGreaterThan(60);
  });

  it('comparing and dividing: every step but the last leaves the answer to the student', () => {
    for (let i = 0; i < 400; i++) {
      for (let r = 1; r <= 5; r++) {
        const p = generate('cmp', r, 700 + i * 41);
        expect(p.worked.length).toBeGreaterThan(1);
        expect(p.worked.slice(0, -1).join(' '), p.ask).not.toMatch(/greater|less|equal/);
      }
      const d = generate('divd', 3, 700 + i * 41);
      expect(d.worked.slice(0, -1).join(' '), d.ask).not.toContain(`which is ${d.answer.display}`);
    }
  });
});
