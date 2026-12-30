/**
 * Verde · your whole realm on one page (M4e; no screen code: realmview.ts draws it).
 *
 * [Sean 12/30, 1:48 PM: "Speaking of talents, there's nowhere to see them in the game besides the ruler creation screen, so that's kind of hidden
 * math, nor is there a place to see an overview of the whole realm including the ruler, talents, total citizens, current diplomatic standing, and
 * a shortcut button to each individual town"].
 *
 * A talent says what it does with its real numbers, taken from the rules themselves wherever they're there to take, so this page can't drift from
 * the game. Nothing here is named before the day it opens (opens.ts).
 */
import { Q } from '../math/rational';
import type { PeopleId, RulerChoice, TalentId } from './data';
import { pinPay } from './pins';
import { SAGE_LORE } from './spells';
import { armySize } from './army';
import { PEACEMAKER, RIVALS, TRUST_MOST, atPeace, inTruce, levelOf, type Rival } from './rivals';
import { atWar } from './war';
import { goingWords, isFull, moodIn, magicView, movesPerDay, opensOn, partWaiting, peopleOf, realmCitizens, realmTroops, sight, townTitle, townWork, type Realm } from './realm';
import { countsOf } from './army';

const n = (q: Q): string => q.toDecimal();
/** What each talent does, worked out for this realm. Every sum has its left side, so the page can fold it and a tap can open it. */
export function talentWork(id: TalentId, r: Realm, ruler: RulerChoice): string {
  const plain: RulerChoice = { ...ruler, talents: [] }, more = (a: number, b: number) => `${b} + ${a - b} = ${a}`;
  switch (id) {
    case 'green-thumb': return 'Every Harvest Day brings 3 more food.';
    case 'coin-keeper': return 'Every Harvest Day brings 0.5 more gold.';
    case 'silver-tongue': return 'A story you read right the first time pays 2 × 0.1 = 0.2 gold: story plans, potions, Hank’s stall and golden trades.';
    case 'keen-eye': return `A guess that lands close pays 2 × ${n(pinPay(plain))} = ${n(pinPay({ talents: ['keen-eye'] }))} gold, and a bull’s-eye pays 2 × ${n(pinPay(plain, true))} = ${n(pinPay({ talents: ['keen-eye'] }, true))}.`;
    case 'drillmaster': return 'With your ruler there, your troops’ hits are ×\u00a01.1, and hits on them are ×\u00a00.9.';
    case 'sharp-ear': return 'Catch an advisor’s mistake for 2 × 1 = 2 Insight, and say what went wrong for 2 more.';
    case 'master-builder': { const t = r.towns[0]; return `Every building starts with one day of its town’s work already done${t ? `: ${n(townWork(t, false, magicView(r)))} work in ${t.name}` : ''}.`; }
    case 'beast-friend': return 'When your army is twice as strong as a wandering band, they offer to join you 1/2 of the time. For other rulers, it’s 1/4 of the time.';
    case 'sage': return `While a spell is growing, your Lore Tree makes ${SAGE_LORE} more Lore every night.`;
    case 'wayfinder': return `Your ruler walks ${more(movesPerDay({ ...plain, talents: ['wayfinder'] }), movesPerDay(plain))} moves a day, and sees ${more(sight({ ...plain, talents: ['wayfinder'] }), sight(plain))} hexes away.`;
    case 'beloved': return 'Every town you plant starts with 1 more citizen.';
    case 'peacemaker': return `Every ruler you meet starts with ${PEACEMAKER} more trust.`;
  }
}

/** Every town's citizens, added up. */
export const citizensSum = (r: Realm): string => { const t = r.towns.map((x) => x.citizens); return t.length > 1 ? `${t.join(' + ')} = ${realmCitizens(r)}` : String(realmCitizens(r)); };
export const soldiersIn = (r: Realm): number => armySize(realmTroops(r));

export interface TownRow { i: number; name: string; people: PeopleId; title: string; icon: string; citizens: number; guard: number; now: string; mood: 'gloomy' | 'joyful' | null }
/** One town: its size, who guards it, and what's going up, or what it could do next. */
export function townRow(r: Realm, i: number, ruler: RulerChoice): TownRow {
  const t = r.towns[i], title = townTitle(r, i), w = r.works.find((x) => x.town === i), part = partWaiting(r, i), day = w ? opensOn(r, w) : null, mood = moodIn(t, magicView(r));
  const what = w ? goingWords(t, w, peopleOf(t, ruler)) : '';
  const now = part ? `The ${what} needs you!` : w ? `${what[0].toUpperCase()}${what.slice(1)}${day ? `: opens day ${day}` : ' going up'}` : t.training ? 'Training troops' : isFull(r, t) ? 'Full: grow its Town Hall' : 'Nothing going up';
  return { i, name: t.name, people: peopleOf(t, ruler), title: title.name, icon: title.icon, citizens: t.citizens, guard: armySize(countsOf(t.garrison)), now, mood: mood === 'gloomy' || mood === 'joyful' ? mood : null };
}

export type Standing = 'war' | 'coming' | 'peace' | 'truce' | 'hurt' | 'none';
/** Where things stand with a ruler: war, an army on its way, a treaty, a truce, a broken promise, or none of those. */
export function standing(r: Realm, v: Rival): { id: Standing; icon: string; words: string } {
  const left = (day: number) => `${day - r.day} ${day - r.day === 1 ? 'day' : 'days'}`;
  if (atWar(v)) return { id: 'war', icon: '⚔️', words: 'At war' };
  if (v.warning) return { id: 'coming', icon: '✉️', words: v.warning.go > r.day ? `Marches in ${left(v.warning.go)}` : 'Army on its way' };
  if (atPeace(r, v)) return { id: 'peace', icon: '📜', words: `Treaty: ${left(v.peace!.until)}` };
  if (inTruce(r, v)) return { id: 'truce', icon: '🕊️', words: `Truce: ${left(v.truce!)}` };
  if (v.grudge) return { id: 'hurt', icon: '💔', words: 'A promise to mend' };
  return { id: 'none', icon: '🤝', words: 'No treaty yet' };
}
export const trustLine = (v: Rival): string => { const l = levelOf(v); return `${l.icon} ${l.name} · ${v.trust} of ${TRUST_MOST}`; };
export const rulerName = (v: Rival): string => RIVALS[v.id].name;
