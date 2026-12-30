/**
 * Verde · which math comes up, and what in the game asks for it (M4b), on the real rules.
 *
 *   npx tsx tools/game/mix.ts [realms, 12]
 *
 * [Sean 12/29, 8:11 AM: "my one playtester has seen 216 problems for NBT.7 multiplying decimals. The next highest is 79… My
 * suspicion is that this is because building structures calls up area multiplication problems a lot… it's an opportunity to
 * balance out some of our problem types."] So this counts every problem by what asked it, for players who build a little or a
 * lot, over short games and long ones, on December's skills and on the winter's.
 *
 * The players are Claude's assumptions, not measured students. Compare settings; don't read a number as a real class.
 */
import { Q } from '../../src/math/rational';
import { rng } from '../../src/math/rng';
import type { Problem, SkillId } from '../../src/math/problem';
import { packsBy, setToday } from '../../src/math/skills';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { eventDef, nextDay, settleEvent } from '../../src/game/events';
import { claimProblem, partProblem, recordMove } from '../../src/game/mathmove';
import { castingAsk } from '../../src/game/brew';
import { festivalAsks, taxAsks } from '../../src/game/dues';
import { firstJob } from '../../src/game/firstjob';
import { rustyReport } from '../../src/game/reports';
import { hankOrder, keepOrders } from '../../src/game/orders';
import { eventProblem } from '../../src/game/tales';
import { giftProblem, rivalProblem, sendGift } from '../../src/game/embassy';
import { change } from '../../src/game/rivals';
import { SHOW_CHEER, STAGE_CHEER, cheerNeeded } from '../../src/game/mood';
import { benches } from '../../src/game/halls';
import { playedBefore } from '../../src/game/guide';
import { distance, type Hex } from '../../src/game/island';

/** `towns`: how many this player plants. `market`: trades every day, when a build needs it, or only when Hank's caravan comes. `fights` a week. */
export interface Player { towns: number; market: 'daily' | 'needs' | 'caravan'; fights: number; festivals: boolean; right: number }
export const PLAYERS: Record<string, Player> = {
  'one town, trades with the caravan': { towns: 1, market: 'caravan', fights: 1, festivals: false, right: 0.7 },
  'three towns, trades daily': { towns: 3, market: 'daily', fights: 2, festivals: true, right: 0.7 },
  'builds everywhere, trades when a build needs it': { towns: 12, market: 'needs', fights: 1, festivals: true, right: 0.7 },
};
export type Count = Partial<Record<SkillId, Record<string, number>>>;
export interface Mix { total: number; skills: Count; least: Partial<Record<SkillId, number>>; towns: number }

const YARD: R.BuildingId[] = ['farm', 'lumber', 'dwelling', 'quarry', 'stage', 'market', 'wall', 'hall', 'workshop', 'tower', 'palace'];

/** `from` to `to`: the days of the game that count. `date`: the school day it all happens on, so what's open stays put. */
export function mix(p: Player, to: number, date = '2026-12-28', realms = 12, from = 1): Mix {
  const out: Mix = { total: 0, skills: {}, least: {}, towns: 0 }, real = Date.now;
  let clock = new Date(`${date}T10:00:00`).getTime();
  setToday(date);
  Date.now = () => (clock += 60000);
  const packs = packsBy(date);
  try {
    for (let k = 0; k < realms; k++) {
      const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: k % 2 ? 'hive' : 'bramble', talents: ['green-thumb', 'keen-eye', 'beast-friend'] };
      const dice = rng(k * 7919 + 17), mine: Partial<Record<SkillId, number>> = {}, met = k % 2 ? 'otto' as const : 'bea' as const;
      let r: R.Realm = { ...R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), guide: playedBefore() };
      const solve = (place: string, q: Problem): boolean => {
        const ok = dice.chance(p.right);
        r = recordMove(r, q.skill, ok ? 'first' : dice.chance(0.5) ? 'second' : 'missed', undefined, packs).realm;
        if (r.day < from) return ok;
        const row = (out.skills[q.skill] ??= {});
        row[place] = (row[place] ?? 0) + 1; out.total++; mine[q.skill] = (mine[q.skill] ?? 0) + 1;
        return ok;
      };
      for (let d = 1; d <= to; d++) {
        const open = R.marketOpen(r);
        if (r.harvest === 'waiting') { solve('taxes', taxAsks(r, packs).problem); r = R.harvest(r, ruler, Q.dec('0.8').mul(Q.int(R.realmCitizens(r)))).realm; }
        if (r.event && r.event.state !== 'done') { const e = r.event.id; if (!eventDef(e)!.reading) solve('events', eventProblem(r, packs).problem); r = settleEvent(r, ruler, e, 'first').realm; }
        // Jobs: enough entertainers to stay content, laborers at the benches, and farmers for the rest of the food.
        r = { ...r, towns: r.towns.map((t) => {
          const c = t.citizens, entertainer = t.built.includes('stage') ? Math.max(0, Math.ceil((cheerNeeded(t) - STAGE_CHEER) / SHOW_CHEER)) : 0, laborer = Math.min(benches(t), Math.max(0, Math.floor((c - entertainer) / 3)));
          return { ...t, jobs: R.fitJobs({ farmer: t.built.includes('farm') ? Math.ceil((c - entertainer) * 0.55) : 0, laborer, entertainer }, c) };
        }) };
        if (open) {
          const short = p.market === 'daily' || (p.market === 'caravan' ? d % 7 === 0 : r.wood < 8 || r.stone < 6);
          if (short) { r = keepOrders(r, packs); for (const [id, price] of [[r.wood < 14 ? 'wood' : 'sell-wood', r.wood < 14 ? '2.5' : '1.5'], [r.stone < 10 ? 'stone' : 'sell-stone', r.stone < 10 ? '3.5' : '1.5'], ['food', '1.5']] as [R.TradeId, string][]) {
            if (R.tradeProblem(r, ruler, id, Q.dec(price)) || (p.market === 'needs' && id.startsWith('sell'))) continue;
            solve('Hank', hankOrder(r, id, packs).problem); r = R.trade(r, ruler, id, Q.dec(price));
          } }
        }
        if (d >= 4 && d % 11 === 4) { const s = R.sites(r).find((x) => !R.isClaimed(r, x)); if (s && r.claimed.length < 2 + r.towns.length * 2) { solve('claims', claimProblem(r, d, packs).problem); r = R.claimSite({ ...r, hero: { x: s.x, y: s.y } }, true).realm; r = { ...r, hero: { x: r.towns[0].x, y: r.towns[0].y } }; } }
        for (let i = 0; i < p.fights; i++) if (d >= 9 && d % 7 === 2 + i * 3) { solve('Rusty', rustyReport(r, r.monsters[(d * 7 + k) % Math.max(1, r.monsters.length)], packs).problem); r = { ...r, gold: R.goldOf(r).add(Q.dec(d < 60 ? '3.5' : '9')).toJSON() }; }
        if (d >= 14 && d % 10 === 5) solve('potions', castingAsk(r, d % 15, packs).problem);
        if (p.festivals && !R.festivalProblem(r)) { const f = festivalAsks(r, packs); if (!R.goldOf(r).lt(f.gold)) { solve('festivals', f.problem); r = R.holdFestival(r, f.gold); } }
        if (d === 45) r = change(r, met, { met: 45, how: 'letter' });
        if (d > 45 && !giftProblem(r, met, 'wood')) r = sendGift(r, met, 'wood', solve('neighbors', rivalProblem(r, met, 'gift', packs).problem)).realm;
        for (let i = 0; i < r.towns.length; i++) {
          const part = R.partWaiting(r, i);
          if (part) r = R.facePart(r, i, solve(`big builds’ ${part.part}`, partProblem(r, part.part, packs).problem));
          const t = r.towns[i];
          const id = [...YARD, 'dwelling', 'wall'].find((x) => R.offered(r, i, x as R.BuildingId) && !R.buildProblem(r, t, R.toBuild(t, x as R.BuildingId))) as R.BuildingId | undefined;
          if (!id) continue;
          const up = R.isSecondLevel(t, id), q = up ? partProblem(r, id === 'wall' ? 'towers' : 'beams', packs) : firstJob(r, i, id, packs);
          r = R.build(r, ruler, i, id, solve(up ? 'second levels' : 'first jobs', q.problem));
        }
        for (let i = 0; i < r.towns.length; i++) if (d > 16 && r.towns.length < p.towns && !R.seedlingProblem(r, i)) {
          const home = r.towns[i], spots: Hex[] = [];
          for (let y = Math.max(0, home.y - 12); y < Math.min(144, home.y + 13); y++) for (let x = Math.max(0, home.x - 12); x < Math.min(144, home.x + 13); x++) { const a = distance({ x, y }, home); if (a >= 8 && a <= 12 && !R.foundingProblem(r, { x, y })) spots.push({ x, y }); }
          if (!spots.length) continue;
          const at = spots.sort((a, b) => ['forest', 'hills'].reduce((n, l) => n + Number(R.nextTo(r, b as R.Town, l as 'forest')) - Number(R.nextTo(r, a as R.Town, l as 'forest')), 0))[0];
          r = R.growSeedling(r, ruler, i);
          const s = r.seedlings!.length - 1;
          r = R.plantSprout({ ...r, seedlings: r.seedlings!.map((x, j) => (j === s ? { ...x, x: at.x, y: at.y } : x)) }, ruler, s, `Fern Rest ${r.towns.length}`);
        }
        r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
      }
      out.towns += r.towns.length / realms;
      for (const s of Object.keys(out.skills) as SkillId[]) out.least[s] = Math.min(out.least[s] ?? Infinity, mine[s] ?? 0);
    }
  } finally { Date.now = real; setToday(null); }
  for (const row of Object.values(out.skills)) for (const k of Object.keys(row!)) row![k] /= realms;
  return { ...out, total: out.total / realms };
}

export const sumOf = (row: Record<string, number> = {}): number => Object.values(row).reduce((a, b) => a + b, 0);

if (process.argv[1]?.endsWith('mix.ts')) {
  const n = Number(process.argv[2] ?? 12), f = (x: number) => (x < 9.95 ? x.toFixed(1) : x.toFixed(0));
  for (const [date, name] of [['2026-12-28', 'December’s skills'], ['2027-01-20', 'after Lesson 18'], ['2027-02-16', 'every Unit 3 skill']] as const) for (const [who, p] of Object.entries(PLAYERS)) for (const days of date === '2026-12-28' ? [42, 112, 300] : [84]) {
    const x = mix(p, days, date, n), rows = Object.entries(x.skills).map(([s, row]) => [s, sumOf(row), row!] as const).sort((a, b) => b[1] - a[1]);
    console.log(`\n${name}, ${days} game days, ${who} (${f(x.towns)} towns): ${f(x.total)} problems`);
    for (const [s, total, row] of rows) console.log(`  ${s.padEnd(6)} ${f(total).padStart(4)}  ${String(Math.round((100 * total) / x.total)).padStart(2)}%  ${Object.entries(row).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${f(b)}`).join(', ')}`);
  }
}
