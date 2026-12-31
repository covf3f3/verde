/**
 * Verde · the neighbors (M3b): the first rival ruler, met in peace. Rules only, no screen code.
 *
 * [Sean 12/23, evening] One rival first. A Hive player meets King Otto of the Bramble, an otter: "Clever, courageous,
 * and naturally a bit suspicious." A Bramble player meets Queen Bea: "a mix of grand and dramatic with being busy. High
 * work ethic and respects hard work, but less bossy and more regal. Appreciates fancy gifts." Their towns are on the
 * map from the start, under the fog; a messenger comes if nobody has met by about day 45. Students "sign peace
 * treaties" and "send gifts to win them over". Their realms grow (M3d, growing.ts), each in its ruler's own way (`ways`).
 * War, and capturing towns, came with M3e (war.ts).
 *
 * [Sean 12/24, 6:55 AM] Two more, "two more aggressive counterparts to Queen Bea and King Otto. I like Count Antonio (a
 * Machiavellian ant aristocrat; Hive) and Emperor Peng (an emperor penguin with a superiority complex; Bramble)."
 * [10:15 AM] "Both of the new rivals should be more likely to attack the player, particularly if there are weakly
 * defended towns near them": they're `bold` (war.ts `tempted`). Every realm has all three (M3i): the first neighbor, and
 * these two farther out, each behind shut gates until a day of their own (opens.ts).
 * [12/30, 8:16 PM] "Make the rival's full title Count Antonio of Rizzland." He's the lovable villain: his plans never quite work out.
 *
 * Every gift and every treaty shares something out (KY.5.NF.3, a fraction is a division), once Lesson 18 has begun.
 * Until then they ask for math that's already open, about the same gift or the same border. A miss never locks anyone
 * out: the gift still arrives and the treaty is still signed, and the neighbor just trusts a little less.
 *
 * Claude's numbers, all in one place here. No negative numbers: a neighbor never likes a student less.
 */
import { rng } from '../math/rng';
import type { PeopleId, RulerChoice } from './data';
import { spell, type SpellId } from './spells';
import { awayFrom, canSettle, distance, hexAt, idx, packBits, seen, sitesOf, standable, unpackBits, type Hex, type Island } from './island';
import { RECRUITS, TRAINS, armySize, joined, type Army, type Monster, type UnitId } from './army';
import type { RivalRuler } from './fight';
import { OPENINGS, ageOf, isOpen, type FeatureId } from './opens';
import type { Realm, Town } from './realm'; // types only: the realm's own rules read this file (gifts, treaties and their math: embassy.ts)

export type RivalId = 'otto' | 'bea' | 'antonio' | 'peng';
/**
 * `start`: its citizens on day 1, or on the day it was planted (`since`). `guard`: its soldiers. `held`: a town of the
 * student's that they captured, kept whole so it can be won back (M3e). `scouted`, `asked`: Rusty's report on its
 * defenders, as on a monster stack (army.ts). `hexes`: the student's spells on it (M3g, across.ts). `elites`: how many of
 * the `guard` are of their people's stronger kinds (M3s); the rest are the first kind.
 */
export interface RivalTown { name: string; x: number; y: number; start: number; since?: number; guard?: number; elites?: Army; held?: Town; scouted?: Monster['scouted']; asked?: Monster['asked']; charm?: Lasting; hexes?: SpellId[] }
/** A spell of theirs that lasts (M3f): since which day, and the day of the student's last try at breaking it. */
export interface Lasting { since: number; tried?: number }
/** A neighbor's Seedling on its way to plant a town: where it is, where it's going, and which town grew it. */
export interface RivalSeed { x: number; y: number; to: Hex; from: number }
export interface Rival {
  id: RivalId;
  towns: RivalTown[];
  /** How much they trust the student, 0 to TRUST_MOST. */
  trust: number;
  /** The day they met, and how: the student found them, or a messenger came. */
  met?: number; how?: 'found' | 'letter';
  /** The meeting's screen is still to be shown. */
  hello?: true;
  /** The last gift's day, and how many so far. */
  gift?: number; gifts: number;
  /** The peace treaty in force (its last day is the one before `until`), and how many have been signed. */
  peace?: { from: number; until: number }; treaties: number;
  /** A true friend's troops have come to serve. */
  helped?: true;
  /** A Seedling out walking, and the first day another can set out (M3d). */
  seed?: RivalSeed; rest?: number;
  /** At war since this day (M3e, war.ts). A truce holds until `truce`. */
  war?: number; truce?: number;
  /** Trust it will take to mend a broken promise, before any trust can grow again; and how many have been broken. */
  grudge?: number; broken?: number;
  /** A letter came on `day`: their army sets out on `go` for that town of the student's. `next`: no letter before this day. `out`: the army is on the map. */
  warning?: { day: number; go: number; town: number; n?: number; elites?: Army; weak?: true }; next?: number; out?: true; // n: how many soldiers a bold ruler promised to send; weak: the town's small guard is why (M3i)
  /** They're asking for peace, until this day. */
  offer?: number;
  /** A letter still to be shown. */
  note?: Note;
  /** Towns the student has taken from them, and towns they've taken. */
  lost?: number; won?: number;
  /** Their spell over the whole world, and the first day each kind of spell can be cast again (M3f, across.ts). */
  sky?: Lasting; again?: Partial<Record<CharmKind, number>>;
  /** A spell they've just cast on the student, still to be shown. */
  showing?: 'sky' | 'hex';
  /** The day of the student's last Olive Branch. */
  branch?: number;
  /** The last day they helped against another rival's army (M3i, aid.ts). */
  aided?: number;
}
/** A ruler's own enchantments (M3f): over the whole world, on one of the student's towns in a war, and on one of theirs. */
export type CharmKind = 'sky' | 'hex' | 'charm';
export interface Charm { name: string; icon: string; text: string; says: string }
export type Note = 'warning' | 'calm' | 'offer' | 'won' | 'gone' | 'strong'; // strong: a bold ruler counted the town's guard and stayed home (M3i)

export const TRUST_MOST = 12, PEACE_NEEDS = 3, FRIEND_NEEDS = 9;
/** Days from one gift to the next, and how long a treaty lasts. */
export const GIFT_REST = 7, PEACE_DAYS = 28;
/** A messenger comes this many days after a ruler's gates open, if the student hasn't found them. For the first neighbor that's day 45, counted from the first town. [Sean: "by about day 45"] */
export const LETTER_WAIT = 4, LETTER_DAY = 45;
export const letterDay = (id: RivalId, gate: FeatureId = RIVALS[id].opens): number => OPENINGS[gate].day + LETTER_WAIT;
/** And at least this many days after another ruler was met: one new face at a time. */
export const MEET_GAP = 5;
/** With a treaty, the neighbor's scouts turn back this many of every raiding band (and always leave 2). */
export const WATCH = 2;
/** The fog lifts this far around their towns when maps are traded. */
export const MAP_SIGHT = 6;
/** How many of a true friend's soldiers come. */
export const SQUAD = 3;

export type GiftId = 'food' | 'wood' | 'stone' | 'fancy';
/**
 * How a ruler grows a realm (M3d) [Sean 12/23, 8:56 PM: "a trait that can be tweaked leader to leader"]. A new ruler needs
 * a row of these. Claude's numbers: run tools/game/neighbors.ts after changing one.
 */
export interface Ways {
  icon: string; name: string; // what the student reads on the visit
  first: number; // no Seedling before this day
  rest: number; // days from one Seedling to the next
  seedlingAt: number; // citizens a town needs to grow one (a student's town needs 6)
  guardsFirst: boolean; // every town has all its soldiers before a Seedling sets out
  most: number; // towns, in all
  spreads: boolean; // plants far from the first town (true), or close to it
  trains: number; // new soldiers a town gets each Harvest Day
  drills: number; // Harvest Days from one stronger soldier to the next, in each town (M3s): 1 for a ruler who builds up, 2 for one who spreads out
  guard: [number, number]; // the most soldiers a town keeps, as a share of its citizens: 1/2. A ruler's own first town keeps one for every citizen (M3e)
  walls: [number, number]; // citizens a town needs for its wall, and for its shooter towers (M3e)
  learns: { spell: SpellId; day: number }[]; // the combat spells they know, and the day (as opens.ts counts) they learn each one (M3e)
  casts: Record<CharmKind, Charm>; // their enchantments (M3f). What each does is `does` below, so its words and its rule agree
  does: { sky: 'mist' | 'nectar' | 'toll' | 'winter'; charmWord: string }; // the world spell's effect, and the sound word of their town's spell in battle
  trusts: number; // the trust a treaty takes, and what keeps their army and their spells away
  peace: number; // days a treaty lasts
  tribute?: true; // every gift starts those days over (M3i)
  sends: [number, number]; // the share of their soldiers that marches: 1/3
  rests: number; // days from one attack to the next letter
  bold?: { tempted: string; strong: string }; // drawn to towns with a weak guard, and kept home by a strong one (M3i, war.ts); what they say about each: {town} and {n} are filled in
  hexEarly?: true; // casts the hex as soon as the letter is sent, before any war
}
export interface RivalDef {
  id: RivalId; people: PeopleId; name: string; portrait: string; role: 'king' | 'queen'; of: string; icon: string; // role: the voice that reads their lines
  opens: FeatureId; // their gates stay shut until this opens
  week: number; // stirs what they need each week, so no two ask for the same things
  towns: string[]; // in the order they're planted: the first two are there on day 1
  loves: GiftId[]; // worth 2 trust; the others are worth 1
  ways: Ways;
  says: Record<'found' | 'letter' | 'wary' | 'curious' | 'friendly' | 'true' | 'loved' | 'plain' | 'wanted' | 'fair' | 'uneven' | 'exact' | 'off' | 'deal' | 'planted' | 'signed' | 'squad' | 'wants' | 'offer'
    | 'warning' | 'calm' | 'attacked' | 'betrayed' | 'beaten' | 'won' | 'held' | 'war' | 'hurt' | 'peace' | 'truce' | 'gone' | 'aid', string>; // the second row is the war's (M3e): {town} and {n} are filled in. aid: helping against another rival (M3i)
}

/** What each one says. Sean's words for them are at the top of this file. */
export const RIVALS: Record<RivalId, RivalDef> = {
  otto: {
    id: 'otto', people: 'bramble', name: 'King Otto', portrait: 'rival-otto', role: 'king', of: 'the Bramble', icon: '🦦', opens: 'rivals', week: 0x0770, towns: ['Riverholt', 'Thornwick', 'Mossbank', 'Reedwater'], loves: ['food', 'wood', 'stone'],
    ways: { icon: '🧱', name: 'Builds strong towns', first: 42, rest: 35, seedlingAt: 12, guardsFirst: true, most: 4, spreads: false, trains: 2, drills: 1, guard: [1, 1],
      walls: [0, 14], learns: [{ spell: 'thornskin', day: 0 }, { spell: 'befuddle', day: 0 }, { spell: 'roots', day: 66 }, { spell: 'unravel', day: 84 }],
      casts: {
        sky: { name: 'Creeping Mist', icon: '☁️', text: 'Thick mist rolls over every road. Your ruler and your Seedlings walk 2 fewer moves a day.', says: 'Nobody can sneak up on me in this mist! …I can’t find my boots, either.' },
        hex: { name: 'Sleepy Moss', icon: '🥱', text: 'Soft moss grows over every workbench, and everybody yawns. The town does 2 less work a day.', says: 'It’s only moss. It’s very comfortable moss.' },
        charm: { name: 'Owl Watch', icon: '🦉', text: 'Owls circle the town. When it’s attacked, they drop acorns at the start of every round: 4.0 on the strongest group.', says: 'The owls work nights. I work days. Nobody gets past us.' },
      },
      does: { sky: 'mist', charmWord: 'Hoo!' }, trusts: PEACE_NEEDS, peace: PEACE_DAYS, sends: [1, 3], rests: 28 },
    says: {
      found: 'Hold it right there! …Hm. A crown, and muddy boots. I trust muddy boots. I’m King Otto, and I’ve been watching you for three days.',
      letter: 'My scouts found your towns. I counted them myself, to be sure. I’m King Otto of the Bramble. Are you a good neighbor? I’d like proof.',
      wary: 'I’m not saying I don’t trust you. I’m saying I counted your footprints.',
      curious: 'Useful gifts, I understand. Fancy ones make me wonder what you’re after.',
      friendly: 'I told my guards to stop hiding when you visit. Most of them did.',
      true: 'I’d swim the river in a flood for you, friend. I checked. It’s deep.',
      loved: 'Useful. Sturdy. No tricks inside. I looked. Thank you.',
      plain: 'It’s very shiny. What do you want for it? …Nothing? Hm. Thank you, then.',
      wanted: 'We were running short of these! How did you know? …Never mind. Good guess.',
      fair: 'I measured every share twice. They’re all the same. I like that.',
      uneven: 'The shares came out uneven, so my clerk did them over. No harm done.',
      exact: 'I checked your number twice. It’s right. I like that.',
      off: 'The number was a little off, so my clerk did it over. No harm done.',
      deal: 'A treaty is only as good as its numbers. I’ll be checking.',
      planted: 'I checked the old walls twice before I started new ones.',
      signed: 'Signed. I read every word, even the tiny ones at the bottom.',
      squad: 'Friends look out for friends. Three of my best Squirrel Shooters want to serve with you.',
      wants: 'If anyone asks, my people could use',
      offer: 'A treaty is only fair if every share is the same. I’ll be checking.',
      warning: 'I counted your gifts. It didn’t take long. My army sets out for {town} on day {n}. Prove I can trust you, and it stays home.',
      calm: 'You sent proof. My army can unpack. They only packed snacks anyway.',
      attacked: 'I knew it! I told my clerk on the very first day.',
      betrayed: 'We had a promise. I read every word of it. Did you?',
      beaten: 'You took {town}. I wrote down the date. I write down every date.',
      won: '{town} flies my flag now. I’ve already checked the locks. Twice.',
      held: 'Hm. Your people hold a gate well. I took notes.',
      war: 'We’re at war, so I’m only talking to you through this very small window.',
      hurt: 'You broke a promise. It will take a lot of gifts before I start counting trust again.',
      peace: 'Wars are expensive. I did the math. Let’s settle this.',
      truce: 'Signed. I’ll be watching you. From farther away, though.',
      gone: 'That was my last town. I’m moving in with my cousin. He has a raft, and it’s very secure.',
      aid: 'I know a shortcut. I know every shortcut. My scouts are on their way.',
    },
  },
  bea: {
    id: 'bea', people: 'hive', name: 'Queen Bea', portrait: 'rival-bea', role: 'queen', of: 'the Hive', icon: '👑', opens: 'rivals', week: 0xbea, towns: ['Honeycrown', 'Amberfield', 'Cloverhum', 'Goldenmead', 'Nectarbrook', 'Sunpetal'], loves: ['fancy'],
    ways: { icon: '🌱', name: 'Plants new towns', first: 14, rest: 21, seedlingAt: 6, guardsFirst: false, most: 6, spreads: true, trains: 1, drills: 2, guard: [1, 2],
      walls: [10, 18], learns: [{ spell: 'rally', day: 0 }, { spell: 'lightning', day: 64 }, { spell: 'clean-sweep', day: 84 }],
      casts: {
        sky: { name: 'Royal Nectar', icon: '🌼', text: 'Every flower in the land saves its best nectar for the Queen. Your farmers each make 0.5 less food a day.', says: 'Every blossom in the land is Ours! Do ask nicely if you would like one.' },
        hex: { name: 'Sticky Honey', icon: '🍯', text: 'Honey drips on every tool and doorknob. The town does 2 less work a day.', says: 'Honey on every doorknob! It is a gift, technically.' },
        charm: { name: 'Candle Guard', icon: '🕯️', text: 'Magic candles float over the town. When it’s attacked, they shower sparks at the start of every round: 4.0 on the strongest group.', says: 'Beeswax, of course. We make Our own.' },
      },
      does: { sky: 'nectar', charmWord: 'Fizz!' }, trusts: PEACE_NEEDS, peace: PEACE_DAYS, sends: [1, 3], rests: 28 },
    says: {
      found: 'A ruler with dust on the crown! We approve. We are Queen Bea of the Hive, and We have eleven whole minutes before Our next inspection.',
      letter: 'By royal messenger! We are Queen Bea of the Hive. We hear your people work hard, and We find that splendid. Shall we be neighbors?',
      wary: 'We are frightfully busy, but a queen always makes time for good manners.',
      curious: 'We admire hard work above all things. And ribbon. We do adore a bit of ribbon.',
      friendly: 'Do sit down! We moved an entire parade to see you.',
      true: 'Our dearest neighbor! The whole Hive hums when your banner comes up the road.',
      loved: 'For Us? With gold trim? Oh, it’s magnificent! Somebody fetch a taller shelf!',
      plain: 'How sensible! Our builders will put it to work before lunch.',
      wanted: 'The very thing We needed! Your timing is positively royal.',
      fair: 'Every share exactly equal. We do respect a ruler who does the work.',
      uneven: 'Our clerks will even out the shares. They live for it, the dears.',
      exact: 'Exactly right. We do respect a ruler who does the work.',
      off: 'Our clerks will tidy up the number. They live for it, the dears.',
      deal: 'A treaty worth signing has its numbers right. Do show your work. We enjoy it.',
      planted: 'We did so want another ribbon to cut.',
      signed: 'Signed, sealed and waxed! Let the trumpets be loud, but brief.',
      squad: 'Three of Our Drone Fighters asked to serve beside you. We said yes before they finished asking.',
      wants: 'Between inspections, We could use',
      offer: 'A treaty worth signing gives every side the same share. Do show your work. We enjoy it.',
      warning: 'No gift! No treaty! Not even a ribbon! Our army sets out for {town} on day {n}. There is still time for good manners.',
      calm: 'Good manners at last! Cancel the march! Keep the trumpets, though. We like the trumpets.',
      attacked: 'An army? At Our gate? During INSPECTION?',
      betrayed: 'We signed that promise in GOLD INK! The whole Hive is humming with the shock of it.',
      beaten: '{town}, gone! We shall be sad in Our second-best gown.',
      won: '{town} is Ours now! The ribbon has been cut. It was a very long ribbon.',
      held: 'Splendid defending! We are furious, and also impressed.',
      war: 'We are at war, and FAR too busy to be cross with you properly.',
      hurt: 'A broken promise stings, and We know about stings. It will take many gifts to mend.',
      peace: 'This war has eaten Our whole calendar. Shall We settle it like rulers?',
      truce: 'Peace! Let the trumpets be loud, and this time, not brief at all.',
      gone: 'Our last town! Very well. We shall take a long holiday, and complain about it beautifully.',
      aid: 'Somebody is marching on Our friend? How rude! Send the scouts, and the loud trumpets.',
    },
  },
  antonio: {
    id: 'antonio', people: 'hive', name: 'Count Antonio', portrait: 'rival-antonio', role: 'king', of: 'Rizzland', icon: '🐜', opens: 'antonio', week: 0xa47, towns: ['Velvet Hollow', 'Silkspire', 'Duskmantle', 'Lanternrow', 'Honeymask', 'Shadowcomb'], loves: ['fancy'],
    ways: { icon: '🎭', name: 'Always has a plan', first: 14, rest: 21, seedlingAt: 6, guardsFirst: false, most: 5, spreads: true, trains: 2, drills: 2, guard: [2, 3],
      walls: [10, 18], learns: [{ spell: 'befuddle', day: 0 }, { spell: 'unravel', day: 0 }, { spell: 'lightning', day: 98 }], // Lightning Bolt from the first day took a student a little stronger from 86% wins to 61%
      casts: {
        sky: { name: 'A Small Toll', icon: '🎩', text: 'Polite ants stand on every road with a velvet bag. Your realm pays 0.5 gold a day.', says: 'It’s only a small toll. For the roads. My roads, as of this morning.' },
        hex: { name: 'Sweet Talk', icon: '🍬', text: 'Flattering letters arrive at every workbench, and everybody stops to read theirs. The town does 2 less work a day.', says: 'I told them they were charming. Is that so wrong? Not on Tuesdays.' },
        charm: { name: 'Hidden Doors', icon: '🚪', text: 'Secret doors open all over the town. When it’s attacked, pillows fly out at the start of every round: 4.0 on the strongest group.', says: 'Do mind the doors. There are more of them than you think.' },
      },
      does: { sky: 'toll', charmWord: 'Fwump!' }, trusts: 5, peace: PEACE_DAYS, sends: [1, 3], rests: 14, hexEarly: true,
      bold: {
        tempted: 'What a pretty town {town} is. Hardly anyone at the gate! I’ll stop by on day {n}, with friends.',
        strong: 'My, my. Somebody has been busy at that gate. I was never really coming, of course.',
      } },
    says: {
      found: 'Ah! You found my town, exactly as I planned. I am Count Antonio of Rizzland. No, no, keep your hat on. I’ve already counted your pockets.',
      letter: 'A letter, by moonlight! I am Count Antonio of Rizzland. I admire your towns. I admire them from quite nearby.',
      wary: 'We could be such good friends. Think of everything I know about you already.',
      curious: 'You’re clever. I like clever. It makes the game so much better.',
      friendly: 'I’ve stopped reading your letters before you get them. That’s friendship.',
      true: 'I had a wonderful plan to trick you, my friend. I threw it in the pond.',
      loved: 'Silk! Gold thread! You do know how to speak to an ant.',
      plain: 'How practical. I shall pretend it’s from someone mysterious.',
      wanted: 'The very thing I needed. Who told you? …Nobody? Then you are better at this than I thought.',
      fair: 'Equal shares, down to the crumb. I looked for a trick, and there wasn’t one. Delightful.',
      uneven: 'The shares came out uneven. I did notice, naturally. My clerk has fixed them.',
      exact: 'Exactly right. I left a trap in those numbers, and you walked around it.',
      off: 'Not quite the number. My clerk has fixed it. We shall say no more about it.',
      deal: 'Do read the small print. I would.',
      planted: 'It was there all along. You simply hadn’t noticed.',
      signed: 'Signed, in ordinary ink. I put the disappearing ink away, just for you.',
      squad: 'Three of my best Drone Fighters wish to serve you. I did not tell them to spy. I’m telling you so.',
      wants: 'My plans would go faster with some',
      offer: 'Equal shares for every side. How refreshing. Do show your work, so I can enjoy it.',
      warning: 'I waited for a gift, and none came. How sad. My army visits {town} on day {n}. Unless, of course, we become friends.',
      calm: 'For me? You shouldn’t have! I’ll tell the army it was all a rehearsal.',
      attacked: 'You attacked ME? I had that written down for next week!',
      betrayed: 'You broke a promise. That’s MY job. I am hurt, and also taking notes.',
      beaten: 'You may have {town}. I was finished with it. I was! Ask anyone.',
      won: '{town} is mine now. The keys were under the mat. They always are.',
      held: 'Bravo! A splendid defense. I’m clapping very slowly.',
      war: 'We’re at war, my dear rival. Do sit down. I saved you the wobbly chair.',
      hurt: 'You broke a promise to me. It takes a great many gifts to mend an ant’s heart.',
      peace: 'This war has stopped being fun for me. Shall we agree that I let you win?',
      truce: 'Peace, then. I shall go home and plan something else. A picnic, perhaps.',
      gone: 'My last town! Very well. I shall wear a false mustache and open a bakery.',
      aid: 'Another ruler, at your gate? Only I am allowed to trouble you. My scouts will send them the wrong way.',
    },
  },
  peng: {
    id: 'peng', people: 'bramble', name: 'Emperor Peng', portrait: 'rival-peng', role: 'king', of: 'the Bramble', icon: '🐧', opens: 'peng', week: 0x9e6, towns: ['Highfrost', 'Icicle Court', 'Snowcrown'], loves: ['food', 'fancy'],
    ways: { icon: '🏔️', name: 'Few towns, big armies', first: 49, rest: 42, seedlingAt: 14, guardsFirst: true, most: 3, spreads: false, trains: 3, drills: 1, guard: [1, 1],
      walls: [0, 12], learns: [{ spell: 'thornskin', day: 0 }, { spell: 'roots', day: 0 }, { spell: 'wallflowers', day: 0 }, { spell: 'rally', day: 105 }],
      casts: {
        sky: { name: 'The Long Winter', icon: '❄️', text: 'Snow falls on every town, and everybody wants hot soup. Each of your towns eats 1 more food a day.', says: 'It is the right temperature at last. You are welcome.' },
        hex: { name: 'Everybody Bow', icon: '🙇', text: 'A trumpet blows all day long, and everybody has to stop and bow. The town does 2 less work a day.', says: 'They will get used to the bowing. I did, and I only watch.' },
        charm: { name: 'Snowball Towers', icon: '☃️', text: 'Snowmen stand on every roof. When the town is attacked, they throw at the start of every round: 4.0 on the strongest group.', says: 'My snowmen never miss. I would not allow it.' },
      },
      does: { sky: 'winter', charmWord: 'Splat!' }, trusts: 5, peace: 14, tribute: true, sends: [1, 2], rests: 14,
      bold: {
        tempted: '{town} has almost no guard. That is an insult to MY army, which has very shiny boots. It will show them to you on day {n}.',
        strong: 'I have seen the guard at your gate. It is… acceptable. My army will march somewhere else, very well indeed.',
      } },
    says: {
      found: 'You may look at me. I am Emperor Peng, the greatest ruler of everything I can see. I have not looked at your towns yet.',
      letter: 'Rejoice! Emperor Peng has noticed you. This is the best thing that has ever happened to your realm.',
      wary: 'You may begin bowing. I will tell you when to stop.',
      curious: 'You bow quite well. For a beginner.',
      friendly: 'I have decided that you are the second-greatest ruler. There is a large gap, of course.',
      true: 'You are my friend. I have never had one before. It’s a very exclusive honor.',
      loved: 'A fitting tribute! I shall eat it, or wear it. Possibly both.',
      plain: 'How… sturdy. I shall allow it.',
      wanted: 'I needed this, and you knew. Naturally. Everyone should be thinking about me.',
      fair: 'Every share is equal. Mine should be bigger, but I respect the math.',
      uneven: 'The shares are uneven, so my clerk has evened them. I gave him a very small bow.',
      exact: 'Correct. I knew it already, but it was nice to see you find out.',
      off: 'Not the number. My clerk has corrected it, and no trumpets were blown.',
      deal: 'An emperor signs only numbers that are right. Begin.',
      planted: 'The hill was lucky to be chosen.',
      signed: 'I have signed it with my whole name. It took all morning. Bring a tribute every two weeks, and it holds.',
      squad: 'Three of my Squirrel Shooters will serve you. They cried with joy, or possibly the cold.',
      wants: 'The Imperial storerooms require',
      offer: 'Fair shares for all sides. How humble of me to agree.',
      warning: 'No tribute has arrived. Did your wagon get lost? My army sets out for {town} on day {n}, to help you remember.',
      calm: 'Tribute! At last! The army may go back to polishing its boots.',
      attacked: 'You DARE? I shall need a taller throne to look down on this.',
      betrayed: 'You broke a promise to an EMPEROR. I have written it in ice, so I will never forget. Unless it’s warm.',
      beaten: 'You have taken {town}. I meant to give it away. To someone else.',
      won: '{town} is mine. I have ordered it to be cheerful.',
      held: 'My army lost. That is impossible, so I have decided it was a parade.',
      war: 'We are at war. I am winning. Do not check.',
      hurt: 'An emperor does not get his feelings hurt. But if he did, it would take a great many tributes.',
      peace: 'I have grown bored of winning. That is the reason. There is no other reason.',
      truce: 'I grant you peace. You may thank me every morning.',
      gone: 'My last town… Then I am emperor of this one snowball. It’s a very good snowball.',
      aid: 'Someone is marching on MY friend? They did not ask permission. My scouts will turn them round.',
    },
  },
};
/** The first neighbor: someone from the other people. */
export const rivalFor = (people: PeopleId): RivalId => (people === 'hive' ? 'otto' : 'bea');
/** The two bolder rulers every realm has besides (M3i), in the order their gates open. */
export const BOLD = ['antonio', 'peng'] as const;
/** The rival whose portrait the student picked for their own ruler, if any (M3v) [Sean 12/28: "Add rival portraits as options for students to select"]. */
export const faceOf = (ruler: Pick<RulerChoice, 'portrait'>): RivalId | undefined => (Object.keys(RIVALS) as RivalId[]).find((id) => RIVALS[id].portrait === ruler.portrait);
/** A realm's three rivals, the first neighbor first. A ruler the student plays as isn't out there: the one left over takes that place, and that day. */
export function castFor(ruler: Pick<RulerChoice, 'people' | 'portrait'>): RivalId[] {
  const me = faceOf(ruler), near = rivalFor(ruler.people), first: RivalId = near === me ? (me === 'otto' ? 'bea' : 'otto') : near;
  const spare = (['otto', 'bea'] as RivalId[]).find((id) => id !== first && id !== me);
  return [first, ...BOLD.flatMap((id) => (id !== me ? [id] : spare ? [spare] : []))];
}
/** What a ruler's gates wait for. King Otto or Queen Bea standing in for a bolder ruler comes on that ruler's day. */
export const gateOf = (r: Realm, id: RivalId): FeatureId => (RIVALS[id].opens !== 'rivals' || r.rivals?.[0]?.id === id ? RIVALS[id].opens : BOLD.find((b) => !r.rivals?.some((v) => v.id === b)) ?? 'rivals');

/* ---------------------------------------------------------------- their towns */

/** The most citizens a neighbor's town holds, and how many leave with a Seedling. */
export const TOWN_MOST = 22, SEED_CITIZENS = 2;
/** A town's citizens on a day: about one more every 8 days, like the student's. */
export const citizensOf = (t: RivalTown, day: number): number => Math.min(TOWN_MOST, t.start + Math.floor((day - (t.since ?? 0)) / 8));
/** The most soldiers a town of this many citizens keeps, by its ruler's ways. `home`: the ruler's first town. */
export const guardMost = (id: RivalId, citizens: number, home = false): number => (home ? citizens : Math.floor((citizens * RIVALS[id].ways.guard[0]) / RIVALS[id].ways.guard[1]));
/** Its soldiers today. A town that has never trained any on the record (day 1, or a save from before M3d) has what it would have by now. */
export const guardNow = (id: RivalId, t: RivalTown, day: number): number => t.guard ?? Math.min(guardMost(id, citizensOf(t, day)), 2 + RIVALS[id].ways.trains * Math.floor(day / 7));

/**
 * The kinds of soldier a rival's town can train (M3s) [Sean 12/27: "rivals should have access to the same units"]. By the
 * student's rules: a stronger kind needs a town as big as the Town Hall level behind it (halls.ts), and a day by which a
 * student who trains an army has one too (measured, tools/game/halls.ts: about day 39, 75 and 106), so rivals never lead.
 */
export const TRAINS_FROM: { citizens: number; day: number }[] = [{ citizens: 0, day: 0 }, { citizens: 8, day: 49 }, { citizens: 11, day: 84 }, { citizens: 15, day: 112 }];
/** Their people's kinds, first to fourth, that this town trains on a day. */
export const kindsAt = (id: RivalId, citizens: number, day: number): UnitId[] => TRAINS[RIVALS[id].people].filter((_, k) => citizens >= TRAINS_FROM[k].citizens && day >= TRAINS_FROM[k].day);
/** Who guards this town today, by kind. */
export function troopsAt(id: RivalId, t: RivalTown, day: number): Army {
  const all = guardNow(id, t, day), elites = t.elites ?? {}, first = all - armySize(elites);
  return { ...(first > 0 ? { [TRAINS[RIVALS[id].people][0]]: first } : {}), ...elites };
}
/** All of a ruler's soldiers at home, by kind. */
export const troopsHome = (r: Realm, id: RivalId): Army => rival(r, id).towns.reduce((a, t) => joined(a, troopsAt(id, t, r.day)), {} as Army);
/** The stronger soldier a town trains this Harvest Day: the strongest kind with a bed free (the student's towns have as many), or null. One at a time, like the student's recruits. */
export const nextElite = (id: RivalId, t: RivalTown, day: number): UnitId | null => [...kindsAt(id, citizensOf(t, day), day)].slice(1).reverse().find((u) => (t.elites?.[u] ?? 0) < RECRUITS[(TRAINS[RIVALS[id].people].indexOf(u) + 1) as 2 | 3 | 4].most) ?? null;

/** Every neighbor's town on the map, with its citizens today: it grows, like the student's. */
export function rivalTowns(r: Realm): (RivalTown & { rival: RivalId; people: PeopleId; citizens: number })[] {
  return (r.rivals ?? []).flatMap((v) => v.towns.map((t) => ({ ...t, rival: v.id, people: t.held?.people ?? RIVALS[v.id].people, citizens: citizensOf(t, r.day) }))); // a captured town keeps its own people (M3e)
}
/** Neighbors' Seedlings on the map (M3d). */
export const rivalSeeds = (r: Realm): (RivalSeed & { rival: RivalId })[] => (r.rivals ?? []).flatMap((v) => (v.seed ? [{ ...v.seed, rival: v.id }] : []));
export const rivalSeedAt = (r: Realm, h: Hex): (RivalSeed & { rival: RivalId }) | undefined => rivalSeeds(r).find((s) => s.x === h.x && s.y === h.y);
export const rivalTownAt = (r: Realm, h: Hex): (RivalTown & { rival: RivalId }) | undefined => {
  for (const v of r.rivals ?? []) for (const t of v.towns) if (t.x === h.x && t.y === h.y) return { ...t, rival: v.id };
  return undefined;
};

/** Where the neighbor lives: a few days' walk from the start, clear of the student's towns, the resource spots and the monsters. The same seed gives the same towns. */
export function placeRival(isl: Island, id: RivalId, avoid: Hex[], monsters: Monster[]): Rival {
  const key = `${isl.world ?? 2}:${isl.seed}:${id}`;
  if (avoid.length) return settle(isl, id, avoid, monsters);
  if (!homes.has(key)) homes.set(key, settle(isl, id, avoid, monsters));
  return structuredClone(homes.get(key)!);
}
const homes = new Map<string, Rival>(); // a new realm's neighbor, worked out once for each map
/** Every rival of a realm: the first neighbor, then the two bolder ones, farther from the start and well clear of the others. `have`: the ones an older realm has already; the first one always stays first. `known`: hexes its student has seen, so nobody's towns pop up on them if there's anywhere else. */
export function placeRivals(isl: Island, cast: RivalId[], avoid: Hex[], monsters: Monster[], have: Rival[] = [], known?: Set<number>): Rival[] {
  const key = `${isl.world ?? 2}:${isl.seed}:${cast.join()}`, fresh = !avoid.length && !have.length;
  if (fresh && all.has(key)) return structuredClone(all.get(key)!);
  const out = have.length ? [...have] : [placeRival(isl, cast[0], avoid, monsters)];
  for (const id of cast.slice(1)) if (!out.some((v) => v.id === id)) out.push(settle(isl, id, avoid, monsters, out.flatMap((v) => v.towns), known));
  if (fresh) all.set(key, structuredClone(out));
  return out;
}
const all = new Map<string, Rival[]>();
/** Every hex a ruler could settle, clear of the resource spots and the monsters. Worked out once for all three. */
let land: { isl: Island; monsters: Monster[]; good: Hex[] } | null = null;
function landFor(isl: Island, monsters: Monster[]): Hex[] {
  if (land?.isl === isl && land.monsters === monsters) return land.good;
  const spots = sitesOf(isl), out = monsters.filter((m) => !m.done), good: Hex[] = [];
  for (let i = 0; i < isl.tiles.length; i++) { const h = hexAt(i); if (canSettle(isl, h) && standable(isl, h) && !spots.some((s) => distance(s, h) < 2) && !out.some((m) => distance(m, h) < 3)) good.push(h); }
  land = { isl, monsters, good };
  return good;
}
function settle(isl: Island, id: RivalId, avoid: Hex[], monsters: Monster[], others: Hex[] = [], known?: Set<number>): Rival {
  const def = RIVALS[id], g = rng((isl.seed ^ (others.length ? def.week : 0x0770)) >>> 0 || 1), good = [...landFor(isl, monsters)];
  for (let k = good.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [good[k], good[j]] = [good[j], good[k]]; }
  const clear = (h: Hex, n: number) => avoid.every((t) => distance(t, h) >= n), from = awayFrom(isl, isl.start);
  const apart = (h: Hex, n: number) => others.every((t) => distance(t, h) >= n), far = others.length > 0, dark = (h: Hex) => !known?.has(idx(h));
  const off = (h: Hex, n: number) => distance(h, isl.start) >= n; // by road, and as the crow flies: a town right behind the first mountains is no journey (M5d; on the older maps the two are the same)
  const first = far ? good.find((h) => from(h) >= 26 && from(h) <= 36 && off(h, 24) && clear(h, 14) && apart(h, 26) && dark(h)) ?? good.find((h) => from(h) >= 24 && from(h) <= 60 && off(h, 24) && clear(h, 12) && apart(h, 18) && dark(h)) ?? good.find((h) => from(h) >= 24 && from(h) <= 46 && clear(h, 12) && apart(h, 18)) ?? good.find((h) => off(h, 20) && clear(h, 9) && apart(h, 9)) ?? good[0]
    : good.find((h) => from(h) >= 20 && from(h) <= 27 && off(h, 18) && clear(h, 14)) ?? good.find((h) => from(h) >= 18 && from(h) <= 40 && off(h, 18) && clear(h, 10)) ?? good.find((h) => from(h) <= 60 && off(h, 16) && clear(h, 10)) ?? good.find((h) => clear(h, 9)) ?? good[0];
  const by = awayFrom(isl, first), second = good.find((h) => distance(h, first) >= 9 && by(h) <= 13 && from(h) >= 19 && off(h, 17) && clear(h, 12) && apart(h, 14) && dark(h)) ?? good.find((h) => distance(h, first) >= 9 && by(h) <= 24 && off(h, 15) && clear(h, 9) && apart(h, 9));
  return { id, trust: 0, gifts: 0, treaties: 0, towns: [first, ...(second ? [second] : [])].map((h, k) => ({ name: def.towns[k], x: h.x, y: h.y, start: k ? 4 : 7 })) };
}

/* ---------------------------------------------------------------- meeting */

const has = (ruler: RulerChoice, t: string) => (ruler.talents as string[]).includes(t);
export const change = (r: Realm, id: RivalId, v: Partial<Rival>): Realm => ({ ...r, rivals: r.rivals!.map((x) => (x.id === id ? { ...x, ...v } : x)) });
export const rival = (r: Realm, id: RivalId): Rival => r.rivals!.find((v) => v.id === id)!;
export const metRivals = (r: Realm): Rival[] => (r.rivals ?? []).filter((v) => v.met !== undefined);
/** The one whose meeting is still to be shown. */
export const helloFrom = (r: Realm): Rival | undefined => (r.rivals ?? []).find((v) => v.hello);
export const saidHello = (r: Realm, id: RivalId): Realm => ({ ...r, rivals: r.rivals!.map((x) => { if (x.id !== id) return x; const { hello: _h, ...rest } = x; return rest; }) });

/** The fog lifts around some places. */
export const lift = (r: Realm, hs: Hex[], n: number): Realm => { const s = unpackBits(r.explored); for (const i of seen(hs, n)) s.add(i); return { ...r, explored: packBits(s) }; };

/** Peacemaker's head start, and one more for a ruler who went and found them. */
export const PEACEMAKER = 3;
export function meet(r: Realm, ruler: RulerChoice, v: Rival, how: 'found' | 'letter'): Realm {
  const start = Math.min(TRUST_MOST, v.trust + (how === 'found' ? 1 : 0) + (has(ruler, 'peacemaker') ? PEACEMAKER : 0));
  return lift(change(r, v.id, { met: r.day, how, hello: true, trust: start }), [v.towns[0]], 2);
}

/** A neighbor whose town the student has seen comes out to say hello, once that ruler's gates have opened (opens.ts). */
export function meetIfSeen(r: Realm, ruler: RulerChoice): Realm {
  if (!r.towns.length || !isOpen(r, 'rivals')) return r;
  const known = unpackBits(r.explored);
  const v = (r.rivals ?? []).find((x) => x.met === undefined && isOpen(r, gateOf(r, x.id)) && x.towns.some((t) => known.has(idx(t))));
  return v ? meet(r, ruler, v, 'found') : r;
}

/* ---------------------------------------------------------------- trust */

export type Level = 'wary' | 'curious' | 'friendly' | 'true';
export interface LevelDef { id: Level; min: number; name: string; icon: string }
/** The trust each level takes. A treaty comes with Curious, and the exact count of their soldiers and their help come with Friendly; the bolder rulers take longer to win over (M3i). */
export const friendlyAt = (id: RivalId): number => Math.max(6, RIVALS[id].ways.trusts + 2);
export const levelsFor = (id: RivalId): LevelDef[] => [
  { id: 'wary', min: 0, name: 'Wary', icon: '🤨' }, { id: 'curious', min: RIVALS[id].ways.trusts, name: 'Curious', icon: '🙂' }, { id: 'friendly', min: friendlyAt(id), name: 'Friendly', icon: '😊' }, { id: 'true', min: FRIEND_NEEDS, name: 'A true friend', icon: '💛' }];
export const levelOf = (v: Rival): LevelDef => levelsFor(v.id).filter((l) => v.trust >= l.min).at(-1)!;

/* ---------------------------------------------------------------- the peace treaty */

export const atPeace = (r: Realm, v: Rival): boolean => !!v.peace && r.day < v.peace.until;
/** A truce after a war: nobody attacks, but it's no treaty (M3e). */
export const inTruce = (r: Realm, v: Rival): boolean => v.truce !== undefined && r.day < v.truce;
/** A raiding band, with the ones the scouts of every neighbor at peace turned back taken away: 2 for each treaty, and 2 raiders always come. */
export function watchBorder(r: Realm, count: number): { count: number; line: string | null } {
  let left = count;
  const by = metRivals(r).filter((x) => atPeace(r, x)).map((x) => { const back = Math.min(WATCH, Math.max(0, left - 2)); left -= back; return { d: RIVALS[x.id], back }; }).filter((x) => x.back);
  if (!by.length) return { count, line: null };
  const all = by.map((x) => x.d.name), who = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0];
  return { count: left, line: `${by[0].d.icon} ${who}’s scouts turned ${count - left} of them back: ${[count, ...by.map((x) => x.back)].join(' − ')} = ${left}.` };
}

/* ---------------------------------------------------------------- their magic in battle (M3e) */

/** A neighbor's Casting: this much for each of their towns, what a third of a student's town's Power gives, and never more than this in all. */
export const CASTING_EACH = 6, CASTING_MOST = 18;
export const castingOf = (r: Realm, id: RivalId): number => Math.min(CASTING_MOST, CASTING_EACH * rival(r, id).towns.length);
/** Where it comes from: "3 towns × 4 = 12", or "5 towns × 4 = 20, and 12 is the most". */
export const castingWords = (r: Realm, id: RivalId): string => { const n = rival(r, id).towns.length, all = n * CASTING_EACH; return `${n} ${n === 1 ? 'town' : 'towns'} × ${CASTING_EACH} = ${all}${all > CASTING_MOST ? `, and ${CASTING_MOST} is the most` : ''}`; };
/** The combat spells they know by today. They learn more as the months go by. */
export const spellsOf = (r: Realm, id: RivalId): SpellId[] => RIVALS[id].ways.learns.filter((x) => ageOf(r) >= x.day).map((x) => x.spell);
/** The ruler, when they come to a fight in person: with their army on the march, or at home in their first town. */
export const rivalRuler = (r: Realm, id: RivalId): RivalRuler => ({ name: RIVALS[id].name, icon: RIVALS[id].icon, magic: { known: spellsOf(r, id), casting: castingOf(r, id), mana: castingOf(r, id) } });

/* ---------------------------------------------------------------- their magic across the realms (M3f) */

/** A ruler's spell over the whole world, working today. */
export const skyOver = (r: Realm, what: RivalDef['ways']['does']['sky']): Rival | undefined => (r.rivals ?? []).find((v) => v.sky && RIVALS[v.id].ways.does.sky === what);
/** What their spells take away, exactly: moves a day, food from each farmer, a town's work, and what a town's own spell hits for. */
export const MIST = 2, NECTAR = '0.5', TOLL = '0.5', WINTER = 1, HEX_WORK = 2, CHARM_HIT = '4.0'; // toll: gold a day from the realm; winter: food a day from each town (M3i)
/** A hex of the student's is at work on this town of theirs (M3g): it's there, and the student's magic is awake. */
export const hexOn = (r: Realm, t: Pick<RivalTown, 'hexes'>, id: SpellId): boolean => !r.magic?.asleep && !!t.hexes?.includes(id);
/** Peace, or enough trust, and their spells over the student end (across.ts casts them). */
export function letGo(r: Realm, id: RivalId): { realm: Realm; lines: string[] } {
  const v = rival(r, id), c = RIVALS[id].ways.casts, on = r.towns.filter((t) => t.hex?.by === id), lines: string[] = [];
  if (!v.sky && !on.length) return { realm: r, lines };
  if (v.sky) lines.push(`${c.sky.icon} ${RIVALS[id].name}’s ${c.sky.name} is gone.`);
  for (const t of on) lines.push(`${c.hex.icon} ${RIVALS[id].name}’s ${c.hex.name} is gone from ${t.name}.`);
  const { sky: _s, ...rest } = v;
  return { realm: { ...r, towns: r.towns.map((t) => { if (t.hex?.by !== id) return t; const { hex: _h, ...x } = t; return x; }), rivals: r.rivals!.map((x) => (x.id === id ? rest : x)) }, lines };
}

/* ---------------------------------------------------------------- saves */

/** Whether a save's stronger soldiers are this ruler's own people, and no more of them than there are soldiers. */
export const elitesOk = (id: RivalId, e: unknown, count: number | undefined): boolean => e === undefined || (!!e && typeof e === 'object' && !Array.isArray(e) && Object.entries(e).every(([u, n]) => (TRAINS[RIVALS[id].people] as readonly string[]).indexOf(u) > 0 && Number.isInteger(n) && n > 0) && armySize(e as Army) <= (count ?? 0));
/** What's wrong with a save's neighbors, or null. */
export function rivalsProblem(v: unknown): string | null {
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, opt = (n: unknown) => n === undefined || whole(n);
  const lasts = (s: Lasting | undefined) => s === undefined || (!!s && whole(s.since) && opt(s.tried));
  const ok = (x: Rival) => !!x && x.id in RIVALS && whole(x.trust) && x.trust <= TRUST_MOST && whole(x.gifts) && whole(x.treaties) && opt(x.met) && opt(x.gift)
    && (x.how === undefined || x.how === 'found' || x.how === 'letter') && (x.hello === undefined || x.hello === true) && (x.helped === undefined || x.helped === true)
    && (x.peace === undefined || (!!x.peace && whole(x.peace.from) && whole(x.peace.until)))
    && opt(x.rest) && (x.seed === undefined || (!!x.seed && whole(x.seed.x) && whole(x.seed.y) && whole(x.seed.from) && !!x.seed.to && whole(x.seed.to.x) && whole(x.seed.to.y)))
    && [x.war, x.truce, x.grudge, x.broken, x.next, x.offer, x.lost, x.won, x.branch, x.aided].every(opt) && lasts(x.sky) && (x.showing === undefined || x.showing === 'sky' || x.showing === 'hex') && (x.again === undefined || (!!x.again && Object.values(x.again).every(whole))) && (x.out === undefined || x.out === true) && (x.note === undefined || ['warning', 'calm', 'offer', 'won', 'gone', 'strong'].includes(x.note))
    && (x.warning === undefined || (!!x.warning && whole(x.warning.day) && whole(x.warning.go) && whole(x.warning.town) && opt(x.warning.n) && elitesOk(x.id, x.warning.elites, x.warning.n) && (x.warning.weak === undefined || x.warning.weak === true)))
    // `start` can be below 0 once a Seedling has left an old town: it's an anchor for the count, never shown
    && Array.isArray(x.towns) && x.towns.length <= 24 // none, once the student has taken them all; the towns they've captured are checked with the student's (realm.ts)
    && x.towns.every((t) => t && typeof t.name === 'string' && t.name.length <= 40 && whole(t.x) && whole(t.y) && Number.isInteger(t.start) && opt(t.since) && opt(t.guard) && elitesOk(x.id, t.elites, t.guard) && lasts(t.charm) && (t.hexes === undefined || (Array.isArray(t.hexes) && t.hexes.every((h) => spell(h)?.kind === 'hex'))));
  return Array.isArray(v) && v.length <= 4 && v.every(ok) ? null : 'rivals';
}

