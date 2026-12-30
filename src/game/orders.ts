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
 *   - a price written in words or in pieces, to put in numbers      (KY.5.NBT.3a, M4b)
 *   - a price or a weight to round for his sign                      (KY.5.NBT.4, M4b)
 *   - a load to share out so that every town gets the same           (KY.5.NF.3, once Lesson 18 opens)
 *   - a load to share out, or bags to fill, in decimals              (KY.5.NBT.7 ÷, once Lesson 17 opens; M3c)
 *   - part of a load, or groups of part of a crate                   (KY.5.NF.4a, once Lesson 19 opens)
 *   - a piece of cloth to measure                                    (KY.5.NF.4b, once Lesson 20 opens)
 *   - sacks to size up without multiplying                           (KY.5.NF.5, once Lesson 21 opens)
 *   - your town's part of his flour, or what's left                  (KY.5.NF.6, once Lesson 22 opens)
 *   - pepper to pack in little jars                                  (KY.5.NF.7, once Lesson 23 opens)
 *
 * Right (even on a second try, or after 💡) makes the trade at the fair price. After two misses Hank
 * does the counting, and he rounds in his own favor: a quarter of a gold piece. The trade still happens.
 * A price stays in the trade's gold band, so the realm's economy doesn't depend on the student's level.
 */
import { Q, truncTo } from '../math/rational';
import { rng } from '../math/rng';
import { addSubWith, generate, nineKind, nineNumber, powerWith, roundWith, writeWith } from '../math/generators';
import { DEFAULT_PACKS } from '../math/skills';
import type { Problem } from '../math/problem';
import { daySeed, dealProblem, hankPitch, leastPracticed, offers, openSkills, rungFor, type At } from './mathmove';
import { plainText, splitFor } from './reports';
import { PLOTS, PORTIONS, SHARED, SIZES, shareWords, tenIn, wordsFrom, type Words } from './tales';
import { AMOUNTS_AT, PIECES_AT } from './fractales';
import { GOODS_TRADED, TRADES, goldOf, type Good, type Realm, type TradeId } from './realm';

export type OrderSkill = 'cmp' | 'p10' | 'pv' | 'addsub' | 'read' | 'round' | 'share' | 'fmul' | 'farea' | 'scale' | 'divd' | 'fword' | 'udiv';
export const ORDER_SKILLS: OrderSkill[] = ['share', 'fmul', 'farea', 'scale', 'fword', 'udiv', 'divd', 'p10', 'pv', 'addsub', 'read', 'round', 'cmp'];
/** What Hank keeps for himself when he does the counting. */
export const HANKS_CUT = Q.of(1, 4);

export interface Order {
  skill: OrderSkill;
  problem: Problem;
  fair: Q; // the price when the student works it out
  hanks: Q; // the price after two misses
  line: string; // what Hank says
  story: string;
  words?: (q: Problem) => Words | null; // a story that asks the question itself
}

/** What the market's card says about a good's order today. Buying it and selling it ask for the same skill. */
export const ASKS: Record<OrderSkill, string> = {
  cmp: '🔍 He has two prices. Find the better one.',
  addsub: '🧾 Work out the bill, the change or the pay.',
  pv: '🏷️ Read his price tag, or check his tally.',
  p10: '📦 Count by 10s, 100s and 1,000s.',
  read: '✏️ Put a price he wrote out into numbers.',
  round: '🪧 Round a number to fit his sign.',
  share: '🍎 Share a load so every town gets the same.',
  fmul: '🍈 Find a fraction of what’s on his wagon.',
  farea: '🧵 Measure a piece of his cloth.',
  scale: '🔀 Size up his new sacks, without multiplying.',
  divd: '⚖️ Share out a load, or fill his bags.',
  fword: '🌾 Work out your part of his flour.',
  udiv: '🫙 Pack his pepper in little jars.',
};

/** Small things to count in crates, and the two kinds he pays for when he buys. */
const GOODS: Record<Good, { small: string; one: string; pack: string; packs: string; kinds: [string, string] }> = {
  wood: { small: 'sticks', one: 'stick', pack: 'bundle', packs: 'bundles', kinds: ['long logs', 'short logs'] },
  stone: { small: 'pebbles', one: 'pebble', pack: 'sack', packs: 'sacks', kinds: ['big blocks', 'small blocks'] },
  food: { small: 'potatoes', one: 'potato', pack: 'sack', packs: 'sacks', kinds: ['potatoes', 'berries'] },
};

/** Which skill each good's order asks for today: the least recently practiced first, and the same all day. */
export function ordersToday(realm: Realm, packs: string[] = DEFAULT_PACKS): Partial<Record<Good, OrderSkill>> {
  if (realm.traded.day === realm.day && realm.traded.asks) return realm.traded.asks as Partial<Record<Good, OrderSkill>>;
  const open = openSkills(packs), kinds = GOODS_TRADED;
  const list = leastPracticed(realm, ORDER_SKILLS.filter((s) => open.includes(s)), 0x0de5) as OrderSkill[];
  return Object.fromEntries(kinds.map((_, i) => [kinds[(i + realm.day) % kinds.length], list.length ? list[i % list.length] : 'cmp']));
}

/** Keep today's orders in the realm, so practicing something doesn't swap them. */
export function keepOrders(realm: Realm, packs: string[] = DEFAULT_PACKS): Realm {
  if (realm.traded.day === realm.day && realm.traded.asks) return realm;
  return { ...realm, traded: { day: realm.day, kinds: realm.traded.day === realm.day ? realm.traded.kinds : [], asks: ordersToday(realm, packs) } };
}

const withCut = (kind: TradeId, fair: Q): Q => (TRADES[kind].verb === 'buy' ? fair.add(HANKS_CUT) : fair.sub(HANKS_CUT));
const word = (n: string) => ({ '10': 'Ten', '100': 'One hundred', '1000': 'One thousand' })[n] ?? n;

/** `at`: an order from another step, with other numbers, for Hank's own work to be checked (M3a). */
export function orderAt(realm: Realm, kind: TradeId, at: At, packs: string[] = DEFAULT_PACKS): Order | null {
  const skill = ordersToday(realm, packs)[TRADES[kind].good] ?? 'cmp';
  return skill === 'cmp' ? null : madeOrder(realm, kind, skill, packs, at);
}

export function hankOrder(realm: Realm, kind: TradeId, packs: string[] = DEFAULT_PACKS): Order {
  const skill = ordersToday(realm, packs)[TRADES[kind].good] ?? 'cmp', made = skill === 'cmp' ? null : madeOrder(realm, kind, skill, packs);
  if (made) return made;
  const p = dealProblem(realm, kind, packs), o = offers(p, kind), [a, b] = p.spec.args, t = TRADES[kind], buy = t.verb === 'buy';
  return {
    skill: 'cmp', problem: p, fair: o.better, hanks: o.worse, line: hankPitch(realm, kind, p).line,
    story: `Hank ${buy ? 'sells' : 'buys'} ${t.amount} ${t.good}. One offer is ${a} gold, and the other is ${b} gold. You want to ${buy ? 'pay less' : 'be paid more'}.`,
  };
}

function madeOrder(realm: Realm, kind: TradeId, skill: OrderSkill, packs: string[], at?: At): Order | null {
  const t = TRADES[kind], g = GOODS[t.good], buy = t.verb === 'buy', band = Number(t.band), rung = at?.rung ?? rungFor(realm, skill, packs);
  const base = (daySeed(realm, 0x0c0d + kind.length * 101 + skill.charCodeAt(0)) + (at?.salt ?? 0) * 7717) >>> 0, r = rng(base || 1);
  const price = () => Q.int(band).add(Q.of(r.int(15, 95), 100)); // 2.15 to 2.95 gold for wood
  const deal = (problem: Problem | null, fair: Q, rest: Pick<Order, 'line' | 'story' | 'words'>): Order | null =>
    (problem ? { skill, problem, fair, hanks: withCut(kind, fair), ...rest } : null);
  const goods = `${t.amount} ${t.good}`;

  if (skill === 'addsub') {
    for (let i = 0; i < 60; i++) {
      const total = truncTo(price(), rung <= 2 ? 1 : 2);
      // Your change: you hand Hank a little more than the price, never more gold than you have.
      if (buy && r.chance(0.5)) {
        const hand = rung === 5 ? Q.int(total.floor() + r.int(1, 7)) : total.add(Q.int(r.int(0, 3))).add(Q.of(r.int(1, 9), rung === 3 ? 100 : 10));
        const paid = rung === 4 ? truncTo(hand, 1) : hand;
        if (paid.gt(goldOf(realm))) continue;
        const p = addSubWith(plainText(paid), plainText(total), 'sub', rung, base + i);
        if (p) return deal(p, total, { line: 'Here’s your order, friend. Count your change before you go!', story: `The ${t.good} costs ${plainText(total)} gold. You hand Hank ${plainText(paid)} gold. How much change should you get back?` });
        continue;
      }
      const p = splitFor(total, rung, r, base + i * 53, 1); // the wagon ride costs less than 2 gold
      if (!p) continue;
      const add = p.spec.op === 'add', [a, b] = add && Q.dec(p.spec.args[0]).lt(Q.dec(p.spec.args[1])) ? [p.spec.args[1], p.spec.args[0]] : p.spec.args;
      return deal(p, total, {
        line: add ? 'Two things on this bill, friend. What do they come to?' : buy ? 'I’m feeling kind today: money off!' : 'I pay well, but the wagon ride isn’t free.',
        story: buy
          ? add ? `Hank’s bill for ${goods}: ${a} gold for the ${t.good} and ${b} gold for the wagon ride. What’s the total?` : `Hank’s price for ${goods} is ${a} gold, and he takes ${b} gold off. What do you pay?`
          : add ? `Hank pays ${a} gold for the ${g.kinds[0]} and ${b} gold for the ${g.kinds[1]}. How much does he pay in all?` : `Hank’s price is ${a} gold, but he keeps ${b} gold for the wagon ride. How much do you get?`,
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
          : f ? `Hank’s scale says the ${t.good} weighs ${num} pounds.` : `Hank’s tally says ${Q.dec(num).toDecimal()} ${g.small}.`,
      });
    }
    return null;
  }

  if (skill === 'read') { // what he wrote is the price, until the step that needs thousandths: then it's a weight
    for (let i = 0; i < 60; i++) {
      const fair = truncTo(price(), rung === 1 ? 1 : 2), num = rung === 4 ? fair.add(Q.of(r.int(1, 9), 1000)) : rung === 2 && r.chance(0.6) ? Q.int(band).add(Q.of(r.int(2, 9), 100)) : fair;
      const p = writeWith(plainText(num), rung, base + i);
      if (p) return deal(p, rung === 4 ? fair : num, {
        line: `My sign painter charges by the number, friend, so I write mine out in ${rung === 3 ? 'pieces' : 'words'}. Can you still read it?`,
        story: rung === 4 ? `Hank’s label writes out how many tons of ${t.good} are on his wagon.` : `Hank’s sign writes out the price of ${goods}, in gold.`,
      });
    }
    return null;
  }
  if (skill === 'round') {
    for (let i = 0; i < 60; i++) {
      const fair = truncTo(price(), 2), weighs = rung === 3 || (rung === 4 && i % 4 < 3), place = rung === 4 ? (weighs ? 2 : 1) : rung - 1;
      const num = !weighs ? fair : rung === 3 ? fair.add(Q.of(r.int(1, 9), 1000)) : Q.dec(nineNumber(r, plainText(Q.int(band)), 2, nineKind(r))), p = roundWith(plainText(num), place, rung, base + i);
      const to = ['whole number', 'tenth', 'hundredth'][place];
      if (p) return deal(p, fair, {
        line: `Small sign, big numbers! Help me fit this one on, friend. ${weighs ? 'Close enough is close enough!' : `Don’t worry, ${buy ? 'you' : 'I'} still pay by the coin.`}`,
        story: weighs ? `Hank’s wagon holds ${plainText(num)} tons of ${t.good}. His sign has room for the nearest ${to}.` : `Hank’s price for ${goods} is ${plainText(fair)} gold. His sign has room for the nearest ${to}.`,
      });
    }
    return null;
  }
  if (skill === 'share') return deal(generate('share', rung, base), price(), { line: 'Every town on my road gets the same, friend. Fair is fair! Help me split the load?', story: 'Work out the shares, and Hank’s price is fair too.', words: (q) => shareWords(SHARED.hank, q) });
  if (skill === 'fmul') return deal(generate('fmul', rung, base), price(), { line: 'I know what’s on my wagon, friend. I just don’t know what part of it is spoken for!', story: 'Work it out, and Hank’s price is fair too.', words: (q) => wordsFrom(PORTIONS.hank, q) });
  if (skill === 'farea') return deal(generate('farea', rung, base), price(), { line: 'Finest cloth on the road! I sell it by the square yard, so somebody has to measure it.', story: 'Measure the cloth, and Hank’s price is fair too.', words: (q) => wordsFrom(PLOTS.hank, q) });
  if (skill === 'scale') return deal(generate('scale', rung, base), price(), { line: 'New sacks, friend! Some hold more, some hold less, and I can never keep them straight.', story: 'Size them up, and Hank’s price is fair too.', words: (q) => wordsFrom(SIZES.hank, q) });
  if (skill === 'fword') return deal(generate('fword', rung, base), price(), { line: 'It’s all on the wagon, friend. Read the order slowly: does it say part of it, or how many pounds?', story: 'Work it out, and Hank’s price is fair too.', words: (q) => wordsFrom(AMOUNTS_AT.hank, q) });
  if (skill === 'udiv') return deal(generate('udiv', rung, base), price(), { line: 'Little jars sell best, friend! But I can never tell how many I’ll need.', story: 'Work it out, and Hank’s price is fair too.', words: (q) => wordsFrom(PIECES_AT.hank, q) });
  if (skill === 'divd') {
    const p = generate('divd', rung, base), [a, b] = p.spec.args, n = Q.dec(a).toDecimal(), pounds = n === '1' ? '1 pound' : `${n} pounds`;
    return deal(p, price(), {
      line: 'I weigh it, I pack it, and I sell it. The packing is where I lose count!',
      story: p.spec.op !== 'div' ? `Hank has ${pounds} of pepper, and each bag holds ${b} pounds.`
        : b.includes('.') ? `Hank has ${pounds} of pepper, and each bag holds ${b} pounds. How many bags does he fill?`
          : a.includes('.') ? `Hank shares ${pounds} of pepper equally into ${b} jars. How many pounds go in each jar?`
            : `Hank shares ${n} ${g.small} equally into ${b} ${g.packs}. How many ${g.small} go in each ${g.pack}?`,
    });
  }

  // p10: a crate counted by 10s, or the same price in other coins
  if ((rung === 2 || rung === 3) && r.chance(0.6)) {
    for (let i = 0; i < 60; i++) {
      const k = rung === 2 ? r.pick([1, 2]) : 1, fair = truncTo(price(), k === 1 && rung === 2 ? 1 : 2);
      const [from, to, n] = rung === 2 ? ['gold', k === 1 ? 'silver' : 'copper', fair] as const : ['silver', 'gold', fair.mul(Q.int(10))] as const;
      const p = powerWith(plainText(n), k, rung, base + i);
      if (p) return deal(p, fair, { line: rung === 2 ? `I’d like it all in ${to} coins, friend. How many is that?` : 'I count in silver, friend. What is that in gold?', story: `The price is ${plainText(n)} ${from}. ${rung === 2 ? `${word(k === 1 ? '10' : '100')} ${to} coins make 1 gold coin. How many ${to} coins is the price?` : 'Ten silver coins make 1 gold coin. How much gold is the price?'}` });
    }
  }
  // One stick or potato weighs a few ounces, so a bundle of 100 makes sense.
  const light = rung === 2 ? powerWith(`${r.int(1, 9)}.${r.chance(0.5) ? '' : r.int(0, 9)}${r.int(1, 9)}`, r.pick([1, 2, 3]), 2, base) : null;
  const p = light ?? generate('p10', rung, base), [a] = p.spec.args, fair = price();
  const ten = tenIn(p);
  return deal(p, fair, {
    line: 'I packed it myself, so I’m almost sure of my count. Check it for me?',
    story: p.spec.op === 'pow10' ? `Hank’s crate is marked ${ten} ${g.small}. How many ${g.small} is that?`
      : p.spec.op === 'div' ? `Hank shares ${a} pounds of ${g.small} equally into ${ten} ${g.packs}. How many pounds go in each ${g.pack}?`
        : rung === 1 ? `Hank packed ${a} ${g.packs}, with ${ten} ${g.small} in each one. How many ${g.small} is that?`
          : `Each ${g.one} weighs ${a} ounces, and Hank packs ${ten} of them. How many ounces is that?`,
  });
}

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
    return b.includes('.') ? `The yard has ${a === '1' ? '1 ton' : `${a} tons`} of ${small}, and each cart carries ${b} tons. How many cartloads is that?`
      : a.includes('.') ? `The crew shares ${a} tons of ${small} equally among ${b} wagons. How many tons go on each wagon?` : `The crew shares ${Q.dec(a).toDecimal()} ${small} equally among ${b} wagons. How many ${small} go on each wagon?`;
  }
  return '';
}
