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
 * Every gift and every treaty shares something out (KY.5.NF.3, a fraction is a division), once Lesson 18 has begun.
 * Until then they ask for math that's already open, about the same gift or the same border. A miss never locks anyone
 * out: the gift still arrives and the treaty is still signed, and the neighbor just trusts a little less.
 *
 * Claude's numbers, all in one place here. No negative numbers: a neighbor never likes a student less.
 */
import { rng } from '../math/rng';
import type { PeopleId, RulerChoice } from './data';
import { spell, type SpellId } from './spells';
import { canSettle, distance, hexAt, idx, packBits, seen, sitesOf, unpackBits, type Hex, type Island } from './island';
import type { Monster } from './army';
import type { RivalRuler } from './fight';
import { ageOf, isOpen } from './opens';
import type { Realm, Town } from './realm'; // types only: the realm's own rules read this file (gifts, treaties and their math: embassy.ts)

export type RivalId = 'otto' | 'bea';
/**
 * `start`: its citizens on day 1, or on the day it was planted (`since`). `guard`: its soldiers. `held`: a town of the
 * student's that they captured, kept whole so it can be won back (M3e). `scouted`, `asked`: Rusty's report on its
 * defenders, as on a monster stack (army.ts). `hexes`: the student's spells on it (M3g, across.ts).
 */
export interface RivalTown { name: string; x: number; y: number; start: number; since?: number; guard?: number; held?: Town; scouted?: Monster['scouted']; asked?: Monster['asked']; charm?: Lasting; hexes?: SpellId[] }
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
  warning?: { day: number; go: number; town: number }; next?: number; out?: true;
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
}
/** A ruler's own enchantments (M3f): over the whole world, on one of the student's towns in a war, and on one of theirs. */
export type CharmKind = 'sky' | 'hex' | 'charm';
export interface Charm { name: string; icon: string; text: string; says: string }
export type Note = 'warning' | 'calm' | 'offer' | 'won' | 'gone';

export const TRUST_MOST = 12, PEACE_NEEDS = 3, FRIEND_NEEDS = 9;
/** Days from one gift to the next, and how long a treaty lasts. */
export const GIFT_REST = 7, PEACE_DAYS = 28;
/** A messenger comes on this day (counted from the first town), if nobody has found anybody. [Sean: "by about day 45"] */
export const LETTER_DAY = 45;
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
  guard: [number, number]; // the most soldiers a town keeps, as a share of its citizens: 1/2. A ruler's own first town keeps one for every citizen (M3e)
  walls: [number, number]; // citizens a town needs for its wall, and for its shooter towers (M3e)
  learns: { spell: SpellId; day: number }[]; // the combat spells they know, and the day (as opens.ts counts) they learn each one (M3e)
  casts: Record<CharmKind, Charm>; // their enchantments (M3f). What each does is `does` below, so its words and its rule agree
  does: { sky: 'mist' | 'nectar'; charmWord: string }; // the world spell's effect, and the sound word of their town's spell in battle
}
export interface RivalDef {
  id: RivalId; people: PeopleId; name: string; portrait: string; role: 'king' | 'queen'; of: string; icon: string;
  towns: string[]; // in the order they're planted: the first two are there on day 1
  loves: GiftId[]; // worth 2 trust; the others are worth 1
  ways: Ways;
  says: Record<'found' | 'letter' | 'wary' | 'curious' | 'friendly' | 'true' | 'loved' | 'plain' | 'wanted' | 'fair' | 'uneven' | 'exact' | 'off' | 'deal' | 'planted' | 'signed' | 'squad' | 'wants' | 'offer'
    | 'warning' | 'calm' | 'attacked' | 'betrayed' | 'beaten' | 'won' | 'held' | 'war' | 'hurt' | 'peace' | 'truce' | 'gone', string>; // the second row is the war's (M3e): {town} and {n} are filled in
}

/** What each one says. Sean's words for them are at the top of this file. */
export const RIVALS: Record<RivalId, RivalDef> = {
  otto: {
    id: 'otto', people: 'bramble', name: 'King Otto', portrait: 'rival-otto', role: 'king', of: 'the Bramble', icon: '🦦', towns: ['Riverholt', 'Thornwick', 'Mossbank', 'Reedwater'], loves: ['food', 'wood', 'stone'],
    ways: { icon: '🧱', name: 'Builds strong towns', first: 42, rest: 35, seedlingAt: 12, guardsFirst: true, most: 4, spreads: false, trains: 2, guard: [1, 1],
      walls: [0, 14], learns: [{ spell: 'thornskin', day: 0 }, { spell: 'befuddle', day: 0 }, { spell: 'roots', day: 66 }, { spell: 'unravel', day: 84 }],
      casts: {
        sky: { name: 'Creeping Mist', icon: '☁️', text: 'Thick mist rolls over every road. Your ruler and your Seedlings walk 2 fewer moves a day.', says: 'Nobody can sneak up on me in this mist! …I can’t find my boots, either.' },
        hex: { name: 'Sleepy Moss', icon: '🥱', text: 'Soft moss grows over every workbench, and everybody yawns. The town does 2 less work a day.', says: 'It’s only moss. It’s very comfortable moss.' },
        charm: { name: 'Owl Watch', icon: '🦉', text: 'Owls circle the town. When it’s attacked, they drop acorns at the start of every round: 4.0 on the strongest group.', says: 'The owls work nights. I work days. Nobody gets past us.' },
      },
      does: { sky: 'mist', charmWord: 'Hoo!' } },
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
    },
  },
  bea: {
    id: 'bea', people: 'hive', name: 'Queen Bea', portrait: 'rival-bea', role: 'queen', of: 'the Hive', icon: '👑', towns: ['Honeycrown', 'Amberfield', 'Cloverhum', 'Goldenmead', 'Nectarbrook', 'Sunpetal'], loves: ['fancy'],
    ways: { icon: '🌱', name: 'Plants new towns', first: 14, rest: 21, seedlingAt: 6, guardsFirst: false, most: 6, spreads: true, trains: 1, guard: [1, 2],
      walls: [10, 18], learns: [{ spell: 'rally', day: 0 }, { spell: 'lightning', day: 64 }, { spell: 'clean-sweep', day: 84 }],
      casts: {
        sky: { name: 'Royal Nectar', icon: '🌼', text: 'Every flower in the land saves its best nectar for the Queen. Your farmers each make 0.5 less food a day.', says: 'Every blossom in the land is Ours! Do ask nicely if you would like one.' },
        hex: { name: 'Sticky Honey', icon: '🍯', text: 'Honey drips on every tool and doorknob. The town does 2 less work a day.', says: 'Honey on every doorknob! It is a gift, technically.' },
        charm: { name: 'Candle Guard', icon: '🕯️', text: 'Magic candles float over the town. When it’s attacked, they shower sparks at the start of every round: 4.0 on the strongest group.', says: 'Beeswax, of course. We make Our own.' },
      },
      does: { sky: 'nectar', charmWord: 'Fizz!' } },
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
    },
  },
};
export const rivalFor = (people: PeopleId): RivalId => (people === 'hive' ? 'otto' : 'bea');

/* ---------------------------------------------------------------- their towns */

/** The most citizens a neighbor's town holds, and how many leave with a Seedling. */
export const TOWN_MOST = 22, SEED_CITIZENS = 2;
/** A town's citizens on a day: about one more every 8 days, like the student's. */
export const citizensOf = (t: RivalTown, day: number): number => Math.min(TOWN_MOST, t.start + Math.floor((day - (t.since ?? 0)) / 8));
/** The most soldiers a town of this many citizens keeps, by its ruler's ways. `home`: the ruler's first town. */
export const guardMost = (id: RivalId, citizens: number, home = false): number => (home ? citizens : Math.floor((citizens * RIVALS[id].ways.guard[0]) / RIVALS[id].ways.guard[1]));
/** Its soldiers today. A town that has never trained any on the record (day 1, or a save from before M3d) has what it would have by now. */
export const guardNow = (id: RivalId, t: RivalTown, day: number): number => t.guard ?? Math.min(guardMost(id, citizensOf(t, day)), 2 + RIVALS[id].ways.trains * Math.floor(day / 7));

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
export function placeRival(isl: Island, people: PeopleId, avoid: Hex[], monsters: Monster[]): Rival {
  const key = `${isl.seed}:${people}`;
  if (avoid.length) return settle(isl, people, avoid, monsters);
  if (!homes.has(key)) homes.set(key, settle(isl, people, avoid, monsters));
  return structuredClone(homes.get(key)!);
}
const homes = new Map<string, Rival>(); // a new realm's neighbor, worked out once for each map
function settle(isl: Island, people: PeopleId, avoid: Hex[], monsters: Monster[]): Rival {
  const id = rivalFor(people), def = RIVALS[id], g = rng((isl.seed ^ 0x0770) >>> 0 || 1), spots = sitesOf(isl);
  const good: Hex[] = [];
  for (let i = 0; i < isl.tiles.length; i++) { const h = hexAt(i); if (canSettle(isl, h) && !spots.some((s) => distance(s, h) < 2) && !monsters.some((m) => !m.done && distance(m, h) < 3)) good.push(h); }
  for (let k = good.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [good[k], good[j]] = [good[j], good[k]]; }
  const clear = (h: Hex, n: number) => avoid.every((t) => distance(t, h) >= n), from = (h: Hex) => distance(h, isl.start);
  const first = good.find((h) => from(h) >= 20 && from(h) <= 27 && clear(h, 14)) ?? good.find((h) => from(h) >= 18 && from(h) <= 40 && clear(h, 10)) ?? good.find((h) => clear(h, 9)) ?? good[0];
  const second = good.find((h) => distance(h, first) >= 9 && distance(h, first) <= 13 && from(h) >= 19 && clear(h, 12)) ?? good.find((h) => distance(h, first) >= 9 && distance(h, first) <= 24 && clear(h, 9));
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

/** A neighbor whose town the student has seen comes out to say hello, once neighbors have opened (opens.ts). */
export function meetIfSeen(r: Realm, ruler: RulerChoice): Realm {
  if (!r.towns.length || !isOpen(r, 'rivals')) return r;
  const known = unpackBits(r.explored);
  const v = (r.rivals ?? []).find((x) => x.met === undefined && x.towns.some((t) => known.has(idx(t))));
  return v ? meet(r, ruler, v, 'found') : r;
}

/* ---------------------------------------------------------------- trust */

export type Level = 'wary' | 'curious' | 'friendly' | 'true';
export const LEVELS: { id: Level; min: number; name: string; icon: string }[] = [
  { id: 'wary', min: 0, name: 'Wary', icon: '🤨' }, { id: 'curious', min: PEACE_NEEDS, name: 'Curious', icon: '🙂' }, { id: 'friendly', min: 6, name: 'Friendly', icon: '😊' }, { id: 'true', min: FRIEND_NEEDS, name: 'A true friend', icon: '💛' }];
export const levelOf = (v: Rival): (typeof LEVELS)[number] => LEVELS.filter((l) => v.trust >= l.min).at(-1)!;

/* ---------------------------------------------------------------- the peace treaty */

export const atPeace = (r: Realm, v: Rival): boolean => !!v.peace && r.day < v.peace.until;
/** A truce after a war: nobody attacks, but it's no treaty (M3e). */
export const inTruce = (r: Realm, v: Rival): boolean => v.truce !== undefined && r.day < v.truce;
/** A raiding band, with the ones a neighbor's scouts turned back taken away. */
export function watchBorder(r: Realm, count: number): { count: number; line: string | null } {
  const v = metRivals(r).find((x) => atPeace(r, x)), back = v ? Math.min(WATCH, Math.max(0, count - 2)) : 0;
  return back ? { count: count - back, line: `${RIVALS[v!.id].icon} ${RIVALS[v!.id].name}’s scouts turned ${back} of them back: ${count} − ${back} = ${count - back}.` } : { count, line: null };
}

/* ---------------------------------------------------------------- their magic in battle (M3e) */

/** A neighbor's Casting: this much for each of their towns, what a third of a student's town's Power gives, and never more than this in all. */
export const CASTING_EACH = 4, CASTING_MOST = 12;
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
export const MIST = 2, NECTAR = '0.5', HEX_WORK = 2, CHARM_HIT = '4.0';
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

/** What's wrong with a save's neighbors, or null. */
export function rivalsProblem(v: unknown): string | null {
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, opt = (n: unknown) => n === undefined || whole(n);
  const lasts = (s: Lasting | undefined) => s === undefined || (!!s && whole(s.since) && opt(s.tried));
  const ok = (x: Rival) => !!x && x.id in RIVALS && whole(x.trust) && x.trust <= TRUST_MOST && whole(x.gifts) && whole(x.treaties) && opt(x.met) && opt(x.gift)
    && (x.how === undefined || x.how === 'found' || x.how === 'letter') && (x.hello === undefined || x.hello === true) && (x.helped === undefined || x.helped === true)
    && (x.peace === undefined || (!!x.peace && whole(x.peace.from) && whole(x.peace.until)))
    && opt(x.rest) && (x.seed === undefined || (!!x.seed && whole(x.seed.x) && whole(x.seed.y) && whole(x.seed.from) && !!x.seed.to && whole(x.seed.to.x) && whole(x.seed.to.y)))
    && [x.war, x.truce, x.grudge, x.broken, x.next, x.offer, x.lost, x.won, x.branch].every(opt) && lasts(x.sky) && (x.showing === undefined || x.showing === 'sky' || x.showing === 'hex') && (x.again === undefined || (!!x.again && Object.values(x.again).every(whole))) && (x.out === undefined || x.out === true) && (x.note === undefined || ['warning', 'calm', 'offer', 'won', 'gone'].includes(x.note))
    && (x.warning === undefined || (!!x.warning && whole(x.warning.day) && whole(x.warning.go) && whole(x.warning.town)))
    // `start` can be below 0 once a Seedling has left an old town: it's an anchor for the count, never shown
    && Array.isArray(x.towns) && x.towns.length <= 24 // none, once the student has taken them all; the towns they've captured are checked with the student's (realm.ts)
    && x.towns.every((t) => t && typeof t.name === 'string' && t.name.length <= 40 && whole(t.x) && whole(t.y) && Number.isInteger(t.start) && opt(t.since) && opt(t.guard) && lasts(t.charm) && (t.hexes === undefined || (Array.isArray(t.hexes) && t.hexes.every((h) => spell(h)?.kind === 'hex'))));
  return Array.isArray(v) && v.length <= 4 && v.every(ok) ? null : 'rivals';
}

