/**
 * Verde · events (M1n) [Sean 12/18, 7:41 PM]: random happenings at the start of a day replace the
 * morning report, which made the math feel like a chore at every End Day.
 *
 * - At most one event in any seven days, and never on Harvest Day (M4f) [Sean 12/30, 6:57 PM: "events happen too often with too low
 *   level of reward given how many times players can now touch the math mechanics… spaced out more to like once per game week maximum
 *   with reward tweaked to match the reduction in frequency"]. The first one comes on day 2, where the report used to start.
 * - A prize is for each town the ruler has, shown worked out ("3 × 6 = 18 wood"), so it still matters in a big realm. What a bad event
 *   takes stayed as small as it was, and getting one right now wins something, too.
 * - Everyday events (a storm, a caravan…) can come again and again. Special ones (Sean's list, plus his
 *   meteor) are drawn along with them, but each comes only once in a realm. Until M3k they had days of
 *   their own, about one a month, so most students would have met two or three of the 17.
 * - Each event brings one problem about what's happening (tales.ts, M2n): of the skills that belong in
 *   it, the one practiced longest ago, at the student's own rung. Right on the first try (or after 💡)
 *   avoids all of a bad event's harm or wins a good one's whole prize; a second try does most of
 *   that; two misses take the full hit, or (on a gamble) lose the prize. Math never locks anyone
 *   out: a miss costs only that event's prize, and play goes on.
 * - Old Man Chekhovsky (a nod to a character Mr. Chojnacki plays in class) brings the one reading
 *   question: which sentence supports an inference (KY RL.5.1). It isn't counted as math.
 * - "Not now" leaves the event behind a button for the day. A good event then passes by; a bad
 *   one strikes at End Day as if missed.
 *
 * Pure rules, no screen code. Amounts are exact: gold to the copper, food exact, wood and stone whole.
 */
import { Q, truncTo } from '../math/rational';
import { rng } from '../math/rng';
import type { Outcome } from '../math/ladder';
import type { RulerChoice } from './data';
import { COLS, MOVE_COST, awayFrom, distance, idx, inside, packBits, seen, standable, terrainAt, unpackBits, type Hex } from './island';
import { armySize, monsterAt, treasureWords, type Monster, type Treasure } from './army';
import { shareText } from './sums';
import { endDay, extraDay, realmTroops, foodOf, goldOf, islandOf, isClaimed, sight, sites, storesText, titleNews, welcome, type DayEnd, type EventLog, type Realm } from './realm';
import { cardKey, closeTried, packsOf, triedToday, type Advisor } from './mathmove';
import { eventProblem } from './tales';
import { countEvent, countUnfaced } from './eventcount';
import { atGate, raidMorning, raidUnfaced } from './raids';
import { marchUnfaced } from './war';
import { rivalMorning } from './embassy';
import { isOpen } from './opens';
import { found } from './gear';
import { withWilds } from './wilds';
import { readingFor } from './reading';

export type Tone = 'good' | 'bad' | 'gamble';
/** What a right answer adds (on a good or gamble event, even on a second try). */
type Win = 'citizen' | 'dragonling' | 'starsteel' | 'finish' | 'work' | 'far-map' | 'spots';
/** What two misses do on a gamble, besides losing the prize. */
type Miss = 'lost' | 'chased';
/** What a bad event does that isn't goods: its size depends on how the math went. */
type Trouble = 'slow' | 'goblins';

export interface EventDef {
  id: string; icon: string; title: string; tone: Tone; special?: boolean; who: Advisor;
  story: string; // what is happening
  need: string; // the advisor's line: how the math helps
  prize?: Treasure; // for each town, won on a right answer (3/4 on a second try; a bad event's only on the first)
  harm?: Treasure; // bad events: lost on two misses (1/4 on a second try)
  win?: Win; miss?: Miss; trouble?: Trouble;
  prizeWords?: string; // the stakes, when the prize is more than goods ({prize} is the goods)
  generous?: boolean; // a miss still gets the whole prize, without the extra (Madam Bo)
  reading?: boolean; // Old Man Chekhovsky's reading question
  again?: string; // what happens when he comes back with another story
  when?: (r: Realm) => boolean;
  best: string; second?: string; missed: string; unfaced?: string; // {got}, {lost}, {town}, {n}
}

const hasTown = (r: Realm) => r.towns.length > 0;
const building$ = (r: Realm) => r.works.length > 0;

/** Everyday events, as often as they like. A prize is about twice what it was when events came two or three times as often (M4f). */
export const ORDINARY: EventDef[] = [
  { id: 'storm', icon: '⛈️', title: 'A storm rolls in', tone: 'bad', who: 'rusty', harm: { wood: 4 }, prize: { wood: 6 }, when: (r) => r.wood >= 2,
    story: 'Dark clouds are rolling over the woodpiles. Rusty wants to tie the wood down before the rain.',
    need: 'Work this out with me, and I’ll know just how to tie it down.',
    best: 'The ropes held, and every log stayed dry. The wind even shook {got} out of the forest.', second: 'Most of the wood stayed dry. The storm soaked {lost}.', missed: 'The storm soaked {lost}.', unfaced: 'The storm hit while you were busy. It soaked {lost}.' },
  { id: 'mice', icon: '🐭', title: 'Mice in the pantry', tone: 'bad', who: 'bb', harm: { food: '3' }, prize: { food: '8' }, when: (r) => hasTown(r) && !foodOf(r).lt(Q.int(2)),
    story: 'BB heard squeaking in the pantry. A family of mice found the food stores!',
    need: 'Help me work this out, and I’ll help them pack for a home of their own.',
    best: 'The mice packed their tiny suitcases and moved out. They left you {got} from their party.', second: 'The mice nibbled {lost} before they moved out.', missed: 'The mice nibbled {lost}.', unfaced: 'The mice had a feast while you were busy. They nibbled {lost}.' },
  { id: 'trickster', icon: '🦹', title: 'A toll-road trickster', tone: 'bad', who: 'rusty', harm: { gold: '1.5' }, prize: { gold: '2.5' }, when: (r) => !goldOf(r).lt(Q.int(1)),
    story: 'Sticky-Fingers Pip set up a fake toll gate on your road and is charging everyone who passes.',
    need: 'Help me work out these numbers, and we’ll prove the toll is a trick.',
    best: 'Pip’s trick fell apart, and Pip ran off with nothing. Thankful travelers gave you {got}.', second: 'Pip got away with {lost} before the trick fell apart.', missed: 'Pip collected {lost} at the fake toll gate.', unfaced: 'Pip’s fake toll gate collected {lost} today.' },
  { id: 'sniffles', icon: '🤧', title: 'The sniffles', tone: 'bad', who: 'bb', trouble: 'slow', prize: { gold: '2.5' }, when: (r) => hasTown(r) && building$(r),
    story: 'The sniffles are going around town. Sneezy citizens work slowly.',
    need: 'Help me work this out, and I’ll know how much honey-lemon tea to make.',
    best: 'Everyone drank their tea and felt better. Tonight’s work goes on as usual, and they gave you {got} to say thanks.', second: 'Most citizens feel better. Tonight they do three quarters of a day’s work.', missed: 'Sneezy citizens do half a day’s work tonight.', unfaced: 'Sneezy citizens did half a day’s work tonight.' },
  { id: 'caravan', icon: '🐫', title: 'A traveling caravan', tone: 'good', who: 'hank', prize: { wood: 8, stone: 5 },
    story: 'A caravan of camels stopped by Hank’s stall, loaded with spare building goods.',
    need: 'Help me with these numbers, and they’ll give us a fair share.',
    best: 'The caravan left you {got}.', missed: 'The caravan left you {got} and moved on.', unfaced: 'The caravan moved on.' },
  { id: 'bumper', icon: '🌻', title: 'A bumper harvest', tone: 'good', who: 'hank', prize: { food: '10' }, when: hasTown,
    story: 'The fields are bursting with extra crops this week!',
    need: 'Help me count it up, and we’ll bring it all in.',
    best: 'The baskets are full: {got} for the stores.', missed: 'Some crops spoiled before they came in. You got {got}.', unfaced: 'The extra crops spoiled in the fields.' },
  { id: 'vein', icon: '💎', title: 'A glittering vein', tone: 'good', who: 'rusty', prize: { stone: 4, gold: '2.5' },
    story: 'Rusty spotted something glittering in the rocks near the road.',
    need: 'Work out these numbers with me, and we’ll dig in the right spot.',
    best: 'You dug in the right spot: {got}.', missed: 'You dug in the wrong spot first. You found {got}.', unfaced: 'Someone else dug up the glittering rocks.' },
  { id: 'traveler', icon: '🧳', title: 'A lost traveler', tone: 'good', who: 'bb', win: 'citizen', prize: { gold: '2' }, prizeWords: 'the traveler stays, a friend stays too, and you get {prize}', when: hasTown,
    story: 'A tired traveler wandered into town, looking for a new home.',
    need: 'Help me work this out, and I’ll show them around.',
    best: 'The traveler loved the town and stayed, and so did the snail. {town} has {n} citizens now, and there was {got} for you in that huge backpack.', missed: 'The traveler left you {got} for trying, got lost again and wandered off.', unfaced: 'The traveler wandered off.' },
];

/**
 * Special events: each comes once in a realm, among the everyday ones [Sean's list, 12/18; once each, 12/24]. Bigger stakes. The ones about soldiers or mana wait until those have opened.
 */
export const SPECIAL: EventDef[] = [
  { id: 'dragon-egg', icon: '🥚', title: 'A dragon egg', tone: 'gamble', special: true, who: 'rusty', win: 'dragonling', prizeWords: 'a Dragonling hatches and joins your army', when: (r) => isOpen(r, 'troops'),
    story: 'Rusty found a warm, speckled egg in a nest of ashes. It wiggles!',
    need: 'Keep it warm while we work this out. Get it right, and it hatches safely.',
    best: 'Crack! A Dragonling hatched and joined your army. Its strength is 6.0, and it spits fireballs! It eats 1 food a day.', missed: 'The egg rolled down a hill and splashed into the river. It’s gone.', unfaced: 'The egg rolled away while you were busy.' },
  { id: 'chekhovsky', icon: '🧔', title: 'Old Man Chekhovsky', tone: 'good', special: true, who: 'bb', prize: { gold: '3' }, reading: true,
    story: 'Old Man Chekhovsky stomped into town, beard first. He has a story to tell, and a question.',
    again: 'Old Man Chekhovsky is back, beard first, and grumbling already. He has a new story, and a new question.',
    need: 'He only gives gifts to good readers. Find the sentence that proves it!',
    best: '“Hmph. Not bad,” said Old Man Chekhovsky. He left {got} on the bench and stomped off.', missed: '“Bah!” He tossed you {got} anyway and stomped off, grumbling about turnips.', unfaced: 'Old Man Chekhovsky got tired of waiting and stomped off.' },
  { id: 'madam-bo', icon: '🪄', title: 'Magical Madam Bo', tone: 'good', special: true, who: 'cornelius', prize: { gold: '3' }, win: 'finish', generous: true, prizeWords: 'every building going up is finished by morning, and she leaves {prize}',
    story: 'A swirl of sparkles filled the square, and Magical Madam Bo stepped out with a smile. She has a gift for your realm!',
    need: 'She asks for one problem worked out. Show her your best thinking!',
    best: 'Madam Bo waved her wand. Every building going up will be finished by morning, and she left {got}.', missed: 'Madam Bo smiled. “Everyone gets a gift from me.” She left {got}.', unfaced: 'Madam Bo left {got} on the doorstep and sparkled away.' },
  { id: 'labyrinth', icon: '🌀', title: 'The Labyrinth', tone: 'gamble', special: true, who: 'rusty', prize: { gold: '4', stone: 4 }, miss: 'lost',
    story: 'A hedge labyrinth sprouted overnight. Rusty says treasure waits in the middle.',
    need: 'Help me work out the path numbers, and we’ll find the middle.',
    best: 'You found the middle of the labyrinth: {got}!', missed: 'You got lost in the hedges until sundown. No treasure, and no moves left today.', unfaced: 'The labyrinth sank back into the ground.' },
  { id: 'relic', icon: '🏺', title: 'An ancient relic', tone: 'gamble', special: true, who: 'cornelius', prize: { gold: '5' },
    story: 'Diggers found an ancient vase covered in swirls and suns. Collectors pay well, if it comes out in one piece.',
    need: 'Careful! Work this out exactly, and we’ll lift it out safely.',
    best: 'The relic came out in one piece. Hank sold it to a collector for {got}.', missed: 'Crack! The relic crumbled into dust.', unfaced: 'The diggers covered the relic back up.' },
  { id: 'blocky', icon: '🟫', title: 'The Blocky World portal', tone: 'good', special: true, who: 'cornelius', prize: { wood: 12, stone: 8 },
    story: 'A square portal opened in the meadow. On the other side, the trees and hills are made of blocks. So is a sheep!',
    need: 'Work this out, and we’ll know how much to mine before it closes.',
    best: 'Your crew mined and crafted {got} before the portal closed.', missed: 'The portal closed early. Your crew grabbed {got}.', unfaced: 'The portal closed with a pop.' },
  { id: 'time-bubble', icon: '⏳', title: 'A time bubble', tone: 'good', special: true, who: 'cornelius', win: 'work', prize: { gold: '2' }, prizeWords: 'every town gets an extra day of work, and you get {prize}', when: hasTown,
    story: 'A shimmering bubble of slow time settled over your town. Inside it, a day lasts twice as long!',
    need: 'Work this out, and I’ll keep the bubble steady.',
    best: 'The bubble held. Every town got an extra day of work, and the bubble left {got} behind.', missed: 'The bubble popped before anyone could use it. It left {got} behind.', unfaced: 'The bubble popped.' },
  { id: 'mana-storm', icon: '🌌', title: 'A mana storm', tone: 'bad', special: true, who: 'cornelius', harm: { gold: '2', food: '3' }, prize: { gold: '3' }, prizeWords: 'you catch magic worth {prize}', when: (r) => isOpen(r, 'lore'),
    story: 'Wild magic is swirling over the realm. Sparks are popping out of the treasury and the pantry!',
    need: 'Work this out, and I’ll turn the storm’s magic into something useful.',
    best: 'You tamed the storm and caught {got} of its magic.', second: 'The storm scattered {lost} before you tamed it.', missed: 'The storm scattered {lost}.', unfaced: 'The mana storm scattered {lost}.' },
  { id: 'aliens', icon: '🛸', title: 'Visitors from the stars', tone: 'bad', special: true, who: 'rusty', harm: { food: '5' }, prize: { gold: '3' }, prizeWords: 'they leave a gift: {prize}',
    story: 'Silly flying saucers are hovering over the farms, beaming up crops!',
    need: 'Help me work out their message. Then we can talk to them.',
    best: 'The visitors said sorry, waved goodbye and left a gift: {got}.', second: 'The visitors beamed up {lost} before you talked them out of it.', missed: 'The visitors beamed up {lost} and zoomed away.', unfaced: 'The visitors beamed up {lost} and zoomed away.' },
  { id: 'goblin-king', icon: '👺', title: 'Rise of the Goblin King', tone: 'bad', special: true, who: 'rusty', trouble: 'goblins', when: (r) => hasTown(r) && isOpen(r, 'troops'),
    story: 'The Goblin King crowned himself in the hills and is gathering goblins near your town!',
    need: 'Help me read the scouts’ numbers, and we’ll find his camp before it grows.',
    best: 'Rusty found the camp early. Most of the goblins are fighting with their tent, so only 6 Goblins guard it. Beat them for the Goblin King’s treasure.', second: 'Rusty found the camp. Some of the goblins are fighting with their tent, so 8 Goblins guard it. Beat them for the Goblin King’s treasure.',
    missed: 'The camp grew before anyone found it: 10 Goblins guard it now.', unfaced: 'The Goblin King’s camp grew while you were busy: 10 Goblins guard it now.' },
  { id: 'typhoon', icon: '🌊', title: 'A typhoon', tone: 'bad', special: true, who: 'rusty', harm: { wood: 5, food: '4', stone: 2 }, prize: { wood: 8, stone: 4 }, when: (r) => r.wood + r.stone > 0 || foodOf(r).gt(Q.int(0)),
    story: 'A huge typhoon is spinning toward the coast!',
    need: 'Work this out with me, and we’ll know how much to move to high ground.',
    best: 'You moved everything to high ground in time, and the tide washed {got} onto the beach.', second: 'The typhoon washed away {lost}.', missed: 'The typhoon washed away {lost}.', unfaced: 'The typhoon washed away {lost}.' },
  { id: 'tomb', icon: '🗝️', title: 'The forbidden tomb', tone: 'gamble', special: true, who: 'rusty', prize: { gold: '6' }, miss: 'chased', when: (r) => !!r.hero && hasTown(r),
    story: 'Rusty found a forbidden tomb. The sign has faded, but somebody used far too many padlocks. Gold glitters through a crack.',
    need: 'Work out the lock’s numbers exactly, and it opens quietly.',
    best: 'The lock clicked open. Inside: {got}!', missed: 'The lock jammed, and grumpy mummies shuffled out! Your ruler ran home, with no moves left today.', unfaced: 'The tomb stayed sealed.' },
  { id: 'arcane', icon: '💡', title: 'Arcane inspiration', tone: 'good', special: true, who: 'cornelius', prize: { gold: '3' }, win: 'far-map', prizeWords: 'Cornelius maps a faraway land for you, and sells copies for {prize}',
    story: 'Cornelius woke up with a brilliant idea and a map of faraway lands in his head!',
    need: 'Check my numbers, and I’ll draw the map for you.',
    best: 'Cornelius drew a map of faraway lands (look for it on your map) and sold copies for {got}.', missed: 'Cornelius forgot half his idea. He found {got} in his robe pocket.', unfaced: 'Cornelius forgot his idea.' },
  { id: 'dragon-favor', icon: '🐲', title: 'A powerful dragon', tone: 'gamble', special: true, who: 'rusty', prize: { gold: '8' },
    story: 'A huge, ancient dragon landed on the hill and asked to meet the ruler.',
    need: 'Dragons respect careful thinkers. Work this out, and earn its favor.',
    best: 'The dragon nodded. “Wise ruler.” It shared {got} from its hoard.', missed: 'The dragon yawned, stretched and flew away.', unfaced: 'The dragon got bored and flew away.' },
  { id: 'sphinx', icon: '🦁', title: 'The sphinx’s riddle', tone: 'gamble', special: true, who: 'cornelius', prize: { gold: '4', wood: 8 },
    story: 'A sphinx is sitting on the road, guarding a chest. “Answer my riddle,” she says, “and the chest is yours.”',
    need: 'Her riddle is a number puzzle. Let’s solve it together.',
    best: '“Correct,” said the sphinx, and stepped aside. The chest held {got}.', missed: '“Not this time,” said the sphinx. She kept the chest and went back to her nap.', unfaced: 'The sphinx went back to her nap.' },
  { id: 'talking-cat', icon: '🐈', title: 'A talking cat', tone: 'good', special: true, who: 'bb', prize: { gold: '2' }, win: 'spots', prizeWords: 'the cat shows you where hidden sawmills and stone pits are, and leaves {prize}',
    story: 'A cat in a tiny hat sat on the town wall and said, “Hello. I know secrets.”',
    need: 'Cats only talk to clever rulers. Let’s show it our thinking!',
    best: 'The cat purred and told you where to find hidden sawmills and stone pits (look on your map). It also left {got}.', missed: 'The cat yawned and left {got} before napping in a sunbeam.', unfaced: 'The cat went to sleep in a sunbeam.' },
  { id: 'meteor', icon: '☄️', title: 'A falling star', tone: 'gamble', special: true, who: 'cornelius', win: 'starsteel', prizeWords: 'the meteor iron becomes a Starsteel Blade for your ruler', when: (r) => isOpen(r, 'troops') && armySize(realmTroops(r)) >= 5, // with fewer soldiers, a blade that hits for 5.0 makes Rusty's number say too much (M3v)
    story: 'A meteor crashed in the meadow! Cornelius says its iron can be forged into a magic blade, if the forging goes just right.',
    need: 'Get the numbers exactly right, and the blade comes out strong.',
    best: 'The forge glowed, and out came a Starsteel Blade! Your ruler can hold it, and it adds 5.0 to your army’s strength.', missed: 'The metal cracked in the forge. The meteor iron is gone.', unfaced: 'The meteor iron cooled and cracked.' },
];

/** The lost traveler and the snail who showed the way (both are in the pictures). */
const FRIENDS = 2;
export const EVENTS: EventDef[] = [...ORDINARY, ...SPECIAL];
export const eventDef = (id: string): EventDef | undefined => EVENTS.find((e) => e.id === id);

/* ---------------------------------------------------------------- when events come */

const dayRng = (r: Realm, salt: number) => rng(((r.seed ^ Math.imul(r.day, 0x9e3779b1) ^ salt) >>> 0) || 1);
/** Days from one event to the next, at least; a morning's chance after that; and the most days without one. About 5 in six game weeks (it was 13). */
export const EVENT_GAP = 7, EVENT_CHANCE = 0.4, EVENT_WAIT = 10;
/** What a prize is for each of: the ruler's towns, or 1 before the first is planted. */
const townsOf = (r: Realm) => Math.max(1, r.towns.length);
/** The whole prize: so much for each town. */
export function prizeOf(e: EventDef, r: Realm): Treasure {
  const n = townsOf(r), p = e.prize ?? {}, times = (q: string) => Q.dec(q).mul(Q.int(n)).toDecimal();
  return { ...(p.gold ? { gold: times(p.gold) } : {}), ...(p.wood ? { wood: p.wood * n } : {}), ...(p.stone ? { stone: p.stone * n } : {}), ...(p.food ? { food: times(p.food) } : {}) };
}
/** How the whole prize was worked out: "3 × 6 = 18 wood; 3 × 4 = 12 stone". Empty with one town. */
export function prizeLine(e: EventDef, r: Realm): string {
  const n = townsOf(r), all = prizeOf(e, r);
  if (n < 2 || !e.prize) return '';
  return (['gold', 'wood', 'stone', 'food'] as const).filter((g) => e.prize![g]).map((g) => `${n} × ${e.prize![g]} = ${all[g]} ${g}`).join('; ');
}
const ok = (r: Realm, e: EventDef) => !e.when || e.when(r);

/**
 * This morning's event, if one comes. `force` (the end-to-end test) names one. An event comes on day 2. After one, none for EVENT_GAP
 * days, then EVENT_CHANCE each morning, and always by EVENT_WAIT days; Harvest Day has its own math, so none comes then. Everyday events and special ones share one list (M3k) [Sean 12/24:
 * "make them normal events except they can only happen once per play through"]: a special that has come is off it for good, and the
 * event that came last sits one out. Old Man Chekhovsky is the one who comes back, with a different story each time, until he has
 * told all of them (M3m) [Sean 12/25: "Sure, that makes sense"].
 */
export function rollEvent(r: Realm, force?: string): Realm {
  const log: EventLog = r.eventLog ?? { last: r.day, special: r.day + 10, seen: [] };
  if (force === 'none') return { ...r, event: null, eventLog: log };
  if (force && eventDef(force)) return withEvent(r, force, log);
  if (r.day < 2) return { ...r, event: null, eventLog: log };
  const g = dayRng(r, 0xe7e7), since = r.day - log.last;
  const due = r.day === 2 || (r.harvest !== 'waiting' && since >= EVENT_GAP && (g.next() < EVENT_CHANCE || since >= EVENT_WAIT));
  if (!due) return { ...r, event: null, eventLog: log };
  const first = r.day === 2 ? ORDINARY.find((e) => e.id === (hasTown(r) ? 'bumper' : 'caravan'))! : null; // the first event is a good one
  const pool = [...ORDINARY, ...(hasTown(r) ? SPECIAL.filter((e) => (e.reading ? !!readingFor(r.seed, log.read) : !log.seen.includes(e.id))) : [])].filter((e) => ok(r, e) && e.id !== log.prev);
  const e = first ?? pool[Math.floor(g.next() * pool.length)];
  return withEvent(r, e.id, log);
}

/** This morning's event as it reads today: Old Man Chekhovsky says he's back when he is. */
export function eventNow(r: Realm): EventDef | undefined {
  const e = r.event ? eventDef(r.event.id) : undefined;
  return e?.again && r.eventLog?.read?.length ? { ...e, story: e.again } : e;
}

function withEvent(r: Realm, id: string, log: EventLog): Realm {
  return { ...r, event: { id, state: 'waiting' }, eventLog: { ...log, last: r.day, prev: id, seen: eventDef(id)!.special && !log.seen.includes(id) ? [...log.seen, id] : log.seen } };
}

/**
 * End the day with events: a bad event left unfaced strikes first, the day ends (realm.ts), and
 * the next morning's event is rolled. A raid nobody faced strikes at sunset, and raiders walk in the night (M2z, raids.ts);
 * the morning they reach a gate is theirs, with no other event. `force`: the end-to-end test's event for tomorrow. `raids`: off in some tests.
 */
export function nextDay(r0: Realm, ruler: RulerChoice, force?: string, raids = true): DayEnd {
  let r = closeEvent(closeTried(r0), r0); // a win-back left on offer is settled as skipped
  const early: string[] = [];
  const e = r.event && r.event.state !== 'done' ? eventDef(r.event.id) : undefined;
  if (e) { const x = settleEvent(r, ruler, e.id, 'unfaced'); r = x.realm; if (x.line) early.push(x.line); }
  if (raids) for (const strike of [raidUnfaced, marchUnfaced]) { const x = strike(r, ruler); r = x.realm; early.push(...x.news); }
  const end = endDay({ ...r, event: null }, ruler), raid = raids ? raidMorning(end.realm, ruler) : { realm: end.realm, news: [] };
  const near = rivalMorning(withWilds(raid.realm), ruler, raids), next = atGate(near.realm) && !force ? near.realm : rollEvent(near.realm, force);
  const fresh = end.news.filter((x) => x.startsWith('✨')).length; // what's new this morning comes first of all
  const news = [...end.news.slice(0, fresh), ...early, ...raid.news, ...near.news, ...end.news.slice(fresh)];
  return { realm: { ...next, news }, news };
}

/** An event still open at the day's end: missed, if its win-back was on offer, and otherwise never faced. */
function closeEvent(r: Realm, before: Realm): Realm {
  const e = before.event && before.event.state !== 'done' ? eventDef(before.event.id) : undefined;
  if (!e || e.reading) return r;
  const { skill, problem } = eventProblem(before, packsOf(before)), t = triedToday(before, cardKey(problem.id, problem.ask));
  return t && !t.done && t.misses >= 2 ? countEvent(r, e.id, skill, 'missed', 'skipped') : countUnfaced(r, e.id);
}

/* ---------------------------------------------------------------- what an event does */

/** The share of the prize and of the harm for each outcome, and whether the win's extra comes too. */
function shares(e: EventDef, o: Outcome | 'unfaced'): { prize: Q; harm: Q; win: boolean } {
  const right = o === 'first' || o === 'helped', second = o === 'second';
  if (e.tone === 'bad') return { prize: right ? Q.int(1) : Q.int(0), harm: right ? Q.int(0) : second ? Q.of(1, 4) : Q.int(1), win: false };
  if (right) return { prize: Q.int(1), harm: Q.int(0), win: true };
  if (second) return { prize: Q.of(3, 4), harm: Q.int(0), win: true };
  if (e.generous) return { prize: Q.int(1), harm: Q.int(0), win: false };
  return { prize: o === 'missed' && e.tone === 'good' ? Q.of(1, 4) : Q.int(0), harm: Q.int(0), win: false };
}

/** A share of some goods: gold kept to copper, food exact, wood and stone whole. */
export function shareOf(t: Treasure, k: Q): Treasure {
  const out: Treasure = {};
  const g = t.gold ? truncTo(Q.dec(t.gold).mul(k), 2) : null;
  if (g && g.gt(Q.int(0))) out.gold = g.toDecimal();
  const f = t.food ? Q.dec(t.food).mul(k) : null;
  if (f && f.gt(Q.int(0))) out.food = f.toDecimal();
  const w = t.wood ? Q.int(t.wood).mul(k).floor() : 0, s = t.stone ? Q.int(t.stone).mul(k).floor() : 0;
  if (w) out.wood = w;
  if (s) out.stone = s;
  return out;
}

/** How a share of some goods was worked out: "3/4 × 4 = 3 food", or "3/4 × 3 = 2.25, whole ones only: 2 wood". Empty for all of it. */
export function shareLine(t: Treasure, k: Q): string {
  if (k.eq(Q.int(1)) || k.eq(Q.int(0))) return '';
  const part = shareOf(t, k), out: string[] = [];
  if (t.gold) out.push(`${shareText(k, Q.dec(t.gold), Q.dec(part.gold ?? '0'))} gold`);
  if (t.wood) out.push(`${shareText(k, Q.int(t.wood), Q.int(part.wood ?? 0), 'whole ones only')} wood`);
  if (t.stone) out.push(`${shareText(k, Q.int(t.stone), Q.int(part.stone ?? 0), 'whole ones only')} stone`);
  if (t.food) out.push(`${shareText(k, Q.dec(t.food), Q.dec(part.food ?? '0'))} food`);
  return out.join('; ');
}

function gain(r: Realm, t: Treasure): Realm {
  return {
    ...r, gold: goldOf(r).add(Q.dec(t.gold ?? '0')).toJSON(), food: foodOf(r).add(Q.dec(t.food ?? '0')).toJSON(),
    wood: r.wood + (t.wood ?? 0), stone: r.stone + (t.stone ?? 0),
  };
}

/** Take goods, never more than the realm has. Returns what was really taken. */
function take(r: Realm, t: Treasure): { realm: Realm; took: Treasure } {
  const least = (a: Q, b: Q) => (a.lt(b) ? a : b);
  const g = least(goldOf(r), Q.dec(t.gold ?? '0')), f = least(foodOf(r), Q.dec(t.food ?? '0'));
  const w = Math.min(r.wood, t.wood ?? 0), s = Math.min(r.stone, t.stone ?? 0);
  const took: Treasure = {};
  if (g.gt(Q.int(0))) took.gold = g.toDecimal();
  if (f.gt(Q.int(0))) took.food = f.toDecimal();
  if (w) took.wood = w;
  if (s) took.stone = s;
  return { realm: { ...r, gold: goldOf(r).sub(g).toJSON(), food: foodOf(r).sub(f).toJSON(), wood: r.wood - w, stone: r.stone - s }, took };
}

const words = (t: Treasure) => treasureWords(t) || 'nothing';

/** What's at stake, in a sentence or two for the card. */
export function stakesLine(e: EventDef, r: Realm): string {
  const goods = e.prize ? `${treasureWords(e.prize)}${r.towns.length > 1 ? ` for each of your ${r.towns.length} towns` : ''}` : '', prize = e.prizeWords?.replace('{prize}', goods) ?? goods;
  if (e.tone === 'bad') {
    if (e.trouble === 'goblins') return 'Get it right, and Rusty finds the camp while it’s small. Miss twice, and it grows to 10 Goblins.';
    const cost = e.trouble === 'slow' ? 'half of tonight’s work' : treasureWords(e.harm ?? {});
    return `Get it right: nothing is lost, and ${e.prizeWords ? prize : `you get ${prize}`}. Miss twice, and you lose ${cost}.`;
  }
  if (e.generous) return `Get it right, and ${prize}. Madam Bo never leaves anyone empty-handed.`;
  if (e.tone === 'gamble') return `Get it right, even on a second try, and ${e.prizeWords ? prize : `you win ${prize}`}. Miss twice, and it’s lost.`;
  return `Get it right for the whole prize: ${prize}.`;
}

/** Send the ruler home to the nearest town, out of moves for the day (the forbidden tomb). */
function chasedHome(r: Realm): Realm {
  if (!r.hero || !hasTown(r)) return r;
  const home = [...r.towns].sort((a, b) => distance(a, r.hero!) - distance(b, r.hero!))[0];
  return { ...r, hero: { x: home.x, y: home.y }, movesLeft: 0 };
}

/**
 * Settle today's event. `o`: how the math went, or 'unfaced' when the day ended without it.
 * Returns the realm and the line that says what happened, with the exact goods.
 */
export function settleEvent(r0: Realm, ruler: RulerChoice, id: string, o: Outcome | 'unfaced'): { realm: Realm; line: string } {
  const e = eventDef(id);
  if (!e) return { realm: { ...r0, event: null }, line: '' };
  const sh = shares(e, o), right = o === 'first' || o === 'helped';
  let r: Realm = { ...r0, event: r0.event ? { ...r0.event, state: 'done' } : null };
  let got: Treasure = {}, lost: Treasure = {}, line = o === 'unfaced' ? (e.unfaced ?? `The ${e.title.toLowerCase()} passed by.`) : right ? e.best : o === 'second' ? (e.second ?? e.best) : e.missed;
  let town = r.towns[0]?.name ?? '', n = 0;
  const whole = prizeOf(e, r0);
  if (e.prize && sh.prize.gt(Q.int(0))) { got = shareOf(whole, sh.prize); r = gain(r, got); }
  if (e.harm && sh.harm.gt(Q.int(0))) { const x = take(r, shareOf(e.harm, sh.harm)); r = x.realm; lost = x.took; }
  // Trouble from a bad event, sized by how the math went.
  if (e.trouble === 'slow' && !right) r = { ...r, workShare: (o === 'second' ? Q.of(3, 4) : Q.of(1, 2)).toJSON() };
  if (e.trouble === 'goblins') r = goblinCamp(r, right ? 6 : o === 'second' ? 8 : 10);
  // A win's extra.
  if (sh.win) {
    if (e.win === 'citizen' && hasTown(r)) {
      const k = r.towns.reduce((m, t, i) => (t.citizens < r.towns[m].citizens ? i : m), 0);
      const was = r;
      r = { ...r, towns: r.towns.map((t, i) => (i === k ? { ...t, citizens: t.citizens + FRIENDS } : t)) };
      town = r.towns[k].name; n = r.towns[k].citizens;
      const up = titleNews(was, r);
      if (up.length) r = { ...r, news: [...r.news, ...up] };
    }
    if (e.win === 'dragonling') {
      const w = welcome(r, 'dragonling', 1);
      r = w.realm;
      if (w.where) r = { ...r, news: [...r.news, `🐉 Your army had no room, so the Dragonling waits in ${w.where}’s garrison.`] };
      else if (w.where === null) r = { ...r, news: [...r.news, '🐉 No army or garrison had room, so the Dragonling flew off to find a bigger home.'] };
    }
    if (e.win === 'starsteel') r = found(r, 'starsteel-blade'); // into the ruler's bag (gear.ts)
    if (e.win === 'finish') {
      if (!r0.works.length) line = 'Madam Bo waved her wand over the town and left {got}.';
      r = { ...r, works: r.works.map((w) => ({ ...w, done: Q.int(w.need).toJSON() })) };
    }
    if (e.win === 'work') {
      if (!r0.works.length && !r0.towns.some((t) => t.training)) { line = 'Nothing was being made, so your citizens rested in the bubble and found {got} under the cushions.'; }
      const extra = extraDay(r, ruler);
      r = { ...extra.realm, news: [...extra.realm.news, ...extra.news] };
    }
    if (e.win === 'far-map') r = farMap(r, ruler);
    if (e.win === 'spots') r = showSpots(r);
  }
  // Two misses on a gamble.
  if (o === 'missed' && e.miss === 'lost' && (r.seedling || r.hero)) r = { ...r, movesLeft: 0 };
  if (o === 'missed' && e.miss === 'chased') r = chasedHome(r);
  if (e.tone === 'good' && e.prize && !e.win && o === 'missed' && !treasureWords(got)) line = `The ${e.title.toLowerCase().replace(/^(a|an|the) /, '')} came and went, and you got nothing this time.`;
  line = line.replace('{got}', words(got)).replace('{lost}', words(lost)).replace('{town}', town).replace('{n}', String(n));
  // How the share was worked out, and what the stores did [Sean 12/21: no math is hidden].
  const how = [...(e.prize && treasureWords(got) ? [prizeLine(e, r0), shareLine(whole, sh.prize)] : []), e.harm ? shareLine(e.harm, sh.harm) : ''].filter(Boolean).join('; '), stores = storesText(r0, r);
  if (how) line += ` ${how}.`;
  if (stores) line += ` ${stores}.`;
  return { realm: r, line };
}

/** The Goblin King's camp: a lair 6 to 10 hexes from the first town, in plain view. */
function goblinCamp(r: Realm, count: number): Realm {
  const isl = islandOf(r), t = r.towns[0], g = dayRng(r, 0x60b1), away = awayFrom(isl, t);
  const spots: Hex[] = [];
  for (let y = t.y - 10; y <= t.y + 10; y++) for (let x = t.x - 11; x <= t.x + 11; x++) {
    const h = { x, y };
    if (!inside(h) || !Number.isFinite(MOVE_COST[terrainAt(isl, h)]) || away(h) < 6 || away(h) > 10 || !standable(isl, h)) continue;
    if (monsterAt(r.monsters, h) || r.towns.some((o) => distance(o, h) < 3) || sites(r).some((s) => distance(s, h) < 2)) continue;
    spots.push(h);
  }
  if (!spots.length) return r;
  const h = spots[Math.floor(g.next() * spots.length)];
  const id = Math.max(0, ...r.monsters.map((m) => m.id)) + 1;
  const camp: Monster = { id, kind: 'lair', unit: 'goblin', count, x: h.x, y: h.y };
  const explored = unpackBits(r.explored);
  for (const i of seen([h], 1)) explored.add(i);
  return { ...r, monsters: [...r.monsters, camp], explored: packBits(explored) };
}

/** Cornelius's map: a circle of land 16 to 22 hexes from home comes out of the fog. */
function farMap(r: Realm, ruler: RulerChoice): Realm {
  const isl = islandOf(r), home = r.towns[0] ?? r.hero ?? r.seedling ?? isl.start, g = dayRng(r, 0xa7c4), away = awayFrom(isl, home);
  const explored = unpackBits(r.explored);
  const spots: Hex[] = [];
  for (let k = 0; k < isl.tiles.length; k += 7) {
    const h = { x: k % COLS, y: Math.floor(k / COLS) }, d = away(h);
    if (d >= 16 && d <= 22 && isl.tiles[k] !== 'water' && !explored.has(k)) spots.push(h);
  }
  if (!spots.length) return r;
  const c = spots[Math.floor(g.next() * spots.length)];
  for (const i of seen([c], sight(ruler) + 4)) explored.add(i);
  return { ...r, explored: packBits(explored) };
}

/** The talking cat: the two nearest sawmills or stone pits still in the fog come out of it. */
function showSpots(r: Realm): Realm {
  const home = r.towns[0] ?? r.hero ?? r.seedling;
  if (!home) return r;
  const explored = unpackBits(r.explored), away = awayFrom(islandOf(r), home);
  const hidden = sites(r).filter((s) => !isClaimed(r, s) && !explored.has(idx(s))).sort((a, b) => away(a) - away(b)).slice(0, 2);
  for (const s of hidden) for (const i of seen([s], 2)) explored.add(i);
  return { ...r, explored: packBits(explored) };
}
