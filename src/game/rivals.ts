/**
 * Verde · the neighbors (M3b): the first rival ruler, met in peace. Rules only, no screen code.
 *
 * [Sean 12/23, evening] One rival first. A Hive player meets King Otto of the Bramble, an otter: "Clever, courageous,
 * and naturally a bit suspicious." A Bramble player meets Queen Bea: "a mix of grand and dramatic with being busy. High
 * work ethic and respects hard work, but less bossy and more regal. Appreciates fancy gifts." Their towns are on the
 * map from the start, under the fog; a messenger comes if nobody has met by about day 45. Students "sign peace
 * treaties" and "send gifts to win them over". Their realms grow (M3d, growing.ts), each in its ruler's own way (`ways`).
 * War, and capturing towns, come later.
 *
 * Every gift and every treaty shares something out (KY.5.NF.3, a fraction is a division), once Lesson 18 has begun.
 * Until then they ask for math that's already open, about the same gift or the same border. A miss never locks anyone
 * out: the gift still arrives and the treaty is still signed, and the neighbor just trusts a little less.
 *
 * Claude's numbers, all in one place here. No negative numbers: a neighbor never likes a student less.
 */
import { rng } from '../math/rng';
import type { PeopleId, RulerChoice } from './data';
import { canSettle, distance, hexAt, idx, packBits, seen, sitesOf, unpackBits, type Hex, type Island } from './island';
import type { Monster } from './army';
import { isOpen } from './opens';
import type { Realm } from './realm'; // types only: the realm's own rules read this file (gifts, treaties and their math: embassy.ts)

export type RivalId = 'otto' | 'bea';
/** `start`: its citizens on day 1, or on the day it was planted (`since`). `guard`: its soldiers. */
export interface RivalTown { name: string; x: number; y: number; start: number; since?: number; guard?: number }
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
}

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
  guard: [number, number]; // the most soldiers a town keeps, as a share of its citizens: 1/2
}
export interface RivalDef {
  id: RivalId; people: PeopleId; name: string; portrait: string; role: 'king' | 'queen'; of: string; icon: string;
  towns: string[]; // in the order they're planted: the first two are there on day 1
  loves: GiftId[]; // worth 2 trust; the others are worth 1
  ways: Ways;
  says: Record<'found' | 'letter' | 'wary' | 'curious' | 'friendly' | 'true' | 'loved' | 'plain' | 'wanted' | 'fair' | 'uneven' | 'exact' | 'off' | 'deal' | 'planted' | 'signed' | 'squad' | 'wants' | 'offer', string>;
}

/** What each one says. Sean's words for them are at the top of this file. */
export const RIVALS: Record<RivalId, RivalDef> = {
  otto: {
    id: 'otto', people: 'bramble', name: 'King Otto', portrait: 'rival-otto', role: 'king', of: 'the Bramble', icon: '🦦', towns: ['Riverholt', 'Thornwick', 'Mossbank', 'Reedwater'], loves: ['food', 'wood', 'stone'],
    ways: { icon: '🧱', name: 'Builds strong towns', first: 42, rest: 35, seedlingAt: 12, guardsFirst: true, most: 4, spreads: false, trains: 2, guard: [1, 1] },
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
    },
  },
  bea: {
    id: 'bea', people: 'hive', name: 'Queen Bea', portrait: 'rival-bea', role: 'queen', of: 'the Hive', icon: '👑', towns: ['Honeycrown', 'Amberfield', 'Cloverhum', 'Goldenmead', 'Nectarbrook', 'Sunpetal'], loves: ['fancy'],
    ways: { icon: '🌱', name: 'Plants new towns', first: 14, rest: 21, seedlingAt: 6, guardsFirst: false, most: 6, spreads: true, trains: 1, guard: [1, 2] },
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
    },
  },
};
export const rivalFor = (people: PeopleId): RivalId => (people === 'hive' ? 'otto' : 'bea');

/* ---------------------------------------------------------------- their towns */

/** The most citizens a neighbor's town holds, and how many leave with a Seedling. */
export const TOWN_MOST = 22, SEED_CITIZENS = 2;
/** A town's citizens on a day: about one more every 8 days, like the student's. */
export const citizensOf = (t: RivalTown, day: number): number => Math.min(TOWN_MOST, t.start + Math.floor((day - (t.since ?? 0)) / 8));
/** The most soldiers a town of this many citizens keeps, by its ruler's ways. */
export const guardMost = (id: RivalId, citizens: number): number => Math.floor((citizens * RIVALS[id].ways.guard[0]) / RIVALS[id].ways.guard[1]);
/** Its soldiers today. A town that has never trained any on the record (day 1, or a save from before M3d) has what it would have by now. */
export const guardNow = (id: RivalId, t: RivalTown, day: number): number => t.guard ?? Math.min(guardMost(id, citizensOf(t, day)), 2 + RIVALS[id].ways.trains * Math.floor(day / 7));

/** Every neighbor's town on the map, with its citizens today: it grows, like the student's. */
export function rivalTowns(r: Realm): (RivalTown & { rival: RivalId; people: PeopleId; citizens: number })[] {
  return (r.rivals ?? []).flatMap((v) => v.towns.map((t) => ({ ...t, rival: v.id, people: RIVALS[v.id].people, citizens: citizensOf(t, r.day) })));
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
/** A raiding band, with the ones a neighbor's scouts turned back taken away. */
export function watchBorder(r: Realm, count: number): { count: number; line: string | null } {
  const v = metRivals(r).find((x) => atPeace(r, x)), back = v ? Math.min(WATCH, Math.max(0, count - 2)) : 0;
  return back ? { count: count - back, line: `${RIVALS[v!.id].icon} ${RIVALS[v!.id].name}’s scouts turned ${back} of them back: ${count} − ${back} = ${count - back}.` } : { count, line: null };
}

/* ---------------------------------------------------------------- saves */

/** What's wrong with a save's neighbors, or null. */
export function rivalsProblem(v: unknown): string | null {
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, opt = (n: unknown) => n === undefined || whole(n);
  const ok = (x: Rival) => !!x && x.id in RIVALS && whole(x.trust) && x.trust <= TRUST_MOST && whole(x.gifts) && whole(x.treaties) && opt(x.met) && opt(x.gift)
    && (x.how === undefined || x.how === 'found' || x.how === 'letter') && (x.hello === undefined || x.hello === true) && (x.helped === undefined || x.helped === true)
    && (x.peace === undefined || (!!x.peace && whole(x.peace.from) && whole(x.peace.until)))
    && opt(x.rest) && (x.seed === undefined || (!!x.seed && whole(x.seed.x) && whole(x.seed.y) && whole(x.seed.from) && !!x.seed.to && whole(x.seed.to.x) && whole(x.seed.to.y)))
    // `start` can be below 0 once a Seedling has left an old town: it's an anchor for the count, never shown
    && Array.isArray(x.towns) && x.towns.length >= 1 && x.towns.length <= 12 && x.towns.every((t) => t && typeof t.name === 'string' && t.name.length <= 40 && whole(t.x) && whole(t.y) && Number.isInteger(t.start) && opt(t.since) && opt(t.guard));
  return Array.isArray(v) && v.length <= 4 && v.every(ok) ? null : 'rivals';
}

