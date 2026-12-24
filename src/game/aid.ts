/**
 * Verde · teaming up (M3i): a friendly rival turns some of another rival's army round. Rules only.
 *
 * [Sean 12/23, picked for release C] An ally can help when another ruler attacks. It's where a treaty and a year of gifts
 * pay off, and it asks for scaling once Lesson 21 has opened it [Sean 12/24: "gonna need to find other spots for scaling
 * besides just assistance from an ally since that might not even ever come up": it has plenty of others, tales.ts].
 *
 * While an army is on its way to one of the student's towns, a ruler who's Friendly can be asked once: the scouts lead
 * half of that army the wrong way, or a quarter after two misses, and they need two weeks before the next time. So the
 * math is never a gate: asking always helps. Claude's numbers.
 */
import type { Monster } from './army';
import { friendlyAt, metRivals, RIVALS, change, rival, type Rival, type RivalId } from './rivals';
import { armyOf, atWar, sendBack } from './war';
import type { Realm } from './realm';

/** Days before the same friend can help again. */
export const AID_REST = 14;

/** Another ruler's army on the student's land, and whose it is. */
export const marching = (r: Realm): { army: Monster; foe: RivalId } | undefined => { for (const v of metRivals(r)) { const army = armyOf(r, v.id); if (army) return { army, foe: v.id }; } return undefined; };

/** Why this ruler can't help today; null: they can; undefined: there's nothing to help with. */
export function aidProblem(r: Realm, id: RivalId): string | null | undefined {
  const m = marching(r), v = rival(r, id), d = RIVALS[id], need = friendlyAt(id);
  if (!m || m.foe === id || v.met === undefined || !v.towns.length || atWar(v)) return undefined;
  if (v.trust < need) return `${d.name} helps friends, at ${need} trust: ${need} − ${v.trust} = ${need - v.trust} more.`;
  if (v.aided !== undefined && r.day < v.aided + AID_REST) return `${d.name}’s scouts are resting until day ${v.aided} + ${AID_REST} = ${v.aided + AID_REST}.`;
  if (m.army.count < 2) return 'There’s only one of them left!';
  return null;
}
/** The friend to ask: the one who trusts the student most. */
export const helper = (r: Realm): Rival | undefined => metRivals(r).filter((v) => aidProblem(r, v.id) === null).sort((a, b) => b.trust - a.trust)[0];

/** They help. "1/2 × 12 = 6 turned round: 12 − 6 = 6 are still coming." */
export function sendAid(r0: Realm, id: RivalId, right: boolean): { realm: Realm; lines: string[] } {
  const problem = aidProblem(r0, id);
  if (problem !== null) throw new Error(problem ?? 'No army to turn back.');
  const { army, foe } = marching(r0)!, part = right ? 2 : 4, over = army.count % part, even = army.count - over, back = Math.max(1, even / part), left = army.count - back;
  const how = even < part ? '1' : `${over ? `${army.count} − ${over} = ${even}, and ` : ''}1/${part} × ${even} = ${back}`;
  const r = change(sendBack(r0, foe, back), id, { aided: r0.day });
  return { realm: r, lines: [`${RIVALS[id].icon} ${RIVALS[id].name}’s scouts led ${how} of them the wrong way.`, `⚔️ ${RIVALS[foe].name}’s army: ${army.count} − ${back} = ${left} still coming.`] };
}
