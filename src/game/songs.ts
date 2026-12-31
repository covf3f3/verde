/**
 * Verde · rhythm games outside of battle (M5c) [Sean 12/31, 4:43 PM: "I want the math to follow them wherever. So even if kids are not initiating battles,
 * they're still getting these fluency mini games served sometimes in magic or town building or diplomacy or events"; 4:55 PM: "drum games in the other
 * spots that match the theme, except Magic should be wand swishes instead of chants"].
 *
 * **One clock, many doors.** It isn't about where a student goes. When nobody has drummed for REST game days, the next thing the student does that has a
 * game of its own brings one: a building or one of its parts starts (the crew hammers), a spell starts to gather (a wand swishes), a gift, a treaty or a
 * festival is done (players trade a song), a spot on the map is claimed (its crew hammers), or it's Harvest Day (the farmer catches the crops). After WAITS
 * days, just looking in is enough: at a town (its crew, if something is going up, its farmers or its stage, whichever has played least), or at the Lore Tree while a spell gathers. Never two
 * in a day.
 *
 * **Measured** (`npx tsx tools/game/follow.ts`; run it before changing a number here): with only the first kind of door, somebody who never fights met one
 * a week, because even a busy builder starts a building only every ten days or so. It has to be a place they go anyway. Now nobody goes past WAITS days.
 *
 * - It comes after the thing's own Unit 2 or 3 problem, and never in place of one.
 * - The facts, the rhythm's level and the record are the battles' (facts.ts, beat.ts): a fact learned at a building site is known on the battlefield.
 * - Nothing waits on a clock, a neighbor's turn too, and a miss costs nothing: what's right pays a little, the same on the beat or off it.
 * - It opens on day FROM, a Harvest Day, so the first one is the harvest's, for a student who hasn't drummed by then.
 *
 * Rules only: songview.ts draws it.
 */
import { Q } from '../math/rational';
import type { FactLog } from './facts';
import { ageOf } from './opens';
import type { Realm } from './realm';

export type SongId = 'build' | 'wand' | 'dance' | 'harvest';
export const SONG_IDS: SongId[] = ['build', 'wand', 'dance', 'harvest'];
/** How a realm's songs have gone: the day of the last one, how many of each, and [right, played]. */
export interface SongLog { last: number; n: Partial<Record<SongId, number>>; got: [number, number] }

/** Claude's numbers: change them here. */
export const FROM = 14, REST = 2, WAITS = 3, FACTS = 4;

/** What each right fact brings, and what to call it. Small on purpose: this is practice, not income. */
export type PayId = 'work' | 'lunch' | 'charge' | 'food' | 'gold';
export const PAYS: Record<PayId, { each: Q; what: string }> = {
  work: { each: Q.of(1, 2), what: 'more work done' }, lunch: { each: Q.of(1, 2), what: 'food, from the crew’s own lunch' },
  charge: { each: Q.int(1), what: 'more charge for the spell' }, food: { each: Q.of(1, 2), what: 'more food in the baskets' }, gold: { each: Q.dec('0.1'), what: 'gold, tossed by the crowd' },
};

/** The last game day a fact was played anywhere, the practice arena too. A day from an older realm (the facts are the student's, realm to realm) doesn't count. */
export const lastDrummed = (r: Realm): number => Math.max(0, ...[r.songs?.last ?? 0, ...Object.values((r.facts as FactLog | undefined)?.by ?? {}).map((f) => f[6])].filter((d) => d <= r.day));
export const songsOpen = (r: Realm): boolean => r.towns.length > 0 && (!r.guide || !!r.guide.all || ageOf(r) >= FROM);
export const songDue = (r: Realm, days = REST): boolean => songsOpen(r) && r.day - lastDrummed(r) >= days;

/** Which of a town's own games comes when a student looks in: the one that's played least, the crew first when they're even. */
export const townSong = (r: Realm, ti: number): SongId | null => { const t = r.towns[ti]; if (!t) return null; const can = ([['build', r.works.some((w) => w.town === ti)], ['harvest', t.built.includes('farm')], ['dance', t.built.includes('stage')]] as const).filter(([, ok]) => ok).map(([id]) => id), n = (id: SongId) => r.songs?.n[id] ?? 0; return can.length ? can.reduce((a, b) => (n(b) < n(a) ? b : a)) : null; };

/** What shares a line: the student's facts (`m`), the last one stronger (`M`), and a neighbor's to finish (`f`). A new drummer gets them one at a time. */
export const linesFor = (id: SongId, level: number, blocks: boolean): string[] => (id === 'dance' && blocks ? ['fm', 'fM'] : level < 2 ? ['m', 'm', 'm', 'M'] : id === 'harvest' ? ['m', 'mm', 'M'] : ['mm', 'mM']);

/** A song is starting: it counts from now, so closing the tab on it never brings it back the same day. */
export const startSong = (r: Realm, id: SongId): Realm => ({ ...r, songs: { last: r.day, n: { ...r.songs?.n, [id]: (r.songs?.n[id] ?? 0) + 1 }, got: r.songs?.got ?? [0, 0] } });

/** Where a song's pay goes. */
export type SongFor = { pay: 'work'; town: number; building: string } | { pay: 'charge' } | { pay: 'lunch' | 'food' | 'gold' };
/** The song is over: what the right ones bring, never more than there's room for. `sum` is worked out, as in "4 × 0.5 = 2". */
export function paySong(r0: Realm, right: number, of: number, to: SongFor): { realm: Realm; got: Q; sum: string } {
  const s = r0.songs ?? { last: r0.day, n: {}, got: [0, 0] as [number, number] }, r: Realm = { ...r0, songs: { ...s, got: [s.got[0] + right, s.got[1] + of] } }, each = PAYS[to.pay].each, all = each.mul(Q.int(right)), dec = (q: Q) => q.toDecimal();
  const sum = right ? `${right} × ${dec(each)} = ${dec(all)}` : '';
  if (!right) return { realm: r, got: all, sum };
  if (to.pay === 'work') return { realm: { ...r, works: r.works.map((w) => { if (w.town !== to.town || w.id !== to.building) return w; const need = Q.int(w.need), done = Q.fromJSON(w.done).add(all); return { ...w, done: (done.gt(need) ? need : done).toJSON() }; }) }, got: all, sum };
  if (to.pay === 'charge') { const c = r.magic?.charging; return { realm: c ? { ...r, magic: { ...r.magic!, charging: { ...c, done: Math.min(c.need, c.done + right) } } } : r, got: all, sum }; }
  return { realm: to.pay === 'gold' ? { ...r, gold: Q.fromJSON(r.gold).add(all).toJSON() } : { ...r, food: Q.fromJSON(r.food).add(all).toJSON() }, got: all, sum };
}

/** A save's songs, checked like everything else in it. */
export function songsProblem(v: unknown): boolean {
  const s = v as SongLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return !s || typeof s !== 'object' || !whole(s.last) || !s.n || typeof s.n !== 'object' || !Object.entries(s.n).every(([k, n]) => (SONG_IDS as string[]).includes(k) && whole(n)) || !Array.isArray(s.got) || s.got.length !== 2 || !s.got.every(whole) || s.got[0] > s.got[1];
}
