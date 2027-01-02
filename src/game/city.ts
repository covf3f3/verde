/**
 * Verde · the realm screens (First Harvest, city skeleton, design doc §11a): the map and the
 * Seedling, founding a town, the town that grows, the Builder's Yard, the day, Harvest Day taxes
 * and the morning's events (events.ts). Every action saves to the device; the account gets it at End Day.
 */
import { h } from './dom';
import { art, buildingPic, courtPortrait, silverLeaf, folkPic, mapThings, portrait, rulerSrc, shooterSvg, townPaint, unitFrame } from './art';
import { voiceOf, type PeopleId, type RulerChoice } from './data';
import { say } from './speech';
import { expectReader, loadReader } from './voices';
import { REALM_MAX, cleanName, nameBlocked, rollRealm } from './names';
import type { SaveData } from './save';
import { stamped } from './player';
import { emblem, mathLine, saves, screen, speaker, sumLine, testHook, trendTag, type TrendWay } from './ui';
import { mathText, rich } from './fracs';
import { addUp, num, plain, shareText, sum, sumText, sumWords , type Sum } from './sums';
import { coinSum, type Topic } from './ledger';
import { CONTENT, FEST_CROWD, FEST_EACH, FEST_HIGH, FEST_REST, MOODS, SHOWS, SHOW_CHEER, cheerNeeded, cheerSum, moodText, nightsLeft, type Mood } from './mood';
import { BENCHES, CAPITAL_NEEDS, HALLS, LEVEL_FOR, OPENED_BY, PARTS, TOP_LEVEL, TOWER_CHARGE, benches, hallLevel, isBig, nestLevel, nextLevel, partDue, partWork, roomFor, wallLevel, HEDGE_THORNS, SHOOTERS, WALLS, type BigPart, type Level } from './halls';
import { toggleDetail } from './detailview';
import {
  BUILDINGS, BUILD_WORK, JOBS, SITE_INFO, WORKER, canGrow, build, buildProblem, building, claimSite, purse, daysToBuild, daysToHarvest, earn, endDay, exploredSet,
  foodDay, foodOf, foundTown, foundingProblem, goldOf, harvest, isClaimed, isHarvestDay, islandOf, jobCount, jobProblem, moveWalker, nextTo, opensOn, percentDone,
  peopleOf, walkUps, progress, runsOutTonight, setJob, shownAt, siteAt, sites, townFood, townWork, upgradeRealm, workers, monsterMoves, recruitUnit, walkerPath,
  CIRCLES, canSendHome, sendHome, sendHomeProblem, sendHomeRefund, dayMoves, magicView, powerDay, upkeepOf, goodsDay, titleNews, townTitle,
  YARD, buildPlan, buildingFor, foodSum, hasDwelling, mealSum, nightWork, shareWork, train, trainInto, trainProblem, trainWork, trainsAtOnce, troopsReady, untrain, workSum, storesText,
  moveProblem, moveTroops, realmTroops, rulerTown, slotsAt, type Place as Spot, type SlotRef,
  growSeedling, moveSprout, nearestTown, plantSprout, seedlingProblem, sproutMoves, sproutPath, SEEDLING_COST, SEEDLING_NEEDS, TOWN_SPACING, TOWN_TITLES, townRank,
  inWords, facePart, hallUp, isFull, offered, partWaiting, toBuild, workFor,
  bedsFor, canGrowNest, goingWords, homeName, nestName, queueOf, recruitsOf, roomIn, trainees, type Training,
  festivalMost, festivalProblem, holdFestival, moodIn, realmCitizens, type Job,
  TRADES, marketOpen, trade, tradeProblem, tradedToday, walker, walkerMoves, type BuildingId, type Coin, type Realm, type Good, type TradeId, tradesIn, GOODS_TRADED, type Works, isSecondLevel, isWrecked, wallName,
  trekTo, goalOf, march, marchReady, marchToday, setGoal, trekWords, rulerMoves, stepCosts, noteLook, type Trek,
} from './realm';
import { wayAt, waysOf } from './continent';
import { COLS, MOVE_COST, TERRAIN_NAME, canSettle, distance, idx, neighbors, siteOf, terrainAt, type Hex, type Site } from './island';
import { foeName, isMixed, someShoot, someStrike, troopsIn, troopsWords, RAIDER_GOLD, SECOND_UNIT, RECRUITS, TRAINS, UNITS, levelOf, quirkOf, armyEaters, armySize, armyStrength, countsOf, strengthSum, monsterAt, monsterName, stackWords, stacksOf, treasureOf, treasureWords, withoutSummons, type Army, type Monster, type UnitId } from './army';
import { unitSvg } from './unitart';
import { COVER, startFight, unhurt, type Fight } from './fight';
import { fightScreen } from './fightview';
import { warmScene } from './popup';
import { MIST, RIVALS, skyOver, castingWords, helloFrom, meetIfSeen, metRivals, rival, rivalRuler, spellsOf, rivalSeedAt, rivalSeeds, rivalTownAt, rivalTowns, type RivalId } from './rivals';
import { guardKinds, guardWords } from './growing';
import { aidButton, aidFriend, letterFrom, letterScreen, meetingScreen, neighborScreen, type NeighborCtx } from './neighborview';
import { castScreen, hexFelt, hexScreen, lockButton, lockRow } from './acrossview';
import { BREAKER, WORKING, castHex, castingNow, charmAt, hexesKnown, type TheirTown } from './across';
import { GRUDGE, afterMarch, afterSiege, attackProblem, declareWar, giveUpTown, keepOnTown, promise, says, siegeFight, siegeOf, takeTown, type Siege } from './war';
import { RAIDER_FOOD, afterRaid, atGate, defenders, raidFight, raidOf, raidTown, stayIndoors, type Defense, type RaidOver } from './raids';
import { fieldFor, lairHome } from './fields';
import { battleStory } from './hitmath';
import { fightMagic, fightingArmy, magicOf, researchOffers, seenCutscene, seenReveal, startCast, chargeDays, gateProblem, goHome, homeProblem, stepThrough } from './magic';
import { flash } from './trailview';
import { POWER_PER_TOWN, SPELLS, spell, type SpellId } from './spells';
import { bookScreen, warmWorldSpell, cutsceneScreen, magicButton, manaWords, revealScreen, sortPower, treeScreen, summonWords, type LoreCtx } from './lore';
import { afterFight, applyResult, callOf, firstHit, gearCall, slowCall, goingIn, join, joinOffer, receipt, rememberScouting, rulerBrings, skillWords, type Result } from './battle';
import { battleGear, gear, hasGear, kitOf, lookAgain, tilts, wornIn } from './gear';
import { act, playMoment } from './moment';
import { endOf } from './quiet';
import { changeLine, newsList, newsWords, onLook, saidShort, why, whyEnd, whyLine, whyMarked } from './why';
import { foundScreen, gearIcon, gearScreen, showGear, steppedLine, withPics, type GearCtx } from './gearview';
import { withWilds } from './wilds';
import { gearPic, statuePic } from './art';
import { icon } from './icons';
import { statueSparkles } from './sparkles';
import { changeAt, keepOrder } from './order';
import { newFacts } from './facts';
import { award, noteFeat, toUnveil, unveiled, type ShelfId } from './trophies';
import { setToday } from '../math/skills';
import { arenaGames } from './arena';
import { arenaScreen } from './arenaview';
import { WAITS, songDue, townSong, type SongFor, type SongId } from './songs';
import { playSong, type SongPlace } from './songview';
import { popTrophy, trophyScreen, unveil, type TrophyCtx } from './trophyview';
import { knownToday, rememberAsked, rustyReport, type Report } from './reports';
import { ASKS, HANKS_CUT, claimStory, hankOrder, keepOrders, orderAt, ordersToday } from './orders';
import { FAVOR, FAVORS, FAVOR_COST, askFavor, checkFor, earnedLine, favorProblem, fogAt, insightOf, isOwed, keepCall, noteCheck, useOwed, type Call, type Checked } from './insight';
import type { Claim } from '../math/claims';
import { type PicId, KEEPSAKE_SPOTS, PAINTED_WALKERS, WALKERS, citizenSvg, hallIcon, hexCenter, keepsakeIcon, lotsFor, reveal, riseFor, stageAt, townSvg } from './scenes';
import { camOn, follow, mapBox, stepTimes, type Cam, type MapBox, mapWidth } from './mapview';
import { hornToot } from './sound';
import { spellSound } from './sfx';
import { growthScreen, type GrowthCtx } from './growth';
import { checkClass, classScreen, sendQuietly } from './classview';
import type { MyClass } from './myclass';
import { playMusic } from './music';
import { musicButton } from './soundpanel';
import { KEEPSAKES, rewardsWaiting } from './rewards';
import { STEPS } from './steps';
import { mathCard, readingCard, type CardOpts, type Did } from './mathcard';
import { askPlan, cardSeed, cartsDone, cartsReady, cartsToday, goldPlan, goldenTrade, packCarts, payPlan, planOf, planRung, recordPlan, wantsBrew, wantsPlan, type Built } from './plans';
import { cartBoard } from './planview';
import { castingAsk, type Brew } from './brew';
import { realmScreen } from './realmview';
import { landLine, partLine, pinLine, pinLines, settlePins, type PinLine, type PinScene } from './pins';
import { buildingAlong, lotScene, scoutScene, shelfScene, spellAlong, yardScene, type Along } from './trail';
import { pinBoard, pinCheer, pinFigure } from './pinview';
import { tick } from './sittings';
import { takeDrums } from './drumtime';
import { again, due, keepUp, learned, notNow, lesson, oldGuide, type Lesson, type TipPlace } from './guide';
import { canSee, find, followTip, hideTip, showTip, tipShowing } from './guideview';
import { ageOf, buildingOpen, isOpen } from './opens';
import { PAINTED, painted, pictured, pictureNow, warm } from './eventart';
import { eventEnding, eventOpening, eventSide, type Ending } from './eventview';
import { eventDef, eventNow, nextDay, settleEvent, stakesLine, type EventDef } from './events';
import { AMOUNTS_AT, PIECES_AT } from './fractales';
import { SHARED, SIZES, STORY_OPERATION, eventProblem, PLOTS, foundationWords, shareWords, wordsFrom, type Words } from './tales';
import { countAsk, countEvent, countFirstAnswer, countPlace, countPutOff, countStory, type Place } from './eventcount';
import { pickedOther } from './flow';
import { READINGS, choiceOrder, readingFor } from './reading';
import {
  ADVISOR_NAME, claimProblem, packsOf, restOfTaxes, hankPitch, potionStory, recordMove, tallyMove, rungFor, skillState,
  partProblem, partStory, askedToday, cardKey, countForm, keepAsk, noteMiss, noteTried, noteWin, triedToday, type Advisor, type At, type Moved,
} from './mathmove';
import { FIRST_JOBS, firstJob, jobKey, jobKind, jobSkill, jobStory, jobWords } from './firstjob';
import { festivalAsks, taxAsks } from './dues';
import { generate } from '../math/generators';
import { support, type Outcome } from '../math/ladder';
import { Q } from '../math/rational';
import type { Problem, SkillId } from '../math/problem';

/** What the ruler says when a realm from Milestone 1's island opens on the big map. */
export const MOVED_NOTE = 'Our realm has moved to a much bigger land! Our towns, buildings and claimed spots came along. The fog came back, so there is a lot to explore.';

/** What BB says when a realm from before moods opens, with towns already past the 8th citizen (M2v). */
export const moodNote = (r: Realm): string => `🎪 BB: Your towns have grown so big that folks want a show! This festival is on me: it lifts every town’s mood one step until day ${r.festival!.until}. Build a stage before it ends, and keep them content.`;

export interface PlayOpts { toTitle: (note?: string) => void; welcome?: boolean; arena?: boolean } // arena: from the title straight to the practice arena, and back there (M5)

type View = 'realm' | 'island' | 'town' | 'yard' | 'market' | 'tree' | 'book' | 'troops' | 'hall' | 'raid' | 'neighbor' | 'gear';

/** The skill packs open for this realm: the release's defaults plus the teacher code's changes. */
const packs = () => packsOf(realm());
const TERRAIN_ICON: Record<string, string> = { water: '🌊', sand: '🏖️', grass: '🌾', forest: '🌲', hills: '⛰️', mountain: '🏔️' };

let d: SaveData;
let opts: PlayOpts;
let view: View = 'island';
let selected: Hex | null = null;
let cam: Cam | null = null; // the map's camera; null: centre it on the walker next time the map opens
let ti = 0; // the town on screen (M1o: more than one town)
let unit: number | null = null; // the grown Seedling walking now (index into realm.seedlings); null: the ruler, or the first Seedling
let mapNow: MapBox | null = null;
let walking = false;
let naming = false;
/** The spot the student is picking for Rusty's scouts, or null when they aren't (M3k). */
let aimAt: Hex | null = null, zoomWas: number | null = null;
let taxesLater = false;
let toastNote: { text: string; ruler?: boolean } | null = null;
let newsNote: string[] | null = null; // the morning's news, when no event card brings it
let newsLater = false; // the student went from a new spell's reveal to its page: the news waits until they leave the Lore Tree, so it doesn't lie on the page (M3f)
let nb: RivalId | null = null; // the neighbor on screen (M3b)
let loreFrom: View = 'town'; // where the Lore Tree and spellbook go back to
let armyOn: View | null = null; // the army panel is open on this screen [Sean 12/18: send soldiers home]
let saving: Promise<unknown> = Promise.resolve();

const realm = (): Realm => d.realm!;
const ruler = (): RulerChoice => d.ruler;
/** A town's own people: a captured town keeps them (M3e). */
const folkOf = (t: Realm['towns'][number] | undefined): PeopleId => peopleOf(t, d.ruler);

/** Save to the device after every action, in order. */
function commit(next: Realm): void {
  const now = Date.now(), r = tick(stamped(d.realm!, award(next, now), now), now, takeDrums(now)); // a trophy, if this earned one (M3u); and the student's own math keeps the time it last changed (M3t, player.ts)
  d.realm = r;
  d.day = r.day;
  saving = saving.then(() => saves.save(d)).catch(() => undefined);
  const hook = testHook();
  if (hook) hook.realm = r;
  // The top bar shows the new numbers at once (a reward lands while the card is still up).
  const bar = document.querySelector('#stage .hud');
  if (bar) bar.replaceWith(hud());
}

/** Send the device's save to the student's account (End Day, back to the title). */
function sync(): Promise<boolean> {
  const p = saving.then(() => saves.flush());
  saving = p.catch(() => undefined);
  return p;
}

export function playRealm(save: SaveData, o: PlayOpts): void {
  d = save;
  takeDrums(); // nothing left over from another realm (M5h)
  const was = d.realm!.world, oldArmy = !Array.isArray((d.realm as { army?: unknown }).army); // before M1q: counts, not slots
  const noMoods = d.realm!.festival === undefined, noLevels = d.realm!.towns.some((t) => t.hall === undefined); // before M2v, before M2w
  setToday(d.realm!.demo ?? (testHook()?.today ? String(testHook()!.today) : null)); // a demo realm keeps its own day, so its lessons and its problems are always the same
  d.realm = upgradeRealm(d.realm!, d.ruler);
  if (testHook()?.neighbors === 'first') d.realm = { ...d.realm, rivals: d.realm.rivals!.slice(0, 1) }; // the end-to-end test's older scenarios, from when there was only one
  if (testHook()?.keepers === 'none') d.realm = { ...d.realm, keepers: true, wilds: true }; // and from before there were artifacts, or monsters farther out
  const quiet = !!d.realm.keepers && !!d.realm.wilds;
  d.realm = withWilds(d.realm);
  opts = o;
  // The voices this realm will need, before anybody speaks (M5a): the reader's, the student's own ruler's, and the other one once neighbors are near.
  loadReader('narrator'); expectReader(voiceOf(d.ruler)); if (d.realm.day >= 34) for (const role of ['King', 'Queen'] as const) if (role !== voiceOf(d.ruler)) expectReader(role, false);
  if (!d.realm.guide) commit({ ...d.realm, guide: oldGuide(d.realm, d.ruler) }); // from before M2q: everything stays open, and what the student knows counts as met
  tipsToday = { day: 0, ids: new Set() };
  if (was !== d.realm.world || oldArmy || noMoods || noLevels || (!quiet && d.realm.wilds)) commit(d.realm); // moved to the big map, troops into slots, towns with moods, or halls with levels: keep it
  const troopsNote = oldArmy ? d.realm.news.find((n) => n.startsWith('🛡️ New: troops')) : undefined;
  const hallNews = d.realm.news.find((n) => n.startsWith('🏛️ New: Town Halls'));
  if (award(d.realm, 1) !== d.realm) commit(d.realm); // trophies this realm had already earned before there were any (M3u)
  selected = null;
  cam = null;
  ti = 0;
  unit = null;
  naming = false;
  taxesLater = false;
  view = realm().towns.length ? 'town' : 'island'; quietAt = view;
  toastNote = was !== d.realm.world ? { text: MOVED_NOTE, ruler: true } : troopsNote ? { text: troopsNote, ruler: true } : noMoods && d.realm.festival ? { text: moodNote(d.realm) } : noLevels && hallNews ? { text: hallNews, ruler: true } : o.welcome ? { text: `Welcome back to ${d.ruler.realm}!`, ruler: true } : null;
  const hook = testHook();
  if (hook) { hook.realm = realm(); hook.saving = () => saving; }
  void checkClass(realm, keepClass(d.slot)).then(() => { // a class that takes numbers by itself gets the last sitting's, too (M4b). Not all at once: a whole room opens Verde in the same minute.
    const slot = d.slot;
    setTimeout(() => { if (d?.slot === slot && d.realm) sendNow(); }, testHook()?.classGap === undefined ? 4000 + Math.random() * 40000 : 0);
  });
  if (o.arena && arenaGames(realm()).length) { openArena('🏠 Title', () => { void sync().then(() => opts.toTitle()); }); return; }
  show();
  setTimeout(warmPictures, 1500);
}

/** The practice arena (M5, arenaview.ts): from the title, or from Look What I Can Do. */
function openArena(backTo: string, back: () => void): void { arenaScreen({ realm, ruler: ruler(), packs, commit, back, backTo, round: sendNow }); }

onLook(() => { if (d?.realm) commit(noteLook(realm())); }); // a number's working was opened

/** The ruler's gear (M3o): opened from the map, the army and the troops screen, and it goes back there. */
let gearFrom: View = 'island';
function openGear(): void { if (view !== 'gear') gearFrom = view; armyOn = null; const x = lookAgain(realm(), fightingArmy(realm())); showGear(x?.id ?? null, x?.at ?? null); view = 'gear'; show(); }
const gearCtx: GearCtx = {
  realm: () => realm(), ruler: () => ruler(), commit, hud: () => hud(), bottom: (tip, ...b) => bottom(tip, ...b),
  open: () => { if (view !== 'gear') gearFrom = view; view = 'gear'; show(); }, back: () => { if (view === 'gear') view = gearFrom; show(); },
};
const gearButton = (r: Realm): HTMLElement | null => (hasGear(r) ? h('button', { class: 'quiet gearbtn', type: 'button', on: { click: () => openGear() } }, `🎒 Gear${lookAgain(r, fightingArmy(r)) ? ' 🤔' : ''}`) : null);

/** What comes next: Harvest Day taxes, then the morning's event, then the realm. */
let shownView: View | null = null;
function show(): void {
  const songHook = testHook(); if (songHook) songHook.song1 = songNow; // see_songs.ts and the end-to-end test look at one
  const r = realm();
  if (view !== shownView) { stood = null; sortPower(); shownView = view; } // coming back to a screen lines things up again [Sean 12/28]
  if (view !== 'island') { cam = null; aimAt = null; }
  if (view !== quietAt) quietAt = null;
  if (ti >= r.towns.length) ti = 0; // a town fell in the night (M3e)
  const m = r.magic;
  // A global enchantment just took hold: its cutscene first, with the choir (M1p) [Sean 12/18].
  if (m?.cutscene) return cutsceneScreen(m.cutscene, () => { commit(seenCutscene(realm())); show(); });
  // A neighbor just cast a spell on the student, and Cornelius's page comes right after it (M3f).
  if (castingNow(r)) return castScreen(embassy);
  // the town plays its people's music; the island, the forest [Sean 12/18]; the Lore Tree, its spellbook and a spell's reveal, Breves dies hominis [Sean 12/19]
  playMusic(view === 'tree' || view === 'book' ? 'lore' : view === 'island' || !r.towns.length ? 'map' : folkOf(r.towns[Math.min(ti, r.towns.length - 1)]));
  const find = kitOf(r).fresh?.[0]; // the ruler just found an artifact (M3o)
  if (find) return foundScreen(gearCtx, find);
  if (r.harvest === 'waiting' && !taxesLater) return taxCard();
  if (r.event?.state === 'waiting') return eventCard();
  const raid = atGate(r);
  if (raid && raidSeen !== raidKey(r, raid)) view = 'raid'; // the morning raiders reach a gate, that comes first
  if (view === 'raid') return raidScreen();
  const hi = helloNow(r); // a neighbor, for the first time (M3b)
  if (hi) { nb = hi.id; view = 'neighbor'; playMusic(RIVALS[hi.id].people); return meetingScreen(embassy, hi.id); }
  const mail = testHook()?.neighbors === 'none' ? undefined : letterFrom(r); // a letter about war or peace (M3e)
  if (mail) { playMusic(RIVALS[mail.id].people); return letterScreen(embassy, mail.id); }
  // A spell bloomed on the Lore Tree overnight: the runes turn into words (M1p) [Sean 12/18]. Last of the morning (M5j), so “Open the spellbook” opens the spellbook: until
  // then the taxes, the event and the harvest's song all came in between, and a playtester who pressed it met three other screens first.
  if (m?.fresh.length) {
    const id = m.fresh[0];
    commit(seenReveal(r, id)); playMusic('lore');
    return revealScreen(lore, id, (next) => { if (next !== 'realm') { if (view !== 'tree' && view !== 'book') loreFrom = view; view = next; newsLater = true; } quietAt = view; show(); }, id === BREAKER && r.news.some((x) => x.includes('old page')) ? '🦉 Cornelius found a page!' : undefined);
  }
  if (!walking && r.harvest !== 'waiting') { const k = nextMarcher(r); if (k !== undefined) { void marchOn(k); return; } } // on the way somewhere, a few days off (M3v)
  if (view === 'neighbor') { if (nb && metRivals(r).some((v) => v.id === nb)) { playMusic(RIVALS[nb].people); return neighborScreen(embassy, nb); } view = 'island'; }
  if (view === 'gear') { if (hasGear(r)) return gearScreen(gearCtx); view = gearFrom; }
  if (view === 'realm') return realmScreen({ realm, ruler, call: (x) => { d.ruler = { ...d.ruler, ...x }; commit(realm()); }, hud, bottom: bottomOver, goTown: (i) => { ti = i; view = 'town'; show(); }, visit: (id) => { nb = id; view = 'neighbor'; show(); }, toMap: () => { view = 'island'; show(); }, gear: gearButton(r) });
  if (view === 'yard') return yardScreen();
  if (view === 'hall' && r.towns.length) return hallScreen();
  if (view === 'market' && marketOpen(r)) return marketScreen();
  if (view === 'troops' && r.towns.length) return troopsScreen();
  if (r.towns.length && lookIn(r)) return; // the crew, or the wand, if it's been quiet for a while (M5c)
  if (view === 'tree' && r.towns.length) return treeScreen(lore);
  if (view === 'book' && r.towns.length) return bookScreen(lore);
  if (view === 'town' && r.towns.length) return townScreen();
  return islandScreen();
}

/* ---------------------------------------------------------------- the top bar */

function coinChip([kind, n]: [Coin, number]): HTMLElement {
  return h('span', { class: `coinchip ${kind}` }, h('span', { class: 'coin', 'aria-hidden': 'true' }, icon(kind, kind[0].toUpperCase())), h('b', null, n.toLocaleString('en-US')), h('small', null, kind));
}

/** One of the goods in the top bar: icon and number, with the word underneath. Tapping it shows what adds to it and what drains it [Sean 12/21] (ledger.ts). */
function goodChip(icon: string, n: number | string, word: string | HTMLElement, name: string): HTMLElement {
  return h('button', { class: 'good', type: 'button', 'aria-label': `${n} ${name.toLowerCase()}. See how it adds up`, title: `See how the ${name.toLowerCase()} adds up`, on: { click: () => toggleDetail(realm, ruler(), name.toLowerCase() as Topic) } },
    h('span', null, `${icon} `, h('b', null, String(n))), typeof word === 'string' ? h('small', null, word) : word);
}

/**
 * The food a day, told without negative numbers: ▲ 1.5 more made than eaten, ▼ 0.5 more eaten than
 * made, or ● even [Sean 12/18: show how much you're producing, or the deficit].
 */
function foodTrend(r: Realm): { way: TrendWay; amount: string; words: string } {
  const { makes, eats } = foodDay(r);
  if (makes.gt(eats)) { const x = makes.sub(eats).toDecimal(); return { way: 'up', amount: x, words: `The towns make ${x} more food than they eat each day.` }; }
  if (eats.gt(makes)) { const x = eats.sub(makes).toDecimal(); return { way: 'down', amount: x, words: `The towns eat ${x} more food than they make each day.` }; }
  return { way: 'even', amount: '0', words: 'The towns make as much food as they eat.' };
}

/** Gold, wood and stone a day [Sean 12/19: "the rest of the resources need that as well"]: what buildings, spells and claimed spots bring in. */
function goodsTrends(r: Realm): { gold: { way: TrendWay; amount: string }; wood: { way: TrendWay; amount: string }; stone: { way: TrendWay; amount: string }; words: string } {
  const g = goodsDay(r), way = (up: boolean): TrendWay => (up ? 'up' : 'even');
  const bits = [g.gold.gt(Q.int(0)) && `${g.gold.toDecimal(2)} gold`, g.wood && `${g.wood} wood`, g.stone && `${g.stone} stone`].filter(Boolean) as string[];
  const words = bits.length ? `Each day the realm brings in ${bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}` : bits[0]}.` : 'Nothing brings in gold, wood or stone each day yet.';
  return { gold: { way: way(g.gold.gt(Q.int(0))), amount: g.gold.toDecimal(2) }, wood: { way: way(g.wood > 0), amount: String(g.wood) }, stone: { way: way(g.stone > 0), amount: String(g.stone) }, words };
}

/**
 * The top bar must stay inside the 1024-wide stage whatever the numbers (12/18: at 75 food, 103 wood
 * and 50 stone, Sean's Chromebook cut off 🏠). If it still runs wide, the coin words drop out (the
 * coins keep their letters, and 🔊 reads every number).
 */
function keepInside(bar: HTMLElement): void {
  // Squeezed: the bar runs wide, or the ruler's corner is narrower than it wants (the realm's name gets cut).
  const squeezed = () => {
    if (bar.scrollWidth > bar.clientWidth + 1) return true;
    const who = bar.querySelector<HTMLElement>('.who');
    if (!who) return false;
    const now = who.getBoundingClientRect().width;
    who.style.flexShrink = '0';
    const want = who.getBoundingClientRect().width;
    who.style.flexShrink = '';
    return now + 1 < want;
  };
  // First the coin words go, then "a day" on the ▲▼ lines, then the goods' names (🔊 reads them all).
  const check = () => {
    const hook = testHook(), who = bar.querySelector<HTMLElement>('.who');
    if (hook) hook.hudFit = { bar: [bar.scrollWidth, bar.clientWidth], who: who ? [who.getBoundingClientRect().width, who.scrollWidth] : null, parts: Array.from(bar.children).map((c) => Math.round(c.getBoundingClientRect().width)) };
    for (const c of ['tight', 'tighter', 'tightest']) { if (!squeezed()) break; bar.classList.add(c); }
  };
  queueMicrotask(() => (bar.isConnected ? check() : requestAnimationFrame(check)));
}

function treasuryWords(r: Realm): string {
  const c = purse(goldOf(r)).map(([k, n]) => `${n} ${k}`);
  return `The treasury has ${c.slice(0, -1).join(', ')} and ${c.at(-1)}. That's ${goldOf(r).toDecimal()} gold.`;
}

function hud(): HTMLElement {
  const r = realm(), ft = foodTrend(r), gt = goodsTrends(r);
  const citizens = r.towns.reduce((n, t) => n + t.citizens, 0);
  const harvestLine = !r.towns.length ? '' : isHarvestDay(r.day) ? '🌾 Harvest Day' : `🌾 Harvest in ${daysToHarvest(r.day)} ${daysToHarvest(r.day) === 1 ? 'day' : 'days'}`;
  const words = () => [`Day ${r.day} in ${d.ruler.realm}.`, harvestLine.replace('🌾 ', '') + (harvestLine ? '.' : ''), treasuryWords(r),
    `${foodOf(r).toDecimal()} food, ${r.wood} wood and ${r.stone} stone.`, r.towns.length ? `${citizens} citizens. ${foodTrend(r).words} ${goodsTrends(r).words}${isOpen(r, 'lore') ? ` ${magicOf(r).mana} mana. ${manaWords(r, d.ruler)}` : ''}` : ''].filter(Boolean).join(' ');
  const home = h('button', { class: 'quiet hudbtn', type: 'button', title: 'Save and go to the title', 'aria-label': 'Save and go to the title', on: { click: async () => {
    home.disabled = true;
    home.textContent = '☁ Saving…';
    await sync();
    opts.toTitle();
  } } }, icon('door', '🏠'));
  const soon = daysToHarvest(r.day);
  const harvestBit = !r.towns.length ? null : isHarvestDay(r.day)
    ? h('small', { class: 'hv today' }, '🌾 Harvest Day!')
    : h('small', { class: 'hv' }, `🌾 Harvest in ${soon} ${soon === 1 ? 'day' : 'days'}`);
  const bar = h('header', { class: 'hud' },
    h('button', { class: `who whobtn ${view === 'realm' && shownView === 'realm' ? 'on' : ''}`, type: 'button', title: 'Your realm: your talents, your towns and the other rulers', 'aria-label': `Your realm. ${d.ruler.realm}, day ${r.day}. See your talents, your towns and the other rulers`, on: { click: () => { if (walking) return; view = 'realm'; show(); } } }, portrait(d.ruler.portrait, 46).el,
      h('div', null, h('b', null, d.ruler.realm), h('small', null, `☀️ Day ${r.day}`), harvestBit)),
    h('button', { class: 'treasury', type: 'button', title: 'See how the gold adds up', 'aria-label': `${treasuryWords(r)} See how it adds up`, on: { click: () => toggleDetail(realm, ruler(), 'gold') } },
      h('div', { class: 'coins' }, ...purse(goldOf(r)).map(coinChip)),
      h('small', { class: 'total' }, `Treasury: ${goldOf(r).toDecimal()} gold `, r.towns.length ? trendTag('', gt.gold.way, gt.gold.amount, gt.words) : null)),
    h('div', { class: 'goods' }, goodChip('🍞', foodOf(r).toDecimal(), r.towns.length ? trendTag('food', ft.way, ft.amount, ft.words) : 'food', 'Food'),
      goodChip('🪵', r.wood.toLocaleString('en-US'), r.towns.length ? trendTag('wood', gt.wood.way, gt.wood.amount, gt.words) : 'wood', 'Wood'),
      goodChip('🪨', r.stone.toLocaleString('en-US'), r.towns.length ? trendTag('stone', gt.stone.way, gt.stone.amount, gt.words) : 'stone', 'Stone')),
    h('div', { class: 'hudright' }, speaker(words, 'Read the realm’s numbers aloud'),
      isOpen(r, 'lore') ? magicButton(r, d.ruler, openLore) : null, musicButton(), growthButton(r), home));
  keepInside(bar);
  return bar;
}

/** 🌱 Look What I Can Do, with a 🎁 badge when step rewards are waiting there [Sean 12/18]. */
function growthButton(r: Realm): HTMLElement {
  const n = rewardsWaiting(r), label = n ? `Look what I can do: ${n} ${n === 1 ? 'reward' : 'rewards'} waiting` : 'Look what I can do';
  return h('button', { class: `quiet hudbtn growthbtn ${n ? 'gifted' : ''}`, type: 'button', title: label, 'aria-label': label, on: { click: () => openGrowth() } },
    '🌱', n ? h('span', { class: 'giftbadge', 'aria-hidden': 'true' }, `🎁${n}`) : null);
}

/**
 * A math card with this realm's supports from the teacher code (calculator, read-aloud), its memory for
 * today, and its mistakes counted: the idea each wrong answer fits, and how a win-back went (M2m).
 */
/** Where a card's number line lies (M4c): its scenery, and the army's strength when it should be on the line. */
type Staged = { on: (l: PinLine) => PinScene; also?: Q };
const withSupports = (o: CardOpts & { place: Place; claim?: Claim; inEvent?: boolean; stage?: Staged; brew?: Brew | null }) => {
  const flow = o.words?.(o.problem)?.flow, needs = flow ? { '+': 'add', '−': 'sub', '×': 'mul', '÷': 'div' }[flow.op] : o.problem.spec.op === 'match' ? 'match' : null;
  const p = o.problem, claim = o.claim, key = cardKey(p.id, p.ask), tried = triedToday(realm(), key), again = !!tried?.done;
  let before: Realm | null = null; // the realm as it was when the answer went in: what it did to the stores shows, big, on the next screen (M3q)
  // Which kind of story is it? (M4d) Asked before the numbers are worked out, on about half the cards that could open on a number line instead and most of the others.
  const tale = planOf(p, o.story, o.words?.(p), o.place === 'taxes' || o.place === 'festivals' ? 'How much gold is that in all?' : ''), told = again || claim || realm().teacher.noPlans || testHook()?.plans === 'none' ? null : tale, asked = told && askPlan(told, tried?.plan?.r ?? planRung(realm(), packs()), cardSeed(realm(), key), o.brew ? true : testHook()?.signs === undefined ? undefined : testHook()!.signs === 'all'), packed = o.place === 'hank' && cartsDone(realm());
  const lined = !!asked && !realm().teacher.noPins && !!(pinLine(p) ?? (o.stage ? landLine(p, o.stage.also) : null)), plan = asked && (tried?.plan || testHook()?.plans === 'all' || (!packed && !tried?.pins && (o.brew ? wantsBrew(realm(), key) : wantsPlan(realm(), key, lined)))) ? asked : null;
  const bare = again || claim || plan || realm().teacher.noPins ? null : pinLine(p) ?? (o.stage ? landLine(p, o.stage.also) : null), line = bare && o.stage ? { ...bare, scene: o.stage.on(bare) } : bare; // checking someone's work is a judgment already: no pin before it
  return idleHelp(mathCard({
    ...o, ...(claim ? { example: null, line: brings(o.advisor), check: { claim, call: realm().insight?.today?.call, onCall: (c: Call) => commit(keepCall(realm(), c)), after: (c: Checked) => reacts(o.advisor, c) } } : {}), calculator: realm().teacher.calculator, autoRead: realm().teacher.autoRead, tried, onTry: (t) => commit(noteTried(realm(), key, t)),
    // Comparing, rounding and estimating start on a number line (M2o), after the ★ example if there is one (M2u), unless the teacher turned it off. Scouting, building and casting start on one for every answer that's worked out (M4c).
    pins: line, onPins: line ? (ats) => { const x = settlePins(realm(), ruler(), line, ats); commit(x.realm); return x.line; } : undefined,
    shape: claim ? null : tale?.kind, plan: plan && { ask: plan, brew: o.brew, people: ruler().people, built: (b: Built) => { const s = recordPlan(realm(), plan, b, packs()), x = payPlan(s.realm, b, ruler()); commit(x.realm); return [x.line, s.line].filter(Boolean).join(' '); }, golden: () => { const x = goldPlan(realm(), ruler()); commit(x.realm); return x.line; } },
    exampleSeen: !!realm().tally[p.skill]?.[p.rung - 1]?.some((n) => n > 0),
    // Fraction stories and little pieces: the first answer, by what the story needs, and every tap on the flowchart (M3k).
    onFlow: (ask, right) => { if (!again && !claim) commit(countAsk(realm(), ask, right)); },
    onForm: (how) => { if (!again && !claim) commit(countForm(realm(), how)); },
    onMiss: (q, said, idea) => {
      if (again || claim) return;
      const t = triedToday(realm(), key);
      if (needs && !plan && q === p && !t?.misses && !t?.helped) commit(countStory(realm(), needs, (flow ? pickedOther(flow, said) : idea === STORY_OPERATION) ? 'operation' : 'wrong', !!o.inEvent));
      commit(noteMiss(realm(), q, said, idea));
      o.onMiss?.(q, said, idea);
    },
    next: () => { if (before) act(before, realm(), o.heading.replace(/Day [\d,]+ · /, '')); o.next(); playMoment(); sendNow(); },
    settle: (outcome, paid, mis, picked, did) => {
      before = realm();
      const had = claim ? insightOf(realm(), ruler()).left : 0;
      if (needs && !plan && !again && !claim && did.outcome === 'first') commit(countStory(realm(), needs, 'right', !!o.inEvent));
      if (claim && did.check) commit(noteCheck(realm(), p.skill, did.check, claim.idea));
      const note = o.settle(outcome, paid, mis, picked, did);
      if (did.won && !again && !claim) commit(noteWin(realm(), p.skill, did.won));
      if (!again && !(claim && did.check)) commit(countPlace(realm(), o.place, p.skill));
      return [note, claim && did.check ? insightLine(did.check, had) : ''].filter(Boolean).join(' ');
    },
  }));
};

/* ---------------------------------------------------------------- 👁️ advisors who have already worked it out (M3a, insight.ts) */

/** If this card has an advisor's work to check today, the problem to show and the work on it. The same card shows the same work all day. */
function checkCard<T extends { problem: Problem }>(at: string, skill: SkillId, make: (x: At) => T | null) {
  if (realm().teacher.noChecks || testHook()?.checks === 'none') return null; // the end-to-end test turns them off outside its own scenario
  const x = checkFor(realm(), at, skill, (rung, salt) => make({ rung, salt }), packs());
  if (x && x.realm !== realm()) commit(x.realm);
  return x;
}
/** Record a problem on the ladder, or, when the student checked an advisor's work, leave the ladder where it is. */
const moved = (s: SkillId, did: Did, mis?: string): Moved => (did.check ? { realm: realm(), moved: null } : recordMove(realm(), s, did.outcome, mis, packs(), did.won));

const BRINGS: Record<Advisor, string[]> = {
  hank: ['I already worked this one out for you, friend! Check my work if you like.', 'Save your pencil, friend. I did the math already!'],
  rusty: ['I worked this one out on the trail, in a hurry. Did I get it right?', 'I scribbled this down up in a tree. Can you check it for me?'],
  bb: ['I worked it out while I was humming! Does it look right to you?', 'I did the math between two songs. Check me before we go on!'],
  cornelius: ['No need to trouble yourself! I have already worked it out. Look, if you must.', 'A wizard does not make mistakes. Well… hardly ever. Check it, if you like.'],
};
const brings = (who: Advisor): string => BRINGS[who][realm().day % BRINGS[who].length];
const REACTS: Record<Advisor, { caught: string; trusted: string; agreed: string; doubted: string }> = {
  hank: { caught: 'Well, I’ll be! Lucky you looked, friend.', trusted: 'Oh dear, my mistake! Always check me, friend.', agreed: 'See? Honest Hank! And you were smart to look.', doubted: 'Ha! We got the same thing. No harm in checking.' },
  rusty: { caught: 'You’ve got sharp eyes! I’d have led us the wrong way.', trusted: 'Oops, that was my slip. Next time, check every step!', agreed: 'Phew! Now I know it’s right, because you checked.', doubted: 'We match! Working it out is a sure way to know.' },
  bb: { caught: 'Good thing you listened closely! That was a sour note.', trusted: 'Oh no, I hit a wrong note there! Check me every time.', agreed: 'Music to my ears! You checked every step.', doubted: 'Same answer, in harmony! Now we’re both sure.' },
  cornelius: { caught: 'Harrumph! I was… testing you. Yes. And you noticed.', trusted: 'Ahem. That was not my best work. Do check me next time.', agreed: 'As I said! But a good wizard checks, and so did you.', doubted: 'The very same answer! You see? I am right… now and then.' },
};
const reacts = (who: Advisor, c: Checked): string => REACTS[who][c.right ? (c.call === 'right' ? 'agreed' : 'doubted') : c.call === 'wrong' ? 'caught' : 'trusted'];
/** What the check earned, and, with enough for a favor, where to spend it. */
function insightLine(c: Checked, had: number): string {
  const line = earnedLine(c, ruler(), had), now = insightOf(realm(), ruler()).left;
  return !line ? '' : `👁️ ${line}${had < FAVOR_COST && now >= FAVOR_COST ? ` That’s enough for a favor!` : ''}`;
}

/** "👁️ Ask Rusty a favor", where that advisor's favor would help: only with enough Insight for one, or while one is owed. */
function favorRow(who: Advisor): HTMLElement | null {
  const r = realm(), left = insightOf(r, ruler()).left, f = FAVORS[who], name = ADVISOR_NAME[who];
  if (!isOpen(r, 'insight')) return null;
  if ((who === 'hank' || who === 'bb') && isOwed(r, who)) return h('p', { class: 'favorline' }, `👁️ ${name} owes you one: ${f.what}.`);
  if (left < FAVOR_COST || favorProblem(r, ruler(), who)) return null;
  const words = `Ask ${name} a favor: ${f.what}. It takes ${FAVOR_COST} of your ${left} Insight.`;
  return h('button', { class: 'quiet favorbtn', type: 'button', 'data-who': who, 'aria-label': words, title: words, on: { click: () => {
    if (who === 'rusty') { // his takes a spot on the map, zoomed out so the whole circle shows
      aimAt = realm().hero ?? selected;
      zoomWas = cam?.z ?? null;
      if (aimAt) cam = camOn(aimAt, 0);
      islandScreen();
      return;
    }
    const x = askFavor(realm(), ruler(), who);
    commit(x.realm);
    document.querySelector('.details')?.remove();
    toastNote = { text: x.line };
    show();
  } } }, h('b', null, `👁️ Ask ${name} a favor`), h('small', null, `${f.short}: ${FAVOR_COST} of your ${left} Insight`));
}

const QUIET = 40_000; // how long a card sits untouched before 💡's one tip points it out
/** 💡 was hardly ever pressed in the beta, so its tip waits for the moment it's for: a student who has stopped (M2q). */
function idleHelp(card: HTMLElement): HTMLElement {
  if (!realm().guide || realm().guide!.seen.help) return card;
  let t = 0;
  const wait = () => { clearTimeout(t); t = window.setTimeout(look, (testHook()?.quiet as number | undefined) ?? QUIET); };
  const look = () => { if (!card.isConnected) return; if (canSee('.helpbtn') && document.visibilityState === 'visible') coach('card'); else wait(); };
  for (const e of ['pointerdown', 'keydown']) card.addEventListener(e, () => { if (tipShowing() !== 'help') wait(); }, true);
  wait();
  return card;
}

/** "Look What I Can Do", and the teacher view behind it. */
function openGrowth(): void {
  commit({ ...realm(), visits: realm().visits + 1 }); // for the teacher view: does the screen get visited? [data gate, 12/18]
  const ctx: GrowthCtx = { realm, ruler: d.ruler, commit, hud, bottom: bottomOver, back: () => show(), arena: () => openArena('◀ My plants', () => growthScreen(ctx)), trophies: () => trophyScreen(trophies(() => growthScreen(ctx))), player: () => saves.player(), mathId: () => saves.mathId, myClass: () => classScreen({ realm, commit, hud, bottom: bottomOver, slot: slotNumber(), back: () => growthScreen(ctx) }) };
  growthScreen(ctx);
}
const slotNumber = (): number => Number(d.slot.split('-')[1]);
/** Keep a change to the student's class, if the same realm is still open when the answer comes (M3l). */
/** The numbers go to the class, when it takes them by itself (M3l) and it's been a while. */
const sendNow = (): void => sendQuietly({ realm, slot: slotNumber(), keep: keepClass(d.slot) });
const keepClass = (slot: string) => (m: MyClass): void => { if (d.slot === slot) commit({ ...realm(), myClass: m }); };

/* ---------------------------------------------------------------- the bottom bar and toasts */

function endDayButton(): HTMLButtonElement {
  const r = realm();
  if (r.harvest === 'waiting') return h('button', { class: 'go big', type: 'button', on: { click: () => { taxesLater = false; show(); } } }, '🌾 Collect the taxes');
  const ev = waitingEvent(r), first = ev?.tone === 'bad' ? `${ev.icon} It strikes first!` : '';
  return h('button', { class: `go big ${first ? 'warned' : ''}`, type: 'button', 'aria-label': first ? `End Day. ${ev!.title}: it strikes first` : undefined, on: { click: () => endTheDay() } }, first ? h('b', null, '🌙 End Day') : '🌙 End Day', first ? h('small', null, first) : null);
}

/** Today's event, if it was put off ("Not now"). */
const waitingEvent = (r: Realm): EventDef | undefined => (r.event?.state === 'later' ? eventDef(r.event.id) : undefined);

/**
 * An event on hold (M3k) [Sean 12/24, 7:08 PM: playtesters want "some additional visual indication about an event on hold on the
 * map/town screens"]: its own picture, its name and what happens if it's left, in its color, with a ❗ that bobs. The bar's edge
 * glows to match (.bar.held), and End Day warns when a bad one would strike first. Before, it was one quiet "⛈️ Event" button.
 */
function heldEvent(ev: EventDef): HTMLElement {
  const left = ev.tone === 'bad' ? 'Strikes tonight' : 'Gone tomorrow', pic = pictureNow(ev.id, 1);
  return h('button', { class: 'eventbtn', 'data-tone': ev.tone, type: 'button', 'aria-label': `An event is waiting: ${ev.title}. ${left}. Face it now`, on: { click: () => { commit({ ...realm(), event: { ...realm().event!, state: 'waiting' } }); show(); } } },
    h('span', { class: 'evthumb', 'aria-hidden': 'true' }, pic ? h('img', { src: pic.src, alt: '', draggable: 'false', style: `object-position:${PAINTED[ev.id].at}% 50%` }) : ev.icon, h('i', null, '!')),
    h('span', { class: 'evhold' }, h('b', null, ev.title), h('small', null, h('span', { class: 'hg', 'aria-hidden': 'true' }, '⏳ '), left)));
}

/** `tip`: a line, or [the line written short with its «marks», the whole line]. */
/**
 * The places to go, in the same order and the same spot at the left end of the bottom bar on every realm screen (M3v) [Sean 12/28, playtest:
 * "Navigation between screens can be annoying… Let's have a consistent set of buttons in consistent places"]. A new one is added at the end
 * when it opens, so none ever moves. The one the student is on is lit; End Day is always at the right end.
 */
/** Somebody stands guard in a town: then the garrisons have something to show, whatever day it is. (Until M5h any soldier at all meant this, but a new ruler's first three are with them on the map.) */
const guarded = (r: Realm): boolean => r.towns.some((t) => armySize(countsOf(t.garrison)) > 0);
interface GoTo { id: string; icon: string; word: string; says: string; on: View[]; has: (r: Realm) => boolean; go: () => void }
const PLACES: GoTo[] = [
  { id: 'map', icon: '🗺️', word: 'Map', says: 'The map', on: ['island'], has: () => true, go: () => { selected = null; cam = null; view = 'island'; } },
  { id: 'town', icon: '🏘️', word: 'Town', says: 'Your town', on: ['town', 'hall'], has: (r) => r.towns.length > 0, go: () => { view = 'town'; } },
  { id: 'yard', icon: '🔨', word: 'Build', says: 'The Builder’s Yard', on: ['yard'], has: (r) => r.towns.length > 0, go: () => { view = 'yard'; } },
  { id: 'troops', icon: '🛡️', word: 'Troops', says: 'Troops: train them and move them', on: ['troops', 'gear'], has: (r) => r.towns.length > 0 && (isOpen(r, 'troops') || guarded(r)), go: () => { trainN = 1; trainPick = null; view = 'troops'; } },
  { id: 'market', icon: '🧺', word: 'Market', says: 'Hank’s market', on: ['market'], has: (r) => r.towns.length > 0 && (isOpen(r, 'market') || marketOpen(r)), go: () => {
    if (marketOpen(realm())) { view = 'market'; return; }
    const n = daysToHarvest(realm().day);
    toastNote = { text: `🐴 Hank’s caravan comes on Harvest Day, in ${plural(n, 'day', 'days')}. Build a market, and he’ll trade every day.` };
  } },
  { id: 'lore', icon: '🌳', word: 'Lore', says: 'The Lore Tree and the spellbook', on: ['tree', 'book'], has: (r) => r.towns.length > 0 && isOpen(r, 'lore'), go: () => { if (view !== 'tree' && view !== 'book') loreFrom = view; view = 'tree'; } },
  { id: 'rulers', icon: '🤝', word: 'Rulers', says: 'Talk to other rulers', on: ['neighbor'], has: (r) => metRivals(r).length > 0, go: () => { const v = metRivals(realm()); if (!v.some((x) => x.id === nb)) nb = v[0].id; view = 'neighbor'; } },
];
/** `here`: the screen the student is on, or null for one that isn't a place (Look What I Can Do). */
function placesBar(here: View | null): HTMLElement {
  const r = realm();
  return h('nav', { class: 'places', 'aria-label': 'Places' }, ...PLACES.filter((p) => p.has(r)).map((p) => {
    const on = !!here && p.on.includes(here), shut = p.id === 'market' && !marketOpen(r);
    return h('button', { class: `place go${p.id}${p.id === 'rulers' ? ' nbtalk' : ''}${on ? ' on' : ''}${shut ? ' shut' : ''}`, type: 'button', 'aria-label': p.says, title: p.says, 'aria-current': on ? 'page' : undefined,
      on: { click: () => { if (walking) return; pick = null; sendAsk = false; naming = false; armyOn = null; aimAt = null; p.go(); show(); } } }, h('i', { 'aria-hidden': 'true' }, icon(p.id === 'yard' ? 'build' : p.id, p.icon)), h('small', null, p.word));
  }));
}

function bottom(tip: string | [string, string], ...buttons: (HTMLElement | null)[]): HTMLElement { return bottomBar(view === 'realm' ? null : view, tip, buttons); }
/** The same bar on a screen opened from the top bar (Look What I Can Do, My Trophies): the places are there, and the tips aren't. */
const bottomOver = (tip: string, ...buttons: (HTMLElement | null)[]): HTMLElement => bottomBar(null, tip, buttons);
function bottomBar(here: Exclude<View, 'realm'> | null, tip: string | [string, string], buttons: (HTMLElement | null)[]): HTMLElement {
  const r = realm();
  const ev = waitingEvent(r);
  const report = ev ? heldEvent(ev) : null;
  if (ev && ev.tone === 'bad') tip = `${ev.icon} It strikes at End Day unless you face it first.`;
  const raid = atGate(r);
  if (raid) tip = raid.raid!.from ? `⚔️ Face ${RIVALS[raid.raid!.from].name}’s army today, or the garrison fights alone at End Day.` : '🥁 Face the raiders today, or the garrison fights alone at End Day.';
  setTimeout(() => { if (here) coach(here); cheer(); }, 0); // once this screen is up, the tip that's due on it, if any, and any trophy just earned
  const seen = here ? again(r, here) : [];
  const how = seen.length ? h('button', { class: 'quiet howbtn', type: 'button', 'aria-label': 'How does this work? See this screen’s tips again', title: 'How does this work?', on: { click: () => tellAgain(here!) } }, '❔') : null;
  const line = typeof tip === 'string' ? whyLine('p', tip, 'tip') : whyMarked('p', tip[0], tip[1], 'tip');
  // The places and the buttons keep their room, so a long line gets smaller, a step at a time, before it would run out of the bar.
  setTimeout(() => { for (let k = 1; k <= 3 && line.isConnected && line.scrollHeight > 43; k++) line.classList.add(`small${k}`); }, 0);
  return h('footer', { class: `bar ${ev ? 'held' : ''}`, 'data-tone': ev?.tone }, placesBar(here), line, speaker(() => (typeof tip === 'string' ? saidShort(tip) : tip[0].replace(/[«»]/g, '')), 'Read the tip aloud'), how, ...buttons, report, raidButton(r), endDayButton());
}

/* ---------------------------------------------------------------- just-in-time tips (M2q, guide.ts) [Sean 12/22] */

let tipsToday: { day: number; ids: Set<string> } = { day: 0, ids: new Set() }; // the tips this day has shown, so far
let toldAgain = 0;

const selector = (l: Lesson): string => (typeof l.at === 'function' ? l.at(realm()) : l.at);
/** Put a tip on the thing it's about. `fresh`: its first time, so doing it or "Got it" is remembered. */
function tell(l: Lesson, fresh: boolean): void {
  const sel = selector(l);
  showTip({
    id: l.id, who: l.who, text: l.text(realm(), ruler()), target: () => find(selector(l) || sel), autoRead: fresh && realm().teacher.autoRead,
    got: () => { if (fresh) commit(learned(realm(), l.id, false)); coach(l.on); },
    tapped: () => { if (fresh && l.tap) commit(learned(realm(), l.id, true)); },
  });
}

/** The tips today has shown (a new day starts with none). */
function shownToday(): Set<string> {
  if (tipsToday.day !== realm().day) tipsToday = { day: realm().day, ids: new Set() };
  return tipsToday.ids;
}

/** The next tip for this screen, if one is due: one at a time, and never over the morning's news. */
function coach(on: TipPlace): void {
  const now = keepUp(realm(), ruler());
  if (now !== realm()) commit(now);
  const r = realm();
  const busy = on !== 'island' ? {} : { sprout: !!sproutNow(r), going: !!selected && !same(selected, activeHex(r)) };
  const l = due(r, ruler(), on, shownToday()).find((x) => !notNow(x.id, busy, shownToday()) && canSee(selector(x)));
  if (!l) return;
  if (document.querySelector('#stage .unveil')) return; // a statue is having its moment (M3u): it calls again when it's done
  const news = document.querySelector('#stage .newsnote');
  if (news) { news.querySelector('.close')?.addEventListener('click', () => setTimeout(() => coach(on), 0), { once: true }); return; }
  if (tipShowing() === l.id) return;
  tipsToday.ids.add(l.id);
  tell(l, true);
}

/** Trophies (M3u) [Sean 12/27]: the pop-up for one just earned, and the page of them. They wait for a realm screen, so none interrupts a problem or a battle. */
const trophies = (back: () => void): TrophyCtx => ({ realm, commit, hud, bottom: bottomOver, back });
function cheer(): void { popTrophy(trophies(() => show()), (shelf: ShelfId) => trophyScreen(trophies(() => show()), shelf)); }
/** A battle won, for the trophies; `sc`: Rusty's report, when it says which side was stronger. */
const wonIt = (r0: Realm, f: Fight, sc?: Report): Realm => { const r = f.over === 'won' && unhurt(f) ? noteFeat(r0, 'unhurt') : r0; return f.over !== 'won' ? r : noteFeat(sc && sc.foe.gt(sc.army) ? noteFeat(r, 'odds') : r, 'won'); };

/** ❔: this screen's tips again, one at a time, newest first. */
function tellAgain(on: TipPlace): void {
  const all = again(realm(), on).filter((l) => canSee(selector(l))).reverse();
  if (!all.length) return;
  tell(all[toldAgain++ % all.length], false);
}

/** The day's over: a tip that showed today has had its day, done or not (nobody wants to be nagged). */
function closeTips(): void {
  let r = keepUp(realm(), ruler());
  for (const id of shownToday()) if (!r.guide?.seen[id]) r = learned(r, lesson(id)!.id, false);
  if (r !== realm()) commit(r);
}

/** The ruler's toast and the morning's news, stacked in one corner so they never cover each other. */
function notes(): HTMLElement | null {
  if (view !== 'tree' && view !== 'book') newsLater = false;
  const kids = [armyBox(), toast(), newsLater ? null : newsBox()].filter(Boolean) as HTMLElement[];
  return kids.length ? h('div', { class: 'notestack' }, ...kids) : null;
}

/** The morning's news, when no event card brought it: stays until closed, or until the screen changes. */
function newsBox(): HTMLElement | null {
  if (!newsNote) return null;
  const lines = newsNote, day = realm().day;
  newsNote = null;
  const el = h('div', { class: 'newsnote', role: 'status' },
    h('div', { class: 'head' }, h('b', null, `☀️ Day ${day}: the news`), speaker(() => `Day ${day}. ${newsWords(lines)}`, 'Read the news aloud'),
      h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close the news', on: { click: () => el.remove() } }, '✕')),
    newsList(lines));
  tapAway(el);
  return el;
}

/** A tap anywhere on a panel in the way puts it away, as its ✕ does (M5j): on the map it lies on hexes a student may be reaching for. Its own buttons still work. */
function tapAway(el: HTMLElement): void { el.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button, [role="button"], a')) el.querySelector<HTMLElement>('.close')?.click(); }); }

function toast(): HTMLElement | null {
  if (!toastNote) return null;
  const note = toastNote;
  toastNote = null;
  const face = note.ruler ? portrait(d.ruler.portrait, 74) : null;
  const el = h('div', { class: 'toast', role: 'status' }, face?.el ?? null, whyLine('p', note.text),
    h('button', { class: 'speak', type: 'button', 'aria-label': 'Read this aloud', on: { click: () => (face ? face.speak(note.text, {}, voiceOf(d.ruler)) : say(saidShort(note.text))) } }, '🔊'),
    h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close', on: { click: () => el.remove() } }, '✕'));
  tapAway(el);
  if (face) setTimeout(() => face.speak(note.text, {}, voiceOf(d.ruler)), 250);
  setTimeout(() => el.classList.add('fade'), 9000);
  setTimeout(() => el.remove(), 9600);
  return el;
}

/* ---------------------------------------------------------------- the map (mapview.ts has the camera) */

function hexOf(i: number): Hex { return { x: i % COLS, y: Math.floor(i / COLS) }; }
const same = (a: Hex | null, b: Hex | null) => !!a && !!b && a.x === b.x && a.y === b.y;

/** The grown Seedling walking now, if any (a planted one is gone). */
function sproutNow(r: Realm) {
  if (unit !== null && !r.seedlings?.[unit]) unit = null;
  return unit === null ? null : r.seedlings![unit];
}
/** Where the one walking now stands, and the moves it has left. */
const activeHex = (r: Realm): Hex | null => sproutNow(r) ?? walker(r);
const activeMoves = (r: Realm): number => sproutNow(r)?.moves ?? r.movesLeft;
const activeIsSeedling = (r: Realm): boolean => !!sproutNow(r) || !!r.seedling;
/** Every hex the one walking now can reach today. The ruler can also face a monster stack (not walk through it). */
function reachOf(r: Realm): Map<number, number> {
  if (sproutNow(r)) return sproutMoves(r, unit!);
  const reach = new Map(walkerMoves(r));
  for (const [i, f] of monsterMoves(r)) reach.set(i, f.cost);
  return reach;
}

/** `focus`: after a keyboard choice, keep focus on that hex (or on the panel's first button). */
function islandScreen(focus?: number): void {
  const r = realm(), isl = islandOf(r);
  const reach = reachOf(r);
  if (!selected) selected = activeHex(r) ?? (r.towns[ti] ? { x: r.towns[ti].x, y: r.towns[ti].y } : null);
  const home = activeHex(r) ?? (r.towns[ti] ? { x: r.towns[ti].x, y: r.towns[ti].y } : null);
  if (!cam) cam = camOn(home ?? selected ?? isl.start);
  const folded = panelFolded && !aimAt && !naming;
  mapWidth(folded);
  mapNow = mapBox({
    fold: aimAt ? undefined : { folded, turn: () => { panelFolded = !folded; naming = false; islandScreen(); } },
    view: {
      island: isl, explored: exploredSet(r), reach: aimAt ? new Map() : reach, seedling: r.seedling, hero: r.hero, heroSrc: rulerSrc(d.ruler.portrait),
      heroStrength: r.hero && (isOpen(r, 'battles') || armySize(countsOf(r.army))) ? armyStrength(fightingArmy(r)).toDecimal(1) : undefined, sprouts: r.seedlings ?? [], active: unit, rivalSeeds: rivalSeeds(r).filter((s) => metRivals(r).some((v) => v.id === s.rival)).map((s) => ({ x: s.x, y: s.y, icon: RIVALS[s.rival].icon })),
      sites: sites(r).map((x) => ({ ...x, claimed: isClaimed(r, x) })), ways: waysOf(isl), towns: r.towns, neighbors: rivalTowns(r).map((t) => ({ ...t, ...(metRivals(r).some((v) => v.id === t.rival) ? { icon: RIVALS[t.rival].icon } : {}) })), selected: aimAt ? null : selected, trek: trekFlag(r, reach), goals: [r.goal, ...(r.seedlings ?? []).map((x) => x.goal)].filter((g): g is Hex => !!g), ...(aimAt ? { aim: { at: aimAt, r: FAVOR.rusty } } : {}), people: d.ruler.people,
      monsters: r.monsters.map((m) => ({ ...m, relic: m.relic && { icon: gear(m.relic).icon, src: gearPic(m.relic)?.src }, icon: UNITS[m.unit].icon, name: monsterName(m), scouted: m.scouted?.text, thing: m.kind === 'lair' ? lairHome(m.unit) : `unit-${m.unit}`, days: m.raid ? (m.raid.day > r.day ? plural(m.raid.day - r.day, 'day', 'days') : 'at gate') : undefined })), things: mapThings(),
    },
    cam, onCam: (c) => { cam = c; followTip(); const hk = testHook(); if (hk) hk.cam = c; },
    onPick: (i, key) => onHex(i, key),
    find: { label: activeIsSeedling(r) ? 'Seedling' : r.hero ? 'Ruler' : 'Town', hex: home }, ...(hasGear(r) ? { gear: { open: () => openGear(), again: !!lookAgain(r, fightingArmy(r)) } } : {}),
  });
  const map = mapNow.el;

  const open = sites(r).filter((x) => !isClaimed(r, x) && exploredSet(r).has(idx(x))).length;
  const hook = testHook();
  if (hook) {
    hook.sites = sites(r);
    const w = walker(r);
    hook.near = w ? neighbors(w).filter((n) => Number.isFinite(MOVE_COST[terrainAt(isl, n)]) && !r.towns.some((t) => same(t, n))).map(idx) : []; // for the test's planted monsters
    hook.nearTown = r.towns[0] ? neighbors(r.towns[0]).filter((n) => Number.isFinite(MOVE_COST[terrainAt(isl, n)]) && !sites(r).some((x) => same(x, n))).map(idx) : []; // monsters next to the first town, off the resource spots
    hook.tiles = isl.tiles;
    hook.lookAt = (i: number) => mapNow?.move(camOn(hexOf(i), cam?.z)); // the test brings a hex into view
  }
  const sp = sproutNow(r);
  const tip = sp ? (sp.moves === 0 ? 'This Seedling has no moves left today. End the day to walk again, or plant a town where it stands.'
    : `Walk your Seedling 🌱 to a good spot, at least ${TOWN_SPACING} hexes from your other towns, then plant a new town. Drag the map to look around.`)
    : r.hero ? (r.movesLeft === 0 ? 'Your ruler has no moves left today. End the day to walk again.'
    : `Walk your ruler 👑 to explore.${open ? ` ${open} ${open === 1 ? 'spot is' : 'spots are'} in view to claim 🪚⛏️.` : ''}${r.monsters.some((m) => !m.done && exploredSet(r).has(idx(m))) ? (isOpen(r, 'battles') ? ' Monsters block the way: Rusty scouts them first.' : ' Monsters block the way, so walk around them for now.') : ''}`)
    : r.seedling && r.movesLeft === 0 ? 'Your Seedling has no moves left today. End the day to walk again, or plant a town where it stands.'
      : 'Walk your Seedling 🌱 to a good spot, then plant your first town.';
  screen('play island', hud(),
    h('div', { class: 'islandrow' }, map, aimAt ? aimPanel(aimAt) : folded ? null : sitePanel(reach)),
    bottom(aimAt ? 'Tap the map to pick a spot. Drag it to look farther away.' : tip),
    notes());
  if (focus !== undefined) {
    const g = map.querySelector<SVGGElement>(`[data-i="${focus}"][tabindex]`);
    if (g) g.focus({ preventScroll: true }); else map.parentElement?.querySelector<HTMLElement>('.site .go')?.focus();
  }
}

let panelFolded = false; // the map's side panel, folded away (M3v). A tap on something with more to say brings it back.

/** A neighbor whose meeting waits to be shown. The end-to-end test turns meetings off outside its own scenario. */
const helloNow = (r: Realm) => (testHook()?.neighbors === 'none' ? undefined : helloFrom(r));
/** Talk to a neighbor from anywhere on the map: messengers carry the gifts and the treaties (M3b). */
/** `small`: only their picture, when the bottom bar has more than one ruler to talk to (M3i). */
const talkButton = (id: RivalId, cls = 'quiet', small = false): HTMLElement => h('button', { class: `${cls} nbtalk`, title: `Talk to ${RIVALS[id].name}`, type: 'button', 'aria-label': `Talk to ${RIVALS[id].name}`, on: { click: () => { nb = id; view = 'neighbor'; show(); } } }, small ? `🤝 ${RIVALS[id].icon}` : `🤝 ${cls === 'go' ? `Talk to ${RIVALS[id].name}` : RIVALS[id].name}`);
/** A rhythm game on the way back from something else, when nobody has drummed for a couple of days (M5c, songs.ts) [Sean 12/31: "I want the math to follow them wherever"]. */
const songsOff = (): boolean => { const hook = testHook(); return hook?.songs === 'none' || (hook?.drums === 'none' && !hook?.songs); }; // the end-to-end test's older realms are about something else
function songFirst(id: SongId, to: SongFor, next: () => void, more: Partial<SongPlace> = {}): void {
  if (!forced && (songsOff() || !songDue(realm()))) { next(); return; }
  toastNote = null;
  const farm = buildingPic(more.people ?? ruler().people, 'farm');
  void playSong({ realm, commit }, id, { people: ruler().people, to, ...(id === 'harvest' && farm ? { prop: () => farm } : {}), ground: id === 'wand' ? null : art().battle?.[id === 'dance' ? 'arena' : 'meadow'], ...more }, next); // a wand's is a night sky, until its own scene is painted
}

/** A building going up, as the town shows it now: its foundation, its frame, nearly done, or finished. */
function goingPic(z: Realm, w: Works): { src: string; w: number; h: number } | null {
  const now = z.works.find((y) => y.town === w.town && y.id === w.id) ?? w, people = folkOf(z.towns[w.town]), id = (w.id === 'dwelling' && w.level ? 'dwelling2' : w.id === 'hall' ? `hall${w.level}` : w.id) as PicId, n = stageAt(shownAt(progress(now)));
  return buildingPic(people, id, n === 4 ? undefined : n) ?? buildingPic(people, id);
}
/** The crew of a building going up, at its work: each right one is half a work more. */
const crewSong = (w: Works, name: string, next: () => void): void => songFirst('build', { pay: 'work', town: w.town, building: w.id }, next, { people: folkOf(realm().towns[w.town]), prop: (z) => goingPic(z, w), after: (z) => { const now = z.works.find((y) => y.town === w.town && y.id === w.id), on = now && opensOn(z, now); return now ? `The ${name} has ${num(Q.fromJSON(now.done))} of its ${now.need} work now${on ? `, and it opens on day ${on}` : ''}.` : ''; } });
const wandSong = (id: SpellId, next: () => void): void => songFirst('wand', { pay: 'charge' }, next, { spell: id, after: (z) => { const c = magicOf(z).charging; return c ? `${spell(id)!.name} has ${c.done} of its ${c.need} charge now.` : ''; } });
/**
 * No song here yet (M5j): the screen a realm opens on, until the student goes somewhere or ends the day, and the spellbook right after a bloom. A playtester who came back on
 * day 20 met the farmers' catch before doing anything, and took it for the one from day 14, still waiting.
 */
let quietAt: View | null = null;
/** Looking in at a town with something going up, or at the Lore Tree with a spell gathering, after a longer quiet spell. True when a rhythm game has come up. */
function lookIn(r: Realm): boolean {
  if (songsOff() || quietAt === view || !songDue(r, WAITS)) return false;
  const own = view === 'town' ? townSong(r, ti) : null, w = own === 'build' ? r.works.find((x) => x.town === ti) : undefined, c = view === 'tree' || view === 'book' ? magicOf(r).charging : null;
  if (w) crewSong(w, workName(w), show); else if (c) wandSong(c.spell, show); else if (own) songFirst(own, { pay: own === 'dance' ? 'gold' : 'food' }, show, { people: folkOf(r.towns[ti]), ...(own === 'harvest' ? { tell: 'More crops are ready today! Catch them in time with the drums.' } : {}) }); else return false;
  return true;
}

let forced = false;
/** One of them right now, whatever the day (tests). */
function songNow(id: SongId): void {
  const r = realm(), w = r.works[0], home = () => { view = 'town'; show(); }, t = metRivals(r)[0], c = magicOf(r).charging;
  forced = true;
  if (id === 'build' && w) crewSong(w, workName(w), home); else if (id === 'wand') wandSong(c?.spell ?? 'blossom-festival', home); else if (id === 'dance') songFirst('dance', { pay: 'gold' }, home, { theirs: { people: ruler().people === 'hive' ? 'bramble' : 'hive', name: t ? RIVALS[t.id].name : 'King Otto' } }); else songFirst(id, { pay: 'food' }, home);
  forced = false;
}

const embassy: NeighborCtx = {
  song: (id, next) => songFirst('dance', { pay: 'gold' }, next, { theirs: { people: RIVALS[id].people, name: RIVALS[id].name } }),
  realm, ruler, commit, packs, hud, bottom: (tip, ...b) => bottom(tip, ...b), show: () => show(), back: () => { view = 'island'; show(); }, visit: (id) => { nb = id; view = 'neighbor'; show(); },
  book: () => { view = 'book'; show(); }, castOn: (id, at) => channelCard(id, 0, at),
  card: (o) => withSupports({ ...o, place: 'neighbors' }), example: (s, p) => exampleFor(s, p), record: (s, did, mis) => moved(s, did, mis), grew: (x) => grewNote(x, 'rusty'),
};

function onHex(i: number, key = false): void {
  if (walking) return;
  const r = realm(), hex = hexOf(i);
  if (aimAt) { aimAt = hex; islandScreen(); return; }
  const cost = reachOf(r).get(i);
  if (same(selected, hex) && cost !== undefined && cost > 0) { void walk(hex, key); return; }
  selected = hex;
  naming = false;
  if (panelFolded && exploredSet(r).has(i) && (cost === undefined || r.towns.some((t) => same(t, hex)) || siteAt(r, hex) || rivalTownAt(r, hex) || r.monsters.some((m) => same(m, hex)))) panelFolded = false;
  islandScreen(key ? i : undefined);
}

/**
 * Walk there: the move is saved at once, then the walker steps hex to hex on screen [Sean 12/18:
 * eventually an animated sprite]. Returns false if the student left the map during the walk.
 */
async function stepAlong(to: Hex): Promise<boolean> {
  const k = sproutNow(realm()) ? unit! : null, box = mapNow;
  const path = k === null ? walkerPath(realm(), to) : sproutPath(realm(), k, to);
  commit(k === null ? moveWalker(realm(), ruler(), to) : moveSprout(realm(), ruler(), k, to));
  if (!box) return true;
  walking = true;
  try { await box.walk(path, stepTimes(islandOf(realm()), path)); } finally { walking = false; }
  return box.el.isConnected;
}

async function walk(hex: Hex, key = false): Promise<void> {
  if (walking) return;
  const bySeedling = !!sproutNow(realm());
  if (!bySeedling && realm().hero && monsterAt(realm().monsters, hex)) { if (isOpen(realm(), 'battles')) void face(hex); return; }
  selected = hex;
  naming = false;
  if (goalOf(realm(), bySeedling ? unit! : undefined)) commit(setGoal(realm(), null, bySeedling ? unit! : undefined)); // walking somewhere else calls off the long walk
  if (!(await stepAlong(hex))) return;
  // Heroes of Might & Magic style: stepping onto a spot is the visit. Rusty brings the claim (the ruler only).
  const spot = !bySeedling && realm().hero && siteAt(realm(), hex), seen = meetIfSeen(realm(), ruler());
  if (seen !== realm()) commit(seen); // a neighbor's town came into view (M3b)
  if (spot && !isClaimed(realm(), spot)) { claimCard(spot); return; }
  if (helloNow(realm())) { show(); return; }
  islandScreen(key ? idx(hex) : undefined);
}

/* ---------------------------------------------------------------- a walk that takes days (M3v) [Sean 12/28: "Similar to Heroes movement"] */

/** Whoever has a place to get to and moves to use: the ruler (null) or a Seedling's number. Nobody: undefined. */
function nextMarcher(r: Realm): number | null | undefined {
  if (r.goal && marchReady(marchToday(r, ruler()))) return null;
  const k = (r.seedlings ?? []).findIndex((x, i) => !!x.goal && marchReady(marchToday(r, ruler(), i)));
  return k < 0 ? undefined : k;
}
/** Set out for a hex that's more than a day away. Today's part of the walk starts now, and the rest follows each morning. */
/** The way home (M4d): the ruler and the army are back at the first town's gate at once, and the map shows it. */
function homeward(): void {
  const no = homeProblem(realm());
  if (no) { toastNote = { text: `🔮 ${no}` }; show(); return; }
  const x = goHome(realm()), t = x.realm.towns[0];
  commit(x.realm);
  unit = null; naming = false; armyOn = null; selected = { x: t.x, y: t.y }; cam = camOn(t, cam?.z);
  toastNote = { text: x.line };
  view = 'island';
  spellSound('homeward');
  show();
  const tok = document.querySelector('.play.island .walker'); // leaves whirl round the ruler as the vine lets go
  tok?.insertAdjacentHTML('beforeend', flash('leaves', 0, -10, 90));
}
/** 🏡 beside the ruler, once the spell is known and they're out of town: what it costs is on the button. */
const homeButton = (r: Realm): HTMLElement | null => (!r.magic?.known.includes('homeward') || rulerTown(r) === 0 ? null : h('button', { class: `quiet homebtn ${homeProblem(r) ? 'dim' : ''}`, type: 'button', title: homeProblem(r) ?? `Homeward Vine: back to ${r.towns[0].name} at once`, on: { click: () => homeward() } }, `🏡 Go home: ${spell('homeward')!.mana} mana`));
function setOut(to: Hex): void { commit(setGoal(realm(), to, sproutNow(realm()) ? unit! : undefined)); void marchOn(sproutNow(realm()) ? unit : null); }
function callOff(): void { commit(setGoal(realm(), null, sproutNow(realm()) ? unit! : undefined)); islandScreen(); }
/** Today's part of a walk. On the map the student watches it; anywhere else, the ruler says how far they got. */
async function marchOn(k: number | null): Promise<void> {
  if (walking) return;
  const m = marchToday(realm(), ruler(), k ?? undefined)!, who = k === null ? '👑 I' : '🌱 Your Seedling', to = goalOf(realm(), k ?? undefined)!, place = placeAt(realm(), to);
  const said = m.end === 'there' ? `${who} made it${place ? ` to ${place}` : ''}!` : m.end === 'beside' ? `${who} can’t get closer: something stands on that spot now.` : m.end === 'stuck' ? `${who} can’t find a way there anymore.` : `${who} walked on. ${plural(m.left, 'more day', 'more days')} to go.`;
  if (view === 'island') {
    if (sproutNow(realm()) ? unit !== k : k !== null) unit = k;
    selected = m.to;
    cam = camOn(activeHex(realm()) ?? m.to, cam?.z);
    islandScreen();
    const spotBefore = m.moves ? await stepAlong(m.to) : true;
    if (cam) cam = follow(cam, hexCenter(m.to)); // with less motion, the walk is over at once and the camera hasn't moved yet
    if (m.end !== 'going') commit(setGoal(realm(), null, k ?? undefined));
    if (!spotBefore) return;
  } else commit(march(realm(), ruler(), k ?? undefined).realm);
  const seen = k === null ? meetIfSeen(realm(), ruler()) : realm();
  if (seen !== realm()) commit(seen);
  if (m.end !== 'going' || view !== 'island') toastNote = { text: said, ruler: true };
  const spot = k === null && m.end === 'there' && view === 'island' ? siteAt(realm(), m.to) : undefined;
  if (spot && !isClaimed(realm(), spot)) { claimCard(spot); return; }
  show();
}
/** What stands at a place, for a sentence: a town's name, or the kind of spot. */
const placeAt = (r: Realm, x: Hex): string => { const t = r.towns.find((q) => same(q, x)), spot = siteAt(r, x); return t ? t.name : spot ? `the ${SITE_INFO[spot.kind].name.toLowerCase()}` : ''; };

/** The army that would fight today, worked out: "🐝 5 × 1.5 + 🗡️ 2.0 = 9.5". */
const strengthText = (r: Realm): string => sumText(strengthSum(fightingArmy(r)));

/** "Strength 13.5", with how it adds up a tap away. */
const strengthWhy = (s: Sum): (Node | string)[] => ['strength ', s.parts.length > 1 || s.parts[0]?.n ? why(num(s.total, 1), sumText(s), 'How the strength adds up') : num(s.total, 1)];
/** Who stands behind a strength: "🐝 8 · 🪲 2". */
const whoIn = (s: Sum): string => s.parts.map((p) => `${p.icon}${p.n ? ` ${num(p.n)}` : ''}`).join(' · ');
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** Under a mixed army's strength (M3s): who's in it, by picture, after any words about the number itself. The names were on the screen before, and 🔊 says them. */
const whoCame = (m: Monster, how = ''): string => (isMixed(m) ? [how.includes(', rounded') ? how.replace(/, rounded.*/, ', rounded') : '', (Object.entries(troopsIn(m)) as [UnitId, number][]).map(([x, n]) => `${UNITS[x].icon} ${n}`).join(' · ')].filter(Boolean).join(' · ') : '');
/** One of the two strengths on a call: the number, big, with its working a tap away, and who that is. */
function callBox(cls: string, who: string, n: string, how: string, small = ''): HTMLElement {
  const work = how.includes('=');
  return h('div', { class: `callbox ${cls}` }, h('b', null, who), h('span', { class: 'callnum' }, work ? why(n, how, 'How the strength adds up') : n), h('small', null, small || (work ? 'strength today' : how)));
}

/** The army's strength as a number to tap: how it adds up opens beside it. */
const strengthButton = (r: Realm): HTMLElement => h('button', { class: 'quiet strengthbtn', type: 'button', 'aria-label': `Army strength ${armyStrength(fightingArmy(r)).toDecimal(1)}. See how it adds up`, on: { click: () => toggleDetail(realm, ruler(), 'army') } },
  `💪 Strength ${armyStrength(fightingArmy(r)).toDecimal(1)}`);

/** Back to the map as it was, looking at this hex. */
function doneAiming(look: Hex): void {
  aimAt = null;
  cam = camOn(look, zoomWas ?? undefined);
}
/** Beside the map while the student picks a spot for Rusty's scouts: what they'd clear there, and what it takes. */
function aimPanel(at: Hex): HTMLElement {
  const r = realm(), n = fogAt(r, at).length, left = insightOf(r, ruler()).left;
  const lines = [`Rusty’s scouts clear the fog ${FAVOR.rusty} hexes out from the 🧭, in every direction. Tap the map to move it.`, n ? `Here they clear ${n} ${n === 1 ? 'hex' : 'hexes'} of fog.` : 'There’s no fog here. Pick a darker spot.', `It takes ${FAVOR_COST} Insight: ${left} − ${FAVOR_COST} = ${left - FAVOR_COST}.`];
  return h('aside', { class: 'site aiming' },
    h('h3', null, '🗺️ Where should they look?', speaker(() => ['Where should they look?', ...lines.map(saidShort)].join(' '), 'Read about the scouts')),
    ...lines.map((l) => whyLine('p', l)),
    h('button', { class: 'go scoutgo', type: 'button', disabled: !n, on: { click: () => {
      const x = askFavor(realm(), ruler(), 'rusty', at);
      commit(meetIfSeen(x.realm, ruler())); // their scouts can find a neighbor's town (M3b)
      doneAiming(at);
      selected = at;
      toastNote = { text: x.line };
      show();
    } } }, '🗺️ Send them here'),
    h('button', { class: 'quiet', type: 'button', on: { click: () => { doneAiming(realm().hero ?? at); islandScreen(); } } }, '◀ Never mind'));
}

/** The walk to a hex that's out of reach today, for whoever walks now (M3k). */
const trekNow = (r: Realm, to: Hex): Trek | null => trekTo(r, ruler(), to, sproutNow(r) ? unit! : undefined);
/** How far off the picked hex is, for its flag on the map: "2 days". Only when it can't be reached today. */
function trekFlag(r: Realm, reach: Map<number, number>): string | undefined {
  if (!selected || aimAt || !activeHex(r) || same(activeHex(r), selected) || reach.has(idx(selected)) || !exploredSet(r).has(idx(selected)) || !Number.isFinite(MOVE_COST[terrainAt(islandOf(r), selected)])) return undefined;
  const n = (trekNow(r, selected)?.days.length ?? 1) - 1;
  return n ? `🚶 ${plural(n, 'day', 'days')}` : undefined;
}

const stopButton = (): HTMLElement => h('button', { class: 'quiet stopwalk', type: 'button', on: { click: () => callOff() } }, '✋ Stop there');

function sitePanel(reach: Map<number, number>): HTMLElement {
  const r = realm(), isl = islandOf(r), sel = selected!;
  const known = exploredSet(r).has(idx(sel));
  if (!known) return h('aside', { class: 'site' }, h('h3', null, '☁ Unexplored'), h('p', null, 'Walk closer to see what’s here.'));
  const t = terrainAt(isl, sel), town = r.towns.find((x) => same(x, sel));
  const lines: string[] = [], short: Record<string, string> = {}; // short: a line's own quiet version (why.ts)
  const kids: (HTMLElement | null)[] = [];
  const theirs = town ? undefined : rivalTownAt(r, sel), way = theirs ? undefined : wayAt(isl, sel);
  const title = theirs ? `${metRivals(r).some((v) => v.id === theirs.rival) ? RIVALS[theirs.rival].icon : '🏘️'} ${theirs.name}` : town ? `🏘️ ${town.name}` : way && t !== 'mountain' && t !== 'water' ? `${way.wet ? '🌊' : '🏔️'} ${way.name}` : `${TERRAIN_ICON[t]} ${TERRAIN_NAME[t][0].toUpperCase()}${TERRAIN_NAME[t].slice(1)}`;
  const sp = sproutNow(r), seedHere = sp ? same(sp, sel) : same(r.seedling, sel), heroHere = !sp && same(r.hero, sel);
  const who = activeIsSeedling(r) ? '🌱 Your Seedling' : '👑 Your ruler', left = activeMoves(r);
  const cost = reach.get(idx(sel));
  const spot = siteAt(r, sel);

  if (town) { const tt = townTitle(r, r.towns.indexOf(town)), mood = moodShown(r, town); lines.push(`${tt.icon} A ${tt.name} of ${town.citizens} citizens.${mood ? ` ${MOODS[mood].icon} It’s ${mood}.` : ''}`); }
  if (theirs) {
    const x = rivalTowns(r).find((t) => same(t, sel))!, def = RIVALS[theirs.rival], met = metRivals(r).some((v) => v.id === def.id);
    const tt = TOWN_TITLES[townRank(x.citizens)], i = r.rivals!.find((v) => v.id === def.id)!.towns.findIndex((t) => same(t, sel));
    lines.push(met ? `${tt.icon} ${def.name}’s ${tt.name}, with ${x.citizens} citizens.` : 'Somebody lives here! The gates are shut, and a sign says, “Come back soon.”');
    if (met && isOpen(r, 'troops')) lines.push(`🛡️ Its guard: ${guardWords(r, def.id, i)}${guardKinds(r, def.id, i)}.`);
    const spellOn = charmAt(r, sel); // their enchantment on it, and a way to break it before a siege (M3f)
    if (met && spellOn) { const c = def.ways.casts.charm; lines.push(`${c.icon} ${c.name}: ${c.text}`); kids.push(lockButton(embassy, spellOn)); }
    if (met && x.hexes?.length) lines.push(`🙃 Your ${x.hexes.length === 1 ? 'hex' : 'hexes'}${r.magic?.asleep ? ' (asleep)' : ''}: ${x.hexes.map((h) => `${spell(h)!.icon} ${spell(h)!.name}. ${WORKING[h]}`).join(' ')}`);
    if (x.held) lines.push(`🏳️ This was your town. Win it back, and everything you built is still there.`);
    if (met) kids.push(talkButton(def.id, x.held ? 'quiet' : 'go'));
    if (met && isOpen(r, 'hexes') && hexesKnown(r).length && exploredSet(r).has(idx(sel))) kids.push(h('button', { class: 'quiet hexbtn', type: 'button', on: { click: () => hexScreen(embassy, hexesKnown(r).find((h) => !x.hexes?.includes(h)) ?? hexesKnown(r)[0], { id: def.id, k: i }) } }, '🙃 Hex this town'));
    // Attack it (M3e): the ruler walks up to the gate, and Rusty scouts it before anything starts.
    const near = met && isOpen(r, 'war') && !sp ? walkUps(r, [sel]).get(idx(sel)) : undefined, no = met && isOpen(r, 'war') ? attackProblem(r, def.id) : null;
    if (near && !no) kids.push(h('button', { class: 'quiet attackbtn', type: 'button', on: { click: () => void siege(sel) } }, `⚔️ Scout its gate (${near.cost} ${near.cost === 1 ? 'move' : 'moves'})`));
    else if (near && no && x.held) lines.push(`⚔️ ${no}`);
  }
  if (way && t !== 'mountain' && t !== 'water') {
    const shut = way.gate && r.monsters.some((m) => !m.done && distance(m, way) <= 1);
    lines.push(way.gate ? (shut ? 'A shortcut to the next land. Monsters hold it!' : 'A shortcut to the next land.') : `${way.wet ? 'A way across the water' : 'A way through the mountains'}, to the next land.${isOpen(r, 'war') ? ' A strong town here shields the ones behind it.' : ''}`);
  }
  const seed = rivalSeedAt(r, sel), planter = seed && metRivals(r).find((v) => v.id === seed.rival);
  if (planter && !theirs) lines.push(`🌱 ${RIVALS[planter.id].name}’s Seedling, on its way to plant a new town.`);
  const foe = r.monsters.find((m) => same(m, sel));
  const fight = foe && !foe.done && !sp ? monsterMoves(r).get(idx(sel)) : undefined;
  if (foe) {
    const u = UNITS[foe.unit];
    lines.push(foe.done ? `The ${monsterName(foe)}: cleared. Nothing guards it now.`
      : `${u.icon} ${isMixed(foe) ? `${troopsWords(troopsIn(foe))}: ${foe.count} soldiers` : `${foe.count} ${foeName(foe, foe.count)}`}, ${foe.kind === 'lair' ? `guarding the ${monsterName(foe)}` : foe.relic ? 'guarding an artifact' : foe.raid ? (foe.raid.day > r.day ? `on the way to ${raidTown(r, foe).name}. They reach its gate on day ${foe.raid.day}` : `at the gate of ${raidTown(r, foe).name}`) : 'wandering the land'}. ${isOpen(r, 'battles') ? 'Rusty will scout them before any fight.' : 'Rusty: “Not yet! We need an army first.”'}`);
    if (!foe.done && !foe.raid && quirkOf(foe.unit)) lines.push(`${quirkOf(foe.unit)}.`); // how they fight (M3r)
    if (foe.relic) { const g = gear(foe.relic); lines.push(`${g.icon} The ${g.name}. ${g.text}`); } // what's worth fighting for, before the fight (M3o)
    if (foe.scouted && !foe.done) lines.push(`🧭 Rusty scouted them on day ${foe.scouted.day}: strength ${foe.scouted.text}. Your army’s strength is ${armyStrength(fightingArmy(r)).toDecimal(1)}.`);
    if (fight && isOpen(r, 'battles')) kids.push(h('button', { class: 'go', type: 'button', on: { click: () => void face(sel) } }, `⚔️ Face them (${fight.cost} ${fight.cost === 1 ? 'move' : 'moves'})`));
  }
  if (spot) {
    const info = SITE_INFO[spot.kind];
    lines.push(`${info.icon} A ${info.name.toLowerCase()}. ${isClaimed(r, spot) ? `It’s yours: it brings in ${info.perDay} ${info.makes} a day.` : `Once it’s yours, it brings in ${info.perDay} ${info.makes} a day.`}`);
  }
  if (seedHere || heroHere) {
    lines.push(`${who}: ${left} ${left === 1 ? 'move' : 'moves'} left today.`);
    const mist = skyOver(r, 'mist'), all = heroHere ? rulerMoves(r, ruler()) : dayMoves(r, ruler());
    if (mist) lines.push(`${RIVALS[mist.id].ways.casts.sky.icon} ${RIVALS[mist.id].ways.casts.sky.name}: ${all + MIST} − ${MIST} = ${all} moves a day.`);
    const mine = countsOf(r.army), n = armySize(mine);
    if (heroHere && (n || isOpen(r, 'troops'))) lines.push(n ? `⚔️ ${n} ${n === 1 ? 'soldier' : 'soldiers'} in your army.${r.magic?.asleep && armySize(withoutSummons(mine)) < n ? ' 💤 Summoned units sleep while your magic is asleep.' : ''}` : '⚔️ No army yet: train troops in a town, and take them from its garrison.');
    if (heroHere && (n || battleGear(kitOf(r)).strikes.length)) kids.push(strengthButton(r), h('button', { class: 'quiet armybtn', type: 'button', on: { click: () => openArmy() } }, '⚔️ Your army'));
    // In a town, soldiers can change places with the garrison, so the way there is right here (M3v).
    if (heroHere && isOpen(r, 'troops') && rulerTown(r) >= 0) kids.push(h('button', { class: 'quiet swapbtn', type: 'button', on: { click: () => { ti = rulerTown(realm()); openTroops(); } } }, '🏰 Move troops'));
    if (heroHere) { const go = homeButton(r); if (go) kids.push(go); }
    const goal = goalOf(r, sp ? unit! : undefined), on = goal ? marchToday(r, ruler(), sp ? unit! : undefined) : null;
    if (goal && on) { const place = placeAt(r, goal); lines.push(`🚩 On the way${place ? ` to ${place}` : ''}: ${on.left ? plural(on.left, 'more day', 'more days') : 'there today'}.`); kids.push(stopButton()); }
    const scouts = heroHere ? favorRow('rusty') : null;
    if (scouts) kids.push(scouts);
    if (heroHere && spot && !isClaimed(r, spot)) kids.push(h('button', { class: 'go', type: 'button', on: { click: () => claimCard(spot) } }, `${SITE_INFO[spot.kind].icon} Claim it`));
  } else if (cost !== undefined && cost > 0 && !(foe && !foe.done)) {
    // The way there, step by step: meadows and beaches cost 1 move, forests and hills 2.
    const path = sproutNow(r) ? sproutPath(r, unit!, sel) : walkerPath(r, sel), costs = sproutNow(r) ? MOVE_COST : stepCosts(r), steps = path.slice(1).map((p) => Q.int(costs[terrainAt(isl, p)]));
    const way = `${who} can walk here for ${cost} ${cost === 1 ? 'move' : 'moves'}${steps.length > 1 ? `: ${addUp(Q.int(0), steps)}` : ''}. That leaves ${left} − ${cost} = ${left - cost}.`;
    lines.push(way);
    short[way] = `${who} can walk here for «${cost} ${cost === 1 ? 'move' : 'moves'}». That leaves ${left - cost}.`;
    kids.push(h('button', { class: 'go', type: 'button', on: { click: () => void walk(sel) } }, activeIsSeedling(r) ? '🌱 Walk here' : '👑 Walk here'));
  } else if (t === 'water') lines.push('Nobody can walk on water.');
  else if (t === 'mountain') lines.push('Too steep to climb or to build on.');
  else if (theirs || activeHex(r)) {
    if (theirs && !kids.some((k) => k?.classList.contains('attackbtn'))) lines.push(isOpen(r, 'war') && !attackProblem(r, theirs.rival) ? 'Guards stand at the gate. Walk your army closer to scout it.' : 'Guards stand at the gate, so your ruler can’t walk in.');
    const trek = activeHex(r) && trekNow(r, sel), words = trek ? trekWords(trek, r.day, activeIsSeedling(r) ? 'Your Seedling' : 'Your ruler') : [];
    const goal = goalOf(r, sp ? unit! : undefined);
    if (words.length) {
      lines.push(...words);
      kids.push(goal && same(goal, sel) ? stopButton() : h('button', { class: 'go setout', type: 'button', on: { click: () => setOut(sel) } }, '🚩 Set out'));
    }
    else if (!theirs && !fight) lines.push(trek ? 'You can get next to it today, but not all the way.' : 'There’s no way here that you’ve seen yet. The land between is still in the fog.');
  }
  if (town) kids.push(h('button', { class: 'go', type: 'button', on: { click: () => { ti = r.towns.indexOf(town); view = 'town'; show(); } } }, '🏘️ Visit the town'));
  // Moonlit Roads (M5): from any of the realm's towns to any other, in a blink.
  const gate = town && !sp ? gateProblem(r, r.towns.indexOf(town)) : undefined;
  if (gate === null) kids.push(h('button', { class: 'quiet gatebtn', type: 'button', on: { click: () => {
    const x = stepThrough(realm(), realm().towns.findIndex((t) => same(t, sel)));
    commit(x.realm); spellSound('homeward'); toastNote = { text: x.line }; selected = sel; cam = camOn(sel, cam?.z); show();
  } } }, '🌙 Step through to here'));
  else if (gate) lines.push(`🌙 ${gate}`);
  // Someone else stands here: walk with them instead.
  const others = walkersAt(r, sel).filter((w) => w.k !== unit && !(w.k === null && unit === null));
  for (const w of others) kids.push(h('button', { class: 'quiet', type: 'button', on: { click: () => pickWalker(w.k) } }, w.k === null && r.hero ? '👑 Walk with your ruler' : '🌱 Walk with this Seedling'));

  if (!town && !spot && activeIsSeedling(r) && canSettle(isl, sel)) {
    // What matters for a new town, in three short lines [Sean 12/28: "there's no need to detail all the surrounding hexes"].
    const s = siteOf(isl, sel), near = nearestTown(r, sel), room = !near || near.d >= TOWN_SPACING;
    if (near) lines.push(room ? `✓ Far enough from ${near.town.name}: ${plural(near.d, 'hex', 'hexes')}.` : `✗ Too close to ${near.town.name}: ${plural(near.d, 'hex', 'hexes')}. It takes ${TOWN_SPACING}.`);
    if (isOpen(r, 'goods') || !r.towns.length) lines.push(s.forest ? '✓ Forest, for a Lumber Camp.' : '✗ No forest: no Lumber Camp.', s.hills ? '✓ Hills, for a Quarry.' : '✗ No hills: no Quarry.');
    const problem = foundingProblem(r, sel);
    if (seedHere && !problem) {
      if (!naming) kids.push(h('button', { class: 'go', type: 'button', on: { click: () => { naming = true; islandScreen(); } } }, '🏘️ Plant a town here'));
      else kids.push(nameTown());
    } else if (seedHere && problem && room) lines.push(problem);
  }
  const words = [title.replace(/^\S+ /, ''), ...lines.map((l) => (short[l] ?? saidShort(l)).replace(/[«»]/g, ''))].join(' ');
  return h('aside', { class: 'site' },
    (r.seedlings ?? []).length ? walkerRow(r) : null,
    h('h3', null, title, speaker(() => words, 'Read about this spot')),
    h('div', { class: 'sitewords' }, ...lines.map((l) => { const cls = l.startsWith('✗') ? 'no' : l.startsWith('✓') ? 'yes' : '', p = short[l] ? whyMarked('p', short[l], l, cls) : whyLine('p', l, cls); return foe?.relic ? withPics(p, [foe.relic]) : p; })),
    kids.length ? h('div', { class: 'siteacts' }, ...kids) : null);
}

/** On a call screen, the ruler's artifacts show as their paintings, not their little icons. */
function gearPics(): void {
  const ids = wornIn(kitOf(realm())).map((g) => g.id);
  document.querySelectorAll<HTMLElement>('.callbox.mine, .callextras').forEach((el) => withPics(el, ids));
}

/** Who stands on a hex and can walk: the ruler (or the first Seedling) as null, grown Seedlings by number. */
function walkersAt(r: Realm, hex: Hex): { k: number | null }[] {
  const out: { k: number | null }[] = [];
  if (same(walker(r), hex)) out.push({ k: null });
  (r.seedlings ?? []).forEach((s, k) => { if (same(s, hex)) out.push({ k }); });
  return out;
}

/** Choose who walks next, and look at them. */
function pickWalker(k: number | null): void {
  unit = k;
  naming = false;
  const r = realm(), at = activeHex(r);
  if (at) { selected = { x: at.x, y: at.y }; cam = camOn(at, cam?.z); }
  islandScreen();
}

/** With Seedlings out, a row to choose who walks: the ruler and each Seedling, with the moves each has left. */
function walkerRow(r: Realm): HTMLElement {
  const btn = (k: number | null, icon: string, name: string, moves: number) => h('button', {
    class: `quiet walkerbtn${(k === unit) ? ' on' : ''}`, type: 'button', 'aria-pressed': k === unit ? 'true' : 'false',
    'aria-label': `${name}: ${moves} ${moves === 1 ? 'move' : 'moves'} left`, on: { click: () => pickWalker(k) } }, `${icon} ${moves}`);
  return h('div', { class: 'walkers', role: 'group', 'aria-label': 'Who walks' },
    walker(r) ? btn(null, r.hero ? '👑' : '🌱', r.hero ? 'Your ruler' : 'Your Seedling', r.movesLeft) : null,
    ...(r.seedlings ?? []).map((s, k) => btn(k, '🌱', `Seedling ${k + 1}`, s.moves)));
}

function nameTown(): HTMLElement {
  const input = h('input', { type: 'text', id: 'f-town', maxlength: REALM_MAX, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Town name', placeholder: 'Town name' });
  const warn = h('p', { class: 'warn', role: 'status' });
  const plant = h('button', { class: 'go', type: 'button', disabled: true, on: { click: () => found(input.value.trim()) } }, '🌱 Plant it');
  const update = () => {
    const bad = nameBlocked(input.value);
    warn.textContent = bad ? '⚠ Let’s choose a different name.' : '';
    plant.disabled = bad || !input.value.trim();
  };
  input.addEventListener('input', () => { const c = cleanName(input.value, REALM_MAX); if (c !== input.value) input.value = c; update(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !plant.disabled) plant.click(); });
  setTimeout(() => input.focus(), 0);
  return h('div', { class: 'naming' },
    h('label', { for: 'f-town' }, 'Name your town:'),
    h('div', { class: 'line' }, input, h('button', { class: 'quiet dice', type: 'button', 'aria-label': 'Roll a town name', on: { click: () => { input.value = rollRealm(); update(); } } }, '🎲')),
    warn, plant);
}

function found(name: string): void {
  if (!name || nameBlocked(name)) return;
  commit(sproutNow(realm()) ? plantSprout(realm(), ruler(), unit!, name) : foundTown(realm(), ruler(), name));
  unit = null;
  ti = realm().towns.length - 1;
  naming = false;
  view = 'town';
  const mine = countsOf(realm().army);
  toastNote = { text: `I plant the town of ${name}! Welcome, citizens.${realm().towns.length === 1 && armySize(mine) ? ` ${troopsWords(mine)} will walk with me.` : ''}`, ruler: true };
  show();
}

/* ---------------------------------------------------------------- the town */

/** A town's mood once it matters there: past the 8th citizen, with a stage, or while BB has a festival on or could hold one. A small town's bar stays as it was. */
function moodShown(r: Realm, t: Realm['towns'][number]): Mood | null {
  const mood = moodIn(t, magicView(r));
  return mood && (t.citizens > CONTENT || t.built.includes('stage') || nightsLeft(r.festival, r.day) > 0 || (isOpen(r, 'festival') && realmCitizens(r) >= FEST_CROWD)) ? mood : null;
}

/** How many more entertainers a gloomy town needs: "2 more musicians". */
function moreShows(t: Realm['towns'][number]): string {
  const act = SHOWS[folkOf(t)], short = cheerNeeded(t) - cheerSum(t).total.floor(), n = Math.ceil(short / SHOW_CHEER);
  return `${n} more ${n === 1 ? act.one : act.many}`;
}

function townTip(): string | [string, string] {
  const r = realm(), t = r.towns[ti];
  if (r.harvest === 'waiting') return '🌾 It’s Harvest Day. Collect the taxes before the day ends.';
  if (r.magic?.asleep) return `💤 Your magic is asleep: spells need ${upkeepOf(r)} mana a day. Tap 🔮 to give Mana more of the Lore Tree’s bar, or to end a spell.`;
  const soldiers = armyEaters(realmTroops(r)), mood = moodIn(t, magicView(r));
  if (runsOutTonight(r)) return t.built.includes('farm') && workers(t) > 0
    ? '🍞 The food stores won’t cover tonight’s meal. Tap a citizen to make them a farmer.'
    : soldiers ? `🍞 The food stores won’t cover tonight’s meal. Your troops eat ${soldiers} food a day: on 🛡️ Troops, you can send some soldiers home.`
    : '🍞 The food stores won’t cover tonight’s meal. A hungry town does half its work. Build a farm, or buy food from Hank.';
  if (!t.built.includes('farm') && !r.works.some((w) => w.id === 'farm')) return '🌾 Build a farm in the Builder’s Yard. Every citizen eats 1 food a day, and farmers make the most.';
  if (t.built.includes('farm') && !jobCount(t, 'farmer')) return '🌾 Your farm is ready. Tap a citizen to make them a farmer.';
  const raid = raidOf(r);
  if (raid) return `${raidIcon(raid)} ${raid.count} ${raid.raid!.from ? `of ${RIVALS[raid.raid!.from].name}’s ${foeName(raid)}` : monsterName(raid)} reach ${raidTown(r, raid).name} on day ${raid.raid!.day}. Tap ${raidIcon(raid)} to get ready.`;
  if (t.wrecked?.length && !r.works.some((w) => w.town === ti)) return `🏚️ Raiders wrecked the ${inWords(t.wrecked[0], folkOf(t))}. Rebuild it in the Yard: about half the work, and free.`;
  if (t.hex) { const c = RIVALS[t.hex.by].ways.casts.hex; return `${c.icon} ${RIVALS[t.hex.by].name}’s ${c.name} is on ${t.name}: 2 less work a day. Break it with 🗝️ Spellbreaker in your spellbook, or make peace.`; }
  if (mood === 'gloomy') return `😟 ${t.name} is gloomy, so it does 3/4 of its usual work. ${t.built.includes('stage') ? `${moreShows(t)} would cheer it up.` : r.works.some((w) => w.town === ti && w.id === 'stage') ? `The ${SHOWS[folkOf(t)].stage} will help when it opens.` : `Build a ${SHOWS[folkOf(t)].stage} in the Yard.`}`;
  const part = partWaiting(r, ti);
  if (part) { const head = `${PARTS[part.part].icon} The ${part.part} ${part.part === 'roof' ? 'is' : 'are'} ready`, does = num(partWork(part.w.need)); return [`${head}: a right answer does «${does}» of the ${part.w.need} work.`, `${head}. A right answer does 1/6 of the work: 1/6 × ${part.w.need} = ${does}.`]; }
  if (isFull(r, t) && !r.works.some((w) => w.town === ti && w.id === 'hall')) return `🏛️ ${t.name} is full: its level ${hallLevel(t)} Town Hall has room for ${roomFor(t)} citizens. Tap the Town Hall to build it bigger.`;
  if (isOpen(r, 'seedlings') && !seedlingProblem(r, ti)) return `🌱 ${t.name} has ${t.citizens} citizens: it can grow a Seedling to plant a new town. Visit the Builder’s Yard.`;
  const can = yardList(r).filter((b) => !t.built.includes(b.id) && !buildProblem(r, t, toBuild(t, b.id, folkOf(t))));
  if (can.length) return `🔨 The treasury can pay for ${can[0].id === 'tower' || can[0].id === 'palace' ? 'the' : 'a'} ${inWords(can[0].id, folkOf(t))}. Visit the Builder’s Yard.`;
  if (canGrowNest(r, t) && !buildProblem(r, t, toBuild(t, 'dwelling', folkOf(t)), folkOf(t))) return `🔨 The treasury can pay for the ${toBuild(t, 'dwelling', folkOf(t)).name}, and ${UNITS[SECOND_UNIT[folkOf(t)]].plural} would move in. Visit the Builder’s Yard.`;
  const noWood = !nextTo(r, t, 'forest') && !sites(r).some((x) => x.kind === 'sawmill' && isClaimed(r, x));
  const noStone = !nextTo(r, t, 'hills') && !sites(r).some((x) => x.kind === 'pit' && isClaimed(r, x));
  if (isOpen(r, 'goods') && (noWood || noStone)) return `🗺️ No ${noWood ? 'forest' : 'hills'} nearby. Walk your ruler out to claim a ${noWood ? 'sawmill' : 'stone pit'}.`;
  if (!r.guide?.all && ageOf(r) < 5) return '🌙 End the day when you’re ready.'; // Harvest Day is still far off, and nothing here needs a decision yet (M2q)
  const need = Q.int(t.citizens * 2), food = foodOf(r);
  const days = daysToHarvest(r.day) || 7; // once today's taxes are in, the next one
  const growth = isFull(r, t) ? `${t.name} is full until its Town Hall is bigger.` : !food.lt(need) ? `${t.name} needs ${t.citizens} × 2 = ${num(need)} food to grow, and the stores have ${num(food)}.` : `${t.name} needs ${t.citizens} × 2 = ${num(need)} food in the stores to grow. They have ${num(food)}.`;
  return `🌾 Harvest Day is in ${days} ${days === 1 ? 'day' : 'days'}. ${growth}`;
}

function townScreen(): void {
  if (ti >= realm().towns.length) ti = 0;
  const r = realm(), t = r.towns[ti], isl = islandOf(r);
  const site = siteOf(isl, t);
  const box = h('div', { class: 'scenebox' });
  const works = r.works.filter((w) => w.town === ti), opened = r.opened.filter((o) => o.town === ti);
  const statues = ti ? [] : r.keepsakes; // they stand in the first town, the capital, as the keepsake's card says
  const forest = nextTo(r, t, 'forest'), hills = nextTo(r, t, 'hills'), hk = testHook();
  if (hk) hk.townEdges = (['forest', 'hills', 'sea'] as const).filter((k) => (k === 'forest' ? forest : k === 'hills' ? hills : site.coast));
  box.innerHTML = townSvg({
    town: t, people: folkOf(t), forest, hills, coast: site.coast,
    rising: [...works.map((w) => w.id), ...opened.map((o) => o.id)], scaffolds: works.map((w) => w.id),
    hallStage: Math.min(3, stageAt(shownAt(progress(works.find((w) => w.id === 'hall') ?? { need: 1, done: Q.int(0).toJSON() })))) as 1 | 2 | 3,
    nestStage: Math.min(3, stageAt(shownAt(progress(works.find((w) => w.id === 'dwelling') ?? { need: 1, done: Q.int(0).toJSON() })))) as 1 | 2 | 3,
    keepsakes: statues.map((s) => ({ id: s, color: STEPS[s].color, pic: statuePic(s) })),
    paint: townPaint(folkOf(t)), // the painted town, once Sean's painting for this people is in [Sean 12/19]
    shooter: shooterSvg(folkOf(t), 28),
  });
  const rise = riseFor(t, works.some((w) => w.id === 'wall')); // the picture moves up to make room for a wall (M2z), and its signs and citizens with it
  const lots = lotsFor(!!art().towns?.[folkOf(t)]);
  for (const b0 of BUILDINGS) {
    const b = buildingFor(b0.id, folkOf(t)), { x: lot, y: ground, lx } = lots[b.id], x = lx ?? lot, y = ground - rise;
    if (b.id === 'wall') { const sign = wallTag(r, works.find((w) => w.id === 'wall')); if (sign) box.append(sign); continue; }
    const going = works.find((w) => w.id === b.id), part = going && partDue(going, r.day);
    if (part) box.append(partButton(going!, part, x, y));
    else if (b.id === 'hall') box.append(hallTag(r, going, x, y));
    else if (b.id === 'market' && t.built.includes('market')) box.append(h('button', { class: 'tag tagbtn', type: 'button', style: `left:${x}px;top:${y + 4}px`, on: { click: () => { view = 'market'; show(); } } }, `${b.icon} Hank’s market`));
    else if (b.id === 'dwelling' && hasDwelling(t)) box.append(nestTag(r, ti, x, y)); // a tap opens the troops screen
    else if (t.built.includes(b.id)) box.append(h('span', { class: 'tag', style: `left:${x}px;top:${y + 4}px` }, `${b.icon} ${b.name}`));
    else if (going) box.append(guessTag(buildingAlong(r, ti, b.id), goingTag(r, going, b.id === 'palace' ? x + 14 : x, y, b.id === 'tower'))); // the tower's hill is at the edge of the picture
    else if (isWrecked(t, b.id)) box.append(h('button', { class: 'tag tagbtn wrecked', type: 'button', 'data-b': b.id, 'aria-label': `Raiders wrecked the ${b.name}. Put it back up in the Builder’s Yard.`, style: `left:${x}px;top:${y + 4}px`, on: { click: () => { view = 'yard'; show(); } } }, `🏚️ ${b.name}: rebuild`));
    else if (offered(r, ti, b.id, folkOf(t))) { // a building that hasn't opened yet isn't mentioned (M2q)
      // The Workshop's and the tower's empty lots crowd the lumber camp's: their signs step aside, and the tower's stays on the picture.
      const missing = b.needs && !nextTo(r, t, b.needs), [dx, dy] = b.id === 'tower' ? [-18, -52] : b.id === 'workshop' ? [-14, -36] : [0, -36];
      box.append(h('button', { class: `plotbtn ${missing ? 'needs' : ''}`, type: 'button', 'data-b': b.id, style: `left:${x + dx}px;top:${y + dy}px`, on: { click: () => { view = 'yard'; show(); } } },
        missing ? `${b.icon} ${b.name}` : `＋ ${b.icon} ${b.name}`, missing ? h('small', null, `needs ${b.needs}`) : null));
    }
  }
  const nameOf = (id: BuildingId) => (id === 'dwelling' && hasDwelling(t) ? nestName(t, folkOf(t)) : id === 'wall' && wallLevel(t) ? wallName(t, folkOf(t)) : buildingFor(id, folkOf(t)).name);
  const built = t.built.map(nameOf), open = BUILDINGS.filter((b) => offered(r, ti, b.id, folkOf(t)) && !t.built.includes(b.id) && !works.some((w) => w.id === b.id)).map((b) => nameOf(b.id));
  const risingWords = works.map((w) => `The ${w.id === 'hall' ? workName(w) : goingWords(t, w, folkOf(t))} has ${num(Q.fromJSON(w.done))} of its ${w.need} work${opensOn(r, w) ? ` and opens on day ${opensOn(r, w)}` : ''}.`).join(' ');
  const keeps = statues.length ? ` Keepsakes: ${statues.map((s) => KEEPSAKES[s].name).join(', ')}.` : '';
  const recruitWords = hasDwelling(t) ? ` The ${nestName(t, folkOf(t))} has ${trainees(t, folkOf(t)).map((u) => `${plural(recruitsOf(t, u), 'recruit', 'recruits')} for ${UNITS[u].plural}`).join(' and ')}, ready to train.${trainingWords(r, ti)}` : '';
  const words = `${t.name} is a ${townTitle(r, ti).name} of ${t.citizens} citizens.${townTitle(r, ti).next ? ` ${townTitle(r, ti).next!.more} more and it grows into a ${townTitle(r, ti).next!.name}.` : ''} ${townNumbersWords(t)}${recruitWords} Built: ${built.join(', ')}. ${risingWords}${open.length ? ` Still to build: ${open.join(', ')}.` : ''}${keeps}`;
  if (marketOpen(r) && !t.built.includes('market')) {
    const at = lots.market, going = works.some((w) => w.id === 'market'); // the caravan stops where the market will stand
    box.append(h('button', { class: 'tag tagbtn caravan', type: 'button', style: `left:${at.x - 14}px;top:${at.y - rise + (going ? -72 : 10)}px`, on: { click: () => { view = 'market'; show(); } } }, '🐴 Hank’s caravan is here'));
  }
  box.append(...citizenButtons(r, ti, rise));
  statueSparkles(box, KEEPSAKE_SPOTS.slice(0, statues.length).map(([x, y]) => [x, y - rise])); // the keepsakes twinkle [Sean 12/27]
  // The town's numbers have their own bar above the painting, so nothing covers it [Sean 12/21: "We need to not have the art covered"].
  const mood = moodShown(r, t);
  if (mood) box.classList.add(`mood-${mood}`); // folks bounce when they're joyful, and droop when they're gloomy
  const panel = h('div', { class: `townpanel${r.towns.length > 1 ? ' several' : ''}${mood ? ' moods' : ''}${jobsHere(t) > 2 ? ' busy' : ''}` },
    h('div', { class: 'townname' }, emblem(folkOf(t)), h('span', { class: 'tn' }, h('b', null, t.name), h('small', null, titleChip(r, ti), ` 👥 ${t.citizens}`)), speaker(() => words, 'Read about the town'), townPicker(r)),
    jobsRow(r, ti), isOpen(r, 'troops') || guarded(r) ? garrisonStat(r, ti) : null);
  const el = screen('play town', hud(), panel, box,
    bottom(townTip()),
    notes());
  // A statue's first day in town: its moment comes first, then whatever else the morning brings (M3u) [Sean 12/27].
  const fresh = statues.length && testHook()?.party !== 'none' ? toUnveil(r) : [];
  if (!fresh.length) { void raise(box, works, opened); return; }
  unveil(el, t.name, fresh.map((s) => ({ id: s, name: KEEPSAKES[s].name, art: keepsakeIcon({ color: STEPS[s].color, pic: statuePic(s) }, 110) })), () => {
    commit(unveiled(realm(), fresh));
    if (!box.isConnected) return;
    void raise(box, works, opened);
    setTimeout(() => { if (box.isConnected) { cheer(); coach('town'); } }, 900);
  });
}

/** With more than one town: ◀ ▶ to go from town to town, and which one this is ("2 of 3"). */
function townPicker(r: Realm): HTMLElement | null {
  const n = r.towns.length;
  if (n < 2) return null;
  const go = (k: number) => { ti = (k + n) % n; show(); };
  return h('span', { class: 'townpick', role: 'group', 'aria-label': 'Your towns' },
    h('button', { class: 'quiet pickbtn', type: 'button', 'aria-label': `Previous town: ${r.towns[(ti - 1 + n) % n].name}`, on: { click: () => go(ti - 1) } }, '◀'),
    h('small', { 'aria-label': `${ti + 1} of ${n}` }, String(ti + 1), h('i', null, ' of '), String(n)),
    h('button', { class: 'quiet pickbtn', type: 'button', 'aria-label': `Next town: ${r.towns[(ti + 1) % n].name}`, on: { click: () => go(ti + 1) } }, '▶'));
}

/** What a building going up is called: a Town Hall says the level it's growing to. */
const workName = (w: Works): string => (w.id === 'hall' ? `Town Hall ${w.level}` : toBuild(realm().towns[w.town], w.id, folkOf(realm().towns[w.town])).name);

/** The Town Hall's sign: its level, and a way in once halls can grow (M2w). While it grows, the work done, like any building going up. */
function hallTag(r: Realm, going: Works | undefined, x: number, y: number): HTMLElement {
  if (!isOpen(r, 'halls')) return h('span', { class: 'tag', style: `left:${x}px;top:${y + 4}px` }, '🏛️ Town Hall');
  const t = r.towns[ti], go = { click: () => { view = 'hall'; show(); } };
  if (going) {
    const el = goingTag(r, going, x, y), btn = h('button', { class: 'tag tagbtn going halltag', type: 'button', 'aria-label': `${workName(going)} is going up. See its three parts.`, style: el.getAttribute('style')!, on: go });
    btn.append(...Array.from(el.childNodes));
    return btn;
  }
  const full = isFull(r, t);
  return h('button', { class: `tag tagbtn halltag ${full ? 'full' : ''}`, type: 'button', 'aria-label': `Town Hall, level ${hallLevel(t)}.${full ? ' It’s full.' : ''} See its levels.`, style: `left:${x}px;top:${y + 4}px`, on: go }, `🏛️ Town Hall ${hallLevel(t)}${full ? ' · full' : ''}`);
}

/** The wall's sign, hung on the wall itself (M2z): its name, and a way to the Yard; or how far along it is while it goes up. */
function wallTag(r: Realm, going: Works | undefined): HTMLElement | null {
  const t = r.towns[ti], level = wallLevel(t), people = folkOf(t), yard = { click: () => { view = 'yard'; show(); } };
  if (going) {
    const pct = percentDone(going), on = opensOn(r, going), work = `${workDone(going)} of ${going.need} work`;
    return h('span', { class: 'tag going walltag' }, h('i', { class: 'fill', style: `width:${pct}%`, 'aria-hidden': 'true' }), h('span', { class: 'txt' }, `🔨 ${workName(going)} ${on === null ? 'needs workers' : `opens day ${on}`} · ${work}`));
  }
  return level ? h('button', { class: 'tag tagbtn walltag', type: 'button', 'aria-label': `${wallName(t, people)}. ${wallWords(t)}`, on: yard }, `${level > 1 ? '🏹' : WALLS[people].icon} ${wallName(t, people)}`) : null;
}
/** What a town's wall does in a raid, in words. */
const wallWords = (t: Realm['towns'][number]): string => `Raiders come through one gate, and it takes ${COVER} tenths off their hits.${folkOf(t) === 'bramble' ? ` Its thorns hit back ${HEDGE_THORNS}.` : ''}`;

/** The beams or the roof are ready for the student (M2w): the building's sign turns into the way in. */
function partButton(w: Works, part: 'beams' | 'roof', x: number, y: number): HTMLElement {
  const p = PARTS[part], town = w.town;
  return h('button', { class: 'tag tagbtn partbtn', type: 'button', 'aria-label': `${p.go} of the ${workName(w)}. ${workDone(w)} of ${w.need} work is done.`, style: `left:${x}px;top:${y - (w.id === 'hall' ? 10 : 2)}px`, on: { click: () => partCard(town) } },
    `${p.icon} ${p.go}!`, h('small', null, `${workDone(w)} of ${w.need} work`));
}

/** A building going up: its name and opening day, the work done out of what it needs, and a bar filling in behind [Sean 12/18; the numbers, 12/21]. */
function goingTag(r: Realm, w: Works, x: number, y: number, edge = false): HTMLElement {
  const pct = percentDone(w), on = opensOn(r, w);
  const when = on === null ? 'needs workers' : `opens day ${on}`;
  return h('span', { class: 'tag going', style: edge ? `right:5px;transform:none;top:${y - 4}px` : `left:${x}px;top:${y}px` },
    h('i', { class: 'fill', style: `width:${pct}%`, 'aria-hidden': 'true' }),
    h('span', { class: 'txt' }, `🔨 ${w.id === 'hall' ? `Level ${w.level}` : workName(w)} ${when}`, h('small', null, `${workDone(w)} of ${w.need} work · ${pct}%`)));
}

/** Once a day, a rising building's sign asks how far along it is (M4c): the same sign, now a button, and its second line is the question. */
function guessTag(a: Along | null, el: HTMLElement): HTMLElement {
  if (!a) return el;
  const small = el.querySelector('small')!, btn = h('button', { class: 'tag tagbtn going guesstag', type: 'button', 'aria-label': `${el.textContent}. How far along is it? Guess on a number line.`, style: el.getAttribute('style')!, on: { click: () => howFar(a) } });
  small.textContent = '📍 How far along?';
  el.querySelector('.fill')?.remove(); // the bar would say
  btn.append(...Array.from(el.childNodes));
  return btn;
}

/**
 * How far along? (M4c) [Sean 12/29: "I think we can also use number lines to represent progress and magnitude… buildings at various
 * levels of completion, a spell less/more charged"]. The line runs from an empty lot to opening day, or from a dark spell to a full
 * one, and the real spot shows right away with the building as it looks today. A close guess pays a silver, once a day.
 */
function howFar(a: Along): void {
  const r = realm(), bare = partLine(a.done, a.need);
  if (!bare) { show(); return; }
  const w = a.work, t = r.towns[a.town], people = t ? folkOf(t) : ruler().people, s = a.kind === 'spell' ? spell(a.id as SpellId)! : null, name = s ? s.name : `the ${goingWords(t, w!, people)}`, icon = s ? s.icon : '🔨';
  const back = () => { show(); };
  const scene = s ? lotScene({}) : { ...lotScene({ people, building: a.id === 'dwelling' && w!.level ? 'dwelling2' : a.id === 'hall' ? `hall${w!.level}` : a.id }), now: Math.min(3, stageAt(shownAt(progress(w!)))) as 1 | 2 | 3 };
  const line: PinLine = { ...bare, scene }, part = line.targets[0].name, facts = `${num(a.done)} of its ${num(a.need)} ${s ? 'charge has gathered' : 'work is done'}.`;
  const ask = `${facts} Where does ${part} live, from ${s ? 'dark to fully charged' : 'an empty lot to a finished building'}? Tap the spot.`, head = `${icon} How far along is ${name}?`;
  const later = h('button', { class: 'quiet', type: 'button', on: { click: back } }, '◀ Back');
  const board = pinBoard(line, { extra: later, ask, done: (ats) => {
    const x = settlePins({ ...realm(), howFar: realm().day }, ruler(), line, ats), words = pinLines(line, ats);
    commit(x.realm);
    body.replaceChildren(pinFigure(line, ats), h('p', { class: 'pinwords' }, ...rich(words.join(' '))), h('p', { class: 'pinpay' }, `📍 ${x.line}`),
      h('div', { class: 'cardbtns' }, speaker(() => [...words, x.line].join(' '), 'Read this aloud'), h('button', { class: 'go big', type: 'button', on: { click: back } }, 'Continue ▶')));
    playMoment();
    pinCheer(line, ats);
    setTimeout(() => body.querySelector<HTMLElement>('.go')?.focus(), 0);
  } });
  const body = h('div', { class: 'main' }, board.el);
  screen('play cardscreen', hud(), h('div', { class: 'cardwrap2 howfar' }, h('h2', { class: 'cardhead' }, head), h('div', { class: 'card pinning scened' }, body)));
  setTimeout(() => { board.fit(body); board.focus(); }, 0);
}

/** The dwelling's tag: a way to the troops, and the unit in training with its bar, like a building going up [Sean 12/21: "this unifies experience across every kind of development"]. */
function nestTag(r: Realm, townIndex: number, x: number, y: number): HTMLElement {
  const t = r.towns[townIndex], kinds = trainees(t, folkOf(t)), u = UNITS[kinds.at(-1)!], home = nestName(t, folkOf(t)), line = t.training, on = troopsReady(r, townIndex)[0];
  const open = { click: () => openTroops() }, label = `${home}: train ${kinds.map((k) => UNITS[k].plural).join(' or ')} and move troops.${trainingWords(r, townIndex)}`;
  const growing = r.works.find((w) => w.town === townIndex && w.id === 'dwelling');
  if (growing) { // its second level going up (M2y): the work done, like any building, and still the way to the troops
    const el = goingTag(r, growing, x + 12, y), btn = h('button', { class: 'tag tagbtn nest going', type: 'button', 'aria-label': `The ${workName(growing)} is going up. ${label}`, style: el.getAttribute('style')!, on: open });
    btn.append(...Array.from(el.childNodes));
    return btn;
  }
  if (!line) return h('button', { class: 'tag tagbtn nest', type: 'button', 'aria-label': label, style: `left:${x}px;top:${y + 4}px`, on: open }, `${u.icon} ${home}`);
  const need = trainWork(line.unit), pct = Q.fromJSON(line.done).div(need).mul(Q.int(100)).floor(), many = queueOf(line).reduce((n, q) => n + q.n, 0);
  return h('button', { class: 'tag tagbtn nest going', type: 'button', 'aria-label': label, style: `left:${x}px;top:${y}px`, on: open },
    h('i', { class: 'fill', style: `width:${pct}%`, 'aria-hidden': 'true' }),
    h('span', { class: 'txt' }, `${UNITS[line.unit].icon} ${home}${many > 1 ? `: ${many} in line` : ''}`, h('small', null, `${num(Q.fromJSON(line.done))} of ${num(need)} work · ${on ? `ready day ${on}` : 'waiting'}`)));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Everyone in line, in order: "2 Drone Fighters, then 1 Rhino Beetle". */
const lineWords = (t: Training): string => queueOf(t).map((q) => plural(q.n, UNITS[q.unit].name, UNITS[q.unit].plural)).join(', then ');

function trainingWords(r: Realm, townIndex: number): string {
  const line = r.towns[townIndex].training, on = troopsReady(r, townIndex);
  if (!line) return '';
  return ` ${lineWords(line)} in training${on.length ? `; the next one is ready on day ${on[0]}` : ''}.`;
}

function townNumbersWords(t: Realm['towns'][number]): string {
  const m = magicView(realm());
  return `Food made: ${sumWords(foodSum(t, m))} Food eaten: ${sumWords(mealSum(t))} Work a day: ${sumWords(workSum(t, m))}${moodWords(t, m)}`;
}

/** The town's mood in words: what it needs, what it makes, and what that does to the work. */
function moodWords(t: Realm['towns'][number], m: ReturnType<typeof magicView>): string {
  const mood = moodShown(realm(), t);
  if (!mood) return '';
  const made = cheerSum(t, folkOf(t)), need = cheerNeeded(t);
  return ` The town is ${mood}. Cheer needed: ${need ? `${t.citizens} − ${CONTENT} = ${need}` : 'none'}. Cheer made: ${sumWords(made)}${m.cheer!.nights ? ' BB’s festival lifts its mood one step.' : ''} So its work a day is ${moodText(workSum(t, m).total, mood)}.`;
}

let jobChanged = false; // the town's sums give a little hop when a job changes, so the new numbers are easy to spot

/** Change one citizen's job from the town screen: out of `from`, into `to` (null: a worker). The sums above the town change with it, as the Lore Tree's do; a toast says why when it can't. */
/** `k`: the citizen who was tapped. The − and ＋ buttons name nobody, so the last one doing the job changes. */
function changeJob(townIndex: number, from: Job | null, to: Job | null, k = whoStands(realm().towns[townIndex], townIndex).lastIndexOf(from)): void {
  let r = realm();
  toastNote = null;
  for (const [job, change] of [[from, -1], [to, 1]] as const) {
    if (!job) continue;
    const problem = jobProblem(r, townIndex, job, change);
    if (problem) { toastNote = { text: `${JOBS[job].icon} ${problem}` }; show(); return; }
    r = setJob(r, townIndex, job, change);
  }
  if (stood && k >= 0) stood.jobs = changeAt(stood.jobs, k, to);
  commit(r);
  jobChanged = true;
  show();
}

/** How many jobs this town can give out besides working. */
const jobsHere = (t: Realm['towns'][number]): number => Object.values(JOBS).filter((j) => t.built.includes(j.needs)).length;

/** − and ＋ for one job, for keyboards, and for towns bigger than the picture. */
function jobStepper(t: Realm['towns'][number], townIndex: number, job: Job, icon: string, one: string, many: string): HTMLElement {
  const n = jobCount(t, job), a = (x: string) => `${/^[aeiou]/.test(x) ? 'an' : 'a'} ${x}`;
  const btn = (text: string, label: string, disabled: boolean, go: () => void) => h('button', { class: `quiet jobbtn ${text === '＋' ? 'more' : ''}`, type: 'button', 'aria-label': label, title: label, disabled, on: { click: go } }, text);
  return h('span', { class: `jobstep ${job}`, role: 'group', 'aria-label': many[0].toUpperCase() + many.slice(1) },
    btn('−', `Make ${a(one)} a worker`, n < 1, () => changeJob(townIndex, job, null)), stat(`${icon} ${n}`, n === 1 ? one : many), btn('＋', `Make a worker ${a(one)}`, workers(t) < 1, () => changeJob(townIndex, null, job)));
}

/**
 * Workers and farmers, and what they make, worked out [Sean 12/21: "allowing students to
 * experiment"]: change a citizen's job, and 👷 3 × 0.5 + 🌾 2 × 2 changes with it. The buttons do
 * what tapping a citizen does. Since M2v the town's mood sits at the end, with what it does to the
 * work: 😀 16 × 1 1/4 = 20.
 */
function jobsRow(r: Realm, townIndex: number): HTMLElement {
  const t = r.towns[townIndex], farm = t.built.includes('farm'), m = magicView(r), hop = jobChanged, mood = moodShown(r, t), act = SHOWS[folkOf(t)];
  // While a town is small, the sums show here and change with every job. Once there's a mood, a third job or another town, the bar shows
  // the answers, with dots under them, and a tap works them out [Sean 12/28: the equations "push the troops and garrison off the side"].
  const quiet = !!mood || jobsHere(t) > 2 || r.towns.length > 1, made = (x: Q, unit: string) => h('span', { class: 'made' }, h('b', { class: 'dots' }, num(x)), ` ${unit}`);
  jobChanged = false;
  return h('div', { class: 'jobsrow' },
    stat(`${WORKER.icon} ${workers(t)}`, workers(t) === 1 ? 'worker' : 'workers'),
    farm ? jobStepper(t, townIndex, 'farmer', JOBS.farmer.icon, 'farmer', 'farmers') : null,
    t.built.includes('workshop') ? jobStepper(t, townIndex, 'laborer', JOBS.laborer.icon, 'laborer', 'laborers') : null,
    t.built.includes('stage') ? jobStepper(t, townIndex, 'entertainer', act.icon, act.one, act.many) : null,
    h('div', { class: `workings ${hop ? 'hop' : ''}`, role: 'status' },
      farm || r.guide?.all ? h('button', { class: 'foodmade', type: 'button', title: 'See the realm’s food', on: { click: () => toggleDetail(realm, ruler(), 'food') } }, '🍞 ', quiet ? made(foodSum(t, m).total, 'food a day') : sumLine(foodSum(t, m), 'food made')) : null,
      h('button', { class: 'workdone', type: 'button', title: 'See where the work goes', on: { click: () => toggleDetail(realm, ruler(), 'work', townIndex) } }, '🔨 ', quiet ? made(townWork(t, false, m), 'work a day') : sumLine(workSum(t, m), 'work a day'))),
    mood ? moodChip(t, townIndex, mood, workSum(t, m).total, hop) : farm || r.guide?.all ? stat(`🍽️ ${num(mealSum(t).total)}`, `${t.citizens} × 1 eaten`) : null);
}

/** The town's mood, and what it does to the day's work. A tap opens the cheer it makes and needs, and BB's festivals. */
function moodChip(t: Realm['towns'][number], townIndex: number, mood: Mood, work: Q, hop: boolean): HTMLElement {
  const x = MOODS[mood], fest = nightsLeft(realm().festival, realm().day) > 0;
  return h('button', { class: `moodchip ${mood} ${hop ? 'hop' : ''}`, type: 'button', 'aria-label': `${t.name} is ${mood}: work ${moodText(work, mood)} a day. Tap to see its cheer.`, title: 'See the town’s cheer', on: { click: () => toggleDetail(realm, ruler(), 'mood', townIndex, festivalRow) } },
    h('b', null, `${x.icon} ${x.name[0].toUpperCase()}${x.name.slice(1)}${fest ? ' 🎪' : ''}`), mood === 'content' ? null : h('small', null, ...mathText(`🔨 × ${mood === 'joyful' ? '1 1/4' : '3/4'}`)));
}

/** BB's festival, under a town's mood: the most it can cost, and a way in. */
function festivalRow(): HTMLElement | null {
  const r = realm();
  if (!isOpen(r, 'festival')) return null;
  const f = r.festival, problem = festivalProblem(r), n = realmCitizens(r);
  const line = f && nightsLeft(f, r.day) ? `The next one can start on day ${f.gift ? f.until : f.from + FEST_REST}.` : problem ?? `Every town’s mood goes up one step for 3 days. It costs up to ${n} citizens × ${num(FEST_HIGH)} = ${num(festivalMost(r))} gold.`;
  const favor = favorRow('bb');
  return h('div', { class: 'festwrap' }, h('div', { class: 'festrow' }, h('p', null, h('b', null, '🎪 BB’s festival. '), ...mathText(line)),
    h('button', { class: 'go festgo', type: 'button', disabled: !!problem, on: { click: () => festivalCard() } }, '🎪 Hold one')), favor);
}

/** The work done on a building, never more than it needs: a head start can cover a small one, and "9 of 8 work" reads as a mistake. */
const workDone = (w: Works): string => { const done = Q.fromJSON(w.done), need = Q.int(w.need); return num(done.gt(need) ? need : done); };

/** One of the town bar's numbers, with its words under it, as in the top bar. */
const stat = (n: string, words: string) => h('span', { class: 'tstat' }, h('b', null, n), h('small', null, words));

/** The town's title, from its citizens [Sean 12/19], with how many more it needs to grow into the next. */
function titleChip(r: Realm, townIndex: number): HTMLElement {
  const tt = townTitle(r, townIndex), tip = tt.next ? `${tt.next.more} more ${tt.next.more === 1 ? 'citizen' : 'citizens'} and it grows into a ${tt.next.name}.` : 'The grandest title a town can have.';
  return h('span', { class: 'titlechip', title: tip }, `${tt.icon} ${tt.name}`);
}

/** The town panel's way to its troops [Sean 12/19: hiring on its own screen, so the town doesn't get crowded]. */
/** Who guards this town: a tap goes to its troops. */
function garrisonStat(r: Realm, townIndex: number): HTMLElement {
  const t = r.towns[townIndex], g = armySize(countsOf(t.garrison)), here = rulerTown(r) === townIndex;
  return h('button', { class: 'garrison', type: 'button', 'aria-label': `${plural(g, 'soldier', 'soldiers')} in the garrison of ${t.name}${here ? ', and the ruler is here' : ''}. See the troops`, title: 'See the troops', on: { click: () => openTroops() } },
    h('b', null, `🏰 ${g}${here ? ' 👑' : ''}`), h('small', null, here ? 'ruler here' : 'garrison'));
}

/* ---------------------------------------------------------------- troops: stacks in slots [Sean 12/19] */

/** The stack picked up to move (place and slot), and how many of it to move. */
let pick: (SlotRef & { n: number }) | null = null;
let sendAsk = false; // "Send them home?" waiting for Yes
let trainN = 1;
let trainPick: UnitId | null = null; // which unit the training card shows (null: the people's first)

function openTroops(): void {
  view = 'troops';
  pick = null; sendAsk = false; trainN = 1; trainPick = null; toastNote = null;
  show();
}

function openArmy(): void {
  armyOn = view;
  pick = null; sendAsk = false;
  show();
}

function unitPic(id: UnitId, size: number): HTMLElement {
  const el = h('span', { class: 'unitpic', 'aria-hidden': 'true' });
  const fr = unitFrame(id, 'stand'); // the painted unit, standing, fit in the box [Sean 12/19]
  if (fr) {
    const k = Math.min(size / fr.w, size / fr.h);
    el.style.cssText = `width:${size}px;height:${size}px`;
    el.append(h('img', { src: fr.src, alt: '', draggable: 'false', style: `width:${Math.round(fr.w * k)}px;height:${Math.round(fr.h * k)}px` }));
  } else el.innerHTML = unitSvg(id, size);
  return el;
}

const placeName = (r: Realm, townIndex: number, place: Spot) => (place === 'army' ? `${d.ruler.title} ${d.ruler.name}’s army` : `${r.towns[townIndex].name}’s garrison`);

/** One row of 7 slots. `live`: it can be tapped (an army row is still when the ruler is away). */
function slotRow(r: Realm, townIndex: number, place: Spot, live: boolean): HTMLElement {
  const sl = slotsAt(r, townIndex, place), where = place === 'army' ? 'Army' : 'Garrison';
  return h('div', { class: `slotrow ${live ? '' : 'away'}`, role: 'group', 'aria-label': placeName(r, townIndex, place) }, ...sl.map((x, k) => {
    const picked = !!pick && pick.place === place && pick.slot === k;
    const target = !!pick && !picked && live && !moveProblem(r, townIndex, pick, { place, slot: k }, pick.n);
    const what = x ? stackWords(x) : 'empty';
    const label = `${where} slot ${k + 1}: ${what}.${picked ? ' Picked up: tap again to put them down.' : target ? ' Tap to move the picked troops here.' : x ? ' Tap to pick them up.' : ''}`;
    return h('button', {
      class: `tslot ${x ? '' : 'empty'} ${picked ? 'picked' : ''} ${target ? 'target' : ''}`, type: 'button', disabled: !live,
      'aria-label': label, title: label, 'aria-pressed': String(picked), on: { click: () => tapSlot(townIndex, place, k) },
    }, x ? unitPic(x.unit, place === 'army' && view === 'island' ? 44 : 54) : h('span', { class: 'slotnum', 'aria-hidden': 'true' }, String(k + 1)),
      x ? h('span', { class: 'cnt' }, String(x.count)) : null);
  }));
}

function tapSlot(townIndex: number, place: Spot, k: number): void {
  const r = realm(), x = slotsAt(r, townIndex, place)[k];
  sendAsk = false;
  if (!pick) { if (x) pick = { place, slot: k, n: x.count }; show(); return; }
  if (pick.place === place && pick.slot === k) { pick = null; show(); return; }
  const problem = moveProblem(r, townIndex, pick, { place, slot: k }, pick.n);
  if (problem) { toastNote = { text: `🛡️ ${problem}` }; show(); return; }
  commit(moveTroops(r, townIndex, pick, { place, slot: k }, pick.n));
  pick = null;
  show();
}

/** Half of what they cost, worked out: "1/2 × 2.50 = 1.25". */
function halfBack(id: UnitId, n: number): string {
  const { paid, refund } = sendHomeRefund(id, n);
  return shareText(Q.of(1, 2), paid, refund);
}

/** What's picked up: how many to move (− and +), and sending them home (asks first). */
function pickBar(r: Realm, townIndex: number): HTMLElement | null {
  const x = pick && slotsAt(r, townIndex, pick.place)[pick.slot];
  if (!pick || !x) { pick = null; return null; }
  const u = UNITS[x.unit], n = Math.min(pick.n, x.count);
  const strength = `${x.count} × ${u.strength} = ${Q.dec(u.strength).mul(Q.int(x.count)).toDecimal(1)} strength`;
  const eats = u.summoned ? 'uses mana, not food' : `eats ${x.count} food a day`;
  if (sendAsk) {
    const back = u.cost ? `You get back half: ${halfBack(x.unit, n)} gold.` : `${n === 1 ? 'It' : 'They'} won’t come back.`;
    return h('div', { class: 'pickbar ask' }, unitPic(x.unit, 36),
      h('span', { class: 'who' }, h('b', null, `Send ${stackWords({ unit: x.unit, count: n })} home?`), whyLine('small', back)),
      h('button', { class: 'go sendyes', type: 'button', on: { click: () => sendSome(townIndex, n) } }, '🏠 Yes'),
      h('button', { class: 'quiet', type: 'button', on: { click: () => { sendAsk = false; show(); } } }, 'Keep them'));
  }
  const take = (k: number) => { pick = { ...pick!, n: Math.max(1, Math.min(x.count, k)) }; show(); };
  const half = Math.floor(x.count / 2), row = slotsAt(r, townIndex, pick.place), free = row.findIndex((y) => !y), many = x.count > 1;
  // How many to move, in one tap for the usual ones, and a stack split in two without counting [Sean 12/28: "Need the ability to split stacks of troops"].
  const amount = (k: number, word: string) => h('button', { class: `pill movepill ${n === k ? 'on' : ''}`, type: 'button', 'aria-pressed': String(n === k), on: { click: () => take(k) } }, word);
  const split = () => {
    commit(moveTroops(realm(), townIndex, { place: pick!.place, slot: pick!.slot }, { place: pick!.place, slot: free }, half));
    toastNote = null; pick = null; show();
  };
  return h('div', { class: 'pickbar two' },
    h('div', { class: 'pickwho' }, unitPic(x.unit, 40),
      h('span', { class: 'who' }, h('b', null, stackWords(x)), whyLine('small', `${strength} · ${eats}`)),
      canSendHome(x.unit) ? h('button', { class: 'quiet sendbtn', type: 'button', 'aria-label': `Send ${n} home`, on: { click: () => { sendAsk = true; show(); } } }, n < x.count ? `🏠 Send ${n} home` : '🏠 Send home')
        : h('small', { class: 'armynote' }, u.summoned ? 'ends in the spellbook' : ''),
      h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Put them down', on: { click: () => { pick = null; show(); } } }, '✕')),
    many ? h('div', { class: 'pickmany', role: 'group', 'aria-label': 'How many to move' },
      h('button', { class: 'go splitbtn', type: 'button', disabled: free < 0, title: free < 0 ? 'Every slot is full' : '', on: { click: split } }, `✂️ Split: ${x.count - half} and ${half}`),
      h('span', { class: 'mv' }, h('small', null, 'or move'), amount(1, '1'), half > 1 ? amount(half, `half: ${half}`) : null, amount(x.count, `all ${x.count}`),
        h('button', { class: 'quiet armystep', type: 'button', 'aria-label': 'Move one fewer', disabled: n <= 1, on: { click: () => take(n - 1) } }, '−'),
        h('b', { 'aria-live': 'polite' }, String(n)),
        h('button', { class: 'quiet armystep', type: 'button', 'aria-label': 'Move one more', disabled: n >= x.count, on: { click: () => take(n + 1) } }, '＋'))) : null,
    h('p', { class: 'pickhint' }, n < x.count ? `Tap an empty slot, or more ${u.plural}, to move ${n} there. ${x.count} − ${n} = ${x.count - n} stay.` : 'Tap a slot to move them there.'));
}

function sendSome(townIndex: number, n: number): void {
  const r = realm(), at = pick!, x = slotsAt(r, townIndex, at.place)[at.slot];
  sendAsk = false;
  const problem = sendHomeProblem(r, townIndex, at, n);
  if (problem || !x) { toastNote = { text: `🛡️ ${problem}` }; show(); return; }
  const u = UNITS[x.unit], s = sendHome(r, townIndex, at, n);
  commit(s.realm);
  pick = null;
  const who = n === 1 ? `A ${u.name}` : `${n} ${u.plural}`;
  const where = u.cost ? (s.town ? ` to ${s.town}, ready to train again` : '') : ' to the wild';
  const gold = u.cost ? ` You got back half: ${halfBack(x.unit, n)}.` : '';
  act(r, s.realm, '🏠 Half of what they cost comes back.');
  toastNote = { text: `🏠 ${who} went home${where}.${gold} Your troops eat ${armyEaters(realmTroops(s.realm))} food a day now.` };
  show();
  playMoment();
}

/** "day 6 and day 8": each morning once, with how many when it's more than one and the mornings differ. */
const dayList = (days: number[]): string => {
  const each = [...new Set(days)], count = (x: number) => days.filter((y) => y === x).length;
  const some = each.slice(0, 3).map((x) => `day ${x}${each.length > 1 && count(x) > 1 ? ` (${count(x)})` : ''}`), more = days.filter((x) => !each.slice(0, 3).includes(x)).length;
  return `${some.length > 1 && !more ? `${some.slice(0, -1).join(', ')} and ${some.at(-1)}` : some.join(', ')}${more ? ` and ${more} more after` : ''}`;
};

/** Which unit the training card shows: the people's first, or the second once the student picks its tab (M2y). */
const cardUnit = (r: Realm, t: Realm['towns'][number]): UnitId => (trainPick && hasTabs(r, t) ? trainPick : recruitUnit(d.ruler, t));
/** The units with a tab: the second once the dwelling can grow, the third from a level 3 Town Hall, the fourth from level 4 (M3r). Before that, nothing mentions them. */
const tabsFor = (r: Realm, t: Realm['towns'][number]): UnitId[] => TRAINS[folkOf(t)].filter((_u, k) => k === 0 || (k === 1 ? nestLevel(t) > 1 || canGrowNest(r, t) : hasDwelling(t) && hallLevel(t) > k));
const hasTabs = (r: Realm, t: Realm['towns'][number]): boolean => tabsFor(r, t).length > 1;

/** The training card [Sean 12/21]: the people's troops, trained in the town's dwelling by its citizens' work. With no dwelling yet, the way to the Builder's Yard. */
function trainCard(r: Realm, townIndex: number): HTMLElement {
  const t = r.towns[townIndex], id = cardUnit(r, t), u = UNITS[id], cost = Q.dec(u.cost!), work = trainWork(id), tabs = hasTabs(r, t);
  // Looking at a unit is what its tip asks for, whichever tip was up.
  const pickTab = (x: UnitId) => () => { const tip = (['second', 'third', 'fourth'] as const)[levelOf(x) - 2]; if (tip && trainees(t, folkOf(t)).includes(x) && realm().guide) commit(learned(realm(), tip, true)); trainPick = x; trainN = 1; show(); };
  const both = tabsFor(r, t), many = both.length > 2;
  const tabRow = tabs ? h('div', { class: `traintabs ${many ? 'many' : ''}`, role: 'group', 'aria-label': 'Which troops' }, ...both.map((x, k) => h('button', { class: `quiet traintab ${k ? 'second' : ''} t${k + 1} ${x === id ? 'on' : ''}`, type: 'button', 'aria-label': UNITS[x].plural, 'aria-pressed': String(x === id), on: { click: pickTab(x) } }, `${UNITS[x].icon} ${many ? UNITS[x].plural.split(' ').at(-1) : UNITS[x].plural}`))) : null;
  const facts = [h('b', { class: 'trainname' }, u.name), ...(u.traits ?? []).map((x) => h('small', { class: 'trait' }, x)),
    ...(many ? [] : [h('small', { class: 'trait' }, `💪 Strength ${u.strength} · ${tabs ? `❤️ ${u.hp} health` : '🍞 eats 1 food a day'}`), tabs ? h('small', { class: 'trait' }, '🍞 Eats 1 food a day') : null])];
  const pic = h('div', { class: 'trainpic' }, unitPic(id, tabs ? 64 : 88)), about = tabs ? [h('div', { class: 'trainabout' }, pic, h('div', null, ...facts)), many ? h('small', { class: 'trait' }, `💪 Strength ${u.strength} · ❤️ ${u.hp} health · 🍞 eats 1`) : null] : [pic, ...facts]; // with tabs, the words go beside the picture; with two rows of them, the numbers share one line
  const traits = `${u.plural}: ${(u.traits ?? []).map((x) => x.replace(/^\S+\s/, '')).join('. ')}. Strength ${u.strength} each, with ${u.hp} health. Each one eats 1 food a day.`;
  const box = (...kids: (HTMLElement | null)[]) => h('div', { class: `traincard ${tabs ? 'tabbed' : ''}` }, ...kids);
  const an = (x: string) => (/^[AEIOU]/.test(x) ? 'an' : 'a');
  if (!trainees(t, folkOf(t)).includes(id)) {
    const need = ({ 3: 'tower', 4: 'workshop' } as Record<number, BuildingId>)[levelOf(id)] ?? 'dwelling';
    const going = r.works.find((w) => w.town === townIndex && w.id === need), on = going ? opensOn(r, going) : null, home = u.home!, grows = need === 'dwelling' && hasDwelling(t);
    const line = going ? `The ${home} is going up${on ? `. It opens on day ${on}` : ''}.` : grows ? `Build the ${home}, and ${u.plural} move in. The ${nestName(t, folkOf(t))} grows on the same spot.` : `Build ${an(home)} ${home}, and ${t.name} can train ${u.plural}.`;
    return box(
      h('div', { class: 'trainhead' }, h('b', null, `${u.icon} No ${home} yet`), speaker(() => `${line} ${traits}`, `Read about ${u.plural}`)),
      tabRow, ...about, h('p', { class: 'ready' }, line),
      going ? null : h('button', { class: 'go trainbtn', type: 'button', on: { click: () => { view = 'yard'; show(); } } }, '🔨 Builder’s Yard'));
  }
  const beds = recruitsOf(t, id), week = RECRUITS[levelOf(id) || 1].week, home = homeName(t, folkOf(t), id);
  const afford = goldOf(r).div(cost).floor(); // exact: how many whole troops the gold covers
  const most = Math.max(1, Math.min(beds, afford));
  trainN = Math.max(1, Math.min(trainN, Math.max(1, beds)));
  const n = trainN, total = cost.mul(Q.int(n)), problem = trainProblem(r, d.ruler, townIndex, n, id);
  const plan = problem ? null : train(r, d.ruler, townIndex, n, id), days = plan ? troopsReady(plan.realm, townIndex).slice(plan.atOnce ? -(n - 1) || Infinity : -n) : [];
  const when = !plan ? '' : plan.atOnce ? `one at once${days.length ? `, then ${dayList(days)}` : ''}` : days.length ? `ready ${dayList(days)}` : 'waiting for workers';
  const timeLine = `⏳ ${n} × ${num(work)} = ${num(work.mul(Q.int(n)))} work${when ? `: ${when}` : ''}`;
  const payLine = `${n} × ${u.cost} = ${num(total, 2)} gold`;
  const words = `The ${home} in ${t.name}. ${traits} ${plural(beds, 'recruit is', 'recruits are')} ready to train, and ${week} more ${week === 1 ? 'comes' : 'come'} every Harvest Day, up to ${bedsFor(id)}. Each one costs ${u.cost} gold and takes ${num(work)} work. ${beds ? `For ${n}: ${payLine}. ${timeLine}.` : ''} Trained troops wait in the garrison.`;
  const step = (by: number) => { trainN = Math.max(1, Math.min(Math.max(1, beds), n + by)); show(); };
  return box(
    h('div', { class: 'trainhead' }, h('b', null, `${u.icon} The ${home}`), speaker(() => words, `Read about ${u.plural}`)),
    tabRow, ...about,
    h('p', { class: 'ready' }, `🎒 ${plural(beds, 'recruit', 'recruits')} · ${week} more every Harvest Day`),
    beds ? h('div', { class: 'traincount' },
      h('button', { class: 'quiet armystep', type: 'button', 'aria-label': 'Train one fewer', disabled: n <= 1, on: { click: () => step(-1) } }, '−'),
      h('b', { 'aria-live': 'polite' }, String(n)),
      h('button', { class: 'quiet armystep', type: 'button', 'aria-label': 'Train one more', disabled: n >= beds, on: { click: () => step(1) } }, '＋'),
      beds > 1 ? h('button', { class: 'quiet', type: 'button', 'aria-label': `Train as many as you can pay for: ${most}`, on: { click: () => { trainN = most; show(); } } }, `Most: ${most}`) : null) : null,
    beds ? mathLine('p', payLine, 'traintotal') : null,
    beds ? whyMarked('p', when ? `⏳ «${when[0].toUpperCase()}${when.slice(1)}»` : `⏳ «${num(work.mul(Q.int(n)))} work»`, timeLine, 'traintime') : null,
    h('button', { class: 'go trainbtn', type: 'button', disabled: !beds, title: problem ?? '', on: { click: () => trainSome(townIndex, n) } },
      beds ? `Train ${n}` : 'More on Harvest Day'));
}

function trainSome(townIndex: number, n: number): void {
  const r = realm(), t = r.towns[townIndex], id = cardUnit(r, t), u = UNITS[id];
  const problem = trainProblem(r, d.ruler, townIndex, n, id);
  if (problem) { toastNote = { text: `🛡️ ${problem}` }; show(); return; }
  const into = trainInto(r, d.ruler, townIndex, id), x = train(r, d.ruler, townIndex, n, id);
  commit(x.realm);
  trainN = 1; pick = null;
  const days = troopsReady(x.realm, townIndex), left = x.atOnce ? n - 1 : n;
  const now = x.atOnce ? `${t.name} did today’s work at once, and a ${u.name} is ready in ${into === 'army' ? 'the ruler’s army' : 'the garrison'}!` : '';
  const later = left ? `${plural(left, `${u.name} is`, `${u.plural} are`)} in training${days.length ? `: ready ${dayList(days.slice(-left))}` : ''}.` : '';
  toastNote = { text: `${u.icon} ${[now, later].filter(Boolean).join(' ')}` };
  act(r, x.realm, x.atOnce ? `${u.icon} ${u.name}: ready now!${left ? ` ${left} more in training.` : ''}` : `${u.icon} ${plural(n, u.name, u.plural)} in training!`);
  show();
  playMoment();
}

/** Troops in training: the one being trained now, how far along it is, tonight's work shared out, and taking one out of line. */
function trainStrip(r: Realm, townIndex: number): HTMLElement | null {
  const t = r.towns[townIndex], line = t.training;
  if (!line) return null;
  const u = UNITS[line.unit], need = trainWork(line.unit), done = Q.fromJSON(line.done), days = troopsReady(r, townIndex), last = UNITS[queueOf(line).at(-1)!.unit];
  const going = r.works.find((w) => w.town === townIndex), room = !!trainInto(r, d.ruler, townIndex), work = nightWork(r, townIndex);
  const s = shareWork(work, line, going ?? null, roomIn(r, d.ruler, townIndex)), b = going ? toBuild(t, going.id, folkOf(t)) : null;
  // Tonight's work on the line: what finishes this one, any whole ones after it (of each kind), and a start on the next.
  const rest = s.training ? Q.fromJSON(s.training.done) : Q.int(0), first = need.sub(done);
  const whole = s.made.map((m, k) => { const c = m.count - (k ? 0 : 1), each = num(trainWork(m.unit)); return c > 1 ? `${c} × ${each}` : c ? each : ''; });
  const steps = [num(first), ...whole, s.ready && rest.gt(Q.int(0)) ? num(rest) : ''].filter(Boolean);
  const alone = !s.ready ? `${num(done)} + ${num(s.troops)} = ${num(done.add(s.troops))} of ${num(need)}.`
    : `${steps.join(' + ')}${steps.length > 1 ? ` = ${num(s.troops)}` : ''}. ${s.ready === 1 ? 'One will be ready' : `${s.ready} will be ready`}${rest.gt(Q.int(0)) ? `, and the next will have ${num(rest)} of ${num(trainWork(s.training!.unit))}` : ''}.`;
  const split = b ? `Tonight’s work: ${u.icon} ${num(s.troops)} + ${b.icon} ${num(s.building)} for the ${goingWords(t, going!, folkOf(t))} = ${num(s.troops.add(s.building))}.` : `Tonight’s work: ${alone}`;
  const when = !room ? `The garrison has no slot for a ${u.name}, so training waits.` : days.length ? `Ready ${dayList(days)}.` : 'Nobody is free to train them.';
  const back = () => {
    const was = realm();
    commit(untrain(was, d.ruler, townIndex));
    toastNote = { text: `${last.icon} One ${last.name} is a recruit again.` };
    act(was, realm(), '🪙 All of its gold comes back.');
    show();
    playMoment();
  };
  return h('div', { class: 'trainstrip' },
    h('div', { class: 'tshead' }, h('b', null, `⏳ In training: ${lineWords(line)}`), line.next ? null : h('small', null, when),
      speaker(() => `${lineWords(line)} in training. ${num(done)} of ${num(need)} work done on the next one. ${when} ${split}`, 'Read about the training'),
      h('button', { class: 'quiet', type: 'button', 'aria-label': `Take the last one out of line: a ${last.name}, ${last.cost} gold back`, on: { click: back } }, `↩ Take one out`)),
    h('div', { class: 'lorebar train', role: 'img', 'aria-label': `${num(done)} of ${num(need)} work` }, h('i', { style: `width:${done.div(need).mul(Q.int(100)).floor()}%` }), h('span', null, `${num(done)} of ${num(need)} work`)),
    whyLine('small', line.next ? `${when} ${split}` : split)); // two kinds in line fill the row, so the days go below
}

function troopsTip(r: Realm, townIndex: number): string {
  const t = r.towns[townIndex], here = rulerTown(r) === townIndex;
  if (pick) return here ? '🛡️ Tap a slot to move them there: in the garrison or the army. Tap them again to put them down.' : `🛡️ Tap a garrison slot to move them there. To take them along, walk the ruler into ${t.name}.`;
  if (trainsAtOnce(r, d.ruler, townIndex)) return `🏙️ ${t.name} is a City that can do ${num(Q.fromJSON(t.dawn!))} work today: its first unit of the day is ready at once.`;
  if (r.works.some((w) => w.town === townIndex) && t.training) return '🔨 Troops and buildings share the town’s work. The troops go first, one a night, and the building gets the rest.';
  if (here) return `👑 The ruler is here. Tap a stack, then tap a slot. The army’s order is its formation.`;
  return `🛡️ Trained troops wait in ${t.name}’s garrison. Walk the ruler there to take them along.`;
}

/** The troops screen [Sean 12/19]: train on the left; the garrison and the ruler's army as rows of 7 slots. */
function troopsScreen(): void {
  const r = realm(), t = r.towns[ti], here = rulerTown(r) === ti;
  const g = countsOf(t.garrison), eatsG = armyEaters(g), eatsA = armyEaters(countsOf(r.army)), mine = strengthSum(fightingArmy(r)), theirs = strengthSum(g);
  const away = r.hero ? distance(r.hero, t) : 0;
  const words = `${t.name}’s garrison: ${stacksOf(t.garrison).map(stackWords).join(', ') || 'empty'}. ${d.ruler.title} ${d.ruler.name}’s army: ${stacksOf(r.army).map(stackWords).join(', ') || 'empty'}. ${mine.parts.length ? `Its strength: ${sumWords(mine)}` : ''} ${here ? 'The ruler is here.' : `The ruler is away, ${away} hexes from ${t.name}.`} The garrison eats ${eatsG} food a day, and the army ${eatsA}.`;
  const box = h('div', { class: 'troopsbox' },
    trainCard(r, ti),
    h('div', { class: 'troopscol' },
      h('div', { class: 'troopshead' }, h('b', null, `🛡️ Troops of ${t.name}`), speaker(() => words, 'Read the troops aloud'), townPicker(r)),
      h('div', { class: 'slotlabel' }, h('b', null, `🏰 ${t.name}’s garrison`), h('small', null, ...(theirs.parts.length ? strengthWhy(theirs) : ['empty']), eatsG ? ` · eats ${eatsG} food a day` : '')),
      slotRow(r, ti, 'garrison', true),
      h('div', { class: 'slotlabel' }, h('b', null, `👑 ${d.ruler.title} ${d.ruler.name}’s army`),
        h('small', null, ...(mine.parts.length ? strengthWhy(mine) : ['empty']), here ? (eatsA ? ` · eats ${eatsA} food a day` : '') : ` · away: ${away} ${away === 1 ? 'hex' : 'hexes'} from ${t.name}`)),
      slotRow(r, ti, 'army', here),
      pick ? null : trainStrip(r, ti),
      here ? null : h('p', { class: 'awaynote' }, `👑 Walk the ruler into ${t.name} to move troops between the garrison and the army.`),
      pickBar(r, ti)));
  screen('play troops', hud(), box,
    bottom(troopsTip(r, ti)),
    notes());
}

/** The ruler's army on the map: its formation in 7 slots, items carried, and sending troops home. */
function armyBox(): HTMLElement | null {
  if (armyOn !== view) { armyOn = null; return null; }
  const r = realm(), eats = armyEaters(countsOf(r.army)), worn = wornIn(kitOf(r)), lead = skillWords(ruler(), r);
  const close = () => { armyOn = null; pick = null; sendAsk = false; show(); };
  const words = `Your army: ${stacksOf(r.army).map(stackWords).join(', ') || 'empty'}. Strength ${armyStrength(fightingArmy(r)).toDecimal(1)}. It eats ${eats} food a day.${worn.length ? ` The ruler wears the ${worn.map((g) => g.name).join(', the ')}.` : ''} ${lead ?? ''} Tap a stack, then a slot, to change the order. Soldiers you send home stop eating your food, and trained soldiers give back half of what they cost.`;
  return h('div', { class: 'armybox', role: 'dialog', 'aria-label': 'Your army' },
    h('div', { class: 'head' }, h('b', null, '⚔️ Your army: ', ...(armySize(countsOf(r.army)) || worn.length ? strengthWhy(strengthSum(fightingArmy(r))) : ['strength 0'])), speaker(() => words, 'Read about your army'),
      h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close your army', on: { click: close } }, '✕')),
    slotRow(r, ti, 'army', true),
    worn.length ? h('p', { class: 'foot gearline' }, ...worn.map((g) => h('span', { title: `${g.name}: ${g.text}` }, gearIcon(g.id, 26))), gearButton(r)) : gearButton(r),
    lead ? whyLine('p', `🥁 ${lead}`, 'foot') : null,
    pickBar(r, ti),
    h('p', { class: 'foot' }, pick ? '🛡️ Tap a slot to move them there. The order is your army’s formation.' : `🍞 Your army eats ${eats} food a day. Tap a stack to move it or send it home.`));
}

/** One of Sean's painted townsfolk (M2y1): two pictures that trade places. Their time comes from the clock, so a redrawn town carries on where it was, and each one keeps their own. */
function townsperson(pic: NonNullable<ReturnType<typeof folkPic>>, k: number): HTMLElement {
  const at = `left:${-pic.ax}px;top:${-pic.ay}px;width:${pic.w}px;height:${pic.h}px`, late = -Math.round(performance.now() + k * 1370);
  return h('span', { class: 'bob fperson', 'data-who': pic.who, style: `--late:${late}ms;animation-delay:${late}ms` },
    ...pic.src.map((src, i) => h('img', { class: i ? 'fmove' : 'fstand', src, alt: '', draggable: 'false', decoding: 'sync', style: at })));
}

/**
 * Who does which job, one entry a citizen, as they stand. They line up by job when the student comes to the town, and after that a tap
 * changes the citizen who was tapped, and nobody else moves [Sean 12/28].
 */
let stood: { town: string; jobs: (Job | null)[] } | null = null;
function whoStands(t: Realm['towns'][number], townIndex: number): (Job | null)[] {
  const jobs = (['farmer', 'laborer', 'entertainer'] as Job[]).flatMap((j) => Array.from({ length: jobCount(t, j) }, (): Job | null => j));
  const line = [...jobs, ...Array.from({ length: Math.max(0, t.citizens - jobs.length) }, () => null)], town = `${townIndex}:${t.name}`;
  stood = { town, jobs: keepOrder(stood?.town === town ? stood.jobs : null, line) };
  return stood.jobs;
}

/** The citizens in the town picture, as buttons: tap one to change their job [Sean 12/18]. */
function citizenButtons(r: Realm, townIndex: number, rise = 0): HTMLElement[] {
  const t = r.towns[townIndex], act = SHOWS[folkOf(t)], idle = !Object.values(JOBS).some((j) => t.built.includes(j.needs));
  const order: Job[] = ['farmer', 'laborer', 'entertainer'], standing = whoStands(t, townIndex), nth = { farmer: 0, laborer: 0, entertainer: 0, worker: 0 };
  // A tap goes round the jobs this town has and has room for: worker, farmer, laborer, entertainer, worker.
  const after = (job: Job | null): Job | null => order.slice(job ? order.indexOf(job) + 1 : 0).find((j) => t.built.includes(JOBS[j].needs) && (j !== 'laborer' || jobCount(t, j) < benches(t))) ?? (idle ? 'farmer' : null);
  const called = (j: Job | null) => (j === 'entertainer' ? act.one : j ?? 'worker'), cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  return (art().towns?.[folkOf(t)] ? PAINTED_WALKERS : WALKERS).slice(0, t.citizens).map(([x, y], k) => {
    const job = standing[k] ?? null, to = after(job), who = `${cap(called(job))} ${++nth[job ?? 'worker']}`;
    const label = idle ? `${who}. Build a farm, then citizens can farm.` : `${who}. Tap to make a ${called(to)}.`;
    const el = h('button', { class: `folk ${job ?? ''}`, type: 'button', title: label, 'aria-label': label, 'data-k': String(k), style: `left:${x}px;top:${y - rise}px`, on: { click: () => changeJob(townIndex, job, to, k) } });
    const pic = folkPic(folkOf(t), job);
    if (pic) el.append(townsperson(pic, k)); else el.innerHTML = citizenSvg(folkOf(t), job, k);
    return el;
  });
}

/** What a Town Hall's new level brings, for the moment it opens. */
function hallCheer(t: Realm['towns'][number]): string {
  const up = hallLevel(t), opens = OPENED_BY[up], room = roomFor(t), first = realm().towns[0] === t;
  const more = opens === 'palace' && !first ? '' : opens === 'palace' && t.citizens < CAPITAL_NEEDS ? ` With ${CAPITAL_NEEDS} citizens, it can build the ${buildingFor(opens, folkOf(t)).name}.` : opens ? ` Now you can build the ${buildingFor(opens, folkOf(t)).name}.` : '';
  return `🎺 The Town Hall in ${t.name} is level ${up}! It has room for ${room === null ? 'all the citizens you can feed' : `${room} citizens`}.${more}${t.built.includes('workshop') ? ` The Workshop has ${BENCHES} × ${up} = ${benches(t)} workbenches now.` : ''}${up === 2 && isOpen(realm(), 'lore') && realm().towns.filter((x) => hallLevel(x) >= 2).length === 1 ? ' The Lore Tree can grow bigger spells now, too.' : ''}`;
}

const grownToday = new Set<string>(); // which buildings have shown today's growth on this visit

/**
 * The gradual reveal [Sean 12/18]: each morning a rising building's next pixels appear, and when it
 * opens, the last of it fills in, a little horn toots and a message says it's done.
 */
async function raise(box: HTMLElement, works: Realm['works'], opened: Realm['opened']): Promise<void> {
  const svg = box.querySelector('svg')!, day = realm().day;
  for (const o of opened) void reveal(svg, o.id, o.from, o.from, 0); // a finished building shows as it was last seen while the others grow
  await Promise.all(works.map((w) => {
    const key = `${d.slot}:${w.id}:${day}`, first = !grownToday.has(key);
    grownToday.add(key);
    const to = shownAt(progress(w)), from = first ? (day > w.start ? shownAt(progress({ need: w.need, done: w.was })) : 0) : to;
    return reveal(svg, w.id, from, to, 1400);
  }));
  for (const o of opened) {
    if (!(await reveal(svg, o.id, o.from, 1, 1800))) return; // left the town before it finished: it plays next visit
    const t = realm().towns[o.town], b = toBuild(t, o.id, folkOf(t));
    const makes = Object.entries(b.makes).map(([k, v]) => `${v} ${k}`).join(' and ');
    const free = o.id === 'wall' && wallLevel(t) === 1 && folkOf(t) === 'bramble'; // a hedge that grew on its own: the news and Rusty's tip say so already
    if (!free) hornToot();
    commit({ ...realm(), opened: realm().opened.filter((x) => !(x.id === o.id && x.town === o.town)) });
    if (free) { setTimeout(() => { if (box.isConnected) coach('town'); }, 700); continue; }
    toastNote = { text: o.id === 'hall' ? hallCheer(t) : `🎺 The ${o.id === 'dwelling' ? nestName(t, folkOf(t)).toLowerCase() : o.id === 'wall' ? wallName(t, folkOf(t)).toLowerCase() : inWords(o.id, folkOf(t))} in ${t.name} is finished! ${o.id === 'wall' ? (wallLevel(t) > 1 ? `Its two towers hit raiders every round: ${SHOOTERS.n} × ${SHOOTERS.each} = ${Q.dec(SHOOTERS.each).mul(Q.int(SHOOTERS.n)).toDecimal(1)}.` : wallWords(t)) : o.id === 'workshop' ? `It has ${BENCHES} × level ${hallLevel(t)} = ${benches(t)} workbenches for laborers.` : o.id === 'tower' ? `Spells charge ${TOWER_CHARGE} faster every night.` : o.id === 'palace' ? `There’s nothing else like it. It makes ${POWER_PER_TOWN} Power a day.` : o.id === 'farm' ? (due(realm(), ruler(), 'town', shownToday()).some((l) => l.id === 'farmers') ? '' : 'Tap a citizen to make them a farmer.') : o.id === 'stage' ? `It makes 2 cheer a day. Each ${SHOWS[folkOf(t)].one} makes ${SHOW_CHEER} more.` : o.id === 'dwelling' && nestLevel(t) > 1 ? `${plural(t.elites ?? 0, 'recruit', 'recruits')} moved in. Tap it to train ${UNITS[SECOND_UNIT[folkOf(t)]].plural}.` : o.id === 'dwelling' ? `${t.recruits} recruits moved in. Tap it to train ${UNITS[recruitUnit(d.ruler, t)].plural}.` : `It brings in ${makes} a day.`}`.trim() };
    const note = toast(), screenEl = box.closest('.screen');
    const stack = screenEl?.querySelector('.notestack');
    if (note && stack) stack.prepend(note); // above the morning news, never on top of it
    else if (note && screenEl) screenEl.append(h('div', { class: 'notestack' }, note));
    setTimeout(() => { if (box.isConnected) coach('town'); }, 700); // the farm's tip waits for the farm
    await new Promise((r) => setTimeout(r, 2600));
    if (!box.isConnected) return;
  }
}

/* ---------------------------------------------------------------- the Builder's Yard */

function costWords(b: (typeof BUILDINGS)[number]): string {
  return [`${b.cost.gold} gold`, b.cost.wood ? `${b.cost.wood} wood` : '', b.cost.stone ? `${b.cost.stone} stone` : ''].filter(Boolean).join(', ');
}

/** What a building costs, in one row, a good the realm is short of in red. A tap works out what paying leaves, or how many more it needs (M3q). */
function costRow(r: Realm, b: (typeof BUILDINGS)[number]): HTMLElement {
  const goods = ([['🪙', 'gold', goldOf(r), Q.dec(b.cost.gold)], ['🪵', 'wood', Q.int(r.wood), Q.int(b.cost.wood)], ['🪨', 'stone', Q.int(r.stone), Q.int(b.cost.stone)]] as [string, string, Q, Q][]).filter(([, , , cost]) => cost.gt(Q.int(0)));
  const full = goods.map(([icon, name, has, cost]) => (has.lt(cost) ? `${icon} ${num(cost)} − ${num(has)} = ${num(cost.sub(has))} more ${name}` : `${icon} ${num(has)} − ${num(cost)} = ${num(has.sub(cost))} ${name} left`)).join(' · ');
  const el = why('', full, `What the ${b.name} costs`, 'costwhy');
  el.setAttribute('aria-label', `Costs ${costWords(b)}. See what paying leaves`);
  el.append(...goods.map(([icon, , has, cost]) => h('span', { class: `costbit ${has.lt(cost) ? 'no' : ''}` }, `${icon} `, h('b', null, num(cost)))));
  return h('div', { class: 'cost' }, el);
}

/** The realm as a card with a choice of math should read it: the end-to-end test picks the skill for a first job, the taxes or a festival. */
const askedRealm = (key: string): Realm => { const s = (testHook()?.asks as Record<string, SkillId> | undefined)?.[key.split(':')[0]]; return s && !askedToday(realm(), key) ? keepAsk(realm(), key, s) : realm(); };
/** What a building's first job is about today: its foundation, beams, plan, supplies or roof (M4b, firstjob.ts). */
const jobOf = (id: BuildingId) => FIRST_JOBS[jobKind(jobSkill(askedRealm(jobKey(id, ti)), ti, id, packs()))];
/** How long a building would take: the days, big, and what a right foundation saves. The nights are worked out behind the tap (M3q). */
function timeRow(t: Realm['towns'][number], id: BuildingId, m: ReturnType<typeof magicView>, brief = false): { el: HTMLElement; say: string } {
  const up = isSecondLevel(t, id), slow = buildPlan(ruler(), t, id, false, m), fast = buildPlan(ruler(), t, id, true, m), full = timeLines(t, id, m).join(' ');
  if (!slow || !fast) return { el: h('p', { class: 'time none' }, `⏳ ${full}`), say: full };
  const days = (p: { nights: Q[] }) => plural(p.nights.length, 'day', 'days'), right = id === 'wall' && up ? 'stone' : up ? 'beams' : jobOf(id).name;
  const tail = isBig(id) ? 'Three problems, and each right answer speeds it up.' : fast.nights.length < slow.nights.length && !isWrecked(t, id) ? (brief ? `${days(fast)} with the ${right} right` : `${days(fast)} if you get the ${right} right`) : '';
  return { el: h('p', { class: 'time whyline', 'data-full': full }, '⏳ ', why(days(slow), full, `Why ${days(slow)}?`), tail ? h('small', null, tail) : null), say: `Takes ${days(slow)}. ${tail}${tail && !tail.endsWith('.') ? '.' : ''}` };
}
/** The same, night by night: "5 + 2 = 7, so 2 days." */
function timeLines(t: Realm['towns'][number], id: BuildingId, m: ReturnType<typeof magicView>): string[] {
  const up = isSecondLevel(t, id); // it stands already, so its second level starts with the beams (M2y), or the towers' stone (M2z)
  const slow = buildPlan(ruler(), t, id, false, m), fast = buildPlan(ruler(), t, id, true, m), need = workFor(t, id);
  if (!slow || !fast) return [`Needs ${need} work, and nobody in ${t.name} is free to build.`];
  const days = (p: { nights: Q[] }) => plural(p.nights.length, 'day', 'days');
  const how = (p: { head: Q; nights: Q[] }) => { const e = addUp(p.head, p.nights.filter((q) => q.gt(Q.int(0)))); return e.includes('=') ? `${e}, so ${days(p)}` : days(p); };
  const out = [`Needs ${need} work, at ${num(townWork(t, false, m))} a day: ${how(slow)}.`];
  if (isBig(id)) out.push(`Three parts, three problems. Each right answer does 1/6 × ${need} = ${num(partWork(need))} work.`);
  else if (fast.nights.length < slow.nights.length && !isWrecked(t, id)) { const j = jobOf(id); out.push(`${id === 'wall' && up ? 'The right stone starts' : up ? 'Right beams start' : j.many ? `Right ${j.name} start` : `A right ${j.name} starts`} with ${num(fast.head)} done: ${how(fast)}.`); }
  return out;
}

/** The Yard's buildings, as this people knows them: the ones open so far (M2q). */
const yardList = (r: Realm) => { const people = folkOf(r.towns[ti]); return YARD.filter((id) => offered(r, ti, id, people)).map((id) => buildingFor(id, people)); };

function yardScreen(): void {
  const r = realm(), t = r.towns[ti], m = magicView(r);
  // What's built steps back to a line of chips, so there's room for what a town can still build (M2v).
  const list = yardList(r), have = list.filter((b) => t.built.includes(b.id));
  // Six cards fit. With more to build than that (M2w), the ones this town's land can't have go first, and the newest wait their turn.
  let todo = list.filter((b) => !t.built.includes(b.id) || canGrow(r, t, b.id)).map((b) => toBuild(t, b.id, folkOf(t)));
  // What raiders wrecked comes first, then a town's first buildings, then second levels (the dwelling's, the wall's), then what a bigger hall opens.
  const turn = (id: BuildingId) => (isWrecked(t, id) ? 0 : isSecondLevel(t, id) ? 2 : LEVEL_FOR[id] ? 3 : 1);
  todo = todo.map((b, k) => ({ b, k })).sort((a, b) => turn(a.b.id) - turn(b.b.id) || a.k - b.k).map((x) => x.b);
  if (todo.length > 6) todo = todo.filter((b) => !b.needs || nextTo(r, t, b.needs)).slice(0, 6);
  const cards = todo.map((b) => {
    const problem = buildProblem(r, t, b, folkOf(t)), never = !!b.needs && !nextTo(r, t, b.needs);
    const brief = todo.length > 5 || (todo.length > 4 && isSecondLevel(t, b.id)); // a narrow card, or one with three prices and more to say
    const time = never ? null : timeRow(t, b.id, m, brief); // no time estimate for a building this town can't have
    const words = `${b.name}. Costs ${costWords(b)}. ${b.text} ${time?.say ?? ''} ${problem ? saidShort(problem) : 'Ready to build.'}`;
    return h('div', { class: 'bcard', 'data-b': b.id },
      h('div', { class: 'bhead' }, h('span', { class: 'bicon', 'aria-hidden': 'true' }, b.icon), h('b', { class: 'bname' }, b.name)),
      costRow(r, b),
      h('p', { class: 'btext' }, b.text),
      time?.el ?? null,
      problem ? whyLine('p', problem, 'no') : null, // (a card that's ready says so with its lit button)
      h('button', { class: 'go', type: 'button', disabled: !!problem, on: { click: () => buildIt(b.id) } }, isWrecked(t, b.id) ? '🔨 Put it back up' : '🔨 Build'),
      speaker(() => words, `Read about the ${b.name}`));
  });
  const head = `The Builder’s Yard · ${t.name}`;
  const intro = 'Each town builds one at a time with its citizens’ work. Get the crew’s first job right, and they get a day’s head start.';
  const hallChip = isOpen(r, 'halls') ? h('button', { class: 'builtchip hallchip', type: 'button', on: { click: () => { view = 'hall'; show(); } } }, `🏛️ Town Hall ${hallLevel(t)} ▸`) : null;
  const chips = have.length || hallChip ? h('div', { class: 'builtrow', role: 'group', 'aria-label': 'Already built' }, h('b', null, '✓ Built'), hallChip, ...have.map((b) => h('span', { class: 'builtchip', title: b.text }, `${b.icon} ${b.id === 'dwelling' ? nestName(t, folkOf(t)) : b.id === 'wall' ? wallName(t, folkOf(t)) : b.name}`))) : null;
  const all = cards.length ? null : h('p', { class: 'lead yarddone' }, `${t.name} has every building there is so far.`);
  const words = `The Builder's Yard. ${intro} ${have.length ? `Already built: ${have.map((b) => b.name).join(', ')}.` : ''} ${cards.length ? '' : `${t.name} has every building there is so far.`} ${treasuryWords(r)}`;
  screen('play yardscreen', hud(),
    h('div', { class: 'yard' }, h('div', { class: 'yardtop' }, h('h2', null, icon('build', '🔨'), h('span', { title: t.name }, head), speaker(() => words)), isOpen(r, 'seedlings') ? seedBox(r) : null), chips ?? h('p', { class: 'lead' }, intro), cards.length ? h('div', { class: `bcards five n${cards.length}` }, ...cards) : all),
    bottom(DOTS));
}
/** How the dots work, on the screens where a student meets them. */
const DOTS = '🧮 Tap a number with dots under it to see where it comes from.';

function buildIt(id: BuildingId): void {
  const r = realm(), t = r.towns[ti];
  if (!isWrecked(t, id)) { foundationCard(id); return; }
  // Its foundation still stands, so there's no area to work out: the crew just starts (M2z).
  const next = build(r, ruler(), ti, id, false), w = next.works.at(-1)!, on = opensOn(next, w);
  commit(next);
  view = 'town';
  toastNote = { text: `🔨 The crew is putting the ${inWords(id, folkOf(t))} back up: ${w.need} work this time, not ${BUILD_WORK[id]}.${on ? ` It opens on day ${on}.` : ''}` };
  show();
}

/** Growing a Seedling to plant a new town [Sean 12/18: a town of 6 or more grows one, for 2 citizens and some food]. Beside the Yard's title. */
function seedBox(r: Realm): HTMLElement {
  const t = r.towns[ti], problem = seedlingProblem(r, ti);
  const short = t.citizens < SEEDLING_NEEDS ? `Needs ${SEEDLING_NEEDS} citizens (has ${t.citizens})` : problem ? `Needs ${SEEDLING_COST.food} − ${num(foodOf(r))} = ${num(Q.dec(SEEDLING_COST.food).sub(foodOf(r)))} more food` : 'Ready to grow';
  const leaves = `Leaves 👥 ${t.citizens} − ${SEEDLING_COST.citizens} = ${t.citizens - SEEDLING_COST.citizens} citizens · 🍞 ${num(foodOf(r))} − ${SEEDLING_COST.food} = ${num(foodOf(r).sub(Q.dec(SEEDLING_COST.food)))} food`;
  const words = `A Seedling costs ${SEEDLING_COST.citizens} citizens and ${SEEDLING_COST.food} food. It walks off to plant a new town, at least ${TOWN_SPACING} hexes from your other towns. A town needs ${SEEDLING_NEEDS} citizens to grow one. ${problem ?? `${t.name} is ready: ${t.citizens} − ${SEEDLING_COST.citizens} = ${t.citizens - SEEDLING_COST.citizens} citizens stay.`}`;
  return h('div', { class: 'seedbox' },
    h('div', null, problem ? h('b', null, `🌱 Seedling: ${SEEDLING_COST.citizens} citizens + ${SEEDLING_COST.food} food`) : h('b', null, '🌱 Seedling: ', why(`${SEEDLING_COST.citizens} citizens + ${SEEDLING_COST.food} food`, leaves, 'What a Seedling costs')), whyLine('small', `${problem ? '✗' : '✓'} ${short}`, problem ? 'no' : 'yes')),
    speaker(() => words, 'Read about growing a Seedling'),
    h('button', { class: 'go', type: 'button', disabled: !!problem, on: { click: () => growOne() } }, '🌱 Grow one'));
}

function growOne(): void {
  const t = realm().towns[ti], was = realm();
  commit(growSeedling(realm(), ruler(), ti));
  act(was, realm(), `🌱 A Seedling for the road!`);
  const fell = titleNews(was, realm()).join(' ');
  unit = realm().seedlings!.length - 1;
  selected = { x: t.x, y: t.y };
  cam = null;
  view = 'island';
  toastNote = { text: `🌱 A Seedling sprouted in ${t.name}! Walk it at least ${TOWN_SPACING} hexes from your towns, then plant a new town.${fell ? ` ${fell}` : ''}` };
  show();
  playMoment();
}

/* ---------------------------------------------------------------- the day */

function endTheDay(): void {
  closeTips();
  const plan = testHook()?.eventPlan as Record<number, string> | undefined; // the end-to-end test picks its events
  const { realm: next } = nextDay(realm(), ruler(), plan?.[realm().day + 1], raidsOn());
  commit(next);
  newsLater = false; quietAt = null;
  newsNote = next.harvest !== 'waiting' && next.news.length ? next.news : null; // on Harvest Day the tax card shows the news; otherwise its panel does, after any event
  taxesLater = false;
  if (aimAt) doneAiming(realm().hero ?? aimAt);
  selected = null;
  naming = false;
  if (view === 'gear') view = gearFrom; // a new day starts where the student was before that
  void sync();
  sendNow();
  show();
  setTimeout(warmPictures, 1500);
}

/** ★ On a new rung, a different problem from the same rung, worked out first. */
function exampleFor(s: SkillId, p: Problem): Problem | null {
  if (support(skillState(realm(), s)) !== 'example') return null;
  const kind = (x: Problem) => (x.spec.op === 'write' ? 'words number' : x.spec.op === 'words' ? `words ${x.ask.startsWith('Which') ? 'number' : 'name'}` : x.skill === 'udiv' ? `${x.spec.op} ${x.spec.args[0].includes('/')}` : x.spec.op === 'sum-vs-one' ? `${x.spec.op} ${!!x.model.data.whole}` : `${x.spec.op} ${x.entry}`);
  let other: Problem | null = null;
  for (let k = 1; k < 40; k++) {
    const ex = generate(s, p.rung, (Number(p.id.split('.').pop()) ^ (0x51ed * k)) >>> 0);
    if ((ex.sort?.brief ?? ex.ask) === (p.sort?.brief ?? p.ask)) continue; // three stories to match all start with the same question
    if (kind(ex) === kind(p)) return ex; // the same sort of problem: adding for adding, a name to write as a number
    other ??= ex;
  }
  return other;
}

/** What a move paid, worked out: a second try pays 9/10, and after the walk-through, 1/2. */
const paidWords = (who: string, full: Q, paid: Q, outcome: Outcome) => outcome === 'first' || outcome === 'helped'
  ? `${who} ${num(paid)} gold.`
  : `${outcome === 'second' ? 'On a second try' : 'After the walk-through'}, ${who} ${shareText(outcome === 'second' ? Q.of(9, 10) : Q.of(1, 2), full, paid)} gold.`;

/** A step up, a step back to practice, or back onto the step the student had dropped from. The way back is always said (M2m). */
function grewNote(x: Moved, who: Advisor): string {
  if (x.moved === 'up') return x.returned ? '🌱 Two in a row! You’re back on the step you were working on.' : x.away ? '🌱 Two in a row! One step closer to the one you were working on.' : `🌱 Next time, ${ADVISOR_NAME[who]} brings a new kind of problem.`;
  return x.moved === 'down' ? `🧭 Next time, a step back to practice first. Two right in a row, and you’re ${x.away === 1 ? 'back on this one' : 'moving up again'}.` : '';
}

/* ---------------------------------------------------------------- the Lore Tree and spellbook (M1p) */

function openLore(): void {
  if (view !== 'tree' && view !== 'book') loreFrom = view;
  view = 'tree'; // research and casting show there [Sean 12/19]
  show();
}

const lore: LoreCtx = {
  realm: () => realm(),
  get ruler() { return d.ruler; },
  commit, hud, bottom, notes,
  town: () => ti,
  setTown: (i) => { ti = i; },
  back: () => { view = loreFrom === 'tree' || loreFrom === 'book' ? 'town' : loreFrom; show(); },
  open: (tab) => { view = tab; show(); },
  cast: (id, town) => (id === 'homeward' ? homeward() : channelCard(id, town)),
  favor: () => favorRow('cornelius'),
  along: () => { const a = spellAlong(realm()); return a ? () => howFar(a) : null; },
  locks: () => lockRow(embassy),
  hex: (id) => hexScreen(embassy, id),
};

/** Rusty's three bands (M3h): who's on each card. A win-back has new numbers, so its cards go without names. */
const namesOn = (rep: Report): { words?: (q: Problem) => Words | null } => (rep.words ? { words: rep.words } : rep.names ? { words: (q) => (q.id === rep.problem.id ? { names: rep.names } : null) } : {});

/** A place's own lines for the skills that ask their question as a story: things to size up, fraction stories and little pieces. */
function placeWords(at: 'potion' | 'festival' | 'sawmill' | 'pit' | 'beams' | 'roof', skill: SkillId): { words?: (q: Problem) => Words | null } {
  const tales = skill === 'scale' && at !== 'beams' && at !== 'roof' ? SIZES[at] : skill === 'fword' && at !== 'roof' ? AMOUNTS_AT[at] : skill === 'udiv' && at !== 'beams' ? PIECES_AT[at] : null;
  return tales ? { words: (q) => wordsFrom(tales, q) } : {};
}

/** Cornelius's channeling card [Sean 12/18: "In casting"]: right (or after 💡) starts it a third of the way (M3w). */
function channelCard(id: SpellId, town: number, at?: TheirTown): void { // at: a hex's town, a rival's (M3g)
  toastNote = null;
  const s = spell(id)!, own = castingAsk(realm(), SPELLS.indexOf(s), packs()), ck = checkCard(`cast:${id}`, own.skill, (at) => castingAsk(realm(), SPELLS.indexOf(s), packs(), at));
  const r = realm(), { skill, problem: p, words, twin, brew } = ck?.made ?? own;
  const where = s.kind === 'town' ? ` on ${r.towns[town].name}` : at ? ` on ${rival(r, at.id).towns[at.k].name}` : '';
  let war: string[] = [];
  const what = s.kind === 'summon' ? ` It brings ${summonWords(s)}.` : '';
  let line = '';
  const card = withSupports({
    place: 'potions', advisor: 'cornelius', heading: `${s.icon} Day ${r.day} · Casting ${s.name}${where}`, payIcon: '✨',
    line: 'Every spell is a potion, and every potion is exact! Work this out while the spell gathers, and it charges faster.',
    story: `${words ? '' : potionStory(p)} Get it right, and the spell starts a third of the way. It costs ${s.mana} mana now.${what}`.trim(),
    ...(words ? { words, twin, brew } : placeWords('potion', skill)), // the potion room (M4e, brew.ts)
    problem: p, claim: ck?.claim, example: exampleFor(skill, p), reward: Q.int(0), stage: { on: shelfScene },
    rewardLine: () => line,
    later: () => { view = 'book'; show(); }, laterLabel: '◀ Back to the spellbook',
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = moved(skill, did, mis);
      const quick = outcome === 'first' || outcome === 'helped';
      const hex = at ? castHex(x.realm, ruler(), id, at, quick) : null, next = hex?.realm ?? startCast(x.realm, ruler(), id, town, quick);
      war = hex?.lines ?? [];
      commit(next);
      spellSound(id); // a shimmer: the spell starts gathering
      const c = magicOf(next).charging!, days = chargeDays(next, ruler(), c.need - c.done);
      const when = c.done >= c.need ? 'It takes hold tonight.' : days === null ? 'Give Casting a piece of the bar, or it won’t charge.' : days === 1 ? 'It takes hold tonight.' : `At today’s Casting, it takes hold in about ${days} days.`;
      line = `${quick ? `The spell leaps ahead: 1/3 × ${c.need} = ${c.done} charged already.` : `The spell starts gathering: 0 of ${c.need} charged.`} ${when} ${storesText(x.realm, next)}.`;
      return grewNote(x, 'cornelius');
    },
    next: () => { view = 'book'; if (at && war.length) hexFelt(embassy, at.id, id, war); // the neighbor felt it: a war begins
      else wandSong(id, show); },
  });
  screen('play cardscreen', hud(), card);
}

/** The crew's first job (firstjob.ts): the foundation, the beams, the plan, the supplies or the roof. Right on the first try (or after help) builds a day sooner. */
function foundationCard(id: BuildingId): void {
  toastNote = null;
  const r = realm(), t = r.towns[ti], up = isSecondLevel(t, id), stone = up && id === 'wall', b = toBuild(t, id, folkOf(t)), big = isBig(id);
  // The dwelling's second level stands on what's there already, so it starts with the beams: adding or taking away fractions (M2y). The wall's starts with the stone for two towers: decimals (M2z).
  const make = (at?: At) => (up ? partProblem(realm(), stone ? 'towers' : 'beams', packs(), at) : firstJob(askedRealm(jobKey(id, ti)), ti, id, packs(), at));
  const own = make(), job = up ? null : FIRST_JOBS[jobKind(own.skill)];
  if (job) commit(keepAsk(realm(), jobKey(id, ti), own.skill)); // the same all day, however the student leaves and comes back
  const ck = checkCard(`found:${id}:${ti}`, own.skill, make), { skill, problem: p } = ck?.made ?? own;
  const name = id === 'hall' ? 'new Town Hall' : up ? b.name.toLowerCase() : inWords(id, folkOf(t)), what = stone ? 'stone is' : up ? 'beams are' : `${job!.name} ${job!.many ? 'are' : 'is'}`, who: Advisor = job?.who ?? 'rusty';
  const town = ti;
  let opens = 0, plan = '', paid = '';
  const card = withSupports({
    place: 'jobs', advisor: who, heading: stone ? `🏹 Day ${r.day} · The ${b.name}’s towers` : up ? `🪚 Day ${r.day} · The ${b.name}’s beams` : `${job!.icon} Day ${r.day} · The ${name}’s ${job!.name}`,
    line: stone ? 'Two towers, one on each side of the gate! Count the stone with me, and the crew can start.' : up ? 'Bigger soldiers need a taller roof! Measure these beams with me, and the crew can start.' : job!.line,
    ...(skill === 'farea' ? { words: (q: Problem) => foundationWords(q, name), laid: (q: Problem) => (q.rung === 2 ? 'The crew cuts the rest of the tiles to match.' : 'The crew lays it out, just like your plan.') } : up ? skill === 'fword' ? placeWords('beams', skill) : { story: partStory(p, stone ? 'towers' : 'beams', b.name) } : jobWords(p, name) ? { words: (q: Problem) => jobWords(q, name) } : { story: jobStory(p, name) }), problem: p, claim: ck?.claim, example: exampleFor(skill, p), reward: Q.int(1), stage: buildSite(p, folkOf(t), !stone),
    rewardLine: (_paid, o) => (o === 'first' || o === 'helped'
      ? `The ${what} right, so the crew ${big ? `starts with 1/6 × ${workFor(r.towns[town], id)} = ${num(partWork(workFor(r.towns[town], id)))} work done` : 'gets a day’s head start'}. ${plan}The ${name} opens on day ${opens}. ${paid}.`
      : `The crew ${stone ? 'counts the stone again and starts' : up ? 'measures the beams again and starts' : `${job!.again} and starts from the ground up`}. ${plan}The ${name} opens on day ${opens}. ${paid}.`),
    later: () => { view = id === 'hall' ? 'hall' : 'yard'; show(); }, laterLabel: id === 'hall' ? '◀ Back to the Town Hall' : '◀ Back to the Yard',
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = moved(skill, did, mis);
      const quick = outcome === 'first' || outcome === 'helped', next = build(x.realm, ruler(), ti, id, quick);
      const steps = buildPlan(ruler(), x.realm.towns[ti], id, quick, magicView(x.realm)), e = steps ? addUp(steps.head, steps.nights.filter((q) => q.gt(Q.int(0)))) : '';
      plan = e.includes('=') ? `Its work, day by day: ${e}. ` : '';
      paid = storesText(x.realm, next);
      opens = opensOn(next, next.works.at(-1)!) ?? 0;
      commit(next);
      return grewNote(x, who);
    },
    next: () => { view = 'town'; const w = realm().works.find((y) => y.town === town && y.id === id); if (w) crewSong(w, name, show); else show(); },
  });
  screen('play cardscreen', hud(), card);
}

/** The beams or the roof of a big build (M2w) [Sean 12/23: "three parts, three problems"]. Right on the first try, after help or won back: 1/6 of the work, done. A miss costs nothing: the crew finishes that part at its own pace. */
function partCard(town: number): void {
  const r = realm(), x = partWaiting(r, town);
  if (!x) { show(); return; }
  toastNote = null;
  const { w, part } = x, own = partProblem(r, part, packs()), ck = checkCard(`part:${w.id}:${part}:${town}`, own.skill, (at) => partProblem(realm(), part, packs(), at)), { skill, problem: p } = ck?.made ?? own, name = w.id === 'hall' ? 'Town Hall' : workName(w), who: Advisor = part === 'beams' ? 'rusty' : 'bb', be = part === 'roof' ? 'is' : 'are';
  let line = '';
  const card = withSupports({
    place: 'builds', advisor: who, heading: `${PARTS[part].icon} Day ${r.day} · The ${name}’s ${part}`,
    line: part === 'beams' ? 'I picked this wood out myself! Measure it right, and the frame goes up fast.' : 'Almost there! I’ll sing, you count the tiles, and up goes the roof!',
    ...(skill === 'fword' || skill === 'udiv' ? placeWords(part, skill) : { story: partStory(p, part, name) }), problem: p, claim: ck?.claim, example: exampleFor(skill, p), reward: Q.int(0), payIcon: PARTS[part].icon, stage: buildSite(p, folkOf(r.towns[town]), part === 'beams'),
    rewardLine: () => line,
    later: () => { view = 'town'; show(); }, laterLabel: '◀ Back to town',
    settle: (outcome, _paid, mis, _picked, did) => {
      const y = moved(skill, did, mis), right = outcome === 'first' || outcome === 'helped';
      const next = facePart(y.realm, town, right), now = next.works.find((z) => z.town === town && z.id === w.id)!;
      const was = Q.fromJSON(w.done), done = Q.fromJSON(now.done), most = Q.int(w.need), jump = done.sub(was), opens = opensOn(next, now);
      const ready = !done.lt(most) ? 'That’s all of it! It opens in the morning.' : opens ? `It opens on day ${opens}.` : '';
      line = right ? `The ${part} ${be} right, so the crew jumps ahead: ${num(was)} + ${num(jump)} = ${num(done)} of ${w.need} work. ${ready}` : `The crew measures again and does the ${part} themselves. The work so far: ${num(done)} of ${w.need}. ${ready}`;
      commit(next);
      return grewNote(y, who);
    },
    next: () => { view = 'town'; const now = realm().works.find((z) => z.town === town && z.id === w.id); if (now) crewSong(now, name, show); else show(); },
  });
  screen('play cardscreen', hud(), card);
}

/* ---------------------------------------------------------------- the Town Hall (M2w) */

/** The Town Hall's own page [Sean 12/22: "opens bigger buildings" and "room for more citizens"]: its four levels, how full it is, and the next one to build, or the one going up part by part. */
function hallScreen(): void {
  const r = realm(), t = r.towns[ti], m = magicView(r), now = hallLevel(t), up = nextLevel(t), room = roomFor(t), going = r.works.find((w) => w.town === ti && w.id === 'hall');
  const opens = (l: Level) => { const id = OPENED_BY[l]; return id ? buildingFor(id, folkOf(t)) : null; };
  const roomText = (n: number | null) => (n === null ? 'room for everyone' : `room for ${n}`);
  const levels = ([1, 2, 3, 4] as Level[]).map((l) => { const b = opens(l); return h('li', { class: `hlevel ${l === now ? 'now' : l < now ? 'past' : ''} ${l === up ? 'next' : ''}` },
    h('b', null, `${l < now ? '✓ ' : ''}Level ${l}`), h('span', null, `👥 ${roomText(HALLS[l].room)}`), ...(isOpen(r, 'lore') ? [h('span', null, `⭕ ${CIRCLES * l} summons`), h('span', null, `🌿 ${l} ${l === 1 ? 'enchantment' : 'enchantments'}`)] : []), b ? h('span', null, `${b.icon} ${b.name}${l === TOP_LEVEL ? ', in the Capital' : ''}`) : h('span', null, '🏛️ where every town starts')); });
  const left = room === null ? null : room - t.citizens;
  const full = room === null ? `${t.citizens} citizens live here, and there’s room for all you can feed.` : left! > 0 ? `${t.citizens} citizens live here: ${room} − ${t.citizens} = ${left} more can move in.` : `${t.citizens} citizens live here, and it has room for ${room}. It’s full, so nobody new can move in.`;
  const side: (HTMLElement | null)[] = [];
  let words = '';
  if (going) {
    const done = Q.fromJSON(going.done), due = partDue(going, r.day), on = opensOn(r, going), third = Q.int(going.need).div(Q.int(3)), faced = going.parts ?? [];
    const row = (part: BigPart, k: number) => {
      const p = PARTS[part], at = third.mul(Q.int(k)), past = faced.includes(part), late = !past && part !== due && !done.lt(third.mul(Q.int(k + 1)));
      const say = past ? '✓ Done.' : part === due ? 'Ready for you!' : late ? 'The crew did this part.' : done.lt(at) ? `Ready at ${k}/3 of the work: ${k}/3 × ${going.need} = ${num(at)}.` : 'One part a day: ready tomorrow.';
      return h('li', { class: `hpart ${past ? 'past' : part === due ? 'due' : ''}` }, h('b', null, `${p.icon} The ${p.name}`), whyLine('span', say), part === due ? h('button', { class: 'go partgo', type: 'button', on: { click: () => partCard(ti) } }, `${p.icon} ${p.go}`) : null);
    };
    side.push(h('h3', null, `🔨 Level ${going.level} is going up`), h('div', { class: 'lorebar hallbar', role: 'img', 'aria-label': `${num(done)} of ${going.need} work done` }, h('i', { style: `width:${percentDone(going)}%` }), h('span', null, `${num(done)} of ${going.need} work · ${percentDone(going)}%`)),
      h('p', { class: 'time' }, on === null ? 'Nobody is free to work on it.' : `At today’s pace it opens on day ${on}.`), h('ul', { class: 'hparts' }, ...(['foundation', 'beams', 'roof'] as BigPart[]).map(row)));
    words = `Level ${going.level} is going up. ${num(done)} of ${going.need} work is done. ${on === null ? 'Nobody is free to work on it.' : `It opens on day ${on}.`} ${due ? `${PARTS[due].go}: it’s ready for you.` : ''}`;
  } else if (up) {
    const b = hallUp(t, folkOf(t))!, problem = buildProblem(r, t, b, folkOf(t));
    const gain = up === TOP_LEVEL ? '' : up === LEVEL_FOR.workshop ? `The Workshop’s first workbenches: ${BENCHES} × ${up} = ${BENCHES * up}.` : t.built.includes('workshop') ? `The Workshop gets more workbenches: ${BENCHES} × ${up} = ${BENCHES * up}.` : '';
    side.push(h('h3', null, `🏛️ Build level ${up}`), costRow(r, b), whyLine('p', `👥 ${b.text} ${gain}`.trim()), timeRow(t, 'hall', m).el,
      problem ? whyLine('p', problem, 'no') : null,
      h('button', { class: 'go hallgo', type: 'button', disabled: !!problem, on: { click: () => foundationCard('hall') } }, '🔨 Build it bigger'));
    words = `Level ${up} costs ${costWords(b)}. ${b.text} ${saidShort(gain)} Three problems, and each right answer speeds it up. ${problem ? saidShort(problem) : 'Ready to build.'}`;
  } else {
    side.push(h('h3', null, '⭐ The grandest Town Hall there is'), whyLine('p', ti > 0 ? 'It has room for all the citizens you can feed.' : t.built.includes('palace') ? `It has room for all the citizens you can feed, and the ${opens(4)!.name} stands beside it.` : t.citizens < CAPITAL_NEEDS ? `With ${CAPITAL_NEEDS} citizens, ${t.name} becomes the Capital and can build the ${opens(4)!.name}: ${CAPITAL_NEEDS} − ${t.citizens} = ${CAPITAL_NEEDS - t.citizens} more.` : `${t.name} is the Capital, and it can build the ${opens(4)!.name} in the Yard.`));
    words = side.map((x) => x!.textContent).join('. ');
  }
  const read = `${t.name}’s Town Hall is level ${now}. ${saidShort(full)} ${words}`;
  screen('play yardscreen hallscreen', hud(),
    h('div', { class: 'yard' }, h('div', { class: 'yardtop' }, h('h2', null, h('span', { title: t.name }, `🏛️ The Town Hall · ${t.name}`), speaker(() => read))),
      h('ol', { class: 'hlevels' }, ...levels),
      h('div', { class: 'hallcols' }, h('div', { class: 'hallnow' }, hallPicture(t), h('div', null, h('h3', null, `Level ${now} now`), whyLine('p', `👥 ${full}`, left === 0 ? 'no' : ''))), h('div', { class: 'hallnext' }, ...side))),
    bottom(DOTS));
}

/** The Town Hall as it stands now, for its own page. */
function hallPicture(t: Realm['towns'][number]): HTMLElement {
  const box = h('div', { class: 'hallpic', 'aria-hidden': 'true' });
  box.innerHTML = hallIcon(t, folkOf(t), townPaint(folkOf(t)));
  return box;
}

/* ---------------------------------------------------------------- wanderers and lairs [Sean 12/18] */

/** Walk up next to a monster stack and face it: a join offer, or Rusty's scouting call. */
async function face(hex: Hex): Promise<void> {
  if (walking) return;
  const r = realm(), m = monsterAt(r.monsters, hex), f = monsterMoves(r).get(idx(hex));
  if (!m || !f) { islandScreen(); return; }
  selected = hex;
  if (!same(f.via, r.hero) && !(await stepAlong(f.via))) return;
  if (!armySize(countsOf(realm().army))) {
    toastNote = { text: '🧭 Rusty: “We can’t fight with no army! Train troops in a town, and take them from its garrison.”' };
    islandScreen();
    return;
  }
  if (joinOffer(realm(), d.ruler, m)) { joinScreen(m, f.via); return; }
  scoutCard(m, f.via);
}

/** Wanderers who like the look of a much stronger army offer to join it (luck, and Beast Friend). */
function joinScreen(m: Monster, via: Hex): void {
  playMusic('battle');
  const u = UNITS[m.unit], words = `The ${u.plural} look at your army and offer to join you! ${m.count} ${u.plural} would join. Each one eats 1 food a day.`;
  screen('play harvest', hud(),
    h('div', { class: 'battle' },
      h('h2', { class: 'ribbon' }, `${u.icon} A friendly offer`, speaker(() => words, 'Read the offer aloud')),
      h('p', { class: 'lead' }, words),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => {
          commit(join(realm(), m));
          toastNote = { text: `${u.icon} ${m.count} ${u.plural} join your army! Its strength now: ${strengthText(realm())}.` };
          view = 'island'; show();
        } } }, '🐾 Welcome them'),
        h('button', { class: 'quiet big', type: 'button', on: { click: () => scoutCard(m, via) } }, '⚔️ Scout them instead'))));
}

/**
 * Rusty's report, then the call (M2l, reports.ts). The student works out the monsters' strength from
 * words, pieces, parts or a fine measure, and then decides: attack or back off. In a close fight, where
 * the whole numbers match, the report is a comparison and its answer is the call, as before
 * (KY.5.NBT.3b). Solving it makes the army's first hit × 1.5. A wrong call can lose the fight; the army
 * runs home and nobody is hurt.
 */
function scoutCard(m0: Monster, via: Hex): void {
  toastNote = null;
  playMusic('battle'); // one of the battle tracks, picked at random, until the fight is over [Sean 12/18]
  const rep = rustyReport(realm(), m0, packs()), known = knownToday(realm(), m0);
  if (known) { makeCall({ ...rep, foe: known.foe, foeText: known.text, ...(known.text === rep.foeText ? {} : { how: 'strength today, in Rusty’s report' }) }, m0, via, true); return; } // worked out earlier today: straight to the call
  const kept = rememberAsked(realm(), m0.id, rep.skill);
  if (kept.monsters.some((x, k) => x !== realm().monsters[k])) commit(kept);
  const r = realm(), m = r.monsters.find((x) => x.id === m0.id) ?? m0, sc = rep, compare = rep.skill === 'cmp', tilted = wornIn(kitOf(r)).some(tilts), decides = compare && !tilted; // with gear on that the strength doesn't show, the comparison is Rusty's question and the call comes after it (M3o)
  const hook = testHook();
  if (hook) hook.report = { skill: rep.skill, foe: rep.foeText, army: rep.armyText };
  let result: Result = 'back', lines: string[] = [], fighting = false, solved = false;
  const parts = strengthSum(fightingArmy(r)).parts, mine = sumText(sum(parts, 'strength', 1));
  const card = withSupports({
    place: 'rusty', advisor: 'rusty', heading: `⚔️ Day ${r.day} · ${cap(monsterName(m))}`, payIcon: '⚔️',
    line: rep.line,
    story: `${rep.story} ${compare ? `Your army’s strength is ${mine}.${decides ? ' If your army’s number is greater, attack. If not, back off.' : ''}` : ''} Work it out, and your army’s first hit is ${firstHit(ruler(), realm()).times}.`.replace(/ {2,}/g, ' ').trim(),
    ...namesOn(rep), problem: sc.problem, example: exampleFor(rep.skill, sc.problem), reward: Q.int(0), stage: trailOf(m, sc.army, fightingArmy(r)),
    rewardLine: () => {
      if (decides) return fighting ? `⚔️ Your army attacks! ${solved ? `You read Rusty’s report right, so its first hit is ${firstHit(ruler(), realm()).times}. ` : ''}To the battlefield.` : 'You back off.';
      return `The ${foeName(m)}’ strength today: ${about(rep)}${sc.foeText}. ${solved ? `If you attack, your army’s first hit is ${firstHit(ruler(), realm()).times}. ` : ''}Now make the call.`;
    },
    later: () => { view = 'island'; show(); }, laterLabel: '◀ Back off for now',
    settle: (outcome, _paid, mis, picked, did) => {
      solved = outcome !== 'missed';
      // The same report again today: the student already answered it, so it counts once.
      const again = !!triedToday(realm(), cardKey(sc.problem.id, sc.problem.ask))?.done;
      // An army counted in tenths can't make a pair of plain hundredths: that rung compares tenths here, counted but not moving the ladder.
      const x: Moved = again ? { realm: realm(), moved: null } : !compare || sc.form === rungFor(realm(), 'cmp', packs()) ? recordMove(realm(), rep.skill, did.outcome, mis, packs(), did.won) : { realm: tallyMove(realm(), 'cmp', sc.form, did.outcome), moved: null };
      const note = again ? '🧭 It’s the same report as earlier today, so it counts once.' : grewNote(x, 'rusty');
      if (!decides) { commit(solved ? rememberScouting(x.realm, sc) : x.realm); return note; } // solved: the map keeps Rusty's reading
      fighting = callOf(sc, outcome, picked) === 'fight'; // M2a [Sean 12/19]: an attack is a battle on the field
      if (fighting) { commit(x.realm); return note; }
      result = 'back';
      lines = receipt(realm(), d.ruler, sc, result);
      let after = applyResult(solved && sc.foe.gt(sc.army) ? noteFeat(x.realm, 'wise') : x.realm, ruler(), sc, result, via);
      if (solved) after = rememberScouting(after, sc); // solved and backed off: the map remembers their strength
      commit(after);
      return note;
    },
    next: () => (!decides ? makeCall(sc, m, via, solved) : fighting ? battle(sc, m, via, solved) : battleScreen(m, result, lines)),
  });
  screen('play cardscreen', hud(), card);
}

/** The trail a report is scouted on (M4c): the land the monsters stand on, their pack, and the army at its own strength. */
function trailOf(m: Monster, army: Q, troops: Army, o: { ours?: string; town?: boolean; at?: Hex } = {}): Staged {
  const kinds = (Object.entries(troops) as [UnitId, number][]).filter(([u, n]) => n > 0 && !UNITS[u].item).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), [armyUnit, armyN] = kinds[0] ?? [TRAINS[ruler().people], 1];
  return { also: army, on: (l) => scoutScene(l, { m, army, armyUnit, armyN, field: fieldFor(m, terrainAt(islandOf(realm()), o.at ?? m)), ...(o.ours ? { ours: o.ours } : {}), ...(o.town ? { town: true } : {}) }) };
}
/** What a building's job is about, as something to stand on the line: a slab for an area, a plank for a length (M4c). */
const buildSite = (p: Problem, people: PeopleId, yards: boolean): Staged => ({ on: (l) => yardScene(l, people, ['mulw', 'farea'].includes(p.skill) ? 'area' : yards && ['fadd', 'addsub'].includes(p.skill) ? 'length' : null) });

/** Who's in a rival's mixed army, for the call: the count and the names are the same as on the map (M3s). */
const mixedLine = (m: Monster): string => (isMixed(m) ? `🪖 ${troopsWords(troopsIn(m))}.` : '');
/** A rounded strength is "about 3", because 3.37 isn't 3. */
const about = (rep: Report): string => (rep.skill === 'round' ? 'about ' : '');

/** The call, once the student knows both numbers: attack, or back off. Nothing here says which is greater. */
function makeCall(sc: Report, m: Monster, via: Hex, plan: boolean): void {
  const r = realm(), u = UNITS[m.unit];
  const parts = strengthSum(fightingArmy(r)).parts, mine = sumText(sum(parts, 'strength', 1));
  const first = firstHit(ruler(), realm()), planned = plan ? `You worked out Rusty’s report, so your army’s first hit is ${first.times}${first.sum ? `: ${first.sum}` : ''}.` : '', tilt = [...gearCall(r, ruler(), sc.foe, about(sc)), drumWords()].filter(Boolean), mg = fightMagic(r, ruler()), quirk = m.raid?.from ? null : quirkOf(m.unit), slow = slowCall(fightingArmy(r), m);
  const magic = mg ? `Your spells can use up to ${mg.casting} mana in this battle: that’s your Casting.` : '';
  const words = `Make the call. ${mixedLine(m)} Your army’s strength is ${sc.armyText}. The ${foeName(m)}’ strength today is ${about(sc)}${sc.foeText}. ${quirk ? `${quirk}. ` : ''}${slow ? `${slow} ` : ''}${planned ? `${saidShort(planned)} ` : ''}${tilt.map((x) => `${endOf(x)} `).join('')}${magic ? `${magic} ` : ''}Attack, or back off?`;
  screen('play harvest', hud(),
    h('div', { class: `battle callscreen ${tilt.length && hasGear(r) ? 'siegecall' : ''}` },
      h('h2', { class: 'ribbon' }, '🧭 Make the call', speaker(() => words, 'Read the choice aloud')),
      h('p', { class: 'lead' }, 'Rusty: “Now we know both numbers. The greater strength wins most fights, and a bigger lead costs you fewer soldiers. What’s the call?”'),
      h('div', { class: 'callrow' }, callBox('mine', '⚔️ Your army', sc.armyText, mine, whoIn(sum(parts, 'strength', 1))), callBox('foe', `${u.icon} ${m.count} ${foeName(m, m.count)}`, `${about(sc)}${sc.foeText}`, sc.how, whoCame(m, sc.how))),
      h('div', { class: `callextras ${[quirk, slow, planned, magic, m.raid?.from, ...tilt].filter(Boolean).length > 4 ? 'many' : ''}` },
        quirk ? h('p', { class: 'callfirst quirk' }, `${quirk}.`) : null,
        slow ? h('p', { class: 'callfirst quirk' }, slow) : null,
        planned ? whyLine('p', `🎯 ${planned}`, 'yes callfirst') : null,
        ...tilt.map((x) => whyEnd('p', x, 'callfirst')),
        magic ? h('p', { class: 'callfirst' }, `🔮 ${magic}`) : null,
        m.raid?.from ? whyLine('p', casterWords(r, m.raid.from), 'callfirst') : null),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => battle(sc, m, via, plan) } }, '⚔️ Attack'),
        h('button', { class: 'quiet big', type: 'button', on: { click: () => {
          const lines = receipt(realm(), d.ruler, sc, 'back');
          commit(applyResult(plan && sc.foe.gt(sc.army) ? noteFeat(realm(), 'wise') : realm(), ruler(), sc, 'back', via));
          battleScreen(m, 'back', lines);
        } } }, '🏕️ Back off'))));
  gearPics();
}

/**
 * The battle on the field (M2a) [Sean 12/19]: the army's fighting slots against the monster's stack.
 * The ruler's carried items strike once a round, and the ruler casts from the spellbook as it goes (M2t).
 */
/**
 * The rhythm in battle (M5). In a student's very first battle the first attack is only about the field, and the drums join from the second one (`after`, M5j). Until then
 * they waited for the second battle, which was soon after the first when battles opened on day 8. Now that there's an army from day 1 and only one easy band in sight, a
 * playtester fought on day 3 and didn't hear a drum in battle until day 16.
 */
function rhythmFor(): Parameters<typeof fightScreen>[0]['rhythm'] {
  if (testHook()?.drums === 'none') return undefined; // the end-to-end test's older battles are about something else
  const r = realm(), facts = r.facts ?? newFacts(), first = !!r.guide && !r.guide.all && !r.feats?.won && !r.guide.seen.battle && !Object.keys(facts.by).length;
  return { facts, ...(first ? { after: 1 } : {}), pace: r.teacher.pace, seed: (r.seed ^ Math.imul(r.day, 0x27d4eb2f)) >>> 0, day: r.day, save: (facts) => commit({ ...realm(), facts }) };
}

/** What the drums do to both sides, on the call screen for the first few battles that have them (M5): Rusty's strengths never count it. */
function drumWords(): string {
  const b = rhythmFor(), f = b?.facts;
  return f && !b.after && [...f.beat, ...f.own].reduce((a, b) => a + b, 0) < 30 ? '🎵 Not counted: the drums. Play each attack on the beat, and it hits 2 tenths harder. Theirs hit a tenth harder.' : '';
}

function battle(sc: Report, m: Monster, via: Hex, plan = false): void {
  const r = realm(), asleep = !!r.magic?.asleep;
  const start = startFight({
    seed: (r.seed ^ Math.imul(r.day, 0x9e37) ^ Math.imul(m.id, 0x85eb)) >>> 0, army: r.army, monster: m,
    fights: (u) => !(UNITS[u].summoned && asleep), // sleeping summons stay out of it
    ...rulerBrings(r, ruler()), plan, rival: m.raid?.from ? rivalRuler(r, m.raid.from) : null,
  });
  const u = UNITS[m.unit];
  fightScreen({
    field: fieldFor(m, terrainAt(islandOf(r), m)),
    ready: () => coach('fight'), acted: () => { if (tipShowing() === 'battle') { hideTip(); commit(learned(realm(), 'battle', true)); } }, sided: () => { if (!realm().guide?.seen.side?.[1]) commit(learned(realm(), 'side', true)); if (tipShowing() === 'side') hideTip(); }, rhythm: rhythmFor(), canWait: isOpen(r, 'tactics'),
    ...(m.raid?.from ? { rival: { portrait: RIVALS[m.raid.from].portrait } } : {}),
    start, ruler: d.ruler, foeName: m.kind === 'lair' ? `the ${u.plural} of the ${monsterName(m)}` : `the ${foeName(m)}`,
    done: (f) => {
      const out = afterFight(realm(), ruler(), f, m, via);
      commit(wonIt(out.realm, f, sc));
      if (f.over === 'won') hornToot(); // victory: ta-ta-ta-taaa
      battleScreen(m, f.over === 'won' ? 'win' : 'lose', [out.lines[0], goingIn(sc, f.over, about(sc), [f.casts.some((c) => c.side !== 'foe') ? 'your spells' : '', f.gear || (f.skill && wornIn(kitOf(r)).some((g) => g.attack || g.defense)) ? 'your gear' : ''].filter(Boolean).join(' and ')), ...out.lines.slice(1)], f);
    },
  });
}

/** Every hit of the battle with its math, round by round, to look back at (and so Auto-battle hides none of it) [Sean 12/21]. */
function battleMath(f: Fight): HTMLElement {
  const n = f.log.length, spells = f.casts.length, all = battleStory(f);
  // Opening it never pushes Continue off the stage: the list gives up what the news above it needs.
  const fit = (e: Event) => { const d = e.currentTarget as HTMLElement, list = d.querySelector<HTMLElement>('.bmlist')!, news = d.parentElement!.querySelector<HTMLElement>('.news')!; list.style.maxHeight = ''; list.style.maxHeight = `${Math.max(80, 170 - (news.scrollHeight - news.clientHeight))}px`; };
  return h('details', { class: 'battlemath', on: { toggle: fit } },
    h('summary', null, `🧮 See the battle’s math: ${n} ${n === 1 ? 'hit' : 'hits'}${spells ? ` and ${spells} ${spells === 1 ? 'spell' : 'spells'}` : ''}`),
    h('div', { class: 'bmlist', tabindex: '0', role: 'region', 'aria-label': 'The battle’s math' },
      ...all.flatMap((x, k) => [
        x.round !== all[k - 1]?.round ? h('h4', null, `Round ${x.round}`, speaker(() => all.filter((y) => y.round === x.round).map((y) => y.text).join(' '), `Read round ${x.round}’s math aloud`)) : null,
        h('p', null, x.text),
      ])));
}

/** How the fight went: the receipt (backing off) or the battle's outcome. */
function battleScreen(m: Monster, result: Result, lines: string[], f?: Fight): void {
  const head = result === 'win' ? `⚔️ Victory over the ${foeName(m)}!` : f?.over === 'fled' ? '🏳️ A retreat' : result === 'lose' ? '🏃 Back home to regroup' : result === 'tie' ? '🤝 A standoff' : '🧭 Backing off';
  screen('play harvest', hud(),
    h('div', { class: 'battle' },
      h('h2', { class: 'ribbon' }, head, speaker(() => `${head.replace(/^\S+ /, '')}. ${newsWords(lines)}`, 'Read the fight aloud')),
      h('ul', { class: 'news big' }, ...lines.map(changeLine)),
      f?.log.length ? battleMath(f) : null,
      h('button', { class: 'go big', type: 'button', on: { click: () => { view = result === 'lose' && realm().towns.length ? 'town' : 'island'; show(); } } }, 'Continue ▶')));
}

/* ---------------------------------------------------------------- raids (M2z, raids.ts) [Sean 12/23: students see one coming] */

let raidSeen = ''; // the raid at a gate whose screen the student has already gone past this morning
const raidKey = (r: Realm, m: Monster): string => `${r.seed}:${r.day}:${m.id}`;
/** The end-to-end test plays its long games without raids, and one game with them. */
const raidsOn = (): boolean => testHook()?.raids !== 'none';
/** The ruler, as this town's defenders know them: only a ruler who's home drills the troops. */
const drillFor = (D: Defense): Pick<RulerChoice, 'talents'> => (D.ruler ? ruler() : { talents: [] });

/** Raiders beat a drum; a neighbor's army carries swords (M3e). */
const raidIcon = (m: Monster): string => (m.raid?.from ? '⚔️' : '🥁');
/** 🥁 in the bottom bar while raiders are out: how many days they still have to walk, or that they're here. */
function raidButton(r: Realm): HTMLElement | null {
  const m = raidOf(r);
  if (!m) return null;
  const left = m.raid!.day - r.day, days = plural(left, 'day', 'days');
  return h('button', { class: `quiet raidbtn ${left > 0 ? '' : 'now'}`, type: 'button', 'aria-label': `${m.raid!.from ? `${RIVALS[m.raid!.from].name}’s soldiers` : 'Raiders'} ${left > 0 ? `reach ${raidTown(r, m).name} in ${days}` : `are at the gate of ${raidTown(r, m).name}`}. See who defends it`, on: { click: () => { view = 'raid'; show(); } } }, left > 0 ? `${raidIcon(m)} ${waitingEvent(r) ? left : days}` : `${raidIcon(m)} The gate!`); // (with an event waiting too, the bar is full)
}

/** Who's coming, when, and who will be there to meet them. On the day itself, the way into the fight. */
function raidScreen(): void {
  const r = realm(), m = raidOf(r);
  if (!m) { view = 'town'; townScreen(); return; }
  toastNote = null;
  const i = m.raid!.town, t = raidTown(r, m), left = m.raid!.day - r.day, u = UNITS[m.unit], D = defenders(r, ruler(), i), who = `${d.ruler.title} ${d.ruler.name}`, level = wallLevel(t);
  const nobody = !D.soldiers && !D.gate.towers, here = left <= 0, from = m.raid!.from, def = from && RIVALS[from], them = def ? `of ${def.name}’s ${monsterName(m)}` : monsterName(m);
  const when = here ? `${m.count} ${them} are at the gate of ${t.name}!` : `${m.count} ${them} will reach the gate of ${t.name} on day ${m.raid!.day}: ${m.raid!.day} − ${r.day} = ${plural(left, 'day', 'days')} from now.`;
  const away = r.hero ? distance(r.hero, t) : 0;
  const lines = [
    mixedLine(m),
    nobody ? '🏰 Nobody is guarding it yet. Soldiers in its garrison defend it.' : '',
    D.ruler ? `👑 ${who} is home. The army and your spells are in this fight.` : `👑 ${who} is ${away} ${away === 1 ? 'hex' : 'hexes'} away. Bring your ruler home, and the army and your spells can help.`,
    level ? `${WALLS[folkOf(t)].icon} The ${wallName(t, folkOf(t))} helps. ${someShoot(m) ? 'Shots over it hit at half.' : ''} ${someStrike(m) ? (from ? wallWords(t).replace('Raiders come', someShoot(m) ? 'The rest come' : 'They come') : wallWords(t)) : folkOf(t) === 'bramble' ? `Its thorns hit back ${HEDGE_THORNS}.` : ''}`.replace(/ {2,}/g, ' ').trim() : `🧱 There’s no wall. With one, raiders have to come through a gate.`,
    from ? casterWords(r, from) : `🎒 Each raider who gets in carries off ${num(Q.dec(RAIDER_GOLD))} gold and ${RAIDER_FOOD} food.`,
    from ? `🏘️ If they win, ${def!.name} keeps ${t.name} until you win it back. Everything you built stays there.` : '',
  ].filter(Boolean);
  const mine = D.sum.parts.length ? sumText(D.sum) : 'nobody yet', foe = m.scouted ? m.scouted.text : '?', how = m.scouted ? `strength on day ${m.scouted.day}, as Rusty scouted it` : here ? 'Rusty has a report for you' : 'Rusty will scout them at the gate';
  const head = def ? (here ? `⚔️ ${def.name}’s army is here!` : `⚔️ ${def.name}’s army is coming`) : here ? '🥁 Raiders at the gate!' : '🥁 Raiders on the way', words = `${head.replace(/^\S+ /, '')} ${when} Your defenders’ strength: ${D.sum.parts.length ? sumWords(D.sum) : 'none.'} ${lines.join(' ')}`;
  const leave = () => { raidSeen = raidKey(r, m); view = 'town'; ti = i; show(); };
  const btn = (cls: string, text: string, go: () => void, title = '') => h('button', { class: cls, type: 'button', title, on: { click: go } }, text);
  // The ruler is out on the map, and the vine leads right here (M4d) [Sean 12/30: “get them back from exploring to play defense as needed”].
  const home = i === 0 && homeButton(r) ? [btn('quiet big homebtn', `🏡 Bring your ruler home (${spell('homeward')!.mana} mana)`, () => { const no = homeProblem(realm()); if (!no) { commit(goHome(realm()).realm); spellSound('homeward'); } else toastNote = { text: `🔮 ${no}` }; view = 'raid'; show(); }, homeProblem(r) ?? 'Homeward Vine: the ruler and the army, at this gate right away')] : [];
  const friend = from && aidFriend(r), ask = friend ? [aidButton(embassy, friend, 'quiet big', () => { view = 'raid'; show(); })] : []; // a friendly ruler can turn some of them round (M3i)
  screen('play harvest', hud(),
    h('div', { class: 'battle callscreen raidscreen' },
      h('h2', { class: 'ribbon' }, head, speaker(() => words, from ? 'Read about the army' : 'Read about the raid')),
      whyLine('p', when, 'lead'),
      h('div', { class: 'callrow' }, callBox('mine', `🛡️ ${t.name}’s defenders`, nobody ? '0' : D.sum.total.toDecimal(1), mine, nobody ? '' : whoIn(D.sum)), callBox('foe', `${u.icon} ${m.count} ${monsterName(m)}`, foe, how)),
      h('ul', { class: 'raidlines' }, ...lines.map((l) => whyLine('li', l))),
      h('div', { class: 'cardbtns' },
        ...(here
          ? [nobody && from ? btn('go big', '🏳️ Give up the town', () => { const o = giveUpTown(realm(), ruler(), m); commit(o.realm); marchOver(o, m, o.lines); }) : nobody ? btn('go big', '🚪 Stay indoors', () => { const o = stayIndoors(realm(), ruler(), m); commit(o.realm); raidOver(o, m, o.lines); }) : btn('go big', '🧭 Hear Rusty’s report', () => raidCard(m)),
            ...(from ? [btn('quiet big', '🕊️ Make peace', () => { raidSeen = raidKey(r, m); embassy.visit(from); }, `Talk to ${def!.name}`)] : []), ...home, ...ask,
            btn('quiet big', '⏳ Not yet', leave, 'Get ready first. At End Day, the defenders fight on their own.')]
          : [btn('go big', '🛡️ Troops', () => { ti = i; openTroops(); }), from ? btn('quiet big', '🕊️ Make peace', () => embassy.visit(from), `Talk to ${def!.name}`) : btn('quiet big', '🔨 Builder’s Yard', () => { ti = i; view = 'yard'; show(); }), ...home, ...ask, btn('quiet big', '◀ Back to town', leave)]))));
}

/** Rusty's report on raiders at the gate, next to what the town's defenders add up to. Then the student makes the call. */
function raidCard(m0: Monster): void {
  playMusic('battle');
  const D = defenders(realm(), ruler(), m0.raid!.town), rep = rustyReport(realm(), m0, packs(), D.sum.total), known = knownToday(realm(), m0);
  if (known) { raidCall({ ...rep, foe: known.foe, foeText: known.text, ...(known.text === rep.foeText ? {} : { how: 'strength today, in Rusty’s report' }) }, m0, D, true); return; }
  const kept = rememberAsked(realm(), m0.id, rep.skill);
  if (kept.monsters.some((x, k) => x !== realm().monsters[k])) commit(kept);
  const r = realm(), m = r.monsters.find((x) => x.id === m0.id) ?? m0, compare = rep.skill === 'cmp', times = firstHit(drillFor(D), D.ruler ? r : null).times, t = raidTown(r, m);
  const hook = testHook();
  if (hook) hook.report = { skill: rep.skill, foe: rep.foeText, army: rep.armyText };
  let solved = false;
  const card = withSupports({
    place: 'rusty', advisor: 'rusty', heading: `${raidIcon(m)} Day ${r.day} · ${cap(monsterName(m))} at ${t.name}`, payIcon: '🛡️',
    line: rep.line.replace('The greater strength has the better chance.', 'The greater strength has the better chance at the gate.'),
    story: `${rep.story} ${compare ? `Your defenders’ strength is ${sumText(D.sum)}.` : ''} Work it out, and your defenders’ first hit is ${times}.`.replace(/ {2,}/g, ' ').trim(),
    ...namesOn(rep), problem: rep.problem, example: exampleFor(rep.skill, rep.problem), reward: Q.int(0), stage: trailOf(m, rep.army, D.counts, { ours: 'Your defenders', at: t }),
    rewardLine: () => `The ${foeName(m)}’ strength today: ${about(rep)}${rep.foeText}. ${solved ? `If you defend, your first hit is ${times}. ` : ''}Now make the call.`,
    later: () => { view = 'raid'; raidSeen = raidKey(realm(), m); show(); }, laterLabel: '◀ Not yet',
    settle: (outcome, _paid, mis, _picked, did) => {
      solved = outcome !== 'missed';
      const again = !!triedToday(realm(), cardKey(rep.problem.id, rep.problem.ask))?.done;
      const x: Moved = again ? { realm: realm(), moved: null } : !compare || rep.form === rungFor(realm(), 'cmp', packs()) ? recordMove(realm(), rep.skill, did.outcome, mis, packs(), did.won) : { realm: tallyMove(realm(), 'cmp', rep.form, did.outcome), moved: null };
      commit(solved ? rememberScouting(x.realm, rep) : x.realm);
      return again ? '🧭 It’s the same report as earlier today, so it counts once.' : grewNote(x, 'rusty');
    },
    next: () => raidCall(rep, m, D, solved),
  });
  screen('play cardscreen', hud(), card);
}

/** Both strengths, and the call: hold the gate, or stay indoors and lose only what they can carry. Nothing here says which is greater. */
function raidCall(sc: Report, m: Monster, D: Defense, plan: boolean): void {
  const r = realm(), u = UNITS[m.unit], t = raidTown(r, m), from = m.raid!.from, level = wallLevel(t), first = firstHit(drillFor(D), D.ruler ? r : null), tilt = [...(D.ruler ? gearCall(r, ruler(), sc.foe, about(sc), D.counts) : []), drumWords()], mg = D.ruler ? fightMagic(r, ruler()) : null;
  const extra = [
    plan ? `🎯 You worked out Rusty’s report, so your defenders’ first hit is ${first.times}${first.sum ? `: ${first.sum}` : ''}.` : '',
    level ? `${WALLS[folkOf(t)].icon} Not counted: the ${wallName(t, folkOf(t))}. ${[someShoot(m) ? 'Shots over it hit at half.' : '', someStrike(m) ? `It takes ${COVER} tenths off ${someShoot(m) ? 'other' : from ? 'their' : 'raiders’'} hits.` : ''].filter(Boolean).join(' ')}${folkOf(t) === 'bramble' ? ` Its thorns hit back ${HEDGE_THORNS}.` : ''}` : '',
    slowCall(D.counts, m) ?? '',
    from ? casterWords(r, from) : '',
    ...tilt, mg ? `🔮 Your spells can use up to ${mg.casting} mana in this battle: that’s your Casting.` : '',
  ].filter(Boolean);
  const all = `${m.count} × ${num(Q.dec(RAIDER_GOLD))} = ${num(Q.dec(treasureOf(m).gold!))} gold`, food = `${m.count} × ${RAIDER_FOOD} = ${m.count * RAIDER_FOOD} food`;
  const lead = from ? `Rusty: “Hold the gate for their supplies: ${all}. Lose it, and ${RIVALS[from].name} keeps ${t.name}. What’s the call?”`
    : `Rusty: “Hold the gate, and they drop their bags: ${all}. Stay indoors, and they carry off that much, and ${food}. What’s the call?”`;
  const words = `Make the call. ${mixedLine(m)} Your defenders’ strength is ${sc.armyText}. The ${foeName(m)}’ strength today is ${about(sc)}${sc.foeText}. ${extra.map(endOf).join(' ')} ${saidShort(lead)}`;
  screen('play harvest', hud(),
    h('div', { class: `battle callscreen ${extra.length > 3 ? 'siegecall' : ''}` },
      h('h2', { class: 'ribbon' }, '🧭 Make the call', speaker(() => words, 'Read the choice aloud')),
      whyLine('p', lead, 'lead'),
      h('div', { class: 'callrow' }, callBox('mine', `🛡️ ${t.name}’s defenders`, sc.armyText, sumText(D.sum), whoIn(D.sum)), callBox('foe', `${u.icon} ${m.count} ${foeName(m, m.count)}`, `${about(sc)}${sc.foeText}`, sc.how, whoCame(m, sc.how))),
      h('div', { class: `callextras ${extra.length > 6 ? 'many' : ''}` }, ...extra.map((x) => whyEnd('p', x, x.startsWith('🎯') ? 'yes callfirst' : 'callfirst'))),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => raidBattle(sc, m, D, plan) } }, '🛡️ Hold the gate'),
        from ? h('button', { class: 'quiet big', type: 'button', on: { click: () => { raidSeen = raidKey(realm(), m); embassy.visit(from); } } }, '🕊️ Make peace') : null,
        from ? h('button', { class: 'quiet big', type: 'button', on: { click: () => { const o = giveUpTown(realm(), ruler(), m); commit(o.realm); marchOver(o, m, o.lines); } } }, '🏳️ Give up the town')
          : h('button', { class: 'quiet big', type: 'button', on: { click: () => { const o = stayIndoors(realm(), ruler(), m); commit(o.realm); raidOver(o, m, o.lines); } } }, '🚪 Stay indoors'))));
  gearPics();
}

/** The battle at the gate: the garrison, its towers and, if the ruler is home, the army and the spells. */
function raidBattle(sc: Report, m: Monster, D: Defense, plan: boolean): void {
  const r = realm(), t = raidTown(r, m);
  fightScreen({
    field: fieldFor(m, terrainAt(islandOf(r), t)), guard: { town: t.name, people: folkOf(t), home: D.ruler }, ...(m.raid!.from ? { rival: { portrait: RIVALS[m.raid!.from].portrait } } : {}),
    ready: () => coach('fight'), acted: () => { if (tipShowing() === 'battle') { hideTip(); commit(learned(realm(), 'battle', true)); } }, sided: () => { if (!realm().guide?.seen.side?.[1]) commit(learned(realm(), 'side', true)); if (tipShowing() === 'side') hideTip(); }, rhythm: rhythmFor(), canWait: isOpen(r, 'tactics'),
    start: raidFight(r, ruler(), m, plan), ruler: d.ruler, foeName: `the ${foeName(m)}`,
    done: (f) => {
      if (m.raid!.from) { // a neighbor's army (M3e)
        const o = afterMarch(realm(), ruler(), f, m), help = [f.casts.some((c) => c.side !== 'foe') ? 'your spells' : '', f.gate?.wall ? 'your wall' : ''].filter(Boolean).join(' and ');
        commit(wonIt(o.realm, f));
        if (o.end === 'held') hornToot();
        marchOver(o, m, [o.lines[0], goingIn(sc, f.over === 'fled' ? null : f.over, about(sc), help), ...o.lines.slice(1)], f);
        return;
      }
      const o = afterRaid(realm(), ruler(), f, m), help = [f.casts.length ? 'your spells' : '', f.gate?.wall ? 'your wall' : ''].filter(Boolean).join(' and ');
      commit(wonIt(o.realm, f));
      if (o.end === 'held') hornToot();
      raidOver(o, m, [o.lines[0], goingIn(sc, f.over, about(sc), help), ...o.lines.slice(1)], f);
    },
  });
}

/** How the raid ended: what the town won or lost, worked out. */
function raidOver(o: RaidOver, m: Monster, lines: string[], f?: Fight): void {
  const head = o.end === 'held' ? '🏆 The gate held!' : o.end === 'lost' ? '🥁 The raiders got in' : o.end === 'gave-up' ? '🏳️ The gate is open' : '🚪 Safe indoors';
  screen('play harvest', hud(),
    h('div', { class: 'battle' },
      h('h2', { class: 'ribbon' }, head, speaker(() => `${head.replace(/^\S+ /, '')}. ${newsWords(lines)}`, 'Read how the raid ended')),
      h('ul', { class: 'news big' }, ...lines.map(changeLine)),
      f?.log.length ? battleMath(f) : null,
      h('button', { class: 'go big', type: 'button', on: { click: () => { view = 'town'; ti = m.raid!.town; show(); } } }, 'Continue ▶')));
}

/* ---------------------------------------------------------------- war with a neighbor (M3e, war.ts) */

/** A rival ruler who's there in person: what they'll cast, and their Casting worked out. */
const casterWords = (r: Realm, id: RivalId): string => `👑 ${RIVALS[id].name} is with them, and casts ${listOf(spellsOf(r, id).map((s) => spell(s)!.name))}. Casting: ${castingWords(r, id)}.`;
const listOf = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** How a neighbor's attack ended: the town held, or it's theirs for now. */
function marchOver(o: { end: 'held' | 'lost' }, m: Monster, lines: string[], f?: Fight): void {
  const held = o.end === 'held', head = held ? '🏆 The gate held!' : '🏳️ The town has fallen';
  screen('play harvest', hud(),
    h('div', { class: 'battle' },
      h('h2', { class: 'ribbon' }, head, speaker(() => `${head.replace(/^\S+ /, '')}. ${newsWords(lines)}`, 'Read how it ended')),
      h('ul', { class: 'news big' }, ...lines.map(changeLine)),
      f?.log.length ? battleMath(f) : null,
      h('button', { class: 'go big', type: 'button', on: { click: () => { if (held) { view = 'town'; ti = m.raid!.town; } else { view = 'island'; ti = 0; selected = null; } show(); } } }, 'Continue ▶')));
}

/** The ruler walks up to a neighbor's gate, and Rusty scouts it. */
async function siege(hex: Hex): Promise<void> {
  if (walking) return;
  const r = realm(), at = walkUps(r, [hex]).get(idx(hex)), v = metRivals(r).find((x) => x.towns.some((t) => same(t, hex)));
  if (!at || !v || attackProblem(r, v.id)) { islandScreen(); return; }
  selected = hex;
  if (!same(at.via, r.hero) && !(await stepAlong(at.via))) return;
  siegeCard(siegeOf(realm(), v.id, rival(realm(), v.id).towns.findIndex((t) => same(t, hex))), at.via);
}

/** Rusty's report on a neighbor's town, its towers counted. With nobody guarding it, there's nothing to scout. */
function siegeCard(s: Siege, via: Hex): void {
  toastNote = null;
  playMusic('battle');
  const mine = armyStrength(fightingArmy(realm()));
  if (!s.sum.parts.length) { siegeCall(null, s, via, false); return; }
  const rep = rustyReport(realm(), s.stack, packs(), mine, { total: s.sum.total, name: `${s.town.name} defenders` }), known = knownToday(realm(), s.stack);
  if (known) { siegeCall({ ...rep, foe: known.foe, foeText: known.text, ...(known.text === rep.foeText ? {} : { how: 'strength today, in Rusty’s report' }) }, s, via, true); return; }
  commit(keepOnTown(realm(), s.id, s.k, { asked: { day: realm().day, skill: rep.skill } }));
  const r = realm(), compare = rep.skill === 'cmp', times = firstHit(ruler(), realm()).times;
  const hook = testHook();
  if (hook) hook.report = { skill: rep.skill, foe: rep.foeText, army: rep.armyText };
  let solved = false;
  const card = withSupports({
    place: 'rusty', advisor: 'rusty', heading: `⚔️ Day ${r.day} · The gate of ${s.town.name}`, payIcon: '⚔️', line: rep.line,
    story: `${rep.story} ${compare ? `Your army’s strength is ${strengthText(r)}.` : ''} Work it out, and your army’s first hit is ${times}.`.replace(/ {2,}/g, ' ').trim(),
    ...namesOn(rep), problem: rep.problem, example: exampleFor(rep.skill, rep.problem), reward: Q.int(0), stage: trailOf(s.stack, mine, fightingArmy(r), { town: true, at: s.town }),
    rewardLine: () => `${s.town.name}’s defenders have a strength of ${about(rep)}${rep.foeText} today. ${solved ? `If you attack, your army’s first hit is ${times}. ` : ''}Now make the call.`,
    later: () => { view = 'island'; show(); }, laterLabel: '◀ Back off for now',
    settle: (outcome, _paid, mis, _picked, did) => {
      solved = outcome !== 'missed';
      const again = !!triedToday(realm(), cardKey(rep.problem.id, rep.problem.ask))?.done;
      const x: Moved = again ? { realm: realm(), moved: null } : !compare || rep.form === rungFor(realm(), 'cmp', packs()) ? recordMove(realm(), rep.skill, did.outcome, mis, packs(), did.won) : { realm: tallyMove(realm(), 'cmp', rep.form, did.outcome), moved: null };
      commit(solved ? keepOnTown(x.realm, s.id, s.k, { scouted: { text: rep.foeText, day: x.realm.day } }) : x.realm);
      return again ? '🧭 It’s the same report as earlier today, so it counts once.' : grewNote(x, 'rusty');
    },
    next: () => siegeCall(rep, s, via, solved),
  });
  screen('play cardscreen', hud(), card);
}

/** Both strengths, what isn't in them, what a broken promise costs, and the call. Nothing here says which is greater. */
function siegeCall(sc: Report | null, s: Siege, via: Hex, plan: boolean): void {
  const r = realm(), def = RIVALS[s.id], u = UNITS[s.stack.unit], first = firstHit(ruler(), realm()), mg = fightMagic(r, ruler()), tilt = sc ? [...gearCall(r, ruler(), sc.foe, about(sc)), drumWords()] : [], kept = promise(r, s.id), wall = s.wall > 1 ? WALLS[s.people].grand : WALLS[s.people].name;
  const mine = strengthText(r), fliers = stacksOf(r.army).some((x) => UNITS[x.unit].flies) && someShoot(s.stack), slow = sc ? slowCall(fightingArmy(r), s.stack) : null;
  const extra = [
    kept ? `📜 You promised peace until day ${kept.until}. Attack, and you break the ${kept.what}: ${def.name}’s trust drops to 0, and gifts have ${GRUDGE} to mend before it can grow.` : rival(r, s.id).trust ? `💔 Attacking starts a war, and ${def.name}’s trust drops to 0.` : '',
    plan ? `🎯 You worked out Rusty’s report, so your army’s first hit is ${first.times}${first.sum ? `: ${first.sum}` : ''}.` : '',
    sc && s.wall ? `${WALLS[s.people].icon} Not counted: their ${wall}. From outside, your shots hit at half, and other hits lose ${COVER} tenths.${s.gate.thorns ? ` Its thorns hit back ${s.gate.thorns}.` : ''}` : '',
    sc && (s.gate.weeds || s.crumbled) ? `🙃 Your hexes: ${[s.gate.weeds ? `🌵 its hungry soldiers hit for ${s.gate.weeds} tenths less` : '', s.crumbled ? `⛏️ ${s.wall ? 'its towers are quiet' : 'its wall is down'}` : ''].filter(Boolean).join(', and ')}.` : '',
    sc && s.gate.charm ? `${s.gate.charm.icon} Counted already: ${s.gate.charm.name} hits your strongest group for ${s.gate.charm.each} every round.` : '',
    !sc ? '' : s.ruler ? casterWords(r, s.id).replace('is with them', 'is home') : `👑 ${def.name} isn’t here, so nobody will cast against you.`,
    sc && fliers ? '🐝 Your fliers cross over a wall. Beside a shooter, they make it hit at half.' : '', slow ?? '',
    ...tilt, sc && mg ? `🔮 Your spells can use up to ${mg.casting} mana in this battle: that’s your Casting.` : '',
  ].filter(Boolean);
  if (extra.length > 7) extra.splice(0, extra.length, ...extra.filter((x) => !x.startsWith('🎵'))); // a siege has plenty to say already, and every other call has told about the drums
  const lead = sc ? `Rusty: “Win, and ${s.town.name} is ${s.town.held ? 'yours again' : 'yours'}, with its ${s.citizens} citizens. What’s the call?”` : `Rusty: “Nobody is guarding ${s.town.name}! We could walk right in. What’s the call?”`;
  const words = `Make the call. ${sc ? `${mixedLine(s.stack)} Your army’s strength is ${sc.armyText}. The strength of ${s.town.name}’s defenders is ${about(sc)}${sc.foeText}.` : ''} ${extra.map(endOf).join(' ')} ${saidShort(lead)}`;
  screen('play harvest', hud(),
    h('div', { class: 'battle callscreen siegecall' },
      h('h2', { class: 'ribbon' }, '🧭 Make the call', speaker(() => words, 'Read the choice aloud')),
      whyLine('p', lead, 'lead'),
      h('div', { class: 'callrow' }, callBox('mine', '⚔️ Your army', sc?.armyText ?? armyStrength(fightingArmy(r)).toDecimal(1), mine, whoIn(strengthSum(fightingArmy(r)))), callBox('foe', `${u.icon} ${s.town.name}’s defenders`, sc ? `${about(sc)}${sc.foeText}` : '0', sc?.how ?? 'nobody is on guard', sc ? whoCame(s.stack, sc.how) : '')),
      h('div', { class: `callextras ${extra.length > 6 ? 'many' : ''}` }, ...extra.map((x) => whyEnd('p', x, x.startsWith('🎯') ? 'yes callfirst' : x.startsWith('📜') ? 'callfirst callwarn' : 'callfirst'))),
      h('div', { class: 'cardbtns' },
        h('button', { class: kept ? 'quiet big' : 'go big', type: 'button', on: { click: () => siegeBattle(sc, s, via, plan) } }, kept ? `⚔️ Break the ${kept.what} and ${sc ? 'attack' : 'walk in'}` : sc ? '⚔️ Attack' : '🚪 Walk in'),
        h('button', { class: kept ? 'go big' : 'quiet big', type: 'button', on: { click: () => { selected = { x: s.town.x, y: s.town.y }; view = 'island'; show(); } } }, kept ? '🕊️ Keep the peace' : '🏕️ Back off'))));
  gearPics();
}

/** The attack: it's a war from here on. */
function siegeBattle(sc: Report | null, s: Siege, via: Hex, plan: boolean): void {
  const war = declareWar(realm(), s.id);
  commit(war.realm);
  // What the neighbor says about the war itself comes instead of a second line about the town.
  const beaten = war.lines.length ? says(s.id, 'beaten', s.town.name) : null, tell = (lines: string[]) => [...lines.filter((x) => !beaten || !x.includes(beaten)), ...war.lines];
  const after = (won: boolean, lines: string[], f?: Fight) => {
    const head = won ? `🏆 ${s.town.name} is yours!` : f?.over === 'fled' ? '🏳️ A retreat' : '🏃 Back home to regroup';
    if (won) hornToot();
    screen('play harvest', hud(),
      h('div', { class: 'battle' },
        h('h2', { class: 'ribbon' }, head, speaker(() => `${head.replace(/^\S+ /, '')} ${newsWords(lines)}`, 'Read how it ended')),
        h('ul', { class: 'news big' }, ...lines.map(changeLine)),
        f?.log.length ? battleMath(f) : null,
        h('button', { class: 'go big', type: 'button', on: { click: () => { if (won) { ti = realm().towns.length - 1; view = 'town'; } else view = 'island'; selected = null; cam = null; show(); } } }, won ? `🏘️ See ${s.town.name} ▶` : 'Continue ▶')));
  };
  if (!sc) { const x = takeTown(realm(), ruler(), s.id, s.k); commit(x.realm); after(true, tell(x.lines)); return; }
  fightScreen({
    field: fieldFor(s.stack, terrainAt(islandOf(realm()), s.town)), siege: { town: s.town.name, people: s.people }, ...(s.ruler ? { rival: { portrait: RIVALS[s.id].portrait } } : {}),
    ready: () => coach('fight'), acted: () => { if (tipShowing() === 'battle') { hideTip(); commit(learned(realm(), 'battle', true)); } }, sided: () => { if (!realm().guide?.seen.side?.[1]) commit(learned(realm(), 'side', true)); if (tipShowing() === 'side') hideTip(); }, rhythm: rhythmFor(), canWait: isOpen(realm(), 'tactics'),
    start: siegeFight(realm(), ruler(), s, plan), ruler: d.ruler, foeName: `${s.town.name}’s defenders`,
    done: (f) => {
      const o = afterSiege(realm(), ruler(), f, s, via);
      commit(wonIt(o.realm, f));
      after(o.won, [o.lines[0], goingIn(sc, f.over, about(sc), f.casts.some((c) => c.side !== 'foe') ? 'your spells' : ''), ...tell(o.lines.slice(1))], f);
    },
  });
}

/** Claiming a resource spot: Rusty brings one problem. Any answer claims it; a right first try (or after help) adds a bonus. */
function claimCard(spot: Site): void {
  toastNote = null;
  const own = claimProblem(realm(), idx(spot), packs()), ck = checkCard(`claim:${idx(spot)}`, own.skill, (at) => claimProblem(realm(), idx(spot), packs(), at));
  const r = realm(), info = SITE_INFO[spot.kind], { skill, problem: p } = ck?.made ?? own;
  const name = info.name.toLowerCase();
  let got = 0, stores = '';
  const card = withSupports({
    place: 'claims', advisor: 'rusty', heading: `${info.icon} Day ${r.day} · Claiming the ${name}`,
    line: `My scouts found this ${name}. Get its numbers right, and its crew sends a load right away.`, story: skill === 'share' ? 'Work out the shares, and the crew gets to work today.' : skill === 'scale' ? 'Size them up, and the crew gets to work today.' : skill === 'farea' ? 'Measure the land, and the crew gets to work today.' : skill === 'fword' || skill === 'udiv' ? 'Work it out, and the crew gets to work today.' : claimStory(p, spot.kind),
    ...(skill === 'share' ? { words: (q: Problem) => shareWords(SHARED[spot.kind], q) } : skill === 'farea' ? { words: (q: Problem) => wordsFrom(PLOTS[spot.kind], q) } : placeWords(spot.kind, skill)),
    problem: p, claim: ck?.claim, example: exampleFor(skill, p), reward: Q.int(1),
    rewardLine: () => (got
      ? `The ${name} is yours, and its crew sends ${got} ${info.makes} right away: ${stores}. From tomorrow it brings in ${info.perDay} ${info.makes} a day.`
      : `The ${name} is yours. From tomorrow it brings in ${info.perDay} ${info.makes} a day.`),
    later: () => { selected = { x: spot.x, y: spot.y }; view = 'island'; islandScreen(); },
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = moved(skill, did, mis);
      const c = claimSite(x.realm, outcome === 'first' || outcome === 'helped');
      got = c.got;
      stores = storesText(x.realm, c.realm);
      commit(c.realm);
      return grewNote(x, 'rusty');
    },
    next: () => songFirst('build', { pay: 'lunch' }, () => { selected = { x: spot.x, y: spot.y }; view = 'island'; islandScreen(); }, { prop: () => mapThings()[spot.kind === 'pit' ? 'pit' : 'sawmill'] ?? null }),
  });
  screen('play cardscreen', hud(), card);
}

/* ---------------------------------------------------------------- Hank's market */

const tradeTitle = (k: TradeId) => `${TRADES[k].verb === 'buy' ? 'Buy' : 'Sell'} ${TRADES[k].amount} ${TRADES[k].good}`;
/** What a trade's price comes to, before it's worked out: "for 2 to 3 gold". */
const priceRange = (k: TradeId) => `for ${TRADES[k].band} to ${Number(TRADES[k].band) + 1} gold`;

/** Hank's stall, set up at the start of a visit [Sean 12/30: "quickly sorting a la Hank's wagons… done at the start of visiting the market that provides a small boost"]. Once a day, and "Not now" goes straight to the trades. */
function cartsScreen(): void {
  toastNote = null;
  const r = realm(), c = cartsToday(r, packs()), hook = testHook();
  if (hook) hook.carts = c.orders.map((x) => x.kind);
  // Once a tray has been tried, stopping hands the rest to Hank, so the count is honest.
  const skip = (misses: number) => h('button', { class: 'quiet', type: 'button', on: { click: () => { cartsSkipped = visit(); if (misses) commit(packCarts(realm(), c.step, 2, packs()).realm); show(); } } }, misses ? 'Hank can finish ▶' : 'Not now ▶');
  const board = cartBoard(c, { people: ruler().people, title: h('h2', { class: 'cardhead' }, '🛞 Hank’s stall'), face: courtPortrait('hank', 62, 'Honest Hank'), extra: skip, done: (misses, fixed) => {
    const x = packCarts(realm(), c.step, misses, packs(), Date.now(), ruler());
    commit(x.realm);
    hornToot();
    const go = h('button', { class: 'go big cartgo', type: 'button', on: { click: () => { stallStep = x.up ?? ''; show(); } } }, 'To the trades ▶');
    setTimeout(() => go.focus(), 0);
    return h('div', { class: 'cartend' }, h('p', { class: 'goldplan' }, misses < 2 ? silverLeaf() : '🛞 ', [fixed, x.line].filter(Boolean).join(' ')), speaker(() => [fixed, x.line].filter(Boolean).join(' '), 'Read this aloud'), go);
  } });
  screen('play cartscreen', hud(), board.el);
  setTimeout(() => board.focus(), 0);
}
let cartsSkipped = ''; // the realm and day the student said "Not now"
let stallStep = ''; // a story-plan step the stall just passed: the market says it once, in place of its usual first line
const visit = (): string => `${realm().seed}:${realm().day}`;

function marketScreen(): void {
  const wait = cartsReady(realm()) && !realm().teacher.noPlans && testHook()?.plans !== 'none';
  if (wait && cartsSkipped !== visit() && GOODS_TRADED.some((g) => !tradedToday(realm(), g))) { cartsScreen(); return; }
  const kept = keepOrders(realm(), packs());
  if (kept !== realm()) commit(kept);
  const r = realm(), caravan = !r.towns.some((t) => t.built.includes('market')), asks = ordersToday(r, packs());
  const cards = GOODS_TRADED.map((good: Good) => {
    const done = tradedToday(r, good), name = good[0].toUpperCase() + good.slice(1), what = ASKS[(asks[good] ?? 'cmp') as keyof typeof ASKS];
    const ways = done ? [] : tradesIn(good).map((k) => { const o = hankOrder(r, k, packs()); return { k, problem: tradeProblem(r, ruler(), k, o.hanks.gt(o.fair) ? o.hanks : o.fair) }; });
    const words = `${name}. ${done ? 'Traded today.' : `${what} ${ways.map((w) => `${tradeTitle(w.k)}, ${priceRange(w.k)}. ${w.problem ?? ''}`).join(' ')}`}`;
    return h('div', { class: `bcard trade ${done ? 'built' : ''}` },
      h('div', { class: 'thead' }, h('span', { class: 'bicon', 'aria-hidden': 'true' }, TRADES[tradesIn(good)[0]].icon), h('b', null, name)),
      done ? h('p', { class: 'yes' }, '✓ Traded today') : h('p', { class: 'task' }, what),
      ...ways.map((w) => h('div', { class: 'way' },
        h('button', { class: 'go', type: 'button', disabled: !!w.problem, 'data-trade': w.k, on: { click: () => tradeCard(w.k) } }, tradeTitle(w.k), h('small', null, priceRange(w.k))),
        w.problem ? h('p', { class: 'no' }, w.problem) : null)),
      speaker(() => words, `Read about trading ${good}`));
  });
  const head = caravan ? '🐴 Hank’s caravan' : '🧺 Hank’s market';
  const passed = stallStep ? `🌱 ${stallStep}` : ''; stallStep = '';
  const intro = passed || (caravan
    ? 'Hank’s caravan is here for Harvest Day. Trade each good once, and work out the order to get a fair price. Build a market to trade every day.'
    : 'Trade each good once a day. Work out the order to get a fair price.');
  const face = courtPortrait('hank', 118, 'Honest Hank');
  screen('play yardscreen', hud(), notes(),
    h('div', { class: 'yard' },
      h('div', { class: 'markethead' }, face, h('div', null,
        h('h2', { class: 'ribbon' }, head, speaker(() => `${head}. ${intro} Hank isn't always right, so check him.`)),
        h('p', { class: `lead ${passed ? 'passed' : ''}`, role: passed ? 'status' : null }, intro),
        h('p', { class: 'note' }, r.plans?.cart?.gold && cartsDone(r) ? '🌟 You set up the stall right, so any deal you work out right the first time today earns two more silvers.' : '🔍 Hank isn’t always right, so check him. If he does the counting, he rounds in his own favor.')),
        wait ? h('button', { class: 'quiet cartsbtn', type: 'button', on: { click: () => { cartsSkipped = ''; show(); } } }, '🛞 Set up Hank’s stall') : null, favorRow('hank')),
      h('div', { class: 'bcards three' }, ...cards)),
    bottom(treasuryWords(r)));
}

/** One trade: the day's order for it (orders.ts). Worked out right, the price is fair; after two misses, Hank does the counting. */
function tradeCard(kind: TradeId): void {
  toastNote = null;
  const own = hankOrder(realm(), kind, packs()), ck = checkCard(`trade:${kind}`, own.skill, (at) => { const x = orderAt(realm(), kind, at, packs()); return x && TRADES[kind].verb === 'buy' && goldOf(realm()).lt(x.hanks) ? null : x; }); // never a price the realm can't pay
  const r = realm(), t = TRADES[kind], o = ck?.made ?? own, p = o.problem, pitch = o.skill === 'cmp' ? hankPitch(r, kind, p) : null;
  const buy = t.verb === 'buy', same = o.fair.eq(o.hanks);
  const hook = testHook();
  if (hook) hook.order = { skill: o.skill, fair: o.fair.toJSON(), hanks: o.hanks.toJSON() };
  let took = o.fair, stores = '', favor = '', golden = '';
  const card = withSupports({
    place: 'hank', advisor: 'hank', heading: `🧺 Day ${r.day} · ${tradeTitle(kind)}`, line: o.line,
    story: o.story, words: o.words, problem: p, claim: ck?.claim, example: exampleFor(o.skill, p), reward: Q.int(1),
    rewardLine: (_paid, outcome) => {
      const offer = took.toDecimal();
      const deal = buy ? `${t.amount} ${t.good} for ${offer} gold` : `Hank pays ${offer} gold for ${t.amount} ${t.good}`;
      const how = pitch ? (same ? `Both offers are the same: ${deal}.` : outcome === 'missed' ? `You took the ${offer} gold offer: ${deal}.` : `You take the better offer: ${deal}.`)
        : outcome === 'missed' ? `Hank did the counting, and he rounded in his own favor: ${num(o.fair)} ${buy ? '+' : '−'} ${num(HANKS_CUT)} = ${num(o.hanks)} gold. ${deal[0].toUpperCase()}${deal.slice(1)}.` : `A fair price: ${deal}.`;
      return `${how}${favor}${golden} ${stores}.`;
    },
    later: () => { view = 'market'; show(); }, laterLabel: '◀ Back to the market',
    settle: (outcome, _paid, mis, _picked, did) => {
      took = outcome === 'missed' ? o.hanks : o.fair;
      let x: Moved = { realm: realm(), moved: null };
      if (did.check) x = { realm: realm(), moved: null }; // Hank's work, checked
      else if (p.rung === rungFor(realm(), o.skill, packs())) x = recordMove(realm(), o.skill, did.outcome, mis, packs(), did.won);
      else x = { realm: tallyMove(realm(), o.skill, p.rung, did.outcome), moved: null }; // below the student's rung (money stops at copper): counted, but the ladder doesn't move
      let next = trade(x.realm, ruler(), kind, took);
      if (isOwed(next, 'hank')) { // 0.5 gold better, once (M3a)
        favor = ` 👁️ Hank’s favor: ${num(took)} ${buy ? '−' : '+'} ${num(FAVOR.hank)} = ${num(buy ? took.sub(FAVOR.hank) : took.add(FAVOR.hank))} gold.`;
        next = useOwed(earn(next, FAVOR.hank), 'hank');
      }
      const gt = goldenTrade(next, did.outcome === 'first' && !did.check, ruler());
      if (gt.line) { next = gt.realm; golden = ` 🌟 ${gt.line}`; }
      stores = storesText(x.realm, next);
      commit(next);
      const caught = !pitch?.tricky ? '' : outcome !== 'missed' ? '🔍 You checked Hank’s tip and caught his mistake.' : '🔍 Hank’s tip was wrong this time.';
      return [caught, grewNote(x, 'hank')].filter(Boolean).join(' ');
    },
    next: () => { view = 'market'; show(); },
  });
  screen('play cardscreen', hud(), card);
}

/** BB's festival [Sean 12/22]: one multiplying problem, and its answer is the price. After two misses BB guesses high, and the festival still goes on. */
function festivalCard(): void {
  toastNote = null;
  document.querySelector('.details')?.remove();
  const due = festivalAsks(askedRealm('festival'), packs());
  commit(keepAsk(realm(), 'festival', due.skill));
  const r = realm(), { skill, problem: p, gold: fair } = due, most = festivalMost(r), pies = skill === 'share', punch = !pies && !due.story, crowd = realmCitizens(r);
  let price = fair, stores = '', favor = '';
  const card = withSupports({
    place: 'festivals', advisor: 'bb', heading: `🎪 Day ${r.day} · BB’s festival`, payIcon: '🎪',
    line: pies ? 'Songs, pies and dancing in every town! Nobody’s table gets more than another’s, or I’ll never hear the end of it.' : punch ? skill === 'scale' ? 'Songs, punch and dancing in every town! I’ve got new recipes. Help me size them up.' : 'Songs, punch and dancing in every town! Help me measure it out, so nobody goes thirsty.' : 'Songs, snacks and dancing in every town! Work out what it costs, and I’ll tune up.',
    story: pies ? `A festival costs ${num(FEST_EACH)} gold a citizen: ${crowd} × ${num(FEST_EACH)} = ${num(fair)} gold, if the shares come out right.` : punch ? `A festival costs ${num(FEST_EACH)} gold a citizen: ${crowd} × ${num(FEST_EACH)} = ${num(fair)} gold, if you ${skill === 'scale' ? 'size up the recipes' : 'measure it out'} right.` : due.story,
    problem: p, ...(pies ? { words: (q: Problem) => shareWords(SHARED.festival, q) } : due.words ? { words: due.words, twin: due.twin } : placeWords('festival', skill)), example: exampleFor(skill, p), reward: Q.int(0),
    rewardLine: (_paid, outcome) => `${outcome === 'missed' ? `BB ${pies ? 'baked extra to be safe' : punch ? 'mixed extra to be safe' : 'guessed high'}: ${crowd} × ${num(FEST_HIGH)} = ${num(most)} gold.` : `The festival costs ${num(price)} gold.`}${favor} Every town’s mood is up one step until day ${realm().festival!.until}. ${stores}.`,
    later: () => { view = 'town'; show(); }, laterLabel: '◀ Back to town',
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = recordMove(realm(), skill, did.outcome, mis, packs(), did.won);
      price = outcome === 'missed' ? most : fair;
      let next = holdFestival(x.realm, price);
      if (isOwed(next, 'bb') && price.gt(FAVOR.bb)) { // 1 gold off, once (M3a)
        favor = ` 👁️ BB’s favor: ${num(price)} − ${num(FAVOR.bb)} = ${num(price.sub(FAVOR.bb))} gold.`;
        next = useOwed(earn(next, FAVOR.bb), 'bb');
      }
      stores = storesText(x.realm, next);
      commit(next);
      hornToot();
      return grewNote(x, 'bb');
    },
    next: () => { view = 'town'; songFirst('dance', { pay: 'gold' }, show); }, // BB's own band asks for the first dance
  });
  screen('play cardscreen', hud(), card);
}

function taxCard(): void {
  toastNote = null; // no welcome toast over a math card
  const due = taxAsks(askedRealm('taxes'), packs());
  commit(keepAsk(realm(), 'taxes', due.skill));
  const r = realm(), { skill, problem: p, gold: found } = due, rest = restOfTaxes(r, found), full = found.add(rest);
  let news: string[] = [], totals: string[] = [];
  const card = withSupports({
    place: 'taxes', advisor: 'hank', heading: `🌾 Day ${r.day} · Harvest Day`,
    line: 'Harvest Day! The tax collectors are back. Let’s work out what they bring in.',
    news: r.news.filter((n) => !n.startsWith('Today is Harvest Day')), story: `${due.story}${rest.gt(Q.int(0)) ? ' The rest of the realm sends its own taxes too.' : ''}`, problem: p, example: exampleFor(skill, p), reward: full,
    rewardLine: (paid, o) => (rest.gt(Q.int(0)) ? `The rest of the realm: ${num(found)} + ${num(rest)} = ${num(full)} gold in taxes. ` : '') + paidWords('the tax collectors bring in', full, paid, o).replace(/^the/, 'The'),
    later: () => { taxesLater = true; show(); },
    settle: (_outcome, paid, mis, _picked, did) => {
      const x = recordMove(realm(), skill, did.outcome, mis, packs(), did.won);
      const hv = harvest(x.realm, ruler(), paid);
      commit(hv.realm);
      news = hv.news;
      const was = realmCitizens(x.realm), now = realmCitizens(hv.realm);
      totals = [...storesText(x.realm, hv.realm).split(' · '), now > was ? `👥 ${was} + ${now - was} = ${now} citizens` : ''].filter(Boolean);
      return grewNote(x, 'hank');
    },
    next: () => harvestScreen(news, totals),
  });
  screen('play cardscreen', hud(), card);
}

/**
 * The harvest, worked out. With several towns that's 20 lines or more [Sean 12/23: "it can be locked into place and you
 * can't move forward"], so a long report starts with its totals, and its lines scroll while Continue stays put.
 */
function harvestScreen(news: string[], totals: string[]): void {
  const long = news.length > 6;
  const face = portrait(d.ruler.portrait, 210, 'big');
  const line = `What a harvest for ${d.ruler.realm}!`;
  screen('play harvest', hud(),
    h('div', { class: 'harvestrow' }, h('div', { class: 'side' }, face.el, h('div', { class: 'bubble' }, h('span', null, line),
      h('button', { class: 'speak', type: 'button', 'aria-label': 'Hear your ruler', on: { click: () => face.speak(line, {}, voiceOf(d.ruler)) } }, '🔊'))),
      h('div', { class: 'summary' },
        h('h2', { class: 'ribbon' }, '🌾 Harvest Day', speaker(() => `Harvest Day. ${long ? `In all: ${totals.map(saidShort).join('. ')}. ` : ''}${newsWords(news)}`, 'Read the harvest aloud')),
        long ? h('div', { class: 'harvesttotals' }, ...totals.map((t) => whyLine('p', t))) : null,
        h('ul', { class: `news big ${long ? 'long' : ''}`, ...(long ? { tabindex: '0', 'aria-label': 'How it adds up' } : {}) }, ...news.map(changeLine)),
        h('button', { class: 'go big', type: 'button', on: { click: () => songFirst('harvest', { pay: 'food' }, show) } }, 'Continue ▶'))));
  playMoment();
  setTimeout(() => face.speak(line, {}, voiceOf(d.ruler)), 300);
}

/** "Not now": the event waits behind its button for the day. The teacher view counts it (not for the reading question). */
function putOff(): void {
  const r = realm(), x = eventDef(r.event!.id)?.reading ? r : countPutOff(r);
  commit({ ...x, event: { ...x.event!, state: 'later' } });
  show();
}

let opened = ''; // the event whose opening picture the student has already gone past
/** An event with its own pictures opens on the first one, once (M2p) [Sean 12/22]. False when there's nothing to open. */
function opening(e: EventDef): boolean {
  const r = realm(), key = `${r.seed}:${r.day}:${e.id}`;
  if (!painted(e.id) || opened === key) return false;
  screen('play evscreen', eventOpening({ event: e, day: r.day, autoRead: r.teacher.autoRead, next: () => { opened = key; show(); }, later: () => putOff() }));
  return true;
}

/** Load the pictures of an event that's waiting, and of tomorrow's: the roll End Day will make, made early (and not kept). */
function warmPictures(): void {
  warmWorldSpell(realm()); // the pop-up book's pictures, if a world spell is on its way (M5)
  for (const v of metRivals(realm())) warmScene(RIVALS[v.id].ways.does.sky);
  const r = realm(), plan = testHook()?.eventPlan as Record<number, string> | undefined;
  if (r.event && r.event.state !== 'done') warm(r.event.id);
  warm(nextDay(r, ruler(), plan?.[r.day + 1], raidsOn()).realm.event?.id);
}

/**
 * This morning's event [Sean 12/18: events replace the morning report]. One problem about what's
 * happening (tales.ts, M2n), at the student's rung; how it goes decides the event (events.ts).
 */
function eventCard(): void {
  toastNote = null;
  const r = realm(), e = eventNow(r);
  if (!e) { commit({ ...r, event: null }); show(); return; }
  if (e.reading) { if (!opening(e)) chekhovskyCard(e); return; }
  if (opening(e)) return;
  const { skill: s, problem: p, words, twin } = eventProblem(r, packs()), asks = !!words(p)?.ask, key = cardKey(p.id, p.ask);
  if (r.event!.skill !== s) commit({ ...r, event: { ...r.event!, skill: s } });
  let line = '';
  const later = e.tone === 'bad' ? ' Put it off, and it strikes at End Day.' : '';
  // The advisor tells the story; the card says what's at stake. The morning news waits in its panel.
  const card = withSupports({
    place: 'events', advisor: e.who, heading: `${e.icon} Day ${r.day} · ${e.title}`, line: `${e.story} ${e.need}`, payIcon: e.icon,
    story: `${stakesLine(e, r)}${later}`, problem: p, words, twin, inEvent: asks, example: exampleFor(s, p), reward: Q.int(0),
    rewardLine: () => line,
    ...(painted(e.id) ? { side: eventSide(e), ending: (x: Ending) => eventEnding(e, x) } : {}),
    later: () => putOff(),
    // Choosing the operation, for the teacher view: only the first answer, before a step has named it.
    onMiss: (q, said, idea) => { const t = triedToday(realm(), key), f = words(p)?.flow; if (asks && q === p && !t?.misses && !t?.helped) commit(countFirstAnswer(realm(), (f ? pickedOther(f, said) : idea === STORY_OPERATION) ? 'operation' : 'wrong')); },
    settle: (outcome, _paid, mis, _picked, did) => {
      if (asks && did.outcome === 'first') commit(countFirstAnswer(realm(), 'right'));
      const x = recordMove(realm(), s, did.outcome, mis, packs(), did.won);
      const res = settleEvent(countEvent(x.realm, e.id, s, did.outcome, did.won), ruler(), e.id, outcome);
      line = res.line;
      commit(res.realm);
      return grewNote(x, e.who);
    },
    next: () => show(),
  });
  screen('play cardscreen', hud(), card);
}

/** Old Man Chekhovsky's visit: the one reading question (KY RL.5.1), counted apart from the math. */
function chekhovskyCard(e: EventDef): void {
  const r = realm(), item = readingFor(r.seed, r.eventLog?.read) ?? READINGS[0];
  const card = readingCard({
    advisor: e.who, heading: `${e.icon} Day ${r.day} · ${e.title}`, line: `${e.story} ${e.need}`,
    item, order: choiceOrder(item, r.seed, r.day), autoRead: realm().teacher.autoRead,
    tried: triedToday(r, `read-${item.id}`), onTry: (t) => commit(noteTried(realm(), `read-${item.id}`, t)),
    ...(painted(e.id) ? { side: eventSide(e), ending: { ready: () => pictured(e.id), show: (x: Ending) => eventEnding(e, x) } } : {}),
    later: () => putOff(),
    settle: (outcome) => {
      const counts = [...(realm().reading ?? [0, 0, 0, 0])];
      counts[{ first: 0, second: 1, helped: 2, missed: 3 }[outcome]] += 1;
      const log = realm().eventLog, eventLog = log && { ...log, read: [...(log.read ?? []), item.id] }; // his next visit brings a different story
      const res = settleEvent({ ...realm(), reading: counts, eventLog }, ruler(), e.id, outcome);
      commit(res.realm);
      return res.line;
    },
    next: () => show(),
  });
  screen('play cardscreen', hud(), card);
}
