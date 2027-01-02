/**
 * Verde · what opens when (M2q) [Sean 12/22]: "some care needs to be taken that students don't run into too
 * many different features in their first week or so of in-game time. The complexity needs to build gradually."
 *
 * A new realm starts with a map, a town, a farm and, since M5h, three soldiers [Sean 1/1/2027: "players will want to
 * engage in battle right away"]. Everything else waits for its day, counted from the day
 * the first town is planted, and arrives alone: never two on one morning, never on Harvest Day, and at least
 * two days apart (tests/guide.test.ts). Until then its buttons, buildings and numbers aren't on screen at all.
 * Realms from before M2q, and students who say they've played before, have everything from the start.
 *
 * Standing rule [Sean 12/22]: a new feature gets a line here (or a reason it needs none) and a just-in-time
 * tip in guide.ts, in the same release. Types only from realm.ts: the rules there read this file.
 */
import type { BuildingId, Realm } from './realm';

export type FeatureId = 'battles' | 'goods' | 'troops' | 'market' | 'lore' | 'seedlings' | 'tactics' | 'cheer' | 'festival' | 'halls' | 'insight' | 'grand' | 'walls' | 'raids' | 'rivals' | 'war' | 'across' | 'hexes' | 'breach' | 'antonio' | 'peng';

/**
 * The day each one opens (day 1: the first town is planted), and the morning's line about it. Claude's numbers: change them here.
 * `gold`: Rusty chips in, so the new thing can be tried right away (a nest and one soldier cost 0.75 + 1.25 = 2). Everyone gets the same.
 */
export const OPENINGS: Record<FeatureId, { day: number; icon: string; name: string; news: string; gold?: string }> = {
  battles: { day: 1, icon: '⚔️', name: 'Battles', news: '✨ Your first soldiers are ready to march.' }, // open from the first town, so this line is never news
  goods: { day: 4, icon: '🪵', name: 'Lumber camps and quarries', news: '✨ New in the Builder’s Yard: the lumber camp and the quarry.' },
  troops: { day: 8, icon: '🛡️', name: 'Training troops', news: '✨ New in the Builder’s Yard: a home for more troops.', gold: '2' },
  market: { day: 10, icon: '🧺', name: 'Building a market', news: '✨ New in the Builder’s Yard: the market.' },
  lore: { day: 12, icon: '🔮', name: 'The Lore Tree and magic', news: '✨ A Lore Tree sprouted overnight! Your towns make Power for it now.' },
  seedlings: { day: 16, icon: '🌱', name: 'Growing Seedlings', news: '✨ New in the Builder’s Yard: a big town can grow a Seedling.' },
  tactics: { day: 18, icon: '⏳', name: 'Waiting in battle', news: '✨ New in battle: your troops can wait, and let the monsters come closer first.' },
  cheer: { day: 20, icon: '🎭', name: 'Moods and entertainers', news: '✨ New in the Builder’s Yard: a stage, where citizens can put on a show.' },
  festival: { day: 24, icon: '🎪', name: 'BB’s festivals', news: '✨ BB has tuned up! You can hold a festival for the whole realm now.' },
  halls: { day: 26, icon: '🏛️', name: 'Bigger Town Halls', news: '✨ Your Town Hall can grow now, with room for more citizens.' },
  insight: { day: 30, icon: '👁️', name: 'Insight: checking the advisors', news: '✨ Your advisors want to help with the math now. Check their work: they make mistakes!' }, // between bigger halls and stronger troops, two days from each
  grand: { day: 32, icon: '🪜', name: 'Bigger homes for troops', news: '✨ New in the Builder’s Yard: your troops’ home can grow, and stronger soldiers move in.' },
  walls: { day: 34, icon: '🧱', name: 'Walls and shooter towers', news: '✨ New in the Builder’s Yard: defenses for your towns.' },
  raids: { day: 37, icon: '🥁', name: 'Raids on towns', news: '✨ New on the map: raiders. You’ll always see them coming, three days ahead.' }, // small raids start in month 2 [Sean 12/22]
  rivals: { day: 41, icon: '🤝', name: 'A neighbor', news: '✨ Rusty found footprints that aren’t ours, far from any town. Somebody else lives out there!' }, // a messenger comes on day 45 if the student hasn't found them [Sean 12/23]
  across: { day: 60, icon: '🗝️', name: 'Magic across the realms', news: '✨ New on the Lore Tree: spells that reach other realms. Rival rulers cast them, too!' },
  war: { day: 52, icon: '⚔️', name: 'War with a neighbor', news: '✨ Rusty is worried: rival rulers can send armies now. Gifts and treaties keep the peace.' }, // a neighbor always writes a week before marching [Sean 12/23]
  hexes: { day: 68, icon: '🙃', name: 'Hexes for a rival’s town', news: '✨ New on the Lore Tree: the town spells you know, turned inside out for a rival’s town.' },
  breach: { day: 72, icon: '🌻', name: 'Breaking a wall', news: '✨ New on the Lore Tree: Wallflowers, a spell that knocks down a rival’s wall.' },
  antonio: { day: 76, icon: '🐜', name: 'Count Antonio', news: '✨ Rusty found a note on the gate: “Lovely towns. So few guards.” Another ruler is out there, and he’s been counting!' }, // the two bolder rivals [Sean 12/24], a week apart
  peng: { day: 83, icon: '🐧', name: 'Emperor Peng', news: '✨ Snow fell on one hill last night, and a flag stands on top of it. One more ruler is out there!' },
};
export const FEATURES = Object.keys(OPENINGS) as FeatureId[];

/** What each building waits for. A new building needs a line here before this file compiles. */
export const BUILDING_OPENS: Record<BuildingId, FeatureId | null> = { hall: null, farm: null, lumber: 'goods', quarry: 'goods', dwelling: 'troops', market: 'market', stage: 'cheer', workshop: 'halls', tower: 'halls', palace: 'halls', wall: 'walls' };

/**
 * A realm's guide: tips already met ([the day it showed, the day the student did the thing]; 0 for never), and
 * whether everything is open from the start. `from`: a realm older than the guide, and the day it started counting.
 * Missing (rules and tests that build a realm by hand): all open.
 */
export interface Guide { all?: true; from?: number; seen: Record<string, [number, number]> }

/** Days since the first town was planted, counting that day as 1; 0 before it. */
export const ageOf = (r: Realm): number => (r.towns.length ? Math.max(1, r.day - Math.min(...r.towns.map((t) => t.founded)) + 1) : 0);
export const isOpen = (r: Realm, f: FeatureId): boolean => !r.guide || !!r.guide.all || ageOf(r) >= OPENINGS[f].day;
export const buildingOpen = (r: Realm, id: BuildingId): boolean => { const f = BUILDING_OPENS[id]; return !f || isOpen(r, f) || r.towns.some((t) => t.built.includes(id)); };
/** What opened between yesterday and this morning. */
export const openedToday = (was: Realm, now: Realm): FeatureId[] => FEATURES.filter((f) => !isOpen(was, f) && isOpen(now, f));
