/**
 * Verde · Hank's orders (M2l) [Sean 12/21, 11:35 PM: recommendation #1].
 *
 * Every trade used to be two offers to compare. Now each of the day's trades asks for something a
 * trader really has to do, from the student's own rung, the least recently practiced skills first:
 *
 *   - two offers: which one is better?                              (KY.5.NBT.3b, mathmove.ts dealProblem)
 *   - the bill: what's the total, or my change?                     (KY.5.NBT.7)
 *   - the price tag, in gold, silver and copper coins               (KY.5.NBT.1: gold 1, silver 0.1, copper 0.01)
 *   - by the crate, or in other coins: times and divided by 10s     (KY.5.NBT.2)
 *
 * Right (even on a second try, or after 💡) makes the trade at the fair price. After two misses Hank
 * does the counting, and he rounds in his own favor: a quarter of a gold piece. The trade still happens.
 * A price stays in the trade's gold band, so the realm's economy doesn't depend on the student's level.
 */
import { Q, truncTo } from '../math/rational';
import { rng } from '../math/rng';
import { addSubWith, generate, powerWith } from '../math/generators';
import { DEFAULT_PACKS } from '../math/skills';
import type { Problem } from '../math/problem';
import { daySeed, dealProblem, hankPitch, leastPracticed, offers, openSkills, rungFor } from './mathmove';
import { plainText, splitFor } from './reports';
import { TRADES, goldOf, type Realm, type TradeKind } from './realm';

export type OrderSkill = 'cmp' | 'p10' | 'pv' | 'addsub';
const ORDER_SKILLS: OrderSkill[] = ['p10', 'pv', 'addsub', 'cmp'];
/** What Hank keeps for himself when he does the counting. */
export const HANKS_CUT = Q.of(1, 4);

export interface Order {
  skill: OrderSkill;
  problem: Problem;
  fair: Q; // the price when the student works it out
  hanks: Q; // the price after two misses
  line: string; // what Hank says
  story: string;
  what: string; // on the market's card
  button: string;
}

const GOODS: Record<TradeKind, { small: string; one: string; pack: string; packs: string }> = {
  wood: { small: 'sticks', one: 'stick', pack: 'bundle', packs: 'bundles' },
  stone: { small: 'pebbles', one: 'pebble', pack: 'sack', packs: 'sacks' },
  food: { small: 'potatoes', one: 'potato', pack: 'sack', packs: 'sacks' },
};

/** Which skill each trade asks for today: the least recently practiced first, and the same all day. */
export function ordersToday(realm: Realm, packs: string[] = DEFAULT_PACKS): Partial<Record<TradeKind, OrderSkill>> {
  if (realm.traded.day === realm.day && realm.traded.asks) return realm.traded.asks as Partial<Record<TradeKind, OrderSkill>>;
  const open = openSkills(packs), kinds = Object.keys(TRADES) as TradeKind[];
  const list = leastPracticed(realm, ORDER_SKILLS.filter((s) => open.includes(s)), 0x0de5) as OrderSkill[];
  return Object.fromEntries(kinds.map((_, i) => [kinds[(i + realm.day) % kinds.length], list.length ? list[i % list.length] : 'cmp']));
}

/** Keep today's orders in the realm, so practicing something doesn't swap them. */
export function keepOrders(realm: Realm, packs: string[] = DEFAULT_PACKS): Realm {
  if (realm.traded.day === realm.day && realm.traded.asks) return realm;
  return { ...realm, traded: { day: realm.day, kinds: realm.traded.day === realm.day ? realm.traded.kinds : [], asks: ordersToday(realm, packs) } };
}

const withCut = (kind: TradeKind, fair: Q): Q => (TRADES[kind].verb === 'buy' ? fair.add(HANKS_CUT) : fair.sub(HANKS_CUT));
const word = (n: string) => ({ '10': 'Ten', '100': 'One hundred', '1000': 'One thousand' })[n] ?? n;

export function hankOrder(realm: Realm, kind: TradeKind, packs: string[] = DEFAULT_PACKS): Order {
  const skill = ordersToday(realm, packs)[kind] ?? 'cmp', made = skill === 'cmp' ? null : madeOrder(realm, kind, skill, packs);
  if (made) return made;
  const p = dealProblem(realm, kind, packs), o = offers(p, kind), [a, b] = p.spec.args, t = TRADES[kind], buy = t.verb === 'buy';
  return {
    skill: 'cmp', problem: p, fair: o.better, hanks: o.worse, line: hankPitch(realm, kind, p).line,
    story: buy ? `Hank sells ${t.amount} ${kind}. One offer is ${a} gold, and the other is ${b} gold. You want to pay less.` : `Hank buys ${t.amount} food. One offer is ${a} gold, and the other is ${b} gold. You want to be paid more.`,
    what: buy ? 'He has two prices. Find the better one.' : 'He has two offers. Find the better one.', button: '🤝 Hear the offers',
  };
}

function madeOrder(realm: Realm, kind: TradeKind, skill: OrderSkill, packs: string[]): Order | null {
  const t = TRADES[kind], g = GOODS[kind], buy = t.verb === 'buy', band = Number(t.band), rung = rungFor(realm, skill, packs);
  const base = daySeed(realm, 0x0c0d + kind.length * 101 + skill.charCodeAt(0)), r = rng(base || 1);
  const price = () => Q.int(band).add(Q.of(r.int(15, 95), 100)); // 2.15 to 2.95 gold for wood
  const deal = (problem: Problem | null, fair: Q, rest: Pick<Order, 'line' | 'story' | 'what' | 'button'>): Order | null =>
    (problem ? { skill, problem, fair, hanks: withCut(kind, fair), ...rest } : null);
  const goods = `${t.amount} ${kind}`;

  if (skill === 'addsub') {
    const cards = { what: buy ? 'Work out the bill, or your change.' : 'Work out what he pays you.', button: '🧾 See the bill' };
    for (let i = 0; i < 60; i++) {
      const total = truncTo(price(), rung <= 2 ? 1 : 2);
      // Your change: you hand Hank a little more than the price, never more gold than you have.
      if (buy && r.chance(0.5)) {
        const hand = rung === 5 ? Q.int(total.floor() + r.int(1, 7)) : total.add(Q.int(r.int(0, 3))).add(Q.of(r.int(1, 9), rung === 3 ? 100 : 10));
        const paid = rung === 4 ? truncTo(hand, 1) : hand;
        if (paid.gt(goldOf(realm))) continue;
        const p = addSubWith(plainText(paid), plainText(total), 'sub', rung, base + i);
        if (p) return deal(p, total, { ...cards, line: 'Here’s your order, friend. Count your change before you go!', story: `The ${kind} costs ${plainText(total)} gold. You hand Hank ${plainText(paid)} gold. How much change should you get back?` });
        continue;
      }
      const p = splitFor(total, rung, r, base + i * 53, 1); // the wagon ride costs less than 2 gold
      if (!p) continue;
      const add = p.spec.op === 'add', [a, b] = add && Q.dec(p.spec.args[0]).lt(Q.dec(p.spec.args[1])) ? [p.spec.args[1], p.spec.args[0]] : p.spec.args;
      return deal(p, total, {
        ...cards, line: add ? 'Two things on this bill, friend. What do they come to?' : buy ? 'I’m feeling kind today: money off!' : 'I pay well, but the wagon ride isn’t free.',
        story: buy
          ? add ? `Hank’s bill for ${goods}: ${a} gold for the ${kind} and ${b} gold for the wagon ride. What’s the total?` : `Hank’s price for ${goods} is ${a} gold, and he takes ${b} gold off. What do you pay?`
          : add ? `Hank pays ${a} gold for the potatoes and ${b} gold for the berries. How much does he pay in all?` : `Hank’s price is ${a} gold, but he keeps ${b} gold for the wagon ride. How much do you get?`,
      });
    }
    return null;
  }

  if (skill === 'pv') {
    for (let i = 0; i < 260; i++) {
      const p = generate('pv', rung, base + i * 613), num = p.spec.args[0], [w, f = ''] = num.split('.');
      const tag = f.length > 0 && f.length <= 2 && Number(w) === band; // a price tag, in the trade's band
      if (rung > 1 && !tag && i < 200) continue;
      const fair = tag ? Q.dec(num) : price(), coins = [`${w} gold`, `${f[0]} silver`, ...(f[1] ? [`${f[1]} copper`] : [])];
      return deal(p, fair, {
        line: tag ? 'Every coin counts! A silver coin is a tenth of a gold piece, and a copper coin is a hundredth.' : 'Look closely at my numbers, friend. Every place counts!',
        story: tag ? `Hank’s price tag says ${num} gold: ${coins.slice(0, -1).join(', ')} and ${coins.at(-1)} ${f[1] ? '' : 'coins'}`.trim().replace(/copper$/, 'copper coins') + '.'
          : f ? `Hank’s scale says the ${kind} weighs ${num} pounds.` : `Hank’s tally says ${Q.dec(num).toDecimal()} ${g.small}.`,
        what: tag ? 'Read his price tag, coin by coin.' : 'Check a number in his tally.', button: tag ? '🪙 Read the tag' : '📜 Read the tally',
      });
    }
    return null;
  }

  // p10: a crate counted by 10s, or the same price in other coins
  const crate = { what: 'He counts by 10s, 100s and 1,000s. Check him.', button: '📦 Check the crate' }, coin = { what: 'His price is in other coins. Change it.', button: '🪙 Change the coins' };
  if ((rung === 2 || rung === 3) && r.chance(0.6)) {
    for (let i = 0; i < 60; i++) {
      const k = rung === 2 ? r.pick([1, 2]) : 1, fair = truncTo(price(), k === 1 && rung === 2 ? 1 : 2);
      const [from, to, n] = rung === 2 ? ['gold', k === 1 ? 'silver' : 'copper', fair] as const : ['silver', 'gold', fair.mul(Q.int(10))] as const;
      const p = powerWith(plainText(n), k, rung, base + i);
      if (p) return deal(p, fair, { ...coin, line: rung === 2 ? `I’d like it all in ${to} coins, friend. How many is that?` : 'I count in silver, friend. What is that in gold?', story: `The price is ${plainText(n)} ${from}. ${rung === 2 ? `${word(k === 1 ? '10' : '100')} ${to} coins make 1 gold coin. How many ${to} coins is the price?` : 'Ten silver coins make 1 gold coin. How much gold is the price?'}` });
    }
  }
  // One stick or potato weighs a few ounces, so a bundle of 100 makes sense.
  const light = rung === 2 ? powerWith(`${r.int(1, 9)}.${r.chance(0.5) ? '' : r.int(0, 9)}${r.int(1, 9)}`, r.pick([1, 2, 3]), 2, base) : null;
  const p = light ?? generate('p10', rung, base), [a] = p.spec.args, fair = price();
  const ten = tenIn(p);
  return deal(p, fair, {
    ...crate, line: 'I packed it myself, so I’m almost sure of my count. Check it for me?',
    story: p.spec.op === 'pow10' ? `Hank’s crate is marked ${ten} ${g.small}. How many ${g.small} is that?`
      : p.spec.op === 'div' ? `Hank shares ${a} pounds of ${g.small} equally into ${ten} ${g.packs}. How many pounds go in each ${g.pack}?`
        : rung === 1 ? `Hank packed ${a} ${g.packs}, with ${ten} ${g.small} in each one. How many ${g.small} is that?`
          : `Each ${g.one} weighs ${a} ounces, and Hank packs ${ten} of them. How many ounces is that?`,
  });
}

/** The power of ten in a problem, as it's written there: 100, or 10². */
const tenIn = (p: Problem): string => (p.rung === 4 ? (p.spec.op === 'pow10' ? p.ask.split(' ')[0] : p.ask.split(' × ')[1].split(' ')[0]) : Q.dec(p.spec.args[1] ?? '1').toDecimal());

/** What Rusty's scouts bring back from a resource spot, with the problem's own numbers (mathmove.ts claimProblem). */
export function claimStory(p: Problem, kind: 'sawmill' | 'pit'): string {
  const [a, b] = p.spec.args, place = kind === 'sawmill' ? 'sawmill' : 'stone pit', small = kind === 'sawmill' ? 'logs' : 'blocks', one = small.slice(0, -1);
  if (p.skill === 'round') return `The trail to the ${place} is ${a} miles long. The map has room for the nearest ${['whole number', 'tenth', 'hundredth'][Number(b)]}.`;
  if (p.skill === 'pv') return a.includes('.') ? `The ${place}’s scale says ${a} tons of ${small}.` : `The ${place}’s tally says ${Q.dec(a).toDecimal()} ${small}.`;
  if (p.skill === 'p10') {
    const ten = tenIn(p);
    return p.spec.op === 'pow10' ? `A sign says the ${place} has ${ten} ${small} in its yard. How many ${small} is that?`
      : p.spec.op === 'div' ? `The crew loads ${a} tons of ${small} equally onto ${ten} wagons. How many tons go on each wagon?`
        : p.rung === 1 ? `The yard has ${a} stacks, with ${ten} ${small} in each one. How many ${small} is that?`
          : `Each ${one} weighs ${a} pounds, and the yard holds ${ten} of them. How many pounds is that?`;
  }
  if (p.skill === 'divd' && p.spec.op === 'div') {
    return b.includes('.') ? `The yard has ${a} tons of ${small}, and each cart carries ${b} tons. How many cartloads is that?`
      : a.includes('.') ? `The crew shares ${a} tons of ${small} equally among ${b} wagons. How many tons go on each wagon?` : `The crew shares ${Q.dec(a).toDecimal()} ${small} equally among ${b} wagons. How many ${small} go on each wagon?`;
  }
  return '';
}
