/**
 * Verde · just-in-time tips (M2q) [Sean 12/22]: "these should be delivered just-in-time… avoid over explaining
 * at any point but especially early on. Nothing sucks the fun out of game night like having to listen to
 * someone explain the rules for 20 minutes before you even get to start playing."
 *
 * The rules (tests/guide.test.ts keeps them):
 * - A tip shows the first time its thing matters, on the thing itself, and never before.
 * - One idea, 20 words or fewer. One tip at a time, and at most a few a day.
 * - It never blocks. The game keeps working under it, and doing the thing closes it. (In a study of 45,000
 *   players, making them do the step first didn't help, and tips in the moment beat a manual up front.)
 * - It never leads to a dead end: a tip to build or train waits until the realm can pay for it.
 * - Someone who already did the thing never sees its tip.
 * - It shows once. ❔ beside the bottom line shows a screen's tips again, for anyone who forgot or was away.
 *
 * Standing rule [Sean 12/22]: every new feature ships with its tip here, or a line in EXPLAINS_ITSELF that
 * says why it needs none. No screen code: guideview.ts draws them, and city.ts asks which one is due.
 */
import { FIRST_UNITS, SECOND_UNIT, TRAINS, UNITS, armySize, countsOf, quirkOf, type UnitId } from './army';
import type { RulerChoice } from './data';
import { distance, idx } from './island';
import { fightMagic, homeProblem } from './magic';
import { spell } from './spells';
import type { Advisor } from './mathmove';
import { GRAND, PALACES, hallLevel, nestLevel, wallLevel } from './halls';
import { CONTENT, SHOWS, ownMood } from './mood';
import { FEATURES, OPENINGS, ageOf, isOpen, type FeatureId, type Guide } from './opens';
import { Q } from '../math/rational';
import { foodDay, goldOf, buildProblem, buildingFor, canGrowNest, isClaimed, isHarvestDay, jobCount, movesPerDay, nextTo, realmTroops, recruitUnit, seedlingProblem, festivalProblem, magicView, moodIn, isFull, offered, partWaiting, queueOf, toBuild, exploredSet, sites, trainProblem, trainsLevel, newMagic, type BuildingId, type Realm } from './realm';
import { rewardsWaiting } from './rewards';
import { atGate, raidOf, raidTown } from './raids';
import { FAVOR_COST, insightOf } from './insight';
import { hasGear, kitOf } from './gear';
import { atPeace, metRivals } from './rivals';
import { tempted } from './war';
import { breakProblem, hexesKnown, onYou } from './across';

/** Where a tip shows: a realm screen, a math card, or a battle. */
export type TipPlace = 'island' | 'town' | 'yard' | 'hall' | 'market' | 'troops' | 'tree' | 'book' | 'raid' | 'neighbor' | 'gear' | 'card' | 'fight';

export type LessonId = 'seedling' | 'plant' | 'farm' | 'night' | 'farmers' | 'explore' | 'ruler' | 'claim' | 'goods' | 'realm' | 'numbers' | 'platinum' | 'caravan' | 'gift' | 'help'
  | 'nest' | 'train' | 'take' | 'foe' | 'relic' | 'gear' | 'battle' | 'market' | 'lore' | 'research' | 'power' | 'cast' | 'home' | 'sprout' | 'battlespell' | 'wait' | 'side' | 'stage' | 'show' | 'festival' | 'hall' | 'part' | 'workshop' | 'laborer' | 'tower' | 'palace' | 'grand' | 'second' | 'third' | 'fourth' | 'quirk' | 'trick' | 'shooter' | 'charge' | 'wall' | 'raid' | 'gate' | 'favor' | 'neighbor' | 'war' | 'breaker' | 'hex' | 'breach' | 'weaktown' | 'tribute';

export interface Lesson {
  id: LessonId; on: TipPlace; who: Advisor;
  feature?: FeatureId; // what it teaches; tips with none belong to the town and the farm, open from day 1
  text: (r: Realm, ruler: RulerChoice) => string;
  at: string | ((r: Realm) => string); // the thing it points to, as a CSS selector; if it isn't on screen, no tip
  when: (r: Realm, ruler: RulerChoice) => boolean; // it matters now
  done: (r: Realm, ruler: RulerChoice) => boolean; // the student has done it (then it never shows, or it's finished)
  tap?: true; // tapping the control is doing it
}

const hexAt = (h: { x: number; y: number } | null) => (h ? `.hex[data-i="${idx(h)}"]` : '');
const going = (r: Realm, id: string) => r.works.some((w) => w.id === id) || (id !== 'hall' && r.towns.some((t) => t.built.includes(id as never)));
/** The first town with a big build's part waiting for the student, or -1. */
const partTown = (r: Realm) => r.towns.findIndex((_t, i) => !!partWaiting(r, i));
/** The dwelling has grown, or is growing (M2y). */
const grown = (r: Realm) => r.works.some((w) => w.id === 'dwelling' && w.level === 2) || r.towns.some((t) => nestLevel(t) > 1);
/** The first town could start it now: a tip never leads to "not enough gold". */
const canBuild = (r: Realm, ruler: RulerChoice, id: BuildingId) => !buildProblem(r, first(r), buildingFor(id, ruler.people), ruler.people);
const first = (r: Realm) => r.towns[0];
/** The first town's land can have neither a lumber camp nor a quarry (M3v): about 1 start in 5. */
const noCamps = (r: Realm) => !nextTo(r, first(r), 'forest') && !nextTo(r, first(r), 'hills');
/** One of these in the realm, or in training. */
const hasUnit = (r: Realm, id: UnitId) => (realmTroops(r)[id] ?? 0) > 0 || r.towns.some((t) => !!t.training && queueOf(t.training).some((q) => q.unit === id));
const away = (r: Realm) => !!r.hero && !!first(r) && (r.hero.x !== first(r).x || r.hero.y !== first(r).y);
const spells = (r: Realm) => (r.magic?.known.length ?? 0) > 0;
const cast = (r: Realm) => !!r.magic && (!!r.magic.charging || r.magic.globals.length > 0 || r.towns.some((t) => (t.enchants ?? []).length > 0));

/** The town that tempts Count Antonio today, or -1 (M3i, war.ts). */
const weakTown = (r: Realm) => { const v = metRivals(r).find((x) => x.id === 'antonio'); return v && !v.hello ? tempted(r, v) : -1; };

/** In order: on a screen, the first one due is the one that shows. */
export const LESSONS: Lesson[] = [
  { id: 'seedling', on: 'island', who: 'rusty', at: '.seedling', text: () => 'This is your Seedling. Tap a hex to look, then tap it again to walk there.',
    when: (r) => !!r.seedling, done: (r, ruler) => r.towns.length > 0 || r.day > 1 || r.movesLeft < movesPerDay(ruler) },
  { id: 'plant', on: 'island', who: 'bb', at: '.site .go', text: () => 'Like this spot? Plant your first town here.',
    when: (r) => !!r.seedling, done: (r) => r.towns.length > 0 },
  { id: 'farm', on: 'town', who: 'bb', at: '.plotbtn[data-b="farm"]', text: () => 'Citizens need food. Tap here to build a farm.', tap: true,
    when: () => true, done: (r) => going(r, 'farm') },
  { id: 'night', on: 'town', who: 'cornelius', at: '.bar .go.big', text: () => 'Citizens work at night. End the day, and watch the farm grow.', tap: true,
    when: (r) => r.works.length > 0, done: (r) => ageOf(r) > 1 },
  { id: 'farmers', on: 'town', who: 'bb', at: '.folk:not(.farmer)', text: () => 'The farm is open! Tap citizens to make farmers, until your food arrow points up.', // the first soldiers eat, too, so one farmer isn't enough any more (M5h)
    when: (r) => first(r).built.includes('farm') && !r.opened.length, done: (r) => r.towns.some((t) => jobCount(t, 'farmer') > 0) && !foodDay(r).makes.lt(foodDay(r).eats) },
  { id: 'caravan', on: 'town', who: 'hank', at: '.caravan', text: () => 'Happy Harvest Day! My caravan is here. Tap it to trade.', tap: true,
    when: (r) => isHarvestDay(r.day), done: (r) => r.traded.day > 0 },
  { id: 'goods', on: 'town', who: 'cornelius', feature: 'goods', at: (r) => (noCamps(r) ? '.gomap' : '.plotbtn[data-b="lumber"]:not(.needs), .plotbtn[data-b="quarry"]:not(.needs)'), tap: true,
    text: (r) => (noCamps(r) ? 'No forest or hills touch this town, so claim a sawmill on the map. It sends you wood every day.' : nextTo(r, first(r), 'forest') ? 'There’s forest next door. A lumber camp brings you wood every day.' : 'There are hills next door. A quarry brings you stone every day.'),
    when: (r, ruler) => isOpen(r, 'goods') && ((noCamps(r) && !isOpen(r, 'troops')) || canBuild(r, ruler, 'lumber') || canBuild(r, ruler, 'quarry')), done: (r) => going(r, 'lumber') || going(r, 'quarry') || (noCamps(r) && r.claimed.length > 0) },
  { id: 'nest', on: 'town', who: 'rusty', feature: 'troops', at: '.plotbtn[data-b="dwelling"]', tap: true,
    text: (_r, ruler) => { const home = UNITS[recruitUnit(ruler)].home!; return `Want a bigger army? Build ${/^[AEIOU]/.test(home) ? 'an' : 'a'} ${home}, and we can train more soldiers.`; },
    when: (r, ruler) => isOpen(r, 'troops') && canBuild(r, ruler, 'dwelling'), done: (r) => going(r, 'dwelling') },
  { id: 'market', on: 'town', who: 'hank', feature: 'market', at: '.plotbtn[data-b="market"]', text: () => 'Build a market, and I’ll set up shop here. Then we can trade every day.', tap: true,
    when: (r, ruler) => isOpen(r, 'market') && canBuild(r, ruler, 'market'), done: (r) => going(r, 'market') },
  { id: 'lore', on: 'town', who: 'cornelius', feature: 'lore', at: '.magicbtn', text: () => 'A Lore Tree has sprouted! Tap here to grow your first spell.', tap: true,
    when: (r) => isOpen(r, 'lore'), done: (r) => !!r.magic?.research || spells(r) },
  { id: 'sprout', on: 'town', who: 'bb', feature: 'seedlings', at: '.goyard', tap: true,
    text: () => 'This town is big enough to grow a Seedling. Grow one in the Yard, and plant another town!',
    when: (r) => isOpen(r, 'seedlings') && r.towns.some((_t, i) => !seedlingProblem(r, i)), done: (r) => (r.seedlings ?? []).length > 0 || r.towns.length > 1 },
  { id: 'stage', on: 'town', who: 'bb', feature: 'cheer', at: '.plotbtn[data-b="stage"]', tap: true,
    text: (_r, ruler) => `Big towns want a show! Past ${CONTENT} citizens, folks need cheering up. A ${SHOWS[ruler.people].stage} helps.`,
    when: (r, ruler) => isOpen(r, 'cheer') && first(r).citizens >= CONTENT && canBuild(r, ruler, 'stage'), done: (r) => going(r, 'stage') },
  { id: 'show', on: 'town', who: 'bb', feature: 'cheer', at: '.jobstep.entertainer .jobbtn.more:not(:disabled)', tap: true,
    text: (_r, ruler) => `Your town could use more cheer! Tap ＋ to make a ${SHOWS[ruler.people].one}, and watch its mood.`,
    when: (r) => first(r).built.includes('stage') && !r.opened.length && ownMood(first(r)) === 'gloomy' && !!magicView(r).cheer, done: (r) => r.towns.some((t) => jobCount(t, 'entertainer') > 0) }, // only while one would help
  { id: 'festival', on: 'town', who: 'bb', feature: 'festival', at: '.moodchip', tap: true,
    text: () => 'Only a festival makes a town joyful! Tap the mood, and I’ll throw one for the whole realm.',
    when: (r) => isOpen(r, 'festival') && !festivalProblem(r) && r.towns.some((t) => moodIn(t, magicView(r)) !== 'joyful'), done: (r) => !!r.festival && !r.festival.gift },
  { id: 'part', on: 'town', who: 'rusty', feature: 'halls', at: '.partbtn', tap: true,
    text: (r) => `The ${partWaiting(r, partTown(r))?.part ?? 'beams'} ${partWaiting(r, partTown(r))?.part === 'roof' ? 'is' : 'are'} ready! Tap here. Measure right, and the crew jumps ahead.`,
    when: (r) => partTown(r) >= 0, done: (r) => r.works.some((w) => (w.parts ?? []).length > 1) || r.towns.some((t) => hallLevel(t) > 2) },
  { id: 'hall', on: 'town', who: 'bb', feature: 'halls', at: '.halltag', tap: true,
    text: (r) => (isFull(r, first(r)) ? 'Your Town Hall is full! Tap it to build it bigger, so more citizens can move in.' : 'Your town is growing! Tap the Town Hall to build it bigger, before it runs out of room.'),
    when: (r) => isOpen(r, 'halls') && hallLevel(first(r)) === 1 && !buildProblem(r, first(r), toBuild(first(r), 'hall')), done: (r) => going(r, 'hall') || r.towns.some((t) => hallLevel(t) > 1) },
  { id: 'workshop', on: 'town', who: 'cornelius', feature: 'halls', at: '.plotbtn[data-b="workshop"]', tap: true,
    text: () => 'Your new Town Hall opens the Workshop! With tools, one citizen can do the work of two.',
    when: (r, ruler) => offered(r, 0, 'workshop') && canBuild(r, ruler, 'workshop'), done: (r) => going(r, 'workshop') },
  { id: 'laborer', on: 'town', who: 'rusty', feature: 'halls', at: '.jobstep.laborer .jobbtn.more:not(:disabled)', tap: true,
    text: () => 'The Workshop is open! Tap ＋ to make a laborer: twice the work, but no food.',
    when: (r) => first(r).built.includes('workshop') && !r.opened.length, done: (r) => r.towns.some((t) => jobCount(t, 'laborer') > 0) },
  { id: 'tower', on: 'town', who: 'cornelius', feature: 'halls', at: '.plotbtn[data-b="tower"]', tap: true,
    text: () => 'At last, a hall grand enough for a wizard! Build me a tower, and your spells will charge faster.',
    when: (r, ruler) => offered(r, 0, 'tower') && canBuild(r, ruler, 'tower'), done: (r) => going(r, 'tower') },
  { id: 'palace', on: 'town', who: 'bb', feature: 'halls', at: '.plotbtn[data-b="palace"]', tap: true,
    text: (_r, ruler) => `Only your Capital can build the ${PALACES[ruler.people].name}. There’s nothing else like it!`,
    when: (r, ruler) => offered(r, 0, 'palace') && canBuild(r, ruler, 'palace'), done: (r) => going(r, 'palace') },
  { id: 'grand', on: 'town', who: 'rusty', feature: 'grand', at: '.goyard', tap: true,
    text: (_r, ruler) => `Bigger soldiers want to move in! Build the ${GRAND.name[ruler.people]} in the Yard. It grows on the same spot.`,
    when: (r, ruler) => canGrowNest(r, first(r)) && !buildProblem(r, first(r), toBuild(first(r), 'dwelling', ruler.people), ruler.people), done: grown },
  { id: 'raid', on: 'town', who: 'rusty', feature: 'raids', at: '.raidbtn', tap: true,
    text: () => 'Raiders are coming! Tap here to see when they’ll arrive, and who will guard the town.',
    when: (r) => !!raidOf(r), done: () => false },
  { id: 'wall', on: 'town', who: 'rusty', feature: 'walls', at: (r) => (wallLevel(first(r)) ? '.walltag' : '.goyard'), tap: true,
    text: (_r, ruler) => (ruler.people === 'hive' ? 'Raiders will come one day. A Wax Wall makes them squeeze through one gate. Build it in the Yard.' : 'A thorn hedge grew round your town! Raiders have to squeeze through its gate, and its thorns hit back.'),
    when: (r, ruler) => isOpen(r, 'walls') && (ruler.people === 'bramble' ? wallLevel(first(r)) > 0 : canBuild(r, ruler, 'wall')), done: (r, ruler) => (ruler.people === 'hive' ? going(r, 'wall') : r.towns.some((t) => wallLevel(t) > 1)) },
  { id: 'favor', on: 'town', who: 'cornelius', feature: 'insight', at: '.goods .good',
    text: () => 'Your sharp eyes earned a favor! Tap any number up here, then Insight, to see what we can do.',
    when: (r, ruler) => insightOf(r, ruler).left >= FAVOR_COST, done: (r) => Object.values(r.insight?.spent ?? {}).some((n) => n! > 0) },
  { id: 'gift', on: 'town', who: 'bb', at: '.growthbtn', text: () => 'You passed a step in math! Tap the plant for your gift.', tap: true,
    when: (r) => rewardsWaiting(r) > 0, done: (r) => Object.values(r.gifts).some((n) => n! > 0) || r.keepsakes.length > 0 },
  { id: 'explore', on: 'town', who: 'rusty', at: '.gomap', text: () => 'Your soldiers want to explore! Lead them out on the map.', tap: true,
    when: (r) => ageOf(r) >= 2, done: (r) => away(r) || r.claimed.length > 0 },
  { id: 'realm', on: 'town', who: 'bb', at: '.whobtn', text: () => 'Tap your picture to see your whole realm: your talents, every town, and the rulers you’ve met.', tap: true,
    when: (r) => ageOf(r) >= 9 || r.towns.length > 1, done: () => false },
  { id: 'platinum', on: 'town', who: 'hank', at: '.coinchip.platinum', text: () => 'Ten gold coins make 1 platinum coin, the way ten silver coins make 1 gold!', tap: true,
    when: (r) => ageOf(r) >= 8 && !goldOf(r).lt(Q.int(10)), done: () => false },
  { id: 'numbers', on: 'town', who: 'hank', at: '.goods .good', text: () => 'Curious? Tap a number up here to see how it adds up.', tap: true,
    when: (r) => ageOf(r) >= 6, done: () => false },
  { id: 'ruler', on: 'island', who: 'rusty', at: (r) => hexAt(r.hero), text: () => 'This is you! Tap where to walk, and see what the fog is hiding.',
    when: (r) => !!r.hero, done: (r, ruler) => away(r) || (!!r.hero && r.movesLeft < movesPerDay(ruler) && ageOf(r) > 1) },
  { id: 'claim', on: 'island', who: 'rusty', at: (r) => hexAt(spotNear(r)), text: (r) => { const s = spotNear(r); return s?.kind === 'pit' ? 'A stone pit! Walk onto it, and it sends you stone every day.' : 'A sawmill! Walk onto it, and it sends you wood every day.'; },
    when: (r) => !!r.hero && !!spotNear(r), done: (r) => r.claimed.length > 0 },
  { id: 'war', on: 'island', who: 'rusty', feature: 'war', at: '.nbtalk', tap: true,
    text: () => 'Rival rulers can send armies now. Gifts keep them friendly, and a treaty keeps the peace. Talk to them here!',
    when: (r) => metRivals(r).some((v) => v.towns.length > 0 && !atPeace(r, v)), done: (r) => metRivals(r).some((v) => atPeace(r, v)) },
  { id: 'weaktown', on: 'island', who: 'rusty', feature: 'antonio', at: (r) => (weakTown(r) < 0 ? '' : `.townmark[data-i="${idx(r.towns[weakTown(r)])}"]`),
    text: () => 'Count Antonio loves a town with a weak guard! Put soldiers in this one, or sign a treaty with him.',
    when: (r) => weakTown(r) >= 0, done: (r) => metRivals(r).some((v) => v.id === 'antonio' && atPeace(r, v)) },
  { id: 'tribute', on: 'neighbor', who: 'rusty', feature: 'peng', at: '.nbtribute',
    text: () => 'Emperor Peng calls a gift a tribute. His treaty lasts 14 days, and every gift starts them over.',
    when: (r) => metRivals(r).some((v) => v.id === 'peng'), done: (r) => metRivals(r).some((v) => v.id === 'peng' && v.gifts > 0 && atPeace(r, v)) },
  { id: 'breaker', on: 'island', who: 'cornelius', feature: 'across', at: '.magicbtn', tap: true,
    text: () => 'A rival’s spell is working against us! Break it from your spellbook, or make peace, and it ends.',
    when: (r) => onYou(r).some((t) => !breakProblem(r, t)), done: (r) => (r.magic?.locks?.[1] ?? 0) > 0 },
  { id: 'train', on: 'troops', who: 'rusty', feature: 'troops', at: '.traincard .trainbtn', text: (_r, ruler) => `Train your first ${UNITS[recruitUnit(ruler)].name} here. It takes your town about a day.`, tap: true,
    when: (r, ruler) => r.towns.some((_t, i) => !trainProblem(r, ruler, i, 1)), done: (r) => r.towns.some((t) => !!t.training || armySize(countsOf(t.garrison)) > 0) },
  { id: 'take', on: 'troops', who: 'rusty', feature: 'troops', at: '.slotrow:not(.away) .tslot:not(.empty):not(:disabled)', text: () => 'Your troops wait in the garrison. Tap them, then tap a slot in your army to take them along.', tap: true,
    when: (r) => r.towns.some((t) => armySize(countsOf(t.garrison)) > 0 && !!r.hero && r.hero.x === t.x && r.hero.y === t.y), done: (r) => armySize(countsOf(r.army)) > FIRST_UNITS }, // the first three came along by themselves (M5h)
  { id: 'second', on: 'troops', who: 'rusty', feature: 'grand', at: '.traintab.second', tap: true,
    text: (_r, ruler) => `The ${UNITS[SECOND_UNIT[ruler.people]].plural} are here! Tap one to see what it does, then train your first.`,
    when: (r) => nestLevel(first(r)) > 1, done: (r, ruler) => hasUnit(r, SECOND_UNIT[ruler.people]) },
  // A Wizard's Tower brings the third unit, and a level 4 Town Hall with a Workshop the fourth (M3r) [Sean 12/27].
  { id: 'third', on: 'troops', who: 'cornelius', feature: 'halls', at: '.traintab.t3', tap: true,
    text: (_r, ruler) => `The Wizard’s Tower brought ${UNITS[TRAINS[ruler.people][2]].plural}! Tap one to see what it does.`,
    when: (r) => trainsLevel(first(r), 3), done: (r, ruler) => hasUnit(r, TRAINS[ruler.people][2]) },
  { id: 'fourth', on: 'troops', who: 'rusty', feature: 'halls', at: '.traintab.t4', tap: true,
    text: (_r, ruler) => `Your grandest Town Hall drew the best of all: ${UNITS[TRAINS[ruler.people][3]].plural}! Tap one to see what it does.`,
    when: (r) => trainsLevel(first(r), 4), done: (r, ruler) => hasUnit(r, TRAINS[ruler.people][3]) },
  { id: 'foe', on: 'island', who: 'rusty', feature: 'battles', at: (r) => hexAt(foeNear(r)), text: () => 'Monsters! Walk up to them, and I’ll scout how strong they are.',
    when: (r) => armySize(countsOf(r.army)) > 0 && !!foeNear(r), done: (r) => r.monsters.some((m) => m.done || !!m.scouted) },
  { id: 'quirk', on: 'island', who: 'rusty', feature: 'troops', at: (r) => hexAt(quirkNear(r)), tap: true,
    text: () => 'These ones fight in their own way. Tap them to see how, before you walk up to them.',
    when: (r) => armySize(countsOf(r.army)) > 0 && !!quirkNear(r), done: (r) => r.monsters.some((m) => !!m.scouted && !!quirkOf(m.unit)) },
  // The artifacts come with the first troops, and the gear screen with the first find [Sean 12/25] (M3o).
  { id: 'relic', on: 'island', who: 'rusty', feature: 'troops', at: (r) => hexAt(relicNear(r)), tap: true,
    text: () => 'Something glows there! Beat its guards, and your ruler can wear what they have. Tap to see it.',
    when: (r) => armySize(countsOf(r.army)) > 0 && !!relicNear(r), done: hasGear },
  { id: 'gear', on: 'island', who: 'cornelius', feature: 'troops', at: '.mapbtn.gear', tap: true,
    text: () => 'Your ruler’s gear is in here. Change it any time. What helps most depends on your army!',
    when: hasGear, done: (r) => !!kitOf(r).guesses },
  { id: 'battle', on: 'fight', who: 'rusty', feature: 'battles', at: '.fhex.ftarget, .fhex.reach', text: () => 'Your turn! Tap a ringed enemy to attack, or a lit hex to move.',
    when: () => true, done: () => false },
  { id: 'gate', on: 'fight', who: 'rusty', feature: 'raids', at: '.fgate',
    text: () => 'Raiders come through this gate one group at a time. Stay inside the wall, and gather round it!',
    when: (r) => { const m = atGate(r); return !!m && wallLevel(raidTown(r, m)) > 0; }, done: () => false },
  { id: 'trick', on: 'fight', who: 'rusty', feature: 'grand', at: '.funit[data-u="beetle"], .funit[data-u="badger"]',
    text: (_r, ruler) => (ruler.people === 'hive' ? 'Two enemies lined up? A Rhino Beetle’s horn goes through both! Its target buttons say when.' : 'Badger Warriors hit back every single time. Put them where the monsters will hit them!'),
    when: (r, ruler) => (countsOf(r.army)[SECOND_UNIT[ruler.people]] ?? 0) > 0, done: () => false },
  { id: 'shooter', on: 'fight', who: 'cornelius', feature: 'halls', at: '.funit.army[data-u="conjurer"], .funit.army[data-u="incantor"]',
    text: (_r, ruler) => (ruler.people === 'hive' ? 'Your Conjurers shoot from far away! Let your other troops stand in front, and keep the monsters busy.' : 'Your Incantors can send out their roots once a battle. One group can’t move on its next turn!'),
    when: (r, ruler) => (countsOf(r.army)[TRAINS[ruler.people][2]] ?? 0) > 0, done: () => false },
  { id: 'charge', on: 'fight', who: 'rusty', feature: 'halls', at: '.funit.army[data-u="hornet"], .funit.army[data-u="marauder"]',
    text: (_r, ruler) => (ruler.people === 'hive' ? 'A Hornet Harrier strikes and flies right back to its spot. Nobody gets to hit it back!' : 'A Marauder hits harder the farther it runs! Its target buttons say how many hexes it will go.'),
    when: (r, ruler) => (countsOf(r.army)[TRAINS[ruler.people][3]] ?? 0) > 0, done: () => false },
  { id: 'battlespell', on: 'fight', who: 'cornelius', feature: 'lore', at: '.fcast', tap: true,
    text: () => 'You know a battle spell! Tap here to cast it. You get one spell a round.',
    when: (r, ruler) => { const m = fightMagic(r, ruler); return !!m && m.known.some((id) => spell(id)!.mana <= Math.min(m.casting, m.mana)); }, done: () => false },
  { id: 'breach', on: 'fight', who: 'cornelius', feature: 'breach', at: '#stage:has(.fwall.theirs) .fcast', tap: true,
    text: () => 'That wall can come down! Cast Wallflowers, and two of its sections tumble, picked by chance.',
    when: (r, ruler) => { const m = fightMagic(r, ruler), s = spell('wallflowers')!; return !!m && m.known.includes(s.id) && s.mana <= Math.min(m.casting, m.mana); }, done: () => false },
  { id: 'wait', on: 'fight', who: 'rusty', feature: 'tactics', at: '.fwaitbtn:not(:disabled)', tap: true,
    text: () => 'New trick! Tap Wait, and this group goes last. Let the monsters walk up, then strike first.',
    when: (r) => isOpen(r, 'tactics'), done: () => false },
  { id: 'side', on: 'fight', who: 'rusty', feature: 'tactics', at: '.fhex.ftarget.many', // the picture on the field shows the rest: gold hexes, an arrow, and the group standing there (M3y)
    text: () => 'Pick your side! Point near one edge of this enemy, or tap 🧭. Your group strikes from there.',
    when: (r) => isOpen(r, 'tactics'), done: () => false },
  { id: 'research', on: 'tree', who: 'cornelius', feature: 'lore', at: '.offers button', text: () => 'Tap this spell to grow it. The Tree feeds it Lore every night until it blooms.', tap: true,
    when: (r) => isOpen(r, 'lore'), done: (r) => !!r.magic?.research || spells(r) },
  { id: 'power', on: 'tree', who: 'cornelius', feature: 'lore', at: '.batteries', text: () => 'These batteries hold your Power. Slide one up or down, and the others share what’s left.', tap: true,
    when: (r) => !!r.magic?.research && ageOf(r) > OPENINGS.lore.day, done: (r) => !!r.magic && JSON.stringify(r.magic.split) !== JSON.stringify(newMagic().split) },
  { id: 'cast', on: 'book', who: 'cornelius', feature: 'lore', at: '.castbtn', text: () => 'Cast this one, and it gathers for a few nights before it takes hold.', tap: true,
    when: (r) => !!r.magic?.known.some((id) => spell(id)?.charge), done: cast },
  { id: 'home', on: 'island', who: 'cornelius', feature: 'lore', at: '.homebtn', text: (r) => `Far from home? This spell carries your ruler back to ${r.towns[0].name} right away.`, tap: true, // [Sean 12/30]
    when: (r) => !!r.hero && !homeProblem(r) && distance(r.hero, r.towns[0]) >= 8, done: () => false },
  { id: 'hex', on: 'book', who: 'cornelius', feature: 'hexes', at: '.hexbtn',
    text: () => 'This spell goes on a rival’s town. Casting it counts as an attack, so choose with care!',
    when: (r) => hexesKnown(r).length > 0, done: (r) => !!r.magic?.charging?.on || (r.rivals ?? []).some((v) => v.towns.some((t) => t.hexes?.length)) },
  { id: 'neighbor', on: 'neighbor', who: 'rusty', feature: 'rivals', at: '.nbgifts',
    text: () => 'Which gift would they like? Pick one, and get the math right to win even more trust.',
    when: (r) => metRivals(r).length > 0, done: (r) => (r.rivals ?? []).some((v) => v.gifts > 0) },
  { id: 'help', on: 'card', who: 'bb', at: '.helpbtn', text: () => 'Stuck? This shows the first steps, and the prize stays the same.', tap: true,
    when: () => true, done: (r) => Object.values(r.tally).some((rows) => rows!.some((row) => row[2] > 0)) },
];
export const lesson = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);

/** Screens and mechanics with no tip, and why. A new one goes here only when its own screen already says what to do. */
export const EXPLAINS_ITSELF: Record<string, string> = {
  'titles and voices': 'Making a ruler asks for both in plain words, a tap on a voice plays it, and Your realm has one button that changes either (M5h).',
  'the cricket’s lessons': 'They are the tips for the drums. He plays the first three facts at the ring himself, then the student does, and he says one short line when it matters: that a waiting note still counts, and what to do in the first block and the first riposte (M5d).',
  'the riposte': 'It starts by itself after a block, with the cricket’s line the first time, and it waits for as long as the student thinks (M5d).',
  'passes and crossings': 'Each one has its name on the map, and a tap says what it is: the way to the next land. Once there can be war, it also says what a strong town there does (M5d).',
  'rhythm in battle': 'The first fact has one line that says how, the drummer plays it before the student does, and the first note waits in the ring until it’s played, so nobody can be late. The whole fact is showing until it’s been played well twice. The very first attack goes without it, so that one is only about the field (M5j; until then, the whole first battle).',
  'rhythm games outside of battle': 'Each one starts by itself after something the student chose to do, has its name and one line across the top, and says what to do on the first one. The notes wait, a miss costs nothing, and it always ends by itself. From day 14, a Harvest Day, and only when nobody has drummed for two days (M5c).',
  'the block': 'It starts by itself, once a student has four facts with the answer hidden. The first one waits as long as they like and says what to do, with a button to take the hit; it costs nothing to let one go (M5b).',
  'the rank and the score': 'A letter comes up with its name when the hits land well, and the readout at the end says what each line is for. Nothing asks for either one (M5b).',
  'the Flawless shelf': 'Each trophy says what it’s for, on the shelf, and none of them opens anything (M5b).',
  'the signs, combo strings and power facts': 'The drums read like the fact on the track, and each new rhythm says so when it joins in. A power fact says “Power fact!” and plays like any other (M5a).',
  'the bout': 'Two health bars, and what a hit does shows on them right away. The end says what wins one (M5a).',
  'stopping the reader': 'The 🔊 turns into a stop button, and a tap anywhere stops it, which is what students try first (M5a).',
  'the practice arena': 'It’s there from the start for a student who’s met one of its games, and has only those. Each card says what a round is, and the title and Look What I Can Do each have one button for it (M5).',
  'math facts': 'The drums hold the numbers, and the card says the fact to play. A miss shows a fact that helps, right there. A new rhythm and the first division partner each say so on the track (M5), and a charging finishing move says what it takes: the beat (M5f).',
  'a spell’s own page': 'The book opens on it when the student taps “Open the spellbook” after a bloom, and its little picture in the list is a button (M5).',
  'the moonlit road': 'With Moonlit Roads at work, a town’s own panel on the map has a button that says “Step through to here” (M5).',
  'Doom Bolt': 'It blooms like any spell, and its page and its button in battle say what it does (M5).',
  'the Dragonling’s fireball': 'The egg’s own words say it spits fireballs, and in a battle its turn starts with a button that says what one costs (nothing) and does (M5).',
  'the pop-up book': 'It opens by itself the morning a world spell lands, says what the spell does, and “See it again” is on the spell’s own page in the book (M5).',
  'screen shake and motion': 'Two switches with their names on them, in ⚙️ Settings and under 🎵. Screen shake is on the ⏸ screen, too (M5k).',
  'pausing the drums': '⏸ Pause says what it does, beside the drums, and the screen it opens has one button: ▶ Keep going (M5j).',
  'monsters in step': 'The call screen says a tenth harder before the first battles with drums, and each of their hits shows it worked out (M5).',
  'the batteries’ decimals': 'Each battery shows its fraction and its decimal side by side, and both move together as it fills (M5).',
  places: 'Each place has its picture and its word, in the same spot on every screen, and a place joins the row on the day it opens (M3v).',
  'long walks': 'A tap on a far hex already says how many days it takes and which day the ruler gets there. The button beside that says Set out, and then Stop there (M3v).',
  splitting: 'Tap a stack, and its button says what it would do: Split, 5 and 4 (M3v).',
  'a bigger map': 'One button on the map folds the panel away, and the same button brings it back (M3v).',
  'staying put': 'A citizen or a piece of the Power bar changes where it stands, which is what a tap looks like it does. Sort shows only when there’s something to sort (M3v).',
  'playing as a rival': 'Their portraits are in the gallery with the rest. That ruler isn’t out there in the realm (M3v).',
  'Norman, Cori and John': 'They read when 🔊 is tapped, like the voice before them, and ⚙️ Settings says how far along each one is (M3x).',
  'simplest form': 'The boxes say the form they want. A right amount in another form is told it’s right, and asked one question about what’s left to do (M3v).',
  'the spellbook’s pages': 'It looks like an open book: ribbons for the kinds of spells, and a corner of the page to turn (M3v).',
  'the picture of a solved problem': 'It draws itself beside one line of words, and Continue is there from the start (M3v).',
  'a number with dots': 'The Yard says to tap it the first time one shows, and the “numbers” tip says it again on day 6 (M3q).',
  'the moment after an act': 'One equation, big, for two seconds. It says what it was for, and it never blocks a tap.',
  'math that follows': 'The last step of making a ruler says it in one line, and so does removing a realm (M3t).',
  trophies: 'The pop-up says what the student did, in one line, and a tap opens the shelf it’s on (M3u). They’re there from day 1, because the first one is planting a town.',
  'a statue’s first day': 'It says which statue and which town, for three seconds, and a tap hurries it along (M3u).',
  gear: 'Each artifact says what it does in one line, worked out for this army, and a button puts it on (M3o).',
  'which one hits harder': 'The card asks it, and a tap on either one shows both worked out.',
  events: 'The picture and the story open it, and the button says what comes next.',
  taxes: 'Hank says it on the card, and the harvest screen shows what came in.',
  'number line': 'The card asks where the number lives and says to tap the spot.',
  'scouting on the trail': 'It’s the number line a student already knows, lying on the land: the card asks how strong the monsters are and says to tap a spot on the trail. It’s there from the first scouting, because it is the scouting (M4c).',
  'guessing where an answer lands': 'The same tap, before a job or a potion. The card asks about where the answer will land (M4c). It’s there from the first building, like the number line.',
  'how far along': 'A rising building’s own sign asks it, and so does the charging bar, once a student has pinned three lines (M4c).',
  'bull’s-eyes': 'Rings light up around the spot, and the line under it says two silvers (M4c).',
  'story plans': 'The card asks which one tells the story, and a wrong pick says what that one means. They’re there from the first story, because choosing the operation is the point of a story (M4d) [Sean 12/30: “I would want this live from the get go”].',
  realm: 'The tip on the ruler’s picture says what’s here, and everything on the page has its name. It’s there from day 1, because it only shows what the student already has (M4e).',
  'The potion room': 'It opens with the first spell that’s cast, says what to tap in one line, and lights up what comes next (M4e).',
  'Hank’s stall': 'Hank says to put each order in its tray, a tap on a tray makes the pieces hop, and Not now goes straight to the trades. They come with the market (M4d).',
  'win-back': 'The offer says what it is: new numbers, one try, and what it wins back.',
  'worked examples': 'The ★ line says it’s worked out first, and the button says now try yours.',
  foundations: 'Cornelius says why on the card.',
  'a building’s first job': 'It’s the foundation, the beams, the plan, the supplies or the roof (M4b), and the advisor on the card says what it’s for.',
  scouting: 'Rusty says what he needs on the card, and the call screen shows both strengths.',
  'going in': 'The results screen says both strengths and how far apart they were, in one line.',
  moods: 'The mood chip shows what it does to the work, and a tap shows the cheer made and needed.',
  'a friendly offer': 'The monsters ask to join, with a yes and a no.',
  drillmaster: 'Its talent card says it, and every hit shows its × 1.1 or × 0.9 worked out.',
  'an advisor’s work': 'The advisor says it’s already done, the card asks if it’s right, and two buttons answer.',
  'a neighbor’s new towns': 'They work like the student’s own Seedlings, the news says when one is planted, and a tap on the map says whose it is (M3d).',
  'my class': 'It shows only where class codes are on, asks for the teacher’s code, and says what the teacher will see before a student joins (M3l). From a class’s own link, it asks one question before the title (M4a).',
  'the flowchart in a hint': 'It is the class’s own chart, one question at a time, and every tap gets a line back about the story (M3k).',
  'matching three stories': 'It works like the size sort: tap what each story asks.',
  'a page for each unit': 'Its buttons are named Unit 2 and Unit 3, and a 🎁 on one says a reward waits there (M3k).',
  'a resting skill': 'Nothing on screen changes for the student: a skill that’s steady just comes up less often (M3k).',
  market: 'Each trade says what it wants, and the caravan’s tip leads here.',
  hall: 'It shows all four levels side by side, what the next one costs and brings, and which part is ready.',
  raid: 'It says who is coming, when they arrive and who defends, and each button says what it does.',
  siege: 'Rusty’s call says what a wall does and who is home, and the attack button says what a broken promise costs (M3e).',
  'a neighbor’s letter': 'It says who is marching, on which town and what day, and what would stop them (M3e).',
  'a friend’s help': 'Its button is there only while an army is coming, and the card says what right and wrong both do (M3i).',
  'a guard that keeps them home': 'The letter works out how much stronger the town’s guard has to be (M3i).',
  'making peace': 'The neighbor’s screen says the terms, the price and who pays it (M3e).',
  'an Elder Treant’s roots': 'Its own button says what the roots do, and it’s there only on its turn (M3e).',
  'ending spells': 'Unravel lists the spells it can end, and each one’s button says so when there’s nothing to end (M3e).',
  'breaking a spell': 'Its button names the spell and the mana, and the card says what a miss does (M3f).',
  'a rival’s spell': 'Its own screen says who cast it, what it does and how it ends (M3f).',
  'choosing a town for a hex': 'It says what the hex would do there, what it costs, and what the neighbor will think, before anything starts (M3g).',
  'the Olive Branch': 'Its page in the spellbook says what it does, and why it can’t go yet when it can’t (M3f).',
  towers: 'Their card in the Yard works out what they do each round, and every shot shows its math.',
  'a wrecked building': 'The raid’s screen says what happened, and the building’s sign says how to put it back.',
  yard: 'Each card says what a building does, what it costs and how long it takes.',
};

/** The nearest unclaimed sawmill or stone pit the student can see. */
export function spotNear(r: Realm): { x: number; y: number; kind: 'sawmill' | 'pit' } | null {
  const h = r.hero;
  if (!h) return null;
  const seen = exploredSet(r);
  return sites(r).filter((s) => !isClaimed(r, s) && seen.has(idx(s))).sort((a, b) => distance(a, h) - distance(b, h))[0] ?? null;
}
/** The nearest monsters in view who fight in a way of their own (M3r). */
function quirkNear(r: Realm): { x: number; y: number } | null {
  if (!r.hero) return null;
  const known = exploredSet(r), at = r.hero;
  return r.monsters.filter((m) => !m.done && !m.raid && !!quirkOf(m.unit) && known.has(idx(m))).sort((a, b) => distance(a, at) - distance(b, at))[0] ?? null;
}
/** The artifact nearest the ruler that the student can see on the map. */
function relicNear(r: Realm): { x: number; y: number } | null {
  if (!r.hero) return null;
  const known = exploredSet(r), at = r.hero;
  return r.monsters.filter((m) => m.relic && !m.done && known.has(idx(m))).sort((a, b) => distance(a, at) - distance(b, at))[0] ?? null;
}
function foeNear(r: Realm): { x: number; y: number } | null {
  const h = r.hero;
  if (!h) return null;
  const seen = exploredSet(r);
  return r.monsters.filter((m) => !m.done && seen.has(idx(m))).sort((a, b) => distance(a, h) - distance(b, h))[0] ?? null;
}

/* ---------------------------------------------------------------- which one is due */

/** Tips on the first day, and on any day after. */
export const MOST = { first: 4, later: 3 };
const none: Guide = { seen: {} };
const met = (g: Guide, id: string) => !!g.seen[id];

/** A brand-new student's guide: one thing at a time. */
export const newGuide = (): Guide => ({ seen: {} });
/** Everything open from day 1, and no tips for what exists today: a student who says they've played before. Tips for later features still come. */
export const playedBefore = (): Guide => ({ all: true, seen: Object.fromEntries(LESSONS.map((l) => [l.id, [0, 0]])) });
/** A realm from before the guide: everything stays open. What the student already did counts as met, and so do the first days' tips after day 3. */
export function oldGuide(r: Realm, ruler: RulerChoice): Guide {
  const early = new Set<string>(LESSONS.filter((l) => !l.feature).map((l) => l.id));
  return { all: true, from: r.day, seen: Object.fromEntries(LESSONS.filter((l) => l.done(r, ruler) || (r.day > 3 && early.has(l.id))).map((l) => [l.id, [0, l.done(r, ruler) ? r.day : 0]])) };
}

/** Note what the student has done by now, whether or not a tip told them to. */
export function keepUp(r: Realm, ruler: RulerChoice): Realm {
  const g = r.guide;
  if (!g || !r.towns.length && !r.seedling) return r;
  const now = LESSONS.filter((l) => !g.seen[l.id]?.[1] && (l.feature ? isOpen(r, l.feature) : true) && ready(l, r) && l.done(r, ruler));
  return now.length ? { ...r, guide: { ...g, seen: { ...g.seen, ...Object.fromEntries(now.map((l) => [l.id, [g.seen[l.id]?.[0] ?? 0, r.day]])) } } } : r;
}
/** Town tips read the first town, so they wait for one. */
const ready = (l: Lesson, r: Realm) => l.on === 'island' ? true : r.towns.length > 0;

/** The student did it, or said "Got it". */
export function learned(r: Realm, id: LessonId, did: boolean): Realm {
  const g = r.guide ?? none, was = g.seen[id] ?? [0, 0];
  return { ...r, guide: { ...g, seen: { ...g.seen, [id]: [was[0] || r.day, was[1] || (did ? r.day : 0)] } } };
}

/**
 * The tips due on a screen, first one first, given the ones already on screen today (`today`). A tip keeps
 * showing until it's done, "Got it" is pressed, or the day ends. Empty once the day has had its share.
 */
export function due(r: Realm, ruler: RulerChoice, on: TipPlace, today: Set<string>): Lesson[] {
  if (!r.guide) return [];
  const most = ageOf(r) <= 1 ? MOST.first : MOST.later;
  return LESSONS.filter((l) => l.on === on && !met(r.guide!, l.id) && (today.has(l.id) || today.size < most) && (l.feature ? isOpen(r, l.feature) : true) && ready(l, r) && l.when(r, ruler) && !l.done(r, ruler));
}

/** Tips about walking a Seedling, which are all a student walking one needs. */
const WALKING: LessonId[] = ['seedling', 'plant', 'sprout'];
/** On the map, a new tip waits while the student is on the way to something else (M5j): walking a Seedling (`sprout`), or with another hex picked (`going`). One that's already up today stays. */
export const notNow = (id: LessonId, busy: { sprout?: boolean; going?: boolean }, shown: Set<string>): boolean => !WALKING.includes(id) && (!!busy.sprout || (!!busy.going && !shown.has(id)));

/** Tips this student has met on a screen, newest last, to show again. */
export const again = (r: Realm, on: TipPlace): Lesson[] => (r.guide ? LESSONS.filter((l) => l.on === on && met(r.guide!, l.id) && r.guide!.seen[l.id][0] > 0) : []);

/** For the teacher view: when each feature opened, and the day the student first used it (`by`: some day up to then, before the game was counting). */
export function openRecord(r: Realm): { id: FeatureId; icon: string; name: string; opens: number; open: boolean; used: number; by: boolean }[] {
  const firstTip: Record<FeatureId, LessonId> = { battles: 'battle', goods: 'goods', troops: 'nest', market: 'market', lore: 'research', seedlings: 'sprout', tactics: 'wait', cheer: 'stage', festival: 'festival', halls: 'hall', insight: 'favor', grand: 'grand', walls: 'wall', raids: 'raid', rivals: 'neighbor', war: 'war', across: 'breaker', hexes: 'hex', breach: 'breach', antonio: 'weaktown', peng: 'tribute' };
  return FEATURES.map((id) => { const used = r.guide?.seen[firstTip[id]]?.[1] ?? 0; return { id, icon: OPENINGS[id].icon, name: OPENINGS[id].name, opens: OPENINGS[id].day, open: isOpen(r, id), used, by: !!used && used === r.guide?.from }; });
}
