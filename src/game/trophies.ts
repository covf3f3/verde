/**
 * Verde · trophies (M3u) [Sean 12/27, 9:35 PM]: "we don't have an achievements feature, which we should definitely include. Could be
 * accessible from the growth tab. Kids love getting achievements, with a little pop up trophy notification."
 *
 * A trophy says what the student did, in plain words. The rules (Claude's, open for Sean):
 * - The math shelf is for habits worth having: winning a problem back, opening 💡, landing a pin, catching an advisor's mistake,
 *   passing a step. None is for speed, for getting everything right, or for doing a lot of problems, and none says "mastered".
 * - **The Flawless shelf is the one place for getting everything right (M5b) [Sean 12/31, 3:07 PM: "I think one miss should never cost a bout, but there are
 *   trophies that you can only get for getting a perfect combo string, all of a specific level of difficulty on beat, perfect battle (no damage taken),
 *   etc."].** It's all battles and drums, never the realm's math cards. At a pace the teacher set, right is on the beat, so all but the string can be
 *   earned there, and the string isn't shown. None of them is needed to open any fighter in the arena (`arenaDone`).
 * - A trophy gives nothing but the trophy: no gold and no strength (design doc §2.7).
 * - Each is earned once, by the student and not the realm: they come along to every realm (CARRIED in player.ts).
 * - A trophy about something that hasn't opened isn't mentioned (`waits`, `when`), and the surprises stay a "?" until they're earned.
 *
 * Each one is worked out from what the realm already remembers, so an older realm has its trophies the first time it opens.
 * Pure rules with no screen code; trophyview.ts shows them.
 */
import { UNITS, type UnitId } from './army';
import { hallLevel } from './halls';
import { unpackBits } from './island';
import { mistakesFixed, stepsPassed } from './mathmove';
import { isOpen, type FeatureId } from './opens';
import { goldOf, realmTroops, type Feat, type Realm } from './realm';
import { friendlyAt, FRIEND_NEEDS } from './rivals';
import { owned } from './gear';
import { factsGot, steady } from './facts';
import { RANKS, TIERS, arenaGames, farOf, roundsOf } from './arena';
import type { PlantId } from './steps';
import { SKILLS } from '../math/skills';
import type { SkillId } from '../math/problem';

export type ShelfId = 'math' | 'drums' | 'arena' | 'perfect' | 'realm' | 'quest' | 'magic' | 'friends' | 'surprise';
/** The shelves, in order. `color` is the cup's band in the game's own drawing. */
export const SHELVES: Record<ShelfId, { icon: string; name: string; color: string }> = {
  math: { icon: '🌱', name: 'Math', color: '#7fd36b' }, drums: { icon: '🥁', name: 'Drums', color: '#a86be0' }, arena: { icon: '🏟️', name: 'Arena', color: '#e0b13c' }, perfect: { icon: '💎', name: 'Flawless', color: '#8fe3ff' }, realm: { icon: '🏡', name: 'Realm', color: '#e8894a' }, quest: { icon: '🧭', name: 'Quests', color: '#6aa9e8' },
  magic: { icon: '🔮', name: 'Magic', color: '#b48be8' }, friends: { icon: '🤝', name: 'Friends', color: '#f08bb0' }, surprise: { icon: '❓', name: 'Surprises', color: '#4cc7b5' },
};
export const SHELF_IDS = Object.keys(SHELVES) as ShelfId[];

export interface Trophy {
  id: string; shelf: ShelfId; icon: string; name: string;
  how: string; // what to do, before it's earned
  did: string; // what the student did, once it is
  ownHow?: string; ownDid?: string; // the same, for a student whose teacher set their own pace (M5b)
  count: (r: Realm) => number; need: number;
  waits?: FeatureId; // not mentioned until this opens
  when?: (r: Realm) => boolean; // nor until this is true
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const most = (xs: number[]): number => Math.max(0, ...xs);
const rivals = (r: Realm) => r.rivals ?? [];
const met = (r: Realm): number => rivals(r).filter((v) => v.met !== undefined).length;
const feat = (r: Realm, f: Feat): number => r.feats?.[f] ?? 0;
const arenaOpen = (r: Realm): boolean => arenaGames(r).length > 0, jamOpen = (r: Realm): boolean => arenaGames(r).includes('jam');
let sawMap = '', mapSize = 0; // counting the map's hexes takes a moment, so it's done once for each map
const hexesSeen = (r: Realm): number => { if (r.explored !== sawMap) { sawMap = r.explored; mapSize = unpackBits(r.explored).size; } return mapSize; };

export const TROPHIES: Trophy[] = [
  // What a student does with the math.
  { id: 'star', shelf: 'math', icon: '⭐', name: 'First Star', how: 'Pass a step on any plant.', did: 'You passed your first step.', need: 1, count: (r) => sum((Object.keys(SKILLS) as SkillId[]).map((s) => stepsPassed(r, s))) + (r.facts?.steps.length ?? 0) },
  { id: 'statue', shelf: 'math', icon: '🗿', name: 'Set in Stone', how: 'Pass every step on one plant, and see its statue in your town.', did: 'Your first statue stands in your town.', need: 1, count: (r) => r.unveiled?.length ?? 0 },
  { id: 'statues', shelf: 'math', icon: '🏛️', name: 'Statue Garden', how: 'Have 5 statues in your town.', did: 'You have 5 statues in your town.', need: 5, count: (r) => r.unveiled?.length ?? 0, when: (r) => !!r.unveiled?.length },
  { id: 'back', shelf: 'math', icon: '🔁', name: 'Won It Back', how: 'Win back a problem you missed.', did: 'You won back a problem you missed.', need: 1, count: (r) => sum(Object.values(r.wins ?? {}).map((w) => w![0])) },
  { id: 'fixer', shelf: 'math', icon: '🔧', name: 'Mistake Fixer', how: 'Fix 10 mistakes, on a second try or by winning one back.', did: 'You fixed 10 mistakes.', need: 10, count: mistakesFixed },
  { id: 'help', shelf: 'math', icon: '💡', name: 'Good Question', how: 'Open 💡 on a problem, then solve it.', did: 'You opened 💡 and solved the problem.', need: 1, count: (r) => sum(Object.values(r.tally).flat().map((row) => row[2] ?? 0)) },
  { id: 'pins', shelf: 'math', icon: '📍', name: 'Right on the Spot', how: 'Land 10 pins close to where the number lives.', did: 'You landed 10 pins close to where the number lives.', need: 10, count: (r) => r.pins?.close ?? 0 },
  { id: 'catch', shelf: 'math', icon: '👁️', name: 'Not So Fast!', how: 'Catch a mistake in an advisor’s work.', did: 'You caught a mistake in an advisor’s work.', need: 1, count: (r) => r.insight?.wrong[0] ?? 0, waits: 'insight' },
  // The drums (M5): each is about knowing a fact, or coming back to one. The rhythm has one, for its patterns and never for speed.
  { id: 'beat', shelf: 'drums', icon: '🥁', name: 'First Beat', how: 'Play a math fact on the drums.', did: 'You played your first math fact on the drums.', need: 1, count: (r) => (r.facts ? r.facts.beat[0] + r.facts.beat[1] + r.facts.own[0] : 0), when: (r) => !!r.facts },
  { id: 'comeback', shelf: 'drums', icon: '💪', name: 'Comeback Beat', how: 'Miss a fact, and then have it come back right away.', did: 'You missed a fact, and now it comes back right away.', need: 1, count: (r) => Object.values(r.facts?.by ?? {}).filter((f) => f[5] > 0 && steady(f)).length, when: (r) => !!r.facts },
  { id: 'around', shelf: 'drums', icon: '🔄', name: 'Turn It Around', how: 'Have a fact come back both ways: 3 × 9 and 27 ÷ 3.', did: 'You know a fact both ways: multiplied and divided.', need: 1, count: (r) => Object.entries(r.facts?.by ?? {}).filter(([k, f]) => k !== '0x0' && f[12]).length, when: (r) => !!r.facts },
  { id: 'half-table', shelf: 'drums', icon: '🌓', name: 'Half the Table', how: 'Have 61 of the 121 facts come back right away.', did: '61 facts come back to you right away.', need: 61, count: (r) => factsGot(r.facts), when: (r) => !!r.facts },
  { id: 'table', shelf: 'drums', icon: '🌕', name: 'The Whole Table', how: 'Have all 121 facts come back right away.', did: 'All 121 facts come back to you right away.', need: 121, count: (r) => factsGot(r.facts), when: (r) => factsGot(r.facts) >= 61 },
  { id: 'groove', shelf: 'drums', icon: '🎶', name: 'In the Groove', how: 'Play well enough to hear all four of the drummer’s rhythms.', did: 'You play to all four of the drummer’s rhythms.', need: 4, count: (r) => (r.facts && r.facts.beat[0] ? Math.min(4, r.facts.level + 1) : 0), when: (r) => !!r.facts?.beat[0] && r.teacher.pace !== 'own' && r.facts.pace !== 'own' },
  { id: 'everywhere', shelf: 'drums', icon: '🪘', name: 'All Around the Realm', how: 'Play along with a crew, a spell, a harvest and a neighbor.', did: 'You played along with a crew, a spell, a harvest and a neighbor.', need: 4, count: (r) => Object.values(r.songs?.n ?? {}).filter(Boolean).length, waits: 'rivals', when: (r) => !!r.songs }, // M5c
  { id: 'shield', shelf: 'drums', icon: '🛡️', name: 'Shield Up', how: 'Block 10 attacks with the right answer.', did: 'You blocked 10 attacks with the right answer.', need: 10, count: (r) => (r.facts?.guard?.[0] ?? 0) + (r.facts?.guard?.[1] ?? 0), when: (r) => !!r.facts?.guard },
  // Flawless (M5b): the drums, a jam and a battle with nothing missed.
  { id: 'string', shelf: 'perfect', icon: '🔗', name: 'Three in One Breath', how: 'Play a whole combo string on the beat, all three facts.', did: 'You played all three facts of a combo string on the beat.', need: 1, count: (r) => r.facts?.strings ?? 0, when: (r) => jamOpen(r) && r.teacher.pace !== 'own' },
  // Each is a level of the endless jam (M5e) with as many facts as its name says: 5, 10, 12 and the Hydra's 15. A save from before it may have earned one already.
  ...([['one', '🥚', 'Every Single Beat', 1], ['two', '🐣', 'Ten for Ten', 5], ['three', '🐥', 'A Dozen in Time', 7], ['four', '🦢', 'Fifteen and Flawless', 9]] as const).map(([id, icon, name, n], k): Trophy => ({ id: `clean-${id}`, shelf: 'perfect', icon, name, how: `Play every fact of drum jam level ${n} on the beat, blocks too.`, did: `You played drum jam level ${n} with every fact on the beat.`, ownHow: `Get every fact of drum jam level ${n} right, blocks too.`, ownDid: `You played drum jam level ${n} with every fact right.`, need: 1, count: (r) => (r.arena?.sweet?.includes(n) || Math.max(...(r.arena?.best[k] ?? [0, 0])) >= RANKS[k].facts ? 1 : 0), when: jamOpen })),
  { id: 'wild', shelf: 'perfect', icon: '🌺', name: 'Wild Growth', how: 'Reach SSS in a drum jam: block, then hit back on the beat.', did: 'You reached SSS in a drum jam.', ownHow: 'Reach SSS in a drum jam: block, then hit back.', need: 1, count: (r) => ([...(r.arena?.tiers ?? []), r.arena?.rank ?? 0].some((t) => t === TIERS.length - 1) ? 1 : 0), when: jamOpen },
  { id: 'untouched', shelf: 'perfect', icon: '🍃', name: 'Not a Leaf Out of Place', how: 'Win a level of the drum jam without taking a hit.', did: 'You won a level of the drum jam without taking a hit.', need: 1, count: (r) => r.arena?.clean ?? 0, when: jamOpen },
  { id: 'scratch', shelf: 'perfect', icon: '✨', name: 'Not a Scratch', how: 'Win a battle out in the world without one hit landing on your soldiers.', did: 'You won a battle, and not one hit landed on your soldiers.', need: 1, count: (r) => feat(r, 'unhurt'), waits: 'troops' },
  // The practice arena (M5) [Sean 12/31: "it's a separate game mode that doesn't really give them gold or anything, just trophies"].
  { id: 'warm-up', shelf: 'arena', icon: '🎬', name: 'Warm-Up Act', how: 'Play 5 rounds in the practice arena.', did: 'You played 5 rounds in the practice arena.', need: 5, count: (r) => roundsOf(r), when: arenaOpen },
  { id: 'back-again', shelf: 'arena', icon: '📅', name: 'Back for More', how: 'Practice in the arena on 3 different days.', did: 'You practiced in the arena on 3 different days.', need: 3, count: (r) => r.arena?.days ?? 0, when: arenaOpen },
  { id: 'every-game', shelf: 'arena', icon: '🎪', name: 'One of Everything', how: 'Play all 5 games in the practice arena.', did: 'You played all 5 games in the practice arena.', need: 5, count: (r) => Object.values(r.arena?.n ?? {}).filter(Boolean).length, when: (r) => arenaGames(r).length === 5 },
  { id: 'second-row', shelf: 'arena', icon: '🥉', name: 'Second Row', how: 'Beat the Thistle Wolf, level 3 of the drum jam.', did: 'You beat the Thistle Wolf, level 3 of the drum jam.', need: 3, count: (r) => Math.min(3, farOf(r.arena)), when: jamOpen },
  { id: 'front-row', shelf: 'arena', icon: '🥈', name: 'Front Row', how: 'Beat the Rock Golem, level 6 of the drum jam.', did: 'You beat the Rock Golem, level 6 of the drum jam.', need: 6, count: (r) => Math.min(6, farOf(r.arena)), when: jamOpen },
  { id: 'center-stage', shelf: 'arena', icon: '🥇', name: 'Center Stage', how: 'Beat the Hydra, level 9 of the drum jam.', did: 'You beat the Hydra, level 9 of the drum jam.', need: 9, count: (r) => Math.min(9, farOf(r.arena)), when: jamOpen },
  // What the realm grows into.
  { id: 'roots', shelf: 'realm', icon: '🏡', name: 'Put Down Roots', how: 'Plant your first town.', did: 'You planted your first town.', need: 1, count: (r) => r.towns.length },
  { id: 'harvest', shelf: 'realm', icon: '🌾', name: 'First Harvest', how: 'Collect your taxes on Harvest Day.', did: 'You collected your first taxes.', need: 1, count: (r) => (r.towns.length ? Math.floor(r.day / 7) - (r.harvest === 'waiting' ? 1 : 0) : 0) },
  { id: 'hammers', shelf: 'realm', icon: '🔨', name: 'Busy Hammers', how: 'Have 6 buildings in one town.', did: 'One of your towns has 6 buildings.', need: 6, count: (r) => most(r.towns.map((t) => t.built.length)) },
  { id: 'branch', shelf: 'realm', icon: '🌿', name: 'Branching Out', how: 'Have 2 towns at once.', did: 'Your realm has 2 towns.', need: 2, count: (r) => r.towns.length, waits: 'seedlings' },
  { id: 'encore', shelf: 'realm', icon: '🎪', name: 'Encore!', how: 'Hold one of BB’s festivals.', did: 'You held a festival with BB.', need: 1, count: (r) => (r.festival && !r.festival.gift ? 1 : 0), waits: 'festival' },
  { id: 'city', shelf: 'realm', icon: '🏙️', name: 'Big City', how: 'Grow a town to 15 citizens.', did: 'One of your towns has 15 citizens.', need: 15, count: (r) => most(r.towns.map((t) => t.citizens)), waits: 'halls' },
  { id: 'top', shelf: 'realm', icon: '🪜', name: 'All the Way Up', how: 'Raise a Town Hall to level 4.', did: 'You raised a Town Hall to level 4.', need: 4, count: (r) => most(r.towns.map(hallLevel)), waits: 'halls' },
  { id: 'palace', shelf: 'realm', icon: '👑', name: 'Fit for a Ruler', how: 'Build the palace in your first town.', did: 'You built the palace.', need: 1, count: (r) => (r.towns.some((t) => t.built.includes('palace')) ? 1 : 0), when: (r) => most(r.towns.map(hallLevel)) > 3 },
  // What the ruler and the army do.
  { id: 'claim', shelf: 'quest', icon: '🪚', name: 'Claimed It!', how: 'Claim a sawmill or a stone pit.', did: 'You claimed your first spot on the map.', need: 1, count: (r) => r.claimed.length },
  { id: 'win', shelf: 'quest', icon: '⚔️', name: 'First Victory', how: 'Win a battle.', did: 'Your army won its first battle.', need: 1, count: (r) => feat(r, 'won'), waits: 'battles' },
  { id: 'wise', shelf: 'quest', icon: '🧭', name: 'Not Today', how: 'Work out Rusty’s report, and back off from a stronger group.', did: 'You backed off from a stronger group.', need: 1, count: (r) => feat(r, 'wise'), waits: 'battles' },
  { id: 'odds', shelf: 'quest', icon: '🎯', name: 'Against the Odds', how: 'Win a battle when the monsters’ strength is greater than yours.', did: 'You beat monsters whose strength was greater than yours.', need: 1, count: (r) => feat(r, 'odds'), waits: 'battles' },
  { id: 'gate', shelf: 'quest', icon: '🏰', name: 'Hold the Gate', how: 'Hold off raiders at a town’s gate.', did: 'Your town held off the raiders.', need: 1, count: (r) => r.raids?.held ?? 0, waits: 'raids' },
  { id: 'find', shelf: 'quest', icon: '🎁', name: 'Finders Keepers', how: 'Find an artifact.', did: 'You found your first artifact.', need: 1, count: (r) => owned(r).length, waits: 'troops' },
  { id: 'hunter', shelf: 'quest', icon: '🎒', name: 'Treasure Hunter', how: 'Find 10 artifacts.', did: 'You found 10 artifacts.', need: 10, count: (r) => owned(r).length, when: (r) => owned(r).length > 0 },
  { id: 'map', shelf: 'quest', icon: '🗺️', name: 'Map Maker', how: 'Clear the fog from 1,500 hexes.', did: 'You cleared the fog from 1,500 hexes.', need: 1500, count: hexesSeen },
  // The Lore Tree and its spells.
  { id: 'bloom', shelf: 'magic', icon: '🌸', name: 'First Bloom', how: 'Learn a spell on the Lore Tree.', did: 'Your first spell bloomed on the Lore Tree.', need: 1, count: (r) => r.magic?.known.length ?? 0, waits: 'lore' },
  { id: 'charm', shelf: 'magic', icon: '✨', name: 'Abracadabra', how: 'Cast a spell on one of your towns.', did: 'You cast a spell on one of your towns.', need: 1, count: (r) => sum(r.towns.map((t) => t.enchants?.length ?? 0)), waits: 'lore' },
  { id: 'summon', shelf: 'magic', icon: '🐾', name: 'New Best Friend', how: 'Summon a creature with a spell.', did: 'You summoned a creature with a spell.', need: 1, count: (r) => sum(Object.entries(realmTroops(r)).map(([u, n]) => (UNITS[u as UnitId].summoned ? n! : 0))), waits: 'lore' },
  { id: 'world', shelf: 'magic', icon: '🌍', name: 'Whole Wide World', how: 'Cast a spell over the whole world.', did: 'You cast a spell over the whole world.', need: 1, count: (r) => r.magic?.globals.length ?? 0, waits: 'lore' },
  { id: 'tree', shelf: 'magic', icon: '🌳', name: 'Full Bloom', how: 'Learn 12 spells, and see the Lore Tree full grown.', did: 'You learned 12 spells, and your Lore Tree is full grown.', need: 12, count: (r) => r.magic?.known.length ?? 0, waits: 'lore' },
  { id: 'breaker', shelf: 'magic', icon: '🗝️', name: 'Spell Unspelled', how: 'Break a rival ruler’s spell.', did: 'You broke a rival ruler’s spell.', need: 1, count: (r) => r.magic?.locks?.[1] ?? 0, waits: 'across' },
  // The other rulers.
  { id: 'hello', shelf: 'friends', icon: '👋', name: 'Nice to Meet You', how: 'Meet another ruler.', did: 'You met another ruler.', need: 1, count: met, waits: 'rivals' },
  { id: 'gifts', shelf: 'friends', icon: '💝', name: 'Good Neighbor', how: 'Send 5 gifts to other rulers.', did: 'You sent 5 gifts to other rulers.', need: 5, count: (r) => sum(rivals(r).map((v) => v.gifts)), when: (r) => met(r) > 0 },
  { id: 'treaty', shelf: 'friends', icon: '📜', name: 'Ink and Ribbon', how: 'Sign a peace treaty.', did: 'You signed a peace treaty.', need: 1, count: (r) => sum(rivals(r).map((v) => v.treaties)), when: (r) => met(r) > 0 },
  { id: 'true', shelf: 'friends', icon: '💛', name: 'True Friend', how: 'Become true friends with another ruler.', did: 'You and another ruler are true friends.', need: 1, count: (r) => rivals(r).filter((v) => v.trust >= FRIEND_NEEDS).length, when: (r) => met(r) > 0 },
  { id: 'circle', shelf: 'friends', icon: '🫶', name: 'Friends All Around', how: 'Be friendly with 3 rulers at once.', did: 'You’re friendly with 3 rulers at once.', need: 3, count: (r) => rivals(r).filter((v) => v.met !== undefined && v.trust >= friendlyAt(v.id)).length, when: (r) => met(r) > 1 },
  // Surprises: a "?" until they happen.
  { id: 'reader', shelf: 'surprise', icon: '📖', name: 'Close Reader', how: '', did: 'You found the proof in one of Old Man Chekhovsky’s stories.', need: 1, count: (r) => sum((r.reading ?? []).slice(0, 3)) },
  { id: 'dragon', shelf: 'surprise', icon: '🐉', name: 'Dragon’s Best Friend', how: '', did: 'A Dragonling lives in your realm.', need: 1, count: (r) => realmTroops(r).dragonling ?? 0 },
  { id: 'star-blade', shelf: 'surprise', icon: '🌠', name: 'Wish Come True', how: '', did: 'You hold a blade made from a falling star.', need: 1, count: (r) => (owned(r).includes('starsteel-blade') ? 1 : 0) },
  { id: 'nines', shelf: 'surprise', icon: '🪙', name: 'Nine, Nine, Nine', how: '', did: 'Your treasury held 9 gold, 9 silver and 9 copper: 9.99.', need: 1, count: (r) => (goldOf(r).toDecimal() === '9.99' ? 1 : 0) },
  { id: 'full', shelf: 'surprise', icon: '🎖️', name: 'Room for One More?', how: '', did: 'All 7 places in your ruler’s army were full.', need: 1, count: (r) => (r.army.every(Boolean) ? 1 : 0) },
  { id: 'hundred', shelf: 'surprise', icon: '🎂', name: 'Happy Hundredth', how: '', did: 'Your realm is 100 days old.', need: 1, count: (r) => (r.day >= 100 ? 1 : 0) },
];
/** Its words for this student: what to do, and what they did. */
export const saysOf = (r: Realm, t: Trophy): { how: string; did: string } => (r.teacher.pace === 'own' ? { how: t.ownHow ?? t.how, did: t.ownDid ?? t.did } : t);
export const trophyOf = (id: string): Trophy | undefined => TROPHIES.find((t) => t.id === id);

/** One more of something that leaves nothing else behind to count. */
export const noteFeat = (r: Realm, f: Feat): Realm => ({ ...r, feats: { ...r.feats, [f]: (r.feats?.[f] ?? 0) + 1 } });

export const hasTrophy = (r: Realm, id: string): boolean => !!r.trophies?.[id];
/** Whether a trophy is on its shelf yet: one about something that hasn't opened isn't mentioned. */
export const shown = (r: Realm, t: Trophy): boolean => hasTrophy(r, t.id) || t.shelf === 'surprise' || ((!t.waits || isOpen(r, t.waits)) && (!t.when || t.when(r)));
/** Whether a student has every arena trophy there is for them: then any unit can be their fighter there (M5, arena.ts). */
export const arenaDone = (r: Realm): boolean => { const all = TROPHIES.filter((t) => t.shelf === 'arena' && shown(r, t)); return all.length > 3 && all.every((t) => hasTrophy(r, t.id)); };
/** The shelves with something on them so far: a new student isn't shown an empty one for magic or other rulers. */
export const shelvesShown = (r: Realm): ShelfId[] => SHELF_IDS.filter((s) => TROPHIES.some((t) => t.shelf === s && shown(r, t)));
/** How far along: never more than it takes. */
export const progressOf = (r: Realm, t: Trophy): number => Math.max(0, Math.min(t.need, t.count(r)));

/** The realm with any trophies it has just earned, each waiting for its pop-up. The same realm if there are none. */
export function award(r: Realm, now: number): Realm {
  const fresh = TROPHIES.filter((t) => !hasTrophy(r, t.id) && t.count(r) >= t.need);
  return fresh.length ? { ...r, trophies: { ...r.trophies, ...Object.fromEntries(fresh.map((t) => [t.id, [now, 0] as [number, number]])) } } : r;
}
/** Trophies whose pop-up hasn't shown, the oldest first. */
export const waitingTrophies = (r: Realm): Trophy[] => TROPHIES.filter((t) => r.trophies?.[t.id]?.[1] === 0).sort((a, b) => r.trophies![a.id][0] - r.trophies![b.id][0]);
export const popped = (r: Realm, ids: string[]): Realm => ({ ...r, trophies: { ...r.trophies, ...Object.fromEntries(ids.map((id) => [id, [r.trophies![id][0], 1] as [number, number]])) } });
export const trophyCount = (r: Realm): number => TROPHIES.filter((t) => hasTrophy(r, t.id)).length;

/** Statues collected that the student hasn't seen appear in town yet [Sean 12/27: "a cool little highlight animation when you go to your capital and see your keepsake statue appear for the first time"]. */
export const toUnveil = (r: Realm): PlantId[] => r.keepsakes.filter((s) => !(r.unveiled ?? []).includes(s));
export const unveiled = (r: Realm, ids: PlantId[]): Realm => ({ ...r, unveiled: [...(r.unveiled ?? []), ...ids] });
