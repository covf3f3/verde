/**
 * Verde · does the math follow every kind of player (M5c)? [Sean 12/31, 4:43 PM: "For some kids, super maximizing every output is going to really feed them,
 * while plenty of kids will just like doing the magic thing or building up their towns… I want the math to follow them wherever"]
 *
 *   npx tsx tools/game/follow.ts [realms, 24 if not given]
 *
 * Five made-up players on the real rules, one town each, twelve game weeks: how many rhythm games outside of battle each one meets, and the longest they go
 * without a math fact. What each one does in a day is Claude's assumption, not a measured student. A battle is about ten facts, a rhythm game four.
 */
import { Q } from '../../src/math/rational';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay, settleEvent } from '../../src/game/events';
import { newGuide } from '../../src/game/guide';
import { isOpen } from '../../src/game/opens';
import { castProblem, magicOf, startCast } from '../../src/game/magic';
import { SPELLS } from '../../src/game/spells';
import { FACTS, SONG_IDS, WAITS, songDue, townSong, startSong, type SongId } from '../../src/game/songs';

const REALMS = Number(process.argv[2] ?? 24), DAYS = 84, BATTLE = 10, avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
interface Who { name: string; builds?: true; casts?: true; gives?: true; fights?: number }
export const PLAYERS: Who[] = [{ name: 'only ends the day, and brings in the harvest' }, { name: 'a builder: starts whatever there’s gold for', builds: true }, { name: 'a wizard: the farm, and then every spell there’s mana for', casts: true }, { name: 'a friend to everyone: builds, and a gift a week', builds: true, gives: true }, { name: 'a fighter: builds, and a battle every third day', builds: true, fights: 3 }];
export function follow(p: Who, k: number): { early: number; late: number; facts: number; gap: number; n: Partial<Record<SongId, number>> } {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'beast-friend'] };
  let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow'), early = 0, late = 0, facts = 0, gap = 0, last = 14;
  const played = (d: number, n: number) => { facts += n; if (d > 14) gap = Math.max(gap, d - last); last = Math.max(14, d); }, door = (id: SongId, d: number) => { if (!songDue(r)) return; r = startSong(r, id); if (d <= 42) early++; else late++; played(d, FACTS); };
  for (let d = 1; d <= DAYS; d++) {
    if (p.fights && d > 10 && d % p.fights === 0) { r = { ...r, songs: { last: d, n: r.songs?.n ?? {}, got: r.songs?.got ?? [0, 0] } }; played(d, BATTLE); }
    if (r.harvest === 'waiting') { r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm; door('harvest', d); }
    if (r.event && r.event.state !== 'done') r = settleEvent(r, ruler, r.event.id, 'first').realm;
    const t = r.towns[0]; r = { ...r, towns: [{ ...t, jobs: R.fitJobs({ farmer: t.built.includes('farm') ? Math.ceil(t.citizens / 3) : 0 }, t.citizens) }] };
    if (p.builds) { // two spots claimed, and Hank's prices, as in halls.ts
      if (d === 12 || d === 20) { const s = R.sites(r).filter((x) => !R.isClaimed(r, x) && x.kind === (d === 12 ? 'sawmill' : 'pit'))[0]; r = R.claimSite({ ...r, hero: { x: s.x, y: s.y } }, true).realm; door('build', d); }
      const buys = (id: R.TradeId, price: string, keep: number) => { if (R.marketOpen(r) && !R.goldOf(r).lt(Q.int(keep)) && !R.tradeProblem(r, ruler, id, Q.dec(price))) r = R.trade(r, ruler, id, Q.dec(price)); }, up = R.hallUp(r.towns[0]), wants = up && r.towns[0].citizens >= 8 ? up.cost : { wood: 8, stone: 6 };
      if (r.wood < wants.wood) buys('wood', '2.5', 5); if (r.stone < wants.stone) buys('stone', '3.5', 7); if (R.foodOf(r).gt(Q.int(r.towns[0].citizens * 3))) buys('food', '1.5', 0);
    }
    for (const id of ['farm', ...(p.builds ? ['lumber', 'quarry', 'stage', 'market', 'dwelling', 'wall', 'hall', 'workshop', 'tower'] : [])] as R.BuildingId[]) { if (!R.offered(r, 0, id) || (id === 'hall' && !isOpen(r, 'halls')) || R.buildProblem(r, r.towns[0], R.toBuild(r.towns[0], id))) continue; r = R.build(r, ruler, 0, id, true); door('build', d); break; }
    if (R.partWaiting(r, 0)) { r = R.facePart(r, 0, true); door('build', d); }
    const own = townSong(r, 0); if (own && songDue(r, WAITS)) door(own, d); // everybody looks in at the town
    if (p.casts && isOpen(r, 'lore')) { const m = magicOf(r); if (!m.known.length) r = { ...r, magic: { ...m, known: SPELLS.filter((s) => (s.kind === 'town' || s.kind === 'summon') && !s.opens).slice(0, 6).map((s) => s.id) } }; if (r.towns[0].enchants?.length) r = { ...r, towns: [{ ...r.towns[0], enchants: [] }], army: r.army.map(() => null) as typeof r.army }; /* one spell is ended to make room for the next */ const s = magicOf(r).known.find((x) => !castProblem(r, x, 0)); if (s) { r = startCast(r, ruler, s, 0, true); door('wand', d); } else if (process.env.WHY && k === 0) console.log(d, magicOf(r).known.map((x) => castProblem(r, x, 0))); if (magicOf(r).charging && songDue(r, WAITS)) door('wand', d); }
    if (p.gives && isOpen(r, 'rivals') && d % 7 === 4) door('dance', d);
    r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
  }
  return { early, late, facts, gap: Math.max(gap, DAYS - last), n: r.songs?.n ?? {} };
}
if (process.argv[1]?.endsWith('follow.ts')) {
  console.log(`Rhythm games outside of battle, ${REALMS} realms each\n\n${''.padEnd(58)}weeks 1–6  weeks 7–12  facts, 12 weeks  longest gap  where`);
  for (const p of PLAYERS) {
    const runs = Array.from({ length: REALMS }, (_, k) => follow(p, k));
    console.log(`${p.name.padEnd(58)}${avg(runs.map((x) => x.early)).padEnd(11)}${avg(runs.map((x) => x.late)).padEnd(12)}${avg(runs.map((x) => x.facts)).padEnd(17)}${avg(runs.map((x) => x.gap)).padEnd(13)}${SONG_IDS.map((id) => `${id} ${avg(runs.map((x) => x.n[id] ?? 0))}`).join(', ')}`);
  }
}
