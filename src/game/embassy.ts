/**
 * Verde · gifts and treaties with a neighbor, and the math they bring (M3b) [Sean 12/23: "Sign peace treaties, Send
 * gifts to win them over"]. Rules only. Who the neighbors are, where they live and how they meet: rivals.ts.
 *
 * Every gift and every treaty shares something out (KY.5.NF.3, a fraction is a division), once Lesson 18 has begun.
 * Until then they ask for math that's already open, about the same gift or the same border. Right, even on a second
 * try or after 💡, adds 1 trust. A miss never locks anyone out: the gift still arrives, and the treaty is still signed.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import type { SkillId } from '../math/problem';
import { DEFAULT_PACKS } from '../math/skills';
import type { RulerChoice } from './data';
import { UNITS, type UnitId } from './army';
import { growRivals } from './growing';
import { atWar, warMorning } from './war';
import { helper, marching } from './aid';
import { BRANCH_TRUST, branchTo, hexArrives, lifted, spellMorning } from './across';
import { spell } from './spells';
import { ageOf, isOpen } from './opens';
import { firstUnit, foodOf, goldOf, storesText, welcome, type Realm } from './realm';
import { daySeed, leastPracticed, openSkills } from './mathmove';
import { plot, portions, shares, sizes, storyProblem, type EventProblem, type Tales } from './tales';
import { num } from './sums';
import { AMOUNTS_WITH, PIECES_WITH } from './fractales';
import { FRIEND_NEEDS, GIFT_REST, MAP_SIGHT, MEET_GAP, RIVALS, SQUAD, TRUST_MOST, WATCH, atPeace, change, gateOf, letterDay, levelOf, lift, meet, meetIfSeen, metRivals, rival, type GiftId, type Rival, type RivalId } from './rivals';

export interface Gift { id: GiftId; icon: string; name: string; cost: { gold?: string; food?: string; wood?: number; stone?: number } }
export const GIFTS: Gift[] = [
  { id: 'food', icon: '🧺', name: 'A picnic', cost: { food: '6' } },
  { id: 'wood', icon: '🪵', name: 'Good lumber', cost: { wood: 4 } },
  { id: 'stone', icon: '🪨', name: 'Cut stone', cost: { stone: 3 } },
  { id: 'fancy', icon: '🎁', name: 'Something fancy', cost: { gold: '1.5' } },
];

/** The morning's part (events.ts): a neighbor met, a messenger, a treaty that has run out, or a friend's soldiers who had no room before. */
export function rivalMorning(before: Realm, ruler: RulerChoice, war = true): { realm: Realm; news: string[] } { // `war`: off in some tests
  const grown = growRivals(before), r0 = grown.realm; // their realms grow from day 1, under the fog (M3d)
  if (!r0.towns.length || !isOpen(r0, 'rivals')) return { realm: r0, news: [] };
  const fresh = (x: Realm) => (x.rivals ?? []).some((v) => v.hello || (v.met !== undefined && x.day < v.met + MEET_GAP)); // one new face at a time (M3i); a ruler who walks up to a gate is met on the spot
  let r = fresh(r0) ? r0 : meetIfSeen(r0, ruler);
  const news: string[] = [...grown.news], v = (r.rivals ?? []).find((x) => x.met === undefined && ageOf(r) >= letterDay(x.id, gateOf(r, x.id)));
  if (v && !fresh(r)) r = meet(r, ruler, v, 'letter');
  for (const x of metRivals(r)) {
    if (x.peace && x.peace.until === r.day) news.push(`📜 Your treaty with ${RIVALS[x.id].name} ran out. You can sign a new one.`);
    const s = squad(r, x.id);
    if (s) { r = s.realm; news.push(s.line); }
  }
  if (r.magic?.sent) { const x = branchArrives(r); r = x.realm; news.push(...x.news); }
  if (r.magic?.hexed) { const x = hexArrives(r); r = x.realm; news.push(...x.news); } // the student's hex takes hold (M3g)
  if (war) { // letters, marches and offers of peace (M3e)
    const was = marching(r), x = warMorning(r), friend = marching(x.realm) && !was ? helper(x.realm) : undefined;
    r = x.realm; news.push(...x.news);
    if (friend) news.push(`🤝 ${RIVALS[friend.id].name} could turn some of them round. Ask a friend for help!`); // (M3i, aid.ts)
  }
  if (war) { const x = spellMorning(r, ruler); r = x.realm; news.push(...x.news); } // their enchantments (M3f)
  return { realm: r, news };
}

/** The Olive Branch lands on a neighbor's windowsill (M3f): trust, or some of the hurt mended first. */
export function branchArrives(r0: Realm): { realm: Realm; news: string[] } {
  const { sent: _s, ...magic } = r0.magic!, v = branchTo(r0), r: Realm = { ...r0, magic }, s = spell('olive-branch')!;
  if (!v) return { realm: r, news: [`${s.icon} The Olive Branch came home. Nobody answers their window during a war.`] };
  const def = RIVALS[v.id], t = trusted(v, [BRANCH_TRUST], 'This branch'), x = rest(change(r, v.id, { trust: t.trust, branch: r.day, ...(t.grudge === undefined ? {} : { grudge: t.grudge || undefined }) }), v.id, v);
  return { realm: x.realm, news: [`${s.icon} An Olive Branch bloomed on ${def.name}’s windowsill. ${t.mend ?? `${def.name}’s trust: ${t.sum}.`}`, ...(x.level ? [x.level] : []), ...x.more] };
}

/* ---------------------------------------------------------------- trust */

/**
 * "4 + 2 + 1 = 7": trust before, what each part added, and after. It stops at 12. A broken promise is mended first
 * (M3e) [Sean 12/23: "almost ensure that the rival will never trust them again without substantial gifts"]: "12 − 3 = 9
 * left to mend", and trust grows only with what's left over.
 */
function trusted(v: Rival, adds0: number[], what = 'This gift'): { trust: number; sum: string; grudge?: number; mend?: string } {
  if (v.grudge) {
    const n = adds0.reduce((a, b) => a + b, 0), used = Math.min(v.grudge, n), left = v.grudge - used, over = n - used, parts = adds0.filter((x) => x > 0), t = trusted({ ...v, grudge: undefined }, [over]);
    const mend = !n ? undefined : `💔 ${what} mends ${parts.length > 1 ? `${parts.join(' + ')} = ${n}` : n} of the hurt feelings${over ? `, and only ${used} ${used === 1 ? 'was' : 'were'} left: ${n} − ${used} = ${over} for trust` : `: ${v.grudge} − ${used} = ${left} left to mend`}.`;
    return { ...t, grudge: left, ...(mend ? { mend } : {}) };
  }
  const adds = adds0, all = v.trust + adds.reduce((a, b) => a + b, 0), trust = Math.min(TRUST_MOST, all), parts = adds.filter((n) => n > 0);
  return { trust, sum: parts.length ? `${[v.trust, ...parts].join(' + ')} = ${all}${all > trust ? `, and ${TRUST_MOST} is the most` : ''}` : String(trust) };
}

/** A true friend sends soldiers of their own people, once, as soon as there's room for them. */
export function squad(r: Realm, id: RivalId): { realm: Realm; line: string; unit: UnitId } | null {
  const v = rival(r, id), def = RIVALS[id], unit = firstUnit(def.people);
  if (v.trust < FRIEND_NEEDS || v.helped) return null;
  const x = welcome(r, unit, SQUAD);
  if (x.where === null) return null; // no room anywhere: they wait for it
  return { realm: change(x.realm, id, { helped: true }), unit, line: `${UNITS[unit].icon} ${def.name}: “${def.says.squad}” ${SQUAD} ${UNITS[unit].plural} join ${x.where ? `the garrison of ${x.where}` : 'your army'}.` };
}

/* ---------------------------------------------------------------- the math of a gift or a treaty */

/** {R} is the neighbor's name. A gift's crates and a treaty's riverbank are shared out, or part of them is found; before Lesson 18, the same gift and the same border ask for math that's already open. */
export type RivalTale = 'gift' | 'treaty' | 'peace' | 'spell' | 'aid';
export const RIVAL_TALES: Record<RivalTale, Tales> = {
  gift: {
    scale: sizes('The first ribbon for {R}’s gift is {a:yard} long. The cards show how long three more are.',
      ['Red ribbon', 'Blue ribbon', 'Gold ribbon'], 'Three ribbons for {R}’s gift were each {a:yard} long. BB has been trimming some and sewing more onto others.'),
    share: shares('crates', 'crews', '{R} shares your gift equally: {a} crates for {b} crews. How many crates does each crew get?',
      '{R} shares your {a} gift crates equally, and each crew gets {b:crate}. How many crews are there?',
      '{R}’s {a} crews share your gift equally, and each crew gets {b:crate}. How many crates did you send?'),
    fmul: portions(['{R} has {a} crews, and each one gets {b:crate} of your gift. How many crates is that?', 'crates'], ['You send {b} crates, and {a} of them go to {R}’s other town. How many crates is that?', 'crates'],
      ['The road to {R}’s town is {b} miles long, and the gift wagon has gone {a} of it. How many miles has it gone?', 'miles'], ['{R} opens {b:crate} of your gift and gives {a} of it to one crew. How many crates does that crew get?', 'crates']),
    mulw: [
      { on: 'groups', kind: 'groups', text: '{R} has {a} crews, and you want to send each crew {b} pounds of your gift. How many pounds should the wagon carry?', unit: 'pounds' },
      { on: 'by', kind: 'groups', text: 'The gift wagon rolls {b} miles every hour. How many miles does it go in {a} hours?', unit: 'miles' }],
    addsub: [
      { on: 'add', kind: 'join', text: 'The gift weighs {a} pounds, and its box and ribbon weigh {b} pounds. How many pounds will the wagon carry?', unit: 'pounds' },
      { on: 'sub', kind: 'part', text: 'The gift box weighs {a} pounds when it’s full. The gift inside weighs {b} pounds. How many pounds does the empty box weigh?', unit: 'pounds' }],
  },
  treaty: {
    scale: sizes('On the old map, the border is {a:mile} long. The cards show how long it is on three new maps.',
      ['Map A', 'Map B', 'Map C'], 'Three border roads were each {a:mile} long. You and {R} moved them around on the map.', ['North road', 'River road', 'Hill road']),
    share: shares('miles', 'towns', 'The treaty shares {a} miles of riverbank equally among {b} towns. How many miles does each town look after?',
      'The treaty shares {a} miles of riverbank equally, and each town looks after {b:mile}. How many towns are there?',
      '{a} towns share the riverbank equally, and each town looks after {b:mile}. How many miles of riverbank are in the treaty?'),
    fmul: portions(['The treaty builds {a} bridges, and each one takes {b:ton} of stone. How many tons of stone is that in all?', 'tons'], ['The border has {b} watchtowers, and {a} of them are yours. How many watchtowers is that?', 'watchtowers'],
      ['The river road is {b} miles long, and your realm looks after {a} of it. How many miles is that?', 'miles'], ['A marsh on the border is {b:mile} long, and a path crosses {a} of it. How many miles long is the path?', 'miles']),
    farea: plot('Both realms will share a meadow {a:mile} long and {b:mile} wide. How many square miles is the meadow?', 'square miles'),
    mulw: [
      { on: 'groups', kind: 'groups', text: 'The treaty builds {a} bridges, and each one takes {b} tons of stone. How many tons of stone is that in all?', unit: 'tons' },
      { on: 'by', kind: 'area', text: 'Both realms will share a meadow {a} miles long and {b} miles wide. How many square miles is the meadow?', unit: 'square miles' }],
    addsub: [
      { on: 'add', kind: 'join', text: 'Your side of the river road is {a} miles long, and {R}’s side is {b} miles long. How many miles long is the whole road?', unit: 'miles' },
      { on: 'sub', kind: 'part', text: 'The river road is {a} miles long. Your realm looks after {b} miles of it. How many miles does {R} look after?', unit: 'miles' }],
  },
  // Making peace after a war (M3e): everybody goes home, and the terms need their numbers.
  peace: {
    scale: sizes('The old border fence is {a:foot} tall. The cards show three plans for a new one.',
      ['Plan A', 'Plan B', 'Plan C'], 'Three border fences were each {a:foot} tall. The truce changes how tall they can be.', ['North fence', 'River fence', 'Hill fence']),
    share: shares('miles', 'patrols', 'The truce shares {a} miles of border road equally among {b} patrols. How many miles does each patrol walk?',
      'The truce shares {a} miles of border road equally, and each patrol walks {b:mile}. How many patrols are there?',
      '{a} patrols share the border road equally, and each one walks {b:mile}. How many miles long is the border road?'),
    fmul: portions(['{a} wagons take soldiers home, and each one needs {b:bag} of oats for its ponies. How many bags is that in all?', 'bags'], ['There are {b} tents at the border, and {a} of them come down today. How many tents is that?', 'tents'],
      ['The road home is {b} miles long, and {R}’s army has marched {a} of it. How many miles have they marched?', 'miles'], ['The camp takes up {b:mile} of the road, and tents cover {a} of that. How many miles of the road do the tents cover?', 'miles']),
    farea: plot('Both sides give back a field {a:mile} long and {b:mile} wide. How many square miles is the field?', 'square miles'),
    mulw: [
      { on: 'groups', kind: 'groups', text: 'The truce sends {a} wagons home, and each one carries {b} tons of tents. How many tons of tents is that in all?', unit: 'tons' },
      { on: 'by', kind: 'area', text: 'Both sides give back a field {a} miles long and {b} miles wide. How many square miles is the field?', unit: 'square miles' }],
    addsub: [
      { on: 'add', kind: 'join', text: 'Your army marches {a} miles home, and {R}’s army marches {b} miles home. How many miles do the two armies march in all?', unit: 'miles' },
      { on: 'sub', kind: 'part', text: 'The border road is {a} miles long, and tents cover {b} miles of it. How many miles of the road are clear?', unit: 'miles' }],
  },
  // Breaking a neighbor's enchantment (M3f), told by Cornelius: every lock is a problem.
  spell: {
    scale: sizes('The first chain on the lock is {a:foot} long. The cards show how long three more chains are.',
      ['Silver chain', 'Gold chain', 'Iron chain'], 'Three chains were each {a:foot} long. The spell keeps stretching some and shrinking some.'),
    share: shares('jars', 'lanterns', 'Cornelius shares {a} jars of moonlight equally among {b} lanterns. How many jars does each lantern get?',
      'Cornelius shares {a} jars of moonlight equally, and each lantern gets {b:jar}. How many lanterns are there?',
      '{a} lanterns share the moonlight equally, and each one gets {b:jar}. How many jars of moonlight are there?'),
    fmul: portions(['{a} candles ring the spell, and each one burns {b:cup} of wax. How many cups of wax is that in all?', 'cups'], ['The spell is tied with {b} knots, and {a} of them are loose. How many knots is that?', 'knots'],
      ['The spell’s thread is {b} yards long, and Cornelius has unwound {a} of it. How many yards has he unwound?', 'yards'], ['Cornelius has {b:cup} of moon water, and he pours {a} of it on the lock. How many cups does he pour?', 'cups']),
    farea: plot('Cornelius chalks a box {a:yard} long and {b:yard} wide around the lock. How many square yards is the box?', 'square yards'),
    mulw: [
      { on: 'groups', kind: 'groups', text: '{a} candles ring the spell, and each one burns {b} ounces of wax. How many ounces of wax is that in all?', unit: 'ounces' },
      { on: 'by', kind: 'groups', text: 'The spell unwinds {b} yards of thread every hour. How many yards unwind in {a} hours?', unit: 'yards' }],
    addsub: [
      { on: 'add', kind: 'join', text: 'The spell is woven from {a} yards of silver thread and {b} yards of gold thread. How many yards of thread is that in all?', unit: 'yards' },
      { on: 'sub', kind: 'part', text: 'The spell’s thread is {a} yards long, and Cornelius has unwound {b} yards of it. How many yards are still wound up?', unit: 'yards' }],
  },
  // A friend's scouts, racing to lead another ruler's army the wrong way (M3i, aid.ts).
  aid: {
    scale: sizes('The main road to the gate is {a:mile} long. The cards show how long {R}’s three back roads are.',
      ['Forest road', 'River road', 'Hill road'], 'Three roads to the gate were each {a:mile} long. {R}’s scouts cut across some, and floods made others longer.'),
    share: shares('sacks', 'scouts', '{R} shares {a} sacks of trail mix equally among {b} scouts. How many sacks does each scout get?',
      '{R} shares {a} sacks of trail mix equally, and each scout gets {b:sack}. How many scouts are there?',
      '{a} scouts share {R}’s trail mix equally, and each one gets {b:sack}. How many sacks of trail mix are there?'),
    fmul: portions(['{R} sends {a} scouts, and each one carries {b:sack} of acorns. How many sacks is that in all?', 'sacks'], ['{R} has {b} scouts, and {a} of them set out tonight. How many scouts is that?', 'scouts'],
      ['The shortcut is {b} miles long, and {R}’s scouts have run {a} of it. How many miles have they run?', 'miles'], ['Fog covers {b:mile} of the road, and {R}’s scouts hide along {a} of that. How many miles of the road do they hide along?', 'miles']),
    farea: plot('{R}’s scouts hide in a thicket {a:mile} long and {b:mile} wide. How many square miles is the thicket?', 'square miles'),
    mulw: [
      { on: 'groups', kind: 'groups', text: '{R} sends {a} scouts, and each one carries {b} pounds of rope. How many pounds of rope is that in all?', unit: 'pounds' },
      { on: 'by', kind: 'groups', text: '{R}’s scouts run {b} miles every hour. How many miles do they run in {a} hours?', unit: 'miles' }],
    addsub: [
      { on: 'add', kind: 'join', text: 'The scouts’ first rope is {a} yards long, and the second is {b} yards long. How many yards of rope is that in all?', unit: 'yards' },
      { on: 'sub', kind: 'part', text: 'The shortcut is {a} miles long, and {R}’s scouts have run {b} miles of it. How many miles are left to run?', unit: 'miles' }],
  },
};

for (const k of Object.keys(RIVAL_TALES) as RivalTale[]) Object.assign(RIVAL_TALES[k], { fword: AMOUNTS_WITH[k], udiv: PIECES_WITH[k] }); // Lessons 22 to 24 (M3k)

/** The problem a gift, a treaty, a truce or a friend's help brings today, from the student's own step. The same one all day. */
export function rivalProblem(r: Realm, id: RivalId, what: RivalTale, packs: string[] = DEFAULT_PACKS, more = 0): EventProblem { // more: a second spell to break the same day asks something else
  const open = openSkills(packs), salt = { gift: 0x91f7, treaty: 0x7ea7, peace: 0x3ace, spell: 0x5be1, aid: 0xa1d7 }[what] + more;
  // The newest lessons first (M3c: a fraction of a number and areas join fair shares); before Lesson 18, what's already open.
  const newest = (['share', 'fmul', 'farea', 'scale', 'fword', 'udiv'] as SkillId[]).filter((s) => open.includes(s) && RIVAL_TALES[what][s]);
  // A friend's help is where scaling meets the rivals: once it's open, that's what they ask (M3i).
  const skill: SkillId = what === 'aid' && open.includes('scale') ? 'scale' : leastPracticed(r, newest.length ? newest : (['mulw', 'addsub'] as SkillId[]).filter((s) => open.includes(s)), salt)[0] ?? 'mulw';
  return storyProblem(r, RIVAL_TALES[what], skill, daySeed(r, salt), packs, RIVALS[id].name);
}

/* ---------------------------------------------------------------- gifts */

/** What a neighbor could use this week: one plain good, and it changes every 7 days. */
export function wants(r: Realm, id: RivalId): Gift {
  const g = rng(((r.seed ^ Math.imul(Math.floor((r.day - 1) / 7) + 1, 0x4cf5) ^ RIVALS[id].week) >>> 0) || 1);
  return GIFTS[Math.floor(g.next() * 3)];
}

const costOf = (g: Gift) => ({ gold: Q.dec(g.cost.gold ?? '0'), food: Q.dec(g.cost.food ?? '0'), wood: g.cost.wood ?? 0, stone: g.cost.stone ?? 0 });
export const costWords = (g: Gift): string => (g.cost.gold ? `🪙 ${g.cost.gold} gold` : g.cost.food ? `🍞 ${g.cost.food} food` : g.cost.wood ? `🪵 ${g.cost.wood} wood` : `🪨 ${g.cost.stone} stone`);

/** Why a gift can't go now, or null. */
export function giftProblem(r: Realm, id: RivalId, gift?: GiftId): string | null {
  const v = rival(r, id);
  if (v.met === undefined) return 'You haven’t met yet.';
  if (v.gift !== undefined && r.day < v.gift + GIFT_REST) return `Your last gift went on day ${v.gift}. The next can go on day ${v.gift} + ${GIFT_REST} = ${v.gift + GIFT_REST}.`;
  if (!gift) return null;
  const c = costOf(GIFTS.find((g) => g.id === gift)!);
  if (goldOf(r).lt(c.gold)) return `That takes ${num(c.gold)} gold, and you have ${num(goldOf(r))}.`;
  if (foodOf(r).lt(c.food)) return `That takes ${num(c.food)} food, and the stores have ${num(foodOf(r))}.`;
  if (r.wood < c.wood) return `That takes ${c.wood} wood, and you have ${r.wood}.`;
  if (r.stone < c.stone) return `That takes ${c.stone} stone, and you have ${r.stone}.`;
  return null;
}

export interface Reply { realm: Realm; says: string; shares: string; sum: string; mend?: string; why: string[]; stores: string; more: string[]; level?: string }

/** What they say about the math: fair shares have their own lines, and any other problem is about getting the number right (M3c). */
const aboutMath = (id: RivalId, skill: SkillId, right: boolean): string => { const s = RIVALS[id].says; return skill === 'share' ? (right ? s.fair : s.uneven) : right ? s.exact : s.off; };

/** The gift arrives. Its kind, whether they needed it, and shares worked out right each add trust. */
export function sendGift(r0: Realm, id: RivalId, gift: GiftId, right: boolean, skill: SkillId = 'share'): Reply {
  const problem = giftProblem(r0, id, gift);
  if (problem) throw new Error(problem);
  const v = rival(r0, id), def = RIVALS[id], g = GIFTS.find((x) => x.id === gift)!, c = costOf(g);
  const loved = def.loves.includes(gift), wanted = wants(r0, id).id === gift, t = trusted(v, [loved ? 2 : 1, wanted ? 1 : 0, right ? 1 : 0]);
  let r: Realm = { ...r0, gold: goldOf(r0).sub(c.gold).toJSON(), food: foodOf(r0).sub(c.food).toJSON(), wood: r0.wood - c.wood, stone: r0.stone - c.stone };
  const stores = storesText(r0, r);
  r = change(r, id, { trust: t.trust, gift: r.day, gifts: v.gifts + 1, ...(t.grudge === undefined ? {} : { grudge: t.grudge || undefined }) });
  // An emperor's treaty is paid for in tribute: every gift starts its days over (M3i).
  const until = r.day + def.ways.peace, more = def.ways.tribute && atPeace(r, v) && until > v.peace!.until ? `📜 His treaty starts over: ${r.day} + ${def.ways.peace} = ${until}, so it holds until day ${until}.` : '';
  if (more) r = change(r, id, { peace: { ...v.peace!, until } });
  const why = [`${loved ? 2 : 1} for ${loved ? `a gift ${def.name} loves` : 'the gift'}`, ...(wanted ? ['1 because they needed it'] : []), ...(right ? ['1 for your math'] : [])];
  const after = rest(r, id, v);
  return { ...after, more: [...(more ? [more] : []), ...after.more], says: wanted ? def.says.wanted : loved ? def.says.loved : def.says.plain, shares: aboutMath(id, skill, right), sum: t.sum, why, stores, ...(t.mend ? { mend: t.mend } : {}) };
}

/** After trust changes: a new level, and a true friend's soldiers. */
function rest(r: Realm, id: RivalId, was: Rival): { realm: Realm; more: string[]; level?: string } {
  const now = levelOf(rival(r, id)), up = now.id !== levelOf(was).id ? `${now.icon} ${RIVALS[id].name}: ${now.name}!` : undefined, s = squad(r, id);
  return { realm: s?.realm ?? r, more: s ? [s.line] : [], ...(up ? { level: up } : {}) };
}

/* ---------------------------------------------------------------- the peace treaty */

/** What a treaty gives, in the student's words. */
export const TERMS = (id: RivalId, magic = false): string[] => { const { name, ways } = RIVALS[id]; return [`🕊️ Neither realm will attack the other${magic ? ', or cast spells on it' : ''}.`, ...(ways.tribute ? [`🎁 It lasts ${ways.peace} days, and every gift starts them over.`] : []), `🗺️ You trade maps, and the fog lifts around ${name}’s towns.`, `🥁 ${name}’s scouts turn back ${WATCH} raiders from every band.`]; };

export function treatyProblem(r: Realm, id: RivalId): string | null {
  const v = rival(r, id), def = RIVALS[id];
  if (v.met === undefined) return 'You haven’t met yet.';
  if (atWar(v)) return 'You’re at war. Make peace first.';
  if (atPeace(r, v)) return `Your treaty holds until day ${v.peace!.until}: ${v.peace!.until} − ${r.day} = ${v.peace!.until - r.day} ${v.peace!.until - r.day === 1 ? 'day' : 'days'} left.`;
  const needs = def.ways.trusts;
  if (v.grudge) return `${def.name} signs treaties at ${needs} trust, and gifts have ${v.grudge} to mend first.`;
  if (v.trust < needs) return `${def.name} signs treaties at ${needs} trust: ${needs} − ${v.trust} = ${needs - v.trust} more. A gift helps.`;
  return null;
}

export function signTreaty(r0: Realm, id: RivalId, right: boolean, skill: SkillId = 'share'): Reply {
  const problem = treatyProblem(r0, id);
  if (problem) throw new Error(problem);
  const v = rival(r0, id), def = RIVALS[id], t = trusted(v, [right ? 1 : 0]);
  const free = lifted(r0, id), r = lift(change(free.realm, id, { trust: t.trust, treaties: v.treaties + 1, peace: { from: r0.day, until: r0.day + def.ways.peace } }), v.towns, MAP_SIGHT), x = rest(r, id, v); // their spells over the student end with the signing (M3f)
  return { ...x, more: [...free.lines, ...x.more], says: def.says.signed, shares: aboutMath(id, skill, right), sum: t.sum, why: right ? ['1 for your math'] : [], stores: '' };
}

