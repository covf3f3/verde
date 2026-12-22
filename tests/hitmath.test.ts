/** Every number of a hit is shown, and every sum shown is right [Sean 12/21: "No math should be hidden in Verde"]. */
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { speakable } from '../src/math/words';
import { slotsFrom, UNITS, type Monster, type Slots, type UnitId } from '../src/game/army';
import { attack, autoFight, fighter, hpOf, startFight, type Fight } from '../src/game/fight';
import { FLAIR, hitMath, hitStory } from '../src/game/hitmath';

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
    const f = one({ drone: 6 }, foe('golem', 2)), m = hitMath(f, f.log[0]);
    expect(m.factors).toEqual([{ n: '6', words: 'Drone Fighters' }, { n: '1.5', words: 'strength each' }]);
    expect([m.total, m.dmg, m.health, m.standing]).toEqual(['9.0', '9.0', '24.0 − 9.0 = 15.0', '1 × 12 + 3.0 = 15.0: 2 Rock Golems still up']);
    expect(hitStory(f, f.log[0])).toBe('🐝 6 Drone Fighters: 6 × 1.5 = 9.0. ❤️ The Rock Golems’ health: 24.0 − 9.0 = 15.0. 1 × 12 + 3.0 = 15.0: 2 Rock Golems still up.');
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
  it('never shows a negative number when a hit is more than the health that’s left', () => {
    const f0 = startFight({ seed: 77, army: army({ drone: 9 }), fights: () => true, monster: foe('fairy', 1) });
    const f = attack({ ...f0, luck: { good: 0, bad: 0 }, queue: [1] }, 2), m = hitMath(f, f.log[0]); // the drones first
    expect([m.health, m.standing]).toEqual(['13.5 is more than 3.0', '1 Stray Fairy knocked out']);
  });
  it('is right for every hit of many whole battles, and reads aloud with no signs left over', () => {
    let hits = 0;
    const foes: UnitId[] = ['golem', 'newt', 'mushroom', 'wolf', 'fairy', 'goblin'];
    for (let seed = 1; seed <= 60; seed++) {
      const f = autoFight(startFight({ seed, army: army({ drone: 1 + (seed % 9), squirrel: seed % 5, wolf: seed % 3 }), fights: () => true, monster: foe(foes[seed % 6], 2 + (seed % 11)), rally: seed % 4 === 0, thorns: seed % 3 === 0 ? '2.0' : null, ruler: seed % 5 === 0 ? { label: 'Starsteel Blade', dmg: '2.0' } : null }));
      for (const h of f.log) {
        const m = hitMath(f, h), t = fighter(f, h.on);
        hits++;
        if (m.factors) holds(`${m.factors[0].n} × ${m.factors[1].n} = ${m.total}`);
        let now = m.total;
        for (const x of m.then) { expect(x.math.startsWith(`${now} × `)).toBe(true); holds(`${x.math} = ${x.to}`); now = x.to; }
        expect(now).toBe(m.dmg);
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
