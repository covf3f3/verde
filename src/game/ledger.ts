/**
 * Verde · how a number adds up [Sean 12/21, 10:16 PM: "clicking on the specific resource gives
 * details about what is adding and what is draining"]. Tap a good in the top bar (or the army's
 * strength, or a town's work), and a panel shows what adds to it and what drains it, a line for each
 * source with its own math, then what that comes to. The main screens stay clear.
 *
 * Nothing here is worked out twice: each line is the same sum End Day uses (realm.ts). No screen
 * code; detailview.ts draws the panel.
 */
import { count, num, plain, sum, sumWords, times, totalsText, type Part, type Sum } from './sums';
import type { RulerChoice } from './data';
import { UNITS, armySize, countsOf, strengthSum, withoutSummons, type Army, type UnitId } from './army';
import { LIFTED, MOODS, cheerNeeded, cheerSum, moodText, ownMood, taxQuarter, usualTax, TAX_EACH, CONTENT } from './mood';
import { COIN_WORTH, purse, type Coin, foodOf, goingWords, goldOf, goodsSums, magicView, moodIn, nightWork, peopleOf, powerDay, realmMakes, realmMeal, roomIn, shareWork, toBuild, townWork, upkeepSum, workSum, type Realm } from './realm';
import { fightingArmy, magicOf, rulerArmy } from './magic';
import { skillWords } from './battle';
import { working } from './gear';
import { FAVORS, FAVOR_COST, insightOf } from './insight';
import { ADVISOR_NAME, type Advisor } from './mathmove';
import { isOpen } from './opens';
import { NECTAR, RIVALS, skyOver } from './rivals';
import { Q } from '../math/rational';

const COIN_ICON: Record<Coin, string> = { platinum: '💠', gold: '🪙', silver: '⚪', copper: '🟤' };
/** The treasury as place value: 1 platinum coin at 10, 3 gold at 1, 5 silver at 0.1 and 2 copper at 0.01. */
export function coinSum(gold: Q): Sum {
  const c = purse(gold).filter(([, n]) => n);
  if (!c.length || (c.length === 1 && c[0][0] === 'gold')) return sum([plain('🪙', 'Gold coins', c[0]?.[1] ?? 0)], 'gold');
  return sum(c.map(([k, n]) => times(COIN_ICON[k], `${n} ${k}`, n, COIN_WORTH[k])), 'gold');
}

/** What can be looked into: a good, the ruler's army, or the work or the mood of one town (`town`). */
export type Topic = 'gold' | 'food' | 'wood' | 'stone' | 'mana' | 'army' | 'insight' | 'work' | 'mood';
export interface Detail {
  topic: Topic; icon: string; name: string; now: string; // the number itself, big
  up: { title: string; sum: Sum; none: string };
  down: { title: string; sum: Sum; none: string } | null;
  /** What it comes to: "6.5 − 5 = 1.5 more each day." */
  ends: string[];
}
const ZERO = Q.int(0), NONE: Sum = { parts: [], total: ZERO, unit: '' };

/** Up less down, never below zero, and the store tomorrow. */
function comesTo(had: Q, up: Q, down: Q, empties: string): string[] {
  const net = up.eq(down) ? (up.gt(ZERO) ? ['As much comes in as goes out.'] : []) : !down.gt(ZERO) ? [] : up.gt(down) ? [`${num(up)} − ${num(down)} = ${num(up.sub(down))} more each day.`] : [`${num(down)} − ${num(up)} = ${num(down.sub(up))} less each day.`];
  const all = had.add(up);
  if (all.lt(down)) return [...net, `Tonight: ${num(had)} + ${num(up)} = ${num(all)}, and ${num(down)} is needed. ${empties}`];
  if (up.eq(down)) return [...net, `Tomorrow: ${num(had)}, the same as today.`];
  return [...net, up.gt(down) ? `Tomorrow: ${num(had)} + ${num(up.sub(down))} = ${num(all.sub(down))}.` : `Tomorrow: ${num(had)} − ${num(down.sub(up))} = ${num(all.sub(down))}.`];
}

/** A neighbor's spell on the farms (M3f): why each farmer makes less. */
const nectar = (r: Realm): string[] => { const v = skyOver(r, 'nectar'), c = v && RIVALS[v.id].ways.casts.sky; return c ? [`${c.icon} ${RIVALS[v.id].name}’s ${c.name}: each farmer makes ${NECTAR} less.`] : []; };

export function detail(r: Realm, ruler: RulerChoice, topic: Topic, town = 0): Detail {
  const daily = 'Adding each day', spent = 'Draining each day';
  if (topic === 'food') {
    const up = realmMakes(r), down = realmMeal(r), had = foodOf(r);
    return { topic, icon: '🍞', name: 'Food', now: num(had), up: { title: daily, sum: up, none: 'Nobody makes food yet.' }, down: { title: spent, sum: down, none: 'Nobody eats yet.' },
      ends: [...comesTo(had, up.total, down.total, 'The towns will be hungry and do half their work.'), ...nectar(r)] };
  }
  if (topic === 'mana') {
    const m = magicOf(r), p = powerDay(r, ruler), n = m.split.n, k = m.split.mana, down = upkeepSum(r), had = Q.int(m.mana);
    const worn = working(r).filter((g) => g.mana).map((g) => plain(g.icon, g.name, g.mana!)), tree: Part[] = k ? [{ icon: '🌳', what: k === n ? `All of the Lore Tree’s ${p.power} Power` : `The Lore Tree’s share: ${k}/${n} of ${p.power} Power`, v: Q.int(p.mana - p.worn.mana - p.rest) }] : [];
    if (p.rest) tree.push({ icon: '🌳', what: `The Lore share, while nothing is growing: ${m.split.lore}/${n} of ${p.power} Power`, v: Q.int(p.rest) });
    const up = k || p.rest || worn.length ? sum([...tree, ...worn], 'mana') : NONE;
    return { topic, icon: '🔮', name: 'Mana', now: num(had), up: { title: daily, sum: up, none: 'Mana has no pieces of the Lore Tree’s bar.' }, down: { title: spent, sum: down, none: 'No spells need mana each day.' },
      ends: comesTo(had, up.total, down.total, 'Your magic will fall asleep until the mana can cover it.') };
  }
  if (topic === 'army') {
    const up = strengthSum(fightingArmy(r)), all = rulerArmy(r), awake = withoutSummons(all);
    const asleep = r.magic?.asleep ? Object.fromEntries((Object.entries(all) as [UnitId, number][]).filter(([u]) => !(u in awake))) as Army : {};
    const tired = strengthSum(asleep), n = armySize(countsOf(r.army));
    return { topic, icon: '⚔️', name: 'Army strength', now: num(up.total, 1), up: { title: 'Adding strength', sum: up, none: 'No army yet. Train troops in a town.' },
      down: tired.parts.length ? { title: 'Asleep, adding nothing', sum: tired, none: '' } : null, ends: n ? [`${n} ${n === 1 ? 'soldier' : 'soldiers'} in the army.`, ...(skillWords(ruler, r) ? [`🥁 ${skillWords(ruler, r)}`] : [])] : [] };
  }
  if (topic === 'insight') { // what checking the advisors has earned, and what it buys (M3a)
    const x = insightOf(r, ruler), each = String(x.times), row = (icon: string, one: string, many: string, n: number, e: string): Part[] => (n ? [count(icon, [one, many], n, e)] : []);
    const up = sum([...row('👍', 'good check', 'good checks', x.trusted, '1'), ...row('🔍', 'mistake caught', 'mistakes caught', x.caught, each), ...row('💬', 'mistake named', 'mistakes named', x.named, each)], 'Insight');
    return { topic, icon: '👁️', name: 'Insight', now: String(x.left), up: { title: 'Earned', sum: up, none: 'Check an advisor’s work to earn some.' }, down: { title: 'Spent', sum: sum(row('🤝', 'favor', 'favors', x.favors, String(FAVOR_COST)), 'Insight'), none: 'No favors asked yet.' },
      ends: [...(x.favors ? [`${x.total} − ${x.favors * FAVOR_COST} = ${x.left} Insight to spend.`] : []), `A favor takes ${FAVOR_COST}. Ask for one with the 👁️ button:`, ...(Object.keys(FAVORS) as Advisor[]).map((k) => `${FAVORS[k].icon} ${ADVISOR_NAME[k]}, ${FAVORS[k].where}: ${FAVORS[k].what}.`)] };
  }
  if (topic === 'mood') {
    const t = r.towns[town], m = magicView(r), c = m.cheer ?? { nights: 0 }, mood = moodIn(t, m) ?? 'content', made = cheerSum(t, peopleOf(t, ruler)), need = cheerNeeded(t), n = made.total.floor(), x = MOODS[mood];
    const down: Sum = sum(need ? [{ icon: '👥', what: `citizens past the first ${CONTENT}: ${t.citizens} − ${CONTENT}`, v: Q.int(need), worked: true }] : [], 'cheer');
    const own = ownMood(t), on = c.nights > 0, up = LIFTED[own], work = workSum(t, m).total;
    const gap = `${n < need ? `${need} − ${n} = ${need - n} short` : n > need ? `${n} − ${need} = ${n - need} to spare` : 'Just enough'}, so the town ${on ? 'would be' : 'is'} ${own}${on ? ' on its own' : ''}.`;
    const fest = on ? `🎪 BB’s festival lifts it one step, to ${up}, until day ${r.day + c.nights}.` : isOpen(r, 'festival') ? `🎪 ${own === 'content' ? 'Only a festival makes a town joyful' : 'A festival would lift it to content'}: work would be ${moodText(work, up)}${own === 'content' ? ', and taxes 1/4 more on Harvest Day' : ''}.` : '';
    const tax = mood === 'content' ? '' : `Harvest Day: citizens usually pay ${t.citizens} × ${num(TAX_EACH)} = ${num(usualTax(t))} gold, and a town that wakes up ${mood} pays 1/4 × ${num(usualTax(t))} = ${num(taxQuarter(t))} ${mood === 'joyful' ? 'more' : 'less'}.`;
    return { topic, icon: x.icon, name: `${t.name} is ${x.name}`, now: '', up: { title: 'Cheer made', sum: made, none: 'Nobody is putting on a show yet.' }, down: { title: 'Cheer needed', sum: down, none: `None: the first ${CONTENT} citizens are content on their own.` },
      ends: [...(on ? [gap, fest] : [gap]), `Work a day: ${moodText(work, mood)}.`, tax, ...(on ? [] : [fest])].filter(Boolean) };
  }
  if (topic === 'work') {
    const t = r.towns[town], mv = magicView(r), base = workSum(t, mv), mood = moodIn(t, mv), full = townWork(t, false, mv), up = base, used = t.used ? Q.fromJSON(t.used) : ZERO, work = nightWork(r, town), slow = r.workShare ? Q.fromJSON(r.workShare) : Q.int(1);
    const going = r.works.find((w) => w.town === town) ?? null, s = shareWork(work, t.training, going, roomIn(r, ruler, town)), parts: Part[] = [];
    if (t.training && s.troops.gt(ZERO)) parts.push(t.training.next ? plain('🛡️', 'training your troops', s.troops) : plain(UNITS[t.training.unit].icon, `training ${UNITS[t.training.unit].plural}`, s.troops));
    if (going && s.building.gt(ZERO)) parts.push(plain(toBuild(t, going.id, peopleOf(t, ruler)).icon, `building the ${goingWords(t, going, peopleOf(t, ruler))}`, s.building));
    if (s.spare.gt(ZERO)) parts.push(plain('💤', 'with nothing to do', s.spare));
    const ends = [mood && mood !== 'content' ? `${MOODS[mood].icon} The town is ${mood}: ${moodText(base.total, mood)}.` : '', slow.lt(Q.int(1)) ? `Everyone is slow today: ${slow.toFraction()} × ${num(full)} = ${num(full.mul(slow))}.` : '', used.gt(ZERO) ? `Used today already: ${num(full.mul(slow))} − ${num(used)} = ${num(work)} left for tonight.` : ''].filter(Boolean);
    return { topic, icon: '🔨', name: `Work in ${t.name}`, now: num(full), up: { title: 'Adding each day', sum: up, none: 'Nobody is working.' }, down: { title: 'Where tonight’s work goes', sum: sum(parts, 'work'), none: 'Nobody has work tonight.' }, ends };
  }
  const all = goodsSums(r)[topic], g = { ...all, parts: all.parts.filter((p) => !p.less) }, toll = all.parts.filter((p) => p.less).map(({ less: _l, ...p }) => p); // Count Antonio's toll drains gold (M3i)
  g.total = g.parts.reduce((q, p) => q.add(p.v), ZERO);
  const out = toll.reduce((q, p) => q.add(p.v), ZERO), had = topic === 'gold' ? goldOf(r) : Q.int(r[topic]);
  const [icon, name, none, use] = { gold: ['🪙', 'Gold', 'No gold comes in each day yet. Taxes come on Harvest Day.', 'Nothing drains it. You spend gold on buildings, troops and trades.'],
    wood: ['🪵', 'Wood', 'No wood comes in each day yet. A lumber camp or a sawmill would bring some.', 'Nothing drains it. Buildings use wood when you start them.'],
    stone: ['🪨', 'Stone', 'No stone comes in each day yet. A quarry or a stone pit would bring some.', 'Nothing drains it. Buildings use stone when you start them.'] }[topic];
  const ends = [...(topic === 'gold' && coinSum(had).parts.some((p) => p.each) ? [`The coins: ${coinSum(had).parts.map((p) => `${p.icon} ${num(p.n!)} × ${num(p.each!)}`).join(' + ')} = ${num(had)}.`] : []), ...comesTo(had, g.total, out, '')];
  return { topic, icon, name, now: num(had), up: { title: daily, sum: g, none }, down: { title: spent, sum: toll.length ? sum(toll, 'gold') : NONE, none: use }, ends };
}

/** One source's line: what it is, and its own math: "3 workers × 0.5 = 1.5". */
export const partLine = (p: Part): [string, string] => [`${p.icon} ${p.what[0].toUpperCase()}${p.what.slice(1)}${p.n && p.each ? ` × ${num(p.each, p.places)}` : ''}`, `${(p.n && p.each) || p.worked ? '= ' : p.less ? '− ' : ''}${num(p.v, p.places)}`];
/** The sources added up, when there's more than one: "1.5 + 4 + 1 = 6.5". */
export const totalLine = totalsText;

export function detailWords(d: Detail): string {
  const side = (x: Detail['up']) => `${x.title}: ${x.sum.parts.length ? sumWords(x.sum) : x.none}`;
  return `${d.name}${d.now ? `: ${d.now}` : ''}. ${side(d.up)} ${d.down ? side(d.down) : ''} ${d.ends.join(' ')}`;
}
/** Every line of math in the panel, for the checks. */
export const detailText = (d: Detail): string => [d.up, d.down].flatMap((x) => (x ? [...x.sum.parts.map((p) => partLine(p).join(' ')), totalLine(x.sum)] : [])).concat(d.ends).join('\n');
