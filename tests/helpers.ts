import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { UNITS, addTo } from '../src/game/army';
import { goldOf, recruitUnit, trainInto, type Realm } from '../src/game/realm';

/** A town with its dwelling standing and its first 3 recruits, n of them already trained and paid for. */
export function trained(r0: Realm, ruler: RulerChoice, i: number, n: number): Realm {
  const r: Realm = { ...r0, towns: r0.towns.map((t, k) => (k === i ? { ...t, built: [...new Set([...t.built, 'dwelling' as const])], recruits: 3 - n } : t)) };
  const id = recruitUnit(ruler), into = trainInto(r, ruler, i), gold = goldOf(r).sub(Q.dec(UNITS[id].cost!).mul(Q.int(n))).toJSON();
  if (into === 'army') return { ...r, gold, army: addTo(r.army, id, n)! };
  return { ...r, gold, towns: r.towns.map((t, k) => (k === i ? { ...t, garrison: addTo(t.garrison, id, n)! } : t)) };
}
