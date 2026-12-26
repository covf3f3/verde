/** Every number of a hit is shown, and every sum shown is right [Sean 12/21: "No math should be hidden in Verde"]. */
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { speakable } from '../src/math/words';
import { slotsFrom, UNITS, type Monster, type Slots, type UnitId } from '../src/game/army';
import { attack, autoFight, fighter, hpOf, startFight, type Fight } from '../src/game/fight';
import { FLAIR, hitMath, hitStory } from '../src/game/hitmath';
import { createRequire } from 'node:module';
const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };

const army = (a: Record<string, number>): Slots => slotsFrom(a).slots;
const foe = (unit: UnitId, count: number): Monster => ({ id: 9, kind: 'lair', unit, count, x: 5, y: 5 });
const one = (a: Record<string, number>, m: Monster, o: Partial<Parameters<typeof startFight>[0]> = {}, luck = { good: 0, bad: 0 }): Fight =>
  attack({ ...startFight({ seed: 77, army: army(a), fights: () => true, monster: m, ...o }), luck }, 2);

/** Work out "a × b", "a − b", "a × b + c" exactly, from the text on screen. */
function sum(text: string): Q {
  const minus = text.split(' − ');
  if (minus.length === 2) return Q.dec(minus[0]).sub(Q.dec(minus[1]));
  return text.split(' + ').map((p) => p.split(' × ').map((x) => Q.dec(x)).reduce((a, b) => a.mul(b))).reduce((a, b) => a.add(b));
}
const holds = (line: string) => { const [left, right] = line.split(' = '); expect(sum(left).eq(Q.dec(right)), line).toBe(true); };

describe('a hit’s math', () => {
  it('shows the factors, the answer, the health it takes and who is still up', () => {
    const f = one({ drone: 6 }, foe('newt', 3)), m = hitMath(f, f.log[0]);
    expect(m.factors).toEqual([{ n: '6', words: 'Drone Fighters' }, { n: '1.5', words: 'strength each' }]);
    expect([m.total, m.dmg, m.health, m.standing]).toEqual(['9.0', '9.0', '21.0 − 9.0 = 12.0', '1 × 7 + 5.0 = 12.0: 2 Marsh Newts still up']);
    expect(hitStory(f, f.log[0])).toBe('🐝 6 Drone Fighters: 6 × 1.5 = 9.0. ❤️ The Marsh Newts’ health: 21.0 − 9.0 = 12.0. 1 × 7 + 5.0 = 12.0: 2 Marsh Newts still up.');
  });
  it('shows luck, Rally and a shooter’s half as their own steps', () => {
    const lucky = one({ drone: 4 }, foe('golem', 2), {}, { good: 12, bad: 0 });
    expect(hitMath(lucky, lucky.log[0]).then).toEqual([{ kind: 'good', words: '🍀 Lucky hit!', math: '6.0 × 1.5', to: '9.0' }]);
    const rally = one({ drone: 4 }, foe('golem', 2), { rally: true });
    expect(hitMath(rally, rally.log[0]).factors![1]).toEqual({ n: '2.0', words: 'strength each (1.5 + 0.5 🦁)' });
    const f = startFight({ seed: 77, army: army({ squirrel: 4 }), fights: () => true, monster: foe('golem', 2) });
    const close = attack({ ...f, luck: { good: 0, bad: 12 }, queue: [1], fighters: f.fighters.map((x) => (x.id === 2 ? { ...x, x: 1, y: 0 } : x)) }, 2);
    expect(hitMath(close, close.log[0]).then.map((x) => [x.kind, x.math, x.to])).toEqual([['bad', '6.0 × 0.5', '3.0'], ['half', '3.0 × 0.5', '1.5']]);
  });
  it('adds the ruler’s skill to luck, then multiplies once, as a Heroes hero’s attack and defense do [Sean 12/22]', () => {
    const skill = { attack: 1, defense: 1 }, plain = one({ drone: 6 }, foe('mushroom', 3), { skill });
    expect(hitMath(plain, plain.log[0]).then).toEqual([{ kind: 'good', words: '🥁 Well-led troops hit a tenth harder', math: '9.0 × 1.1', to: '9.9' }]);
    expect(hitMath(plain, plain.log[1]).then).toEqual([{ kind: 'bad', words: '🛡️ Well-led troops block a tenth', math: '1.8 × 0.9', to: '1.62' }]); // the 2 left strike back
    expect(hitStory(plain, plain.log[0])).toBe('🐝 6 Drone Fighters: 6 × 1.5 = 9.0. Well led: 9.0 × 1.1 = 9.9. ❤️ The Grumpy Mushrooms’ health: 18.0 − 9.9 = 8.1. 1 × 6 + 2.1 = 8.1: 2 Grumpy Mushrooms still up.');
    const say = (o: Partial<Parameters<typeof startFight>[0]>, luck: { good: number; bad: number }) => { const f = one({ drone: 6 }, foe('mushroom', 3), { skill, ...o }, luck); return f.log.slice(0, 2).map((h) => { expect(checkSums(hitStory(f, h))).toEqual([]); return [hitMath(f, h).then[0].words, h.dmg]; }); };
    expect(say({}, { good: 12, bad: 0 })).toEqual([['🍀 Lucky, and well led: 1 + 0.5 + 0.1 = 1.6', '14.4'], ['🍀 Lucky, but blocked: 1 + 0.5 − 0.1 = 1.4', '1.26']]); // one is left to strike back: 0.9 × 1.4
    expect(say({}, { good: 0, bad: 12 })).toEqual([['💨 Unlucky, but well led: 1 − 0.5 + 0.1 = 0.6', '5.4'], ['💨 Unlucky, and blocked: 1 − 0.5 − 0.1 = 0.4', '1.08']]); // all 3 are left: 2.7 × 0.4
    expect(say({ plan: true }, { good: 0, bad: 0 })[0]).toEqual(['🎯 Planned, and well led: 1 + 0.5 + 0.1 = 1.6', '14.4']);
    const none = one({ drone: 6 }, foe('golem', 2), { skill: null });
    expect(hitMath(none, none.log[0]).then).toEqual([]);
    const items = startFight({ seed: 77, army: army({ drone: 6 }), fights: () => true, monster: foe('golem', 2), skill, ruler: { label: 'Starsteel Blade', dmg: '2.0' } });
    expect(items.log[0].dmg).toBe('2.0'); // the drill is the troops’, not the blade’s
  });
  it('never shows a negative number when a hit is more than the health that’s left', () => {
    const f0 = startFight({ seed: 77, army: army({ drone: 9 }), fights: () => true, monster: foe('fairy', 1) });
    const f = attack({ ...f0, luck: { good: 0, bad: 0 }, queue: [1] }, 2), m = hitMath(f, f.log[0]); // the drones first
    expect([m.health, m.standing]).toEqual(['13.5 is more than 5.0', '1 Stray Fairy knocked out']);
  });
  it('is right for every hit of many whole battles, and reads aloud with no signs left over', () => {
    let hits = 0;
    const foes: UnitId[] = ['golem', 'newt', 'mushroom', 'wolf', 'fairy', 'goblin'];
    for (let seed = 1; seed <= 60; seed++) {
      const f = autoFight(startFight({ seed, army: army({ drone: 1 + (seed % 9), squirrel: seed % 5, wolf: seed % 3 }), fights: () => true, monster: foe(foes[seed % 6], 2 + (seed % 11)), rally: seed % 4 === 0, thorns: seed % 3 === 0 ? '2.0' : null, ruler: seed % 5 === 0 ? { label: 'Starsteel Blade', dmg: '2.0' } : null, skill: seed % 2 ? { attack: 1, defense: 1 } : null, plan: seed % 7 === 0 }));
      for (const h of f.log) {
        const m = hitMath(f, h), t = fighter(f, h.on);
        hits++;
        if (m.factors) holds(`${m.factors[0].n} × ${m.factors[1].n} = ${m.total}`);
        let now = m.total;
        for (const x of m.then) { expect(x.math.startsWith(`${now} × `)).toBe(true); holds(`${x.math} = ${x.to}`); now = x.to; }
        expect(now).toBe(m.dmg);
        // The damage worked out again in whole hundredths, apart from the game's own fractions.
        if (h.by !== null) {
          const mine = fighter(f, h.by).side === 'army', tenths = 10 + (h.luck === 'bad' ? -5 : h.luck ? 5 : 0) + (seed % 2 ? (mine ? 1 : -1) : 0);
          expect(Math.round(Number(h.dmg) * 1000), hitStory(f, h)).toBe((h.count * Math.round(Number(h.each) * 10) * tenths * 10) / (h.half ? 2 : 1));
        }
        expect(checkSums(hitStory(f, h)), hitStory(f, h)).toEqual([]);
        if (m.health.includes(' = ')) holds(m.health);
        else expect(Q.dec(h.dmg).gt(Q.dec(h.before)), m.health).toBe(true);
        if (m.standing.includes(' = ')) {
          holds(m.standing.split(': ')[0]);
          expect(m.standing).toContain(`: ${h.left} `);
          expect(Q.dec(h.after).gt(Q.int((h.left - 1) * hpOf(t)))).toBe(true); // it takes all of them to hold that much health
        }
        expect(speakable(hitStory(f, h))).not.toMatch(/[×−=]|\d/);
      }
    }
    expect(hits).toBeGreaterThan(400);
  });
  it('gives every unit that fights its own colors and sound word', () => {
    for (const id of Object.keys(UNITS) as UnitId[]) expect(FLAIR[id]?.word, id).toBeTruthy();
    expect(new Set(Object.values(FLAIR).map((x) => x.word)).size).toBe(Object.keys(FLAIR).length);
  });
});
