/** The first fights (M5h) [Sean 1/1/2027, 8:37 PM: "balance some early encounters around the player being able to win if they get their estimate/ drum facts/strategy correct, or a bit of luck"]. */
import { describe, expect, it } from 'vitest';
import { FIRST_UNITS, LAIRS, UNITS, WANDERERS, armyStrength, countsOf, type UnitId } from '../src/game/army';
import { NEAR_HOME, STUDENTS, odds } from '../tools/game/first_fights';
import { awayFrom, distance } from '../src/game/island';
import { foundTown, islandOf, newRealm } from '../src/game/realm';
import { newGuide } from '../src/game/guide';
import { takeLosses } from '../src/game/battle';
import { autoFight, startFight } from '../src/game/fight';
import { ruler } from '../tools/launcher/fake_google';

const near = (u: UnitId) => { const l = LAIRS.find((x) => x.unit === u); return l ? l.near ?? l.count : WANDERERS.find((w) => w.unit === u)!.count; };
const won = (who: string, mine: 'drone' | 'squirrel', foe: UnitId, seeds = 40) => odds(mine, foe, near(foe), STUDENTS[who], who.includes('tactics') ? 20 : seeds).won;
const SKIPS = 'Auto-battle, report skipped', TACTICS = 'the report right, and good tactics', DRUMS = 'the report right, and typical drumming', STRONG = 'the report right, and strong drumming';

describe('three soldiers against the monsters near home', () => {
  it('start with an easy one: the fairies in view of the first town lose to anybody who attacks', () => {
    for (const mine of ['drone', 'squirrel'] as const) expect(won(SKIPS, mine, 'fairy'), UNITS[mine].plural).toBeGreaterThanOrEqual(0.95);
  });
  it('the Newt Pond and the Mushroom Ring are won by the math: now and then without it, and mostly with it', () => {
    for (const mine of ['drone', 'squirrel'] as const) for (const foe of ['newt', 'mushroom'] as const) {
      const skips = won(SKIPS, mine, foe), name = `${UNITS[mine].plural} v ${UNITS[foe].plural}`;
      expect(skips, `${name}, with luck alone`).toBeGreaterThan(0.02); expect(skips, `${name}, with luck alone`).toBeLessThanOrEqual(0.35);
      for (const who of [TACTICS, DRUMS, STRONG]) expect(won(who, mine, foe), `${name}: ${who}`).toBeGreaterThanOrEqual(who === DRUMS ? 0.7 : 0.8);
    }
  }, 120000);
  it('so are the wolves, for Drone Fighters, and nobody is shut out of them', () => {
    expect(won(SKIPS, 'drone', 'wolf')).toBeLessThanOrEqual(0.5);
    for (const mine of ['drone', 'squirrel'] as const) for (const who of [TACTICS, DRUMS, STRONG]) expect(won(who, mine, 'wolf'), `${UNITS[mine].plural}: ${who}`).toBeGreaterThanOrEqual(0.9);
  }, 120000);
  it('and the golems are still one to back off from', () => {
    for (const mine of ['drone', 'squirrel'] as const) for (const who of [SKIPS, DRUMS]) expect(won(who, mine, 'golem'), who).toBeLessThanOrEqual(0.05);
  });
  it('are on the map at those sizes, with the easy one three or four steps from the start', () => {
    for (let k = 0; k < 12; k++) {
      const r = newRealm(ruler, 1766070000000 + k * 86413, newGuide()), isl = islandOf(r), away = awayFrom(isl, isl.start), at = (u: UnitId) => r.monsters.filter((m) => m.unit === u).sort((a, b) => a.id - b.id)[0];
      for (const u of ['golem', 'newt', 'mushroom', 'wolf', 'fairy'] as const) expect(at(u).count, u).toBe(near(u));
      expect(away(at('fairy'))).toBeGreaterThanOrEqual(3); expect(away(at('fairy'))).toBeLessThanOrEqual(4);
      expect(distance(at('fairy'), isl.start), 'in view before the first step').toBe(3);
    }
    expect(NEAR_HOME.some(([u, n]) => u === 'newt' && n === near('newt'))).toBe(true);
  });
  it('cost a day when they go wrong: with no nest yet, everybody knocked out comes back in the morning', () => {
    const r = foundTown(newRealm(ruler, 1766070000000, newGuide()), ruler, 'Clover Hollow'), f = autoFight(startFight({ seed: 5, army: r.army, fights: () => true, monster: { id: 1, kind: 'lair', unit: 'golem', count: 3, x: 0, y: 0 } }));
    expect(f.over).toBe('lost');
    const after = takeLosses(r, f, r.hero!);
    expect(after.realm.dizzy).toEqual(countsOf(r.army)); expect(countsOf(after.realm.army)).toEqual({});
    expect(after.lines.join(' ')).toMatch(/3 \w+ \w+ knocked silly\. They’ll catch up with you in the morning\./);
    const nest = { ...r, towns: [{ ...r.towns[0], built: [...r.towns[0].built, 'dwelling' as const] }] };
    expect(takeLosses(nest, f, r.hero!).realm.dizzy).toBeUndefined(); // once there's a nest, they go back to its recruits, as ever
  });
  it('are three of a people’s first kind, 4.5 together', () => { expect(armyStrength({ drone: FIRST_UNITS }).toDecimal(1)).toBe('4.5'); expect(armyStrength({ squirrel: FIRST_UNITS }).toDecimal(1)).toBe('4.5'); });
});
