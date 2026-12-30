/**
 * Verde · the events' own problems (M2n) [Sean 12/22: "Yes to making the problems fit events as much as possible"].
 *
 * Until now an event borrowed whatever problem was due, so "Is 3/12 more than 1/2?" stopped a toll-road
 * trickster. Now each event names the kinds of math that belong in it, the one practiced longest ago comes
 * up, and the problem is about what's happening: the rope for the woodpile, the tea for the sniffles.
 *
 * For adding, subtracting, multiplying, dividing and fractions, the story is the question, and the bare
 * problem (2.35 + 1.4) doesn't show until 💡 or a miss. So the student has to read it and choose the
 * operation. The hint asks the class flowchart's two questions (Do you know the total? Are there equal
 * groups?), never key words: the stories use "more" and "left" both ways on purpose.
 *
 * Every line is written for its numbers: `when` keeps out numbers that make no sense in it (a knot that
 * takes 9 yards of rope), and another problem from the same step is picked instead.
 */
import { Q } from '../math/rational';
import type { Problem, SkillId, Trap } from '../math/problem';
import { generate, twinOf } from '../math/generators';
import { DEFAULT_PACKS } from '../math/skills';
import { daySeed, leastPracticed, openSkills, reportSkill, rungFor } from './mathmove';
import type { Realm } from './realm';
import { flowOf, groupsOf, type Flow } from './flow';
import { AMOUNTS, PIECES, type About } from './fractales';

/** How the numbers fit together. The class flowchart's two questions sort these into the four operations. */
export type Kind = 'join' | 'part' | 'compare' | 'groups' | 'of' | 'area' | 'split';

/** What the card says for one problem. `ask` replaces the bare problem; `story` sets one up that stays as it is. */
export interface Words { story?: string; ask?: string; setup?: string; unit?: string; kind?: Kind; names?: string[]; flow?: Flow }

export interface Tale { on: string; text: string; unit?: string; kind?: Kind; when?: (a: number, b: number) => boolean; names?: string[]; about?: About }
export type Tales = Partial<Record<SkillId, Tale[]>>;

/** Which sort of problem this is, for picking its line. */
export function sortOfTale(p: Problem): string {
  const { op, args } = p.spec;
  if (p.skill === 'cmp') return args[2];
  if (p.skill === 'pv') return p.rung === 1 ? 'whole' : 'decimal';
  if (p.skill === 'fest') return String(p.rung);
  if (p.skill === 'mulw') return p.rung === 5 ? 'by' : 'groups'; // decimal × decimal has its own line
  if (p.skill === 'p10') return op === 'mul' && p.rung === 1 ? 'packs' : op;
  if (p.skill === 'divd') return op === 'div-size' ? 'size' : p.rung === 1 ? 'packs' : p.rung <= 3 ? 'share' : 'fit';
  if (p.skill === 'addsub' || p.skill === 'fadd') return op;
  if (p.skill === 'fmul') return ['times', 'some', 'much', 'piece', 'piece'][p.rung - 1];
  if (p.skill === 'farea') return 'area';
  if (p.skill === 'scale') return p.rung === 5 ? 'back' : 'front';
  if (p.skill === 'fword') return op === 'add' ? 'join' : op === 'sub' ? 'left' : rough(args[0]) < 1 ? 'of' : 'each';
  if (p.skill === 'udiv') return op === 'match' ? 'match' : op === 'mul' ? 'each' : op !== 'div' ? op.slice(5) : args[0].includes('/') ? 'deal' : 'fit'; // udiv-size, udiv-start
  if (p.skill === 'share') return op === 'share-by' ? 'who' : op === 'share-of' ? 'what' : 'fair';
  return 'any';
}

/* ---- short makers, so the lines below read as lines */
type When = Tale['when'];
const join = (text: string, unit: string, when?: When): Tale => ({ on: 'add', kind: 'join', text, unit, when });
const part = (text: string, unit: string, when?: When): Tale => ({ on: 'sub', kind: 'part', text, unit, when });
const differ = (text: string, unit: string, when?: When): Tale => ({ on: 'sub', kind: 'compare', text, unit, when });
const groups = (text: string, unit: string, when?: When): Tale => ({ on: 'groups', kind: 'groups', text, unit, when });
const area = (text: string): Tale => ({ on: 'by', kind: 'area', text, unit: 'square yards' });
const rate = (text: string, unit: string, when?: When): Tale => ({ on: 'by', kind: 'groups', text, unit, when });
const packs = (text: string, unit: string): Tale => ({ on: 'packs', kind: 'groups', text, unit });
const tens = (text: string, unit: string, when?: When): Tale => ({ on: 'mul', kind: 'groups', text, unit, when });
const tenth = (text: string, unit: string, when?: When): Tale => ({ on: 'div', kind: 'split', text, unit, when });
const power = (text: string, unit: string): Tale => ({ on: 'pow10', text, unit });
const deal = (text: string, unit: string): Tale => ({ on: 'packs', kind: 'split', text, unit });
const share = (text: string, unit: string): Tale => ({ on: 'share', kind: 'split', text, unit });
const fit = (text: string, unit: string): Tale => ({ on: 'fit', kind: 'split', text, unit });
const size = (text: string): Tale => ({ on: 'size', text });
/** Fair shares (KY.5.NF.3), three ways: {a} things shared by {b}; how many share it, when each gets {b}; and how much was shared, when {a} share it. */
const shares = (things: string, sharers: string, fair: string, who: string, what: string): Tale[] => [
  { on: 'fair', kind: 'split', text: fair, unit: things }, { on: 'who', text: who, unit: sharers }, { on: 'what', text: what, unit: things }];
/** A fraction of a number (KY.5.NF.4a), four ways: {a} groups of {b} each; {a} of {b} things to count; {a} of an amount that won't come out even; and {a} of a fraction of something. */
const portions = (times: [string, string], some: [string, string], much: [string, string], piece: [string, string]): Tale[] => [
  { on: 'times', kind: 'groups', text: times[0], unit: times[1] }, ...(Object.entries({ some, much, piece }) as [string, [string, string]][]).map(([on, [text, unit]]) => ({ on, kind: 'of' as const, text, unit }))];
/** A rectangle with fractional sides (KY.5.NF.4b). Its size has to make sense from 1/12 of a unit to 14 units. */
const plot = (text: string, unit = 'square yards'): Tale[] => [{ on: 'area', kind: 'area', text, unit }];
/**
 * Scaling (KY.5.NF.5), two ways: three things against {a}, and three things that were {a} until something happened to them. {a} runs
 * from 1/12 of a unit to 40 units. Every card gets a name, and what happened can go either way, or not at all.
 */
const sizes = (front: string, names: [string, string, string], back: string, after: [string, string, string] = names): Tale[] => [{ on: 'front', text: front, names }, { on: 'back', text: back, names: after }];
const more = (text: string): Tale => ({ on: 'greater', text });
const less = (text: string): Tale => ({ on: 'less', text });
const say = (text: string): Tale[] => [{ on: 'any', text }];
const digit = (whole: string, decimal: string): Tale[] => [{ on: 'whole', text: whole }, { on: 'decimal', text: decimal }];
/** Benchmarks, by step: one fraction against 1/2, a sum against 1, a quick estimate, and somebody's sum to check. */
const about = (half: string, one: string, quick: string, claim: string): Tale[] => [half, one, quick, claim].map((text, i) => ({ on: String(i + 1), text }));

const small: When = (_a, b) => b < 1, big: When = (_a, b) => b >= 1;

/**
 * Each event's lines. {a} and {b} are the problem's numbers; {a:cup} writes a fraction with its unit
 * (3/4 of a cup, 2 1/4 cups); {ten} is the power of ten as the problem writes it (100, or 10²); {t} is the
 * place to round to.
 */
export const TALES: Record<string, Tales> = {
  storm: {
    scale: sizes('Rusty’s best rope is {a:yard} long. The cards show how long three more ropes are.',
      ['Red rope', 'Blue rope', 'Green rope'], 'Rusty had three ropes, each {a:yard} long. The storm stretched some of them and snapped some.'),
    fmul: portions(
      ['Each knot takes {b:yard} of rope, and Rusty ties {a} knots. How many yards of rope is that?', 'yards'],
      ['The wind blows {a} of the {b} logs off the pile. How many logs is that?', 'logs'],
      ['Rusty has {b} yards of rope and uses {a} of it on the big logs. How many yards does Rusty use?', 'yards'],
      ['Rusty has {b:yard} of string and uses {a} of it on a tent peg. How many yards does Rusty use?', 'yards']),
    farea: plot('One hole in the roof is {a:yard} long and {b:yard} wide. How many square yards is the patch?'),
    share: shares('yards', 'woodpiles',
      'Rusty shares {a} yards of rope equally among {b} woodpiles. How many yards of rope does each woodpile get?',
      'Rusty shares {a} yards of rope equally, and each woodpile gets {b:yard}. How many woodpiles are there?',
      'Rusty shares some rope equally among {a} woodpiles, and each one gets {b:yard}. How many yards of rope did Rusty share?'),
    addsub: [
      join('One side of the woodpile needs {a} yards of rope, and the other side needs {b} yards. How many yards of rope does Rusty need?', 'yards'),
      part('Rusty needs {a} yards of rope to hold the logs, and only {b} yards are on the wagon. How many more yards does Rusty need?', 'yards'),
      part('Rusty has {a} yards of rope. Tying down the big logs uses {b} yards. How many yards are left for the small logs?', 'yards'),
    ],
    mulw: [
      groups('Each knot uses {b} yards of rope, and Rusty has to tie {a} knots. How many yards of rope will the knots use?', 'yards', small),
      groups('One loop around the logs takes {b} yards of rope. Rusty wants {a} loops. How many yards of rope is that?', 'yards', big),
      area('The woodpile is {a} yards long and {b} yards wide. How many square yards of cover will keep the top dry?'),
    ],
    cmp: [more('One rope is {a} yards long, and another is {b} yards long. Rusty wants the longer one.'), less('One storm cloud is {a} miles away, and another is {b} miles away. The closer one gets here first.')],
    fadd: [
      join('Covering the logs takes {a:hour}, and tying the knots takes {b:hour}. How many hours will the whole job take?', 'hours'),
      part('The storm gets here in {a:hour}. Tying down the logs takes {b:hour}. How many hours will Rusty have to spare?', 'hours'),
    ],
    fest: about(
      '{a} of the woodpile is tied down. Rusty wants to know how that compares with half.',
      'One rope reaches {a} of the way around the woodpile, and another reaches {b} of the way. Tied together, do they go all the way around?',
      'One rope reaches {a} of the way around the woodpile, and another reaches {b} of the way. Rusty needs a quick estimate.',
      'Rusty’s helper added {a} of an hour and {b} of an hour in a hurry. Check the sum before the rain comes.'),
    divd: [
      deal('Rusty stacks {a} logs into {b} equal piles, so the wind can’t roll them. How many logs go in each pile?', 'logs'),
      share('Rusty cuts {a} yards of rope into {b} equal pieces. How many yards long is each piece?', 'yards'),
      fit('Each knot uses {b} yards of rope, and Rusty has {a} yards. How many knots can Rusty tie?', 'knots'),
      size('Rusty has {a} yards of rope and cuts it into pieces {b} yards long.'),
    ],
  },
  mice: {
    scale: sizes('The first mouse carries off {a:ounce} of cheese. The cards show what three more mice carry.',
      ['Gray mouse', 'Brown mouse', 'White mouse'], 'Three mice each had {a:ounce} of cheese saved up. Then came a busy night in the pantry.'),
    fmul: portions(
      ['Each mouse eats {b:ounce} of cheese, and {a} mice are hungry. How many ounces do they eat?', 'ounces'],
      ['BB counts {b} crackers, and the mice carry off {a} of them. How many crackers do the mice take?', 'crackers'],
      ['BB has {b} pounds of cheese, and the mice nibble {a} of it. How many pounds do they nibble?', 'pounds'],
      ['The honey jar holds {b:cup} of honey, and the mice drink {a} of it. How many cups do they drink?', 'cups']),
    share: shares('crackers', 'mice',
      '{b} mice share {a} crackers equally. How many crackers does each mouse get?',
      'Some mice share {a} crackers equally, and each mouse gets {b:cracker}. How many mice are there?',
      '{a} mice share some crackers equally, and each mouse gets {b:cracker}. How many crackers did they share?'),
    addsub: [
      part('The cheese weighed {a} pounds last night. This morning it weighs {b} pounds. How many pounds did the mice eat?', 'pounds'),
      join('The mice ate {a} pounds of cheese and {b} pounds of bread. How many pounds of food did they eat?', 'pounds'),
      differ('The cheese shelf is {a} feet high, and the bread shelf is {b} feet high. How much higher is the cheese shelf?', 'feet', (a) => a < 12),
    ],
    fadd: [
      join('The mice drank {a:cup} of milk and {b:cup} of cream. How many cups did they drink?', 'cups'),
      part('The honey jar held {a:cup} last night, and it holds {b:cup} now. How many cups did the mice take?', 'cups'),
    ],
    cmp: [more('Two bags of crumbs weigh {a} ounces and {b} ounces. The heavier one shows which hole most of the mice use.'), less('One mouse hole is {a} feet from the cheese, and another is {b} feet from it. BB wants the closer one.')],
    round: say('The trail of crumbs is {a} feet long. BB’s pantry map has room for the nearest {t}.'),
    pv: digit('BB counted {a} crumbs on the pantry floor.', 'BB’s biggest cheese weighs {a} pounds.'),
    p10: [
      packs('BB swept up {a} piles of crumbs, with {ten} crumbs in each pile. How many crumbs is that?', 'crumbs'),
      tens('Each cheese wheel weighs {a} ounces, and the mice want {ten} of them. How many ounces of cheese is that?', 'ounces', (a) => a >= 2),
      tenth('The mice pack {a} ounces of cheese equally into {ten} tiny suitcases. How many ounces go in each one?', 'ounces'),
      power('The jar in the pantry is marked {ten} crackers. How many crackers is that?', 'crackers'),
    ],
    divd: [
      deal('BB shares {a} crackers equally among {b} shelves, up high where mice can’t reach. How many crackers go on each shelf?', 'crackers'),
      share('BB cuts {a} pounds of cheese into {b} equal pieces for the mice to take along. How many pounds is each piece?', 'pounds'),
      fit('Each tiny suitcase holds {b} ounces of cheese, and BB has {a} ounces. How many suitcases can the mice fill?', 'suitcases'),
      size('BB has {a} ounces of cheese and puts {b} ounces in each tiny suitcase.'),
    ],
  },
  trickster: {
    scale: sizes('The real toll is {a:cup} of oats. The cards show what the trickster asks for at three gates.',
      ['North gate', 'South gate', 'East gate'], 'Three travelers each had {a:cup} of oats. Some won the trickster’s games, and some lost.', ['Tall traveler', 'Old traveler', 'Young traveler']),
    fmul: portions(
      ['Pip wants {b:bag} of candy from each wagon, and {a} wagons are waiting. How many bags is that?', 'bags'],
      ['{b} wagons are waiting, and Pip lets {a} of them go free. How many wagons go free?', 'wagons'],
      ['Pip’s road is {b} miles long, and {a} of it is bumpy. How many miles are bumpy?', 'miles'],
      ['Pip’s shortcut is {b:mile} long, and {a} of it is mud. How many miles are mud?', 'miles']),
    addsub: [
      join('Pip charges {a} gold to walk in and {b} gold to walk out. How much gold is that for one trip?', 'gold'),
      part('A farmer had {a} gold. After Pip’s toll, {b} gold is left. How much gold did Pip take?', 'gold'),
      differ('Pip’s own sign says the toll is {b} gold, but Pip asks for {a} gold. How much extra is Pip asking for?', 'gold'),
    ],
    mulw: [
      groups('Pip charges {b} gold for each wagon, and {a} wagons have gone through. How much gold did Pip collect?', 'gold'),
      rate('Pip charges {b} gold for every mile of road. The road is {a} miles long. How much gold is the toll?', 'gold'),
    ],
    cmp: [more('Pip wrote two tolls on the sign: {a} gold and {b} gold. Pip is hoping you’ll pay the greater one without looking.'), less('Pip wrote two tolls on the sign: {a} gold and {b} gold. The real one is the lesser of the two.')],
    pv: digit('Pip brags about collecting {a} copper coins.', 'Pip’s sign says the next town is {a} miles away.'),
    p10: [
      packs('{a} farmers each paid Pip {ten} copper coins. How many copper coins is that?', 'coins'),
      tens('The toll is {a} gold, and {ten} wagons are waiting in line. How much gold would they pay altogether?', 'gold', (a) => a < 20),
      tenth('Pip’s coins weigh {a} pounds. They’re shared equally among {ten} secret pockets. How many pounds are in each pocket?', 'pounds'),
      power('Pip’s sign says the toll is {ten} copper coins. How many copper coins is that?', 'coins'),
    ],
    read: say('Pip’s toll sign is confusing on purpose. Read the number exactly, and the trick won’t work.'),
  },
  sniffles: {
    scale: sizes('BB’s sniffle tea takes {a:cup} of water. The cards show how much three other teas take.',
      ['Mint tea', 'Berry tea', 'Ginger tea'], 'Three pots each held {a:cup} of tea this morning. BB keeps pouring some out and filling some up.', ['Red pot', 'Blue pot', 'Green pot']),
    fmul: portions(
      ['{a} sneezy citizens each drink {b:cup} of tea. How many cups should BB make?', 'cups'],
      ['BB ladles out {b} bowls of soup, and {a} of them are gone in a minute. How many bowls are gone?', 'bowls'],
      ['BB makes {b} quarts of soup, and {a} of it is gone by noon. How many quarts are gone?', 'quarts'],
      ['A jar holds {b:cup} of honey, and BB stirs {a} of it into the tea. How many cups does BB stir in?', 'cups']),
    share: shares('pots', 'houses',
      'BB shares {a} pots of soup equally among {b} sneezy houses. How many pots does each house get?',
      'BB shares {a} pots of soup equally, and each sneezy house gets {b:pot}. How many houses are there?',
      '{a} sneezy houses share BB’s soup equally, and each house gets {b:pot}. How many pots did BB make?'),
    fadd: [
      join('BB’s tea takes {a:cup} of honey and {b:cup} of lemon juice. How many cups go in the pot?', 'cups'),
      part('BB had {a:cup} of honey and stirred {b:cup} into the tea. How many cups of honey are left?', 'cups'),
    ],
    fest: about(
      'The honey jar is {a} full. BB wants to know how that compares with half.',
      'BB has {a} of a pot of tea and {b} of another pot. Can it all go in one pot, or will it spill?',
      'One family drank {a} of a pot of tea, and another drank {b} of a pot. BB needs a quick estimate.',
      'BB sneezed while adding {a} of a cup of honey and {b} of a cup of lemon juice. Check the sum.'),
    mulw: [
      groups('Each sneezy citizen needs {b} quarts of tea, and {a} citizens have the sniffles. How many quarts should BB make?', 'quarts', small),
      groups('One big pot of tea takes {b} cups of lemon juice. BB is making {a} pots. How many cups of lemon juice is that?', 'cups', big),
      rate('BB stirs {b} cups of honey into every gallon of tea. How many cups does it take for {a} gallons?', 'cups'),
    ],
    addsub: [
      join('BB made {a} quarts of tea this morning and {b} quarts at noon. How many quarts is that?', 'quarts'),
      part('The town needs {a} quarts of tea, and BB has made {b} quarts. How many more quarts does BB need to make?', 'quarts'),
    ],
    round: say('The biggest sneeze blew a hat {a} feet. BB’s record book has room for the nearest {t}.'),
    divd: [
      deal('BB shares {a} hankies equally among {b} houses. How many hankies does each house get?', 'hankies'),
      share('BB shares {a} quarts of tea equally among {b} sneezy citizens. How many quarts does each one get?', 'quarts'),
      fit('Each mug holds {b} quarts of tea, and BB made {a} quarts. How many mugs can BB fill?', 'mugs'),
      size('BB pours {a} quarts of tea into jugs that hold {b} quarts each.'),
    ],
  },
  caravan: {
    scale: sizes('The first camel carries {a:pound} of spice. The cards show what three more camels carry.',
      ['Tall camel', 'Old camel', 'Young camel'], 'Three camels each set out with {a:pound} of spice. They’ve been trading all along the road.'),
    fmul: portions(
      ['Each camel carries {b:ton} of wood, and there are {a} camels. How many tons is that?', 'tons'],
      ['The caravan has {b} camels, and {a} of them carry cloth. How many camels is that?', 'camels'],
      ['A roll of silk is {b} yards long, and you buy {a} of it. How many yards do you buy?', 'yards'],
      ['A ribbon is {b:yard} long, and Hank snips off {a} of it. How many yards does Hank snip off?', 'yards']),
    farea: plot('You pick a piece of silk that is {a:yard} long and {b:yard} wide. How many square yards of silk is that?'),
    share: shares('rolls', 'tents',
      'The caravan shares {a} rolls of cloth equally among {b} tents. How many rolls does each tent get?',
      'The caravan shares {a} rolls of cloth equally, and each tent gets {b:roll}. How many tents are there?',
      '{a} tents share the caravan’s cloth equally, and each tent gets {b:roll}. How many rolls does the caravan have?'),
    p10: [
      packs('{a} camels each carry {ten} nails. How many nails is that?', 'nails'),
      tens('Each brick weighs {a} pounds, and the caravan has {ten} bricks. How many pounds of brick is that?', 'pounds', (a) => a < 20),
      tenth('{ten} camels share {a} pounds of snacks equally. How many pounds does each camel get?', 'pounds'),
      power('A crate on the biggest camel is marked {ten} nails. How many nails is that?', 'nails'),
    ],
    addsub: [
      join('One camel carries {a} pounds of stone, and another carries {b} pounds. How many pounds are they carrying?', 'pounds'),
      differ('The red bundle weighs {a} pounds, and the blue one weighs {b} pounds. How many more pounds does the red one weigh?', 'pounds'),
      part('The caravan has to walk {a} miles today and has gone {b} miles so far. How many miles are left?', 'miles'),
    ],
    mulw: [
      groups('Each bundle of wood weighs {b} pounds, and the camels brought {a} bundles. How many pounds of wood is that?', 'pounds', (_a, b) => b >= 0.5),
      area('The caravan unrolls a rug that is {a} yards long and {b} yards wide. How many square yards does it cover?'),
    ],
    cmp: [more('Two bundles of wood weigh {a} pounds and {b} pounds. The caravan will let you pick the heavier one.'), less('Two roads to the next town are {a} miles and {b} miles long. The camels want the shorter one.')],
    round: say('The caravan walked {a} miles today. Hank’s welcome sign has room for the nearest {t}.'),
    read: say('The caravan’s tag has a weight written on it. Read it exactly, so the shares come out fair.'),
    pv: digit('The caravan’s list says {a} nails.', 'The caravan’s scale says {a} pounds.'),
    divd: [
      deal('The camels brought {a} planks in {b} equal stacks. How many planks are in each stack?', 'planks'),
      share('{b} camels carry {a} tons of stone in equal loads. How many tons does each camel carry?', 'tons'),
      fit('Each sack holds {b} pounds of nails, and the caravan has {a} pounds of nails. How many sacks is that?', 'sacks'),
      size('The caravan packs {a} pounds of nails into sacks of {b} pounds each.'),
    ],
  },
  bumper: {
    scale: sizes('Last year’s squash weighed {a:pound}. The cards show what three of this year’s squash weigh.',
      ['Striped squash', 'Green squash', 'Round squash'], 'Three squash each weighed {a:pound} last week. Some kept growing, and some dried out in the sun.'),
    fmul: portions(
      ['Each basket holds {b:bushel} of plums, and Hank fills {a} baskets. How many bushels is that?', 'bushels'],
      ['Hank picks {b} pumpkins, and {a} of them are bigger than he is. How many pumpkins is that?', 'pumpkins'],
      ['The farm grew {b} tons of corn, and {a} of it is already in the barn. How many tons are in the barn?', 'tons'],
      ['One field is {b:acre}, and pumpkins cover {a} of it. How many acres of pumpkins is that?', 'acres']),
    farea: plot('The pumpkin patch is {a:mile} long and {b:mile} wide. How many square miles is it?', 'square miles'),
    share: shares('baskets', 'families',
      'Hank shares {a} baskets of berries equally among {b} families. How many baskets does each family get?',
      'Hank shares {a} baskets of berries equally, and each family gets {b:basket}. How many families are there?',
      '{a} families share the berries equally, and each family gets {b:basket}. How many baskets of berries are there?'),
    mulw: [
      groups('Each row grew {b} tons of pumpkins, and there are {a} rows. How many tons is that?', 'tons', small),
      groups('Each giant carrot weighs {b} pounds, and Hank counts {a} of them. How many pounds of carrots is that?', 'pounds', big),
      area('The pumpkin patch is {a} yards long and {b} yards wide. How many square yards is it?'),
    ],
    addsub: [
      join('Hank weighed {a} pounds of beans and {b} pounds of peas. How many pounds did the garden grow?', 'pounds'),
      part('The barn has room for {a} tons, and {b} tons are in it now. How many more tons will fit?', 'tons'),
      differ('The biggest pumpkin weighs {a} tons, and the next one weighs {b} tons. How many tons heavier is the biggest one?', 'tons'),
    ],
    fadd: [
      join('One wagon is loaded with {a:ton} of corn, and another has {b:ton} of squash. How many tons are on the wagons?', 'tons'),
      part('The field grew {a:ton} of corn, and the crew has brought in {b:ton}. How many tons are still in the field?', 'tons'),
    ],
    cmp: [more('Two giant pumpkins weigh {a} tons and {b} tons. The heavier one wins the ribbon.'), less('Two paths to the barn are {a} miles and {b} miles long. The berries stay fresh on the shorter one.')],
    round: say('The prize pumpkin weighs {a} tons. Hank’s sign has room for the nearest {t}.'),
    p10: [
      packs('Hank counts {a} baskets, with {ten} beans in each one. How many beans is that?', 'beans'),
      tens('Each turnip weighs {a} ounces, and the field grew {ten} of them. How many ounces of turnips is that?', 'ounces', (a) => a >= 2),
      tenth('Hank pours {a} pounds of seeds into {ten} equal bags. How many pounds go in each bag?', 'pounds'),
      power('The biggest sack is marked {ten} beans. How many beans is that?', 'beans'),
    ],
    fest: about(
      'The barn is {a} full. Hank wants to know how that compares with half.',
      'One wagonload needs {a} of the barn, and the next one needs {b} of it. Will they both fit?',
      'The corn fills {a} of a wagon, and the squash fills {b} of a wagon. Hank needs a quick estimate.',
      'Hank added {a} of a wagonload and {b} of a wagonload in a hurry. Check the sum.'),
    divd: [
      deal('Hank packs {a} ears of corn equally into {b} crates. How many ears go in each crate?', 'ears'),
      share('The crew loads {a} tons of corn equally onto {b} wagons. How many tons go on each wagon?', 'tons'),
      fit('Each jar holds {b} quarts of jam, and the berries made {a} quarts. How many jars does that fill?', 'jars'),
      size('Hank pours {a} quarts of jam into jars that hold {b} quarts each.'),
    ],
  },
  vein: {
    scale: sizes('The first gem weighs {a:ounce}. The cards show what three more gems weigh.',
      ['Ruby', 'Emerald', 'Sapphire'], 'Three miners each dug {a:ton} of rock yesterday. The cards show what they dug today.', ['Tall miner', 'Old miner', 'Young miner']),
    fmul: portions(
      ['Each miner fills {b:cart}, and there are {a} miners. How many carts do they fill?', 'carts'],
      ['The crew finds {b} crystals, and {a} of them glow. How many crystals glow?', 'crystals'],
      ['The tunnel is {b} yards long, and {a} of it sparkles. How many yards sparkle?', 'yards'],
      ['A lump of rock weighs {b:pound}, and {a} of it is gold. How many pounds is the gold?', 'pounds']),
    farea: plot('The glittering patch is {a:yard} long and {b:yard} wide. How many square yards is it?'),
    share: shares('buckets', 'miners',
      '{b} miners share {a} buckets of sparkling stone equally. How many buckets does each miner get?',
      'Some miners share {a} buckets of sparkling stone equally, and each miner gets {b:bucket}. How many miners are there?',
      '{a} miners share the sparkling stone equally, and each miner gets {b:bucket}. How many buckets of stone are there?'),
    cmp: [more('Two crystals weigh {a} ounces and {b} ounces. Rusty wants to dig out the heavier one first.'), less('The glitter shows in two spots, {a} feet down and {b} feet down. Rusty wants the one closer to the top.')],
    round: say('The glittering vein starts {a} feet down. Rusty’s digging map has room for the nearest {t}.'),
    read: say('The last digger scratched a number on the rock. Read it exactly to find the right spot.'),
    fadd: [
      join('The crew has to dig through {a:yard} of dirt and then {b:yard} of rock. How many yards down is that?', 'yards'),
      part('The crystal is {a:yard} down, and the crew has dug {b:yard}. How many yards are left to dig?', 'yards'),
    ],
    fest: about(
      'The crew has dug {a} of the way to the crystal. Rusty wants to know how that compares with halfway.',
      'One cart is {a} full of glittering rocks, and another is {b} full. Will it all fit in one cart?',
      'One cart is {a} full of glittering rocks, and another is {b} full. Rusty needs a quick estimate of the whole load.',
      'A dusty digger added {a} of a cart and {b} of a cart. Check the sum.'),
    pv: digit('Rusty counted {a} sparkles in the rock.', 'The biggest crystal weighs {a} ounces.'),
    addsub: [
      join('The crew dug {a} feet down this morning and {b} feet farther this afternoon. How many feet deep is the hole?', 'feet'),
      part('The gold is {a} feet down, and the hole is {b} feet deep. How many more feet does the crew have to dig?', 'feet'),
    ],
    mulw: [
      groups('Each cart holds {b} tons of rock, and the crew fills {a} carts. How many tons is that?', 'tons'),
      area('The glittering patch is {a} yards long and {b} yards wide. How many square yards can the crew dig?'),
    ],
  },
  traveler: {
    scale: sizes('The river trail is {a:mile} long. The cards show how long three other trails are.',
      ['Hill trail', 'Forest trail', 'Lake trail'], 'On the traveler’s old map, three trails are each {a:mile} long. The trails have changed since then.'),
    fmul: portions(
      ['The traveler walks {b:mile} during each song and sings {a} songs. How many miles is that?', 'miles'],
      ['The traveler knows {b} stories, and {a} of them have dragons. How many stories is that?', 'stories'],
      ['The road home is {b} miles long, and the traveler has walked {a} of it. How many miles is that?', 'miles'],
      ['The traveler has {b:jar} of jam left and gives BB {a} of it. How many jars does BB get?', 'jars']),
    farea: plot('The traveler’s map shows a forest {a:mile} long and {b:mile} wide. How many square miles is it?', 'square miles'),
    share: shares('jars', 'neighbors',
      'The traveler shares {a} jars of faraway jam equally among {b} neighbors. How many jars does each neighbor get?',
      'The traveler shares {a} jars of faraway jam equally, and each neighbor gets {b:jar}. How many neighbors are there?',
      '{a} neighbors share the traveler’s jam equally, and each one gets {b:jar}. How many jars did the traveler bring?'),
    addsub: [
      join('The traveler walked {a} miles yesterday and {b} miles today. How many miles is that?', 'miles'),
      part('The traveler’s pack weighs {a} pounds with the teapot in it and {b} pounds without it. How many pounds is the teapot?', 'pounds'),
      part('The traveler set out on a road {a} miles long and got lost after {b} miles. How many miles were left?', 'miles'),
    ],
    fadd: [
      join('BB walks the traveler {a:mile} to the market and then {b:mile} to the new cottage. How many miles do they walk?', 'miles'),
      part('The path to town is {a:mile} long, and the traveler has walked {b:mile} so far. How many miles are left?', 'miles'),
    ],
    fest: about(
      'The traveler has unpacked {a} of the big pack. BB wants to know how that compares with half.',
      'The traveler’s books need {a} of the shelf, and the teacups need {b} of it. Will everything fit?',
      'The hungry traveler ate {a} of a loaf at lunch and {b} of a loaf at supper. The baker needs a quick estimate.',
      'The sleepy traveler added {a} of a mile and {b} of a mile. Check the sum.'),
    cmp: [more('Two cottages are empty. One is {a} yards wide, and the other is {b} yards wide. The traveler wants the wider one.'), less('Two paths to the new cottage are {a} miles and {b} miles long. The traveler’s feet hurt, so BB picks the shorter one.')],
    round: say('The traveler walked {a} miles to get here. The welcome sign has room for the nearest {t}.'),
    read: say('The traveler’s map has a number on it, but the traveler has been holding it upside down. Read it exactly.'),
    mulw: [
      groups('The traveler walked {b} miles each day for {a} days. How many miles is that?', 'miles'),
      area('The new cottage’s floor is {a} yards long and {b} yards wide. How many square yards is it?'),
    ],
  },
  'dragon-egg': {
    scale: sizes('The dragon egg weighs {a:pound}. The cards show what three other eggs weigh.',
      ['Spotted egg', 'Golden egg', 'Blue egg'], 'Three baby dragons could each fly {a:mile} last week. The cards show how far they flew this week.', ['Red dragon', 'Green dragon', 'Blue dragon']),
    fmul: portions(
      ['{a} scouts take turns warming the egg, and each turn is {b:hour}. How many hours is that?', 'hours'],
      ['The scouts bring {b} blankets, and {a} of them are wool. How many wool blankets is that?', 'blankets'],
      ['The egg weighs {b} pounds, and the baby dragon is {a} of that. How many pounds is the baby dragon?', 'pounds'],
      ['The scouts have {b:cup} of warm oil and rub in {a} of it. How many cups do they rub in?', 'cups']),
    share: shares('hours', 'scouts',
      '{b} scouts take equal turns keeping the egg warm for {a} hours. How many hours does each scout sit with it?',
      'The egg has to stay warm for {a} hours. Some scouts take equal turns, and each one sits with it for {b:hour}. How many scouts are there?',
      '{a} scouts take equal turns keeping the egg warm, and each one sits with it for {b:hour}. How many hours is that in all?'),
    fadd: [
      join('The egg was by the fire for {a:hour} and under Rusty’s cape for {b:hour}. How many hours has it been warm?', 'hours'),
      part('The egg has to stay warm for {a:hour}, and it has been warm for {b:hour}. How many hours are left?', 'hours'),
    ],
    fest: about(
      'A crack goes {a} of the way around the egg. Rusty wants to know how that compares with halfway.',
      'One crack goes {a} of the way around the egg, and another goes {b} of the way. End to end, do they go all the way around?',
      'Rusty used {a} of a bale of straw under the egg and {b} of a bale on top. Rusty needs a quick estimate.',
      'Rusty added {a} of an hour by the fire and {b} of an hour under the cape. Check the sum before the egg cools.'),
    cmp: [more('One blanket is {a} inches thick, and another is {b} inches thick. The egg needs the thicker one.'), less('One warm cave is {a} miles away, and another is {b} miles away. Rusty wants the closer one, before the egg cools.')],
    addsub: [
      join('The egg weighs {a} pounds, and its nest weighs {b} pounds. How many pounds does Rusty have to carry?', 'pounds'),
      part('The egg and its nest weigh {a} pounds together. The nest weighs {b} pounds. How many pounds is the egg?', 'pounds'),
    ],
    mulw: [
      groups('The fire burns {b} pounds of coal each hour. The egg needs {a} hours to hatch. How many pounds of coal is that?', 'pounds'),
      rate('The fire burns {b} pounds of coal each hour. How many pounds does it burn in {a} hours?', 'pounds'),
    ],
    round: say('The egg is {a} inches tall. Rusty’s notebook has room for the nearest {t}.'),
    divd: [
      deal('Rusty gathers {a} warm stones and lays them in {b} equal rings around the egg. How many stones go in each ring?', 'stones'),
      share('Rusty splits {a} pounds of coal equally among {b} small fires around the egg. How many pounds does each fire get?', 'pounds'),
      fit('The fire burns {b} pounds of coal each hour, and Rusty has {a} pounds. How many hours will the coal last?', 'hours'),
      size('Rusty has {a} pounds of coal, and the fire burns {b} pounds each hour.'),
    ],
  },
  'madam-bo': {
    scale: sizes('Madam Bo’s hat is {a:foot} tall. She waves her wand and makes three copies of it.',
      ['First copy', 'Second copy', 'Third copy'], 'Madam Bo’s three ribbons were each {a:yard} long. Then she waved her wand.', ['Red ribbon', 'Blue ribbon', 'Gold ribbon']),
    fmul: portions(
      ['Each guest gets {b:cup} of stardust tea, and there are {a} guests. How many cups is that?', 'cups'],
      ['Madam Bo has {b} glittery capes, and {a} of them are purple. How many capes is that?', 'capes'],
      ['Madam Bo’s ribbon is {b} yards long, and {a} of it is gold. How many yards are gold?', 'yards'],
      ['Madam Bo has {b:cup} of moon sugar and sprinkles {a} of it on the crops. How many cups does she sprinkle?', 'cups']),
    farea: plot('Madam Bo grows a flower bed {a:yard} long and {b:yard} wide. How many square yards is it?'),
    share: shares('cups', 'guests',
      'Madam Bo pours {a} cups of stardust tea equally for {b} guests. How many cups does each guest get?',
      'Madam Bo pours {a} cups of stardust tea equally, and each guest gets {b:cup}. How many guests are there?',
      'Madam Bo pours stardust tea equally for {a} guests, and each guest gets {b:cup}. How many cups did she pour in all?'),
    fadd: [
      join('Madam Bo mixes {a:cup} of stardust with {b:cup} of moonbeams. How many cups of magic is that?', 'cups'),
      part('Madam Bo had {a:cup} of stardust, and her last trick used {b:cup}. How many cups are left?', 'cups'),
    ],
    fest: about(
      'Madam Bo’s wand is {a} charged. She asks how that compares with half.',
      'The walls need {a} of a jar of stardust, and the roof needs {b} of a jar. Is one jar enough?',
      'The walls need {a} of a jar of stardust, and the roof needs {b} of a jar. Madam Bo asks for a quick estimate.',
      'A floating hedgehog added {a} of a jar and {b} of a jar for Madam Bo. She winks and asks you to check.'),
    mulw: [
      groups('Each wave of Madam Bo’s wand lifts {b} tons of stone. She waves it {a} times. How many tons is that?', 'tons'),
      area('Madam Bo grows a flower garden {a} yards long and {b} yards wide. How many square yards is it?'),
    ],
    p10: [
      packs('Madam Bo makes {a} swirls, with {ten} sparkles in each one. How many sparkles is that?', 'sparkles'),
      tens('Each magic seed weighs {a} ounces, and Madam Bo has {ten} of them. How many ounces is that?', 'ounces', (a) => a < 30),
      tenth('Madam Bo shares {a} ounces of stardust equally among {ten} flowers. How many ounces does each flower get?', 'ounces'),
      power('Madam Bo’s jar is labeled {ten} sparkles. How many sparkles is that?', 'sparkles'),
    ],
    pv: digit('Madam Bo’s spell makes {a} sparkles.', 'Madam Bo’s jar holds {a} ounces of stardust.'),
    addsub: [
      join('Madam Bo pours {a} ounces of gold sparkles and {b} ounces of silver ones into her hat. How many ounces is that?', 'ounces'),
      part('The spell needs {a} ounces of stardust, and Madam Bo has {b} ounces. How many more ounces does she need?', 'ounces'),
    ],
    divd: [
      deal('Madam Bo’s {a} sparkles land equally on {b} rooftops. How many sparkles land on each roof?', 'sparkles'),
      share('Madam Bo pours {a} ounces of stardust equally into {b} jars. How many ounces go in each jar?', 'ounces'),
      fit('Each magic seed needs {b} ounces of stardust, and Madam Bo has {a} ounces. How many seeds can she grow?', 'seeds'),
      size('Madam Bo has {a} ounces of stardust, and each magic seed needs {b} ounces.'),
    ],
  },
  labyrinth: {
    scale: sizes('The first hallway is {a:yard} long. The cards show how long the next three are.',
      ['Left hallway', 'Right hallway', 'Dark hallway'], 'Three hallways were each {a:yard} long. Then the walls started to move!'),
    fmul: portions(
      ['You light {a} torches, one after another, and each one burns for {b:hour}. How many hours of light is that?', 'hours'],
      ['The labyrinth has {b} doors, and {a} of them are locked. How many doors are locked?', 'doors'],
      ['The path is {b} yards long, and you have walked {a} of it. How many yards have you walked?', 'yards'],
      ['The last hallway is {b:mile} long, and {a} of it is dark. How many miles are dark?', 'miles']),
    farea: plot('A secret window is {a:yard} tall and {b:yard} wide. How many square yards is it?'),
    share: shares('yards', 'explorers',
      '{b} explorers share {a} yards of thread equally, so nobody gets lost. How many yards does each explorer get?',
      'Some explorers share {a} yards of thread equally, and each one gets {b:yard}. How many explorers are there?',
      '{a} explorers share some thread equally, and each one gets {b:yard}. How many yards of thread did they share?'),
    addsub: [
      join('The path goes {a} yards north and then {b} yards east. How many yards long is it?', 'yards'),
      part('The middle is {a} yards from the gate, and you have walked {b} yards. How many yards are left?', 'yards'),
      differ('The left path is {a} yards long, and the right path is {b} yards long. How many yards longer is the left path?', 'yards'),
    ],
    fadd: [
      join('The path goes {a:mile} to the fountain and {b:mile} past it to the middle. How many miles is the whole path?', 'miles'),
      part('The whole path is {a:mile} long, and you have walked {b:mile}. How many miles are left?', 'miles'),
    ],
    cmp: [less('Two paths lead to the middle. One is {a} miles long, and the other is {b} miles long. Rusty wants the shorter one.'), more('Two hedges are {a} yards and {b} yards tall. Rusty wants to climb the taller one and look around.')],
    round: say('The string behind you is {a} yards long. Rusty’s map has room for the nearest {t}.'),
    read: say('A stone at the fork in the path has a number on it. Read it exactly, or you’ll turn the wrong way.'),
    mulw: [
      groups('Each turn takes you {b} yards closer to the middle. How many yards closer are you after {a} turns?', 'yards'),
      area('The garden in the middle is {a} yards long and {b} yards wide. How many square yards is it?'),
    ],
    fest: about(
      'You are {a} of the way to the middle. Rusty wants to know how that compares with halfway.',
      'One ball of string reaches {a} of the way to the middle, and another reaches {b} of the way. Tied together, do they reach it?',
      'One ball of string reaches {a} of the way to the middle, and another reaches {b} of the way. Rusty needs a quick estimate.',
      'A lost gnome added {a} of a mile and {b} of a mile. Check the sum before you follow the gnome.'),
    divd: [
      deal('The labyrinth has {a} hedges in {b} equal rings. How many hedges are in each ring?', 'hedges'),
      share('Rusty cuts {a} yards of string into {b} equal pieces to mark the way. How many yards long is each piece?', 'yards'),
      fit('Each arrow Rusty paints uses {b} ounces of paint, and the can holds {a} ounces. How many arrows can Rusty paint?', 'arrows'),
      size('The can holds {a} ounces of paint, and each arrow Rusty paints uses {b} ounces.'),
    ],
  },
  relic: {
    fmul: portions(
      ['Each digger uses {b:bucket} of water, and there are {a} diggers. How many buckets is that?', 'buckets'],
      ['The diggers find {b} old coins, and {a} of them are silver. How many silver coins is that?', 'coins'],
      ['The pit is {b} feet deep, and {a} of it is sand. How many feet of sand is that?', 'feet'],
      ['The old crown weighs {b:pound}, and {a} of it is jewels. How many pounds of jewels is that?', 'pounds']),
    farea: plot('The old stone is {a:yard} long and {b:yard} wide. How many square yards do the diggers clean?'),
    read: say('A number is painted inside the vase. Read it exactly for the label.'),
    cmp: [more('Two ropes can lift {a} tons and {b} tons. The vase is precious, so Cornelius wants the stronger one.'), less('Two brushes are {a} inches wide and {b} inches wide. The narrower one is safer for the vase.')],
    addsub: [
      join('The diggers went down {a} feet yesterday and {b} feet farther today. How many feet deep is the pit?', 'feet'),
      differ('The pit is {a} feet deep, and the ladder is {b} feet long. How many feet too short is the ladder?', 'feet'),
    ],
    round: say('The vase is {a} inches tall. The label has room for the nearest {t}.'),
    fadd: [
      join('The diggers pack {a:inch} of straw under the vase and {b:inch} over it. How many inches of straw is that?', 'inches'),
      part('The vase is buried {a:foot} deep, and the diggers have brushed away {b:foot} of dirt. How many feet of dirt are left?', 'feet'),
    ],
    mulw: [
      groups('Each digger carries out {b} tons of dirt, and there are {a} diggers. How many tons is that?', 'tons', (_a, b) => b < 4),
      area('The pit is {a} yards long and {b} yards wide. How many square yards of ground did they dig?'),
    ],
    divd: [
      deal('The diggers pack {a} pieces of old pottery equally into {b} crates. How many pieces go in each crate?', 'pieces'),
      share('The diggers use {a} ounces of glue to fix {b} cracked pots, the same amount on each. How many ounces go on each pot?', 'ounces'),
      fit('Each cracked pot takes {b} ounces of glue, and the jar holds {a} ounces. How many pots can the diggers fix?', 'pots'),
      size('The jar holds {a} ounces of glue, and each cracked pot takes {b} ounces.'),
    ],
  },
  blocky: {
    scale: sizes('One tower in Blocky World is {a:foot} tall. The cards show how tall three more are.',
      ['Red tower', 'Blue tower', 'Yellow tower'], 'Three towers were each {a:foot} tall. Then the block builders came back.'),
    fmul: portions(
      ['Each cart holds {b:ton} of blocks, and the crew fills {a} carts. How many tons is that?', 'tons'],
      ['The crew stacks {b} blocks, and {a} of them are dirt. How many dirt blocks is that?', 'blocks'],
      ['The tunnel will be {b} miles long, and the crew has dug {a} of it. How many miles is that?', 'miles'],
      ['One block weighs {b:ton}, and {a} of it is gold. How many tons of gold is that?', 'tons']),
    farea: plot('The square-cornered portal is {a:yard} tall and {b:yard} wide. How many square yards of light is that?'),
    p10: [
      packs('The crew mines {a} stacks, with {ten} blocks in each stack. How many blocks is that?', 'blocks'),
      tens('Each block weighs {a} pounds, and the crew carries out {ten} of them. How many pounds is that?', 'pounds', (a) => a < 40),
      tenth('The crew loads {a} tons of blocks equally onto {ten} carts. How many tons go on each cart?', 'tons'),
      power('A square chest holds {ten} blocks. How many blocks is that?', 'blocks'),
    ],
    mulw: [
      groups('Each cart carries {b} tons of blocks, and the crew fills {a} carts. How many tons is that?', 'tons'),
      area('The square-cornered portal is {a} yards tall and {b} yards wide. How many square yards of light is that?'),
    ],
    pv: digit('The square chest holds {a} blocks.', 'The biggest block weighs {a} pounds.'),
    addsub: [
      join('The crew mined {a} tons of stone and {b} tons of wood. How many tons is that?', 'tons'),
      part('The portal closes after {a} tons have gone through, and {b} tons have gone through so far. How many more tons can go through?', 'tons'),
    ],
    cmp: [more('Two blocky trees are {a} yards and {b} yards tall. The taller one gives more wood.'), less('Two trails back to the portal are {a} miles and {b} miles long. The portal is closing, so the crew needs the shorter one.')],
    divd: [
      deal('The crew packs {a} blocks equally into {b} square chests. How many blocks go in each chest?', 'blocks'),
      share('The crew loads {a} tons of blocks equally onto {b} carts. How many tons go on each cart?', 'tons'),
      fit('Each cart carries {b} tons, and the crew has {a} tons of blocks. How many cartloads is that?', 'cartloads'),
      size('The crew has {a} tons of blocks and puts {b} tons on each cart.'),
    ],
  },
  'time-bubble': {
    scale: sizes('Outside the bubbles, BB’s song lasts {a:hour}. The cards show how long it lasts inside three of them.',
      ['Blue bubble', 'Green bubble', 'Gold bubble'], 'Three naps should last {a:hour} each. But time runs strangely inside a bubble.', ['Hank’s nap', 'BB’s nap', 'Rusty’s nap']),
    fmul: portions(
      ['Each worker gains {b:hour} inside the bubble, and there are {a} workers. How many extra hours is that?', 'hours'],
      ['The bubble holds {b} clocks, and {a} of them run backward. How many clocks is that?', 'clocks'],
      ['The job takes {b} hours, and {a} of it is done. How many hours is that?', 'hours'],
      ['A song lasts {b:hour} inside the bubble, and {a} of it is over. How many hours is that?', 'hours']),
    fadd: [
      join('Inside the bubble, the roof took {a:hour} and the paint took {b:hour}. How many hours did the crew work?', 'hours'),
      part('The bubble lasts {a:hour}, and the roof takes {b:hour}. How many hours are left for the paint?', 'hours'),
    ],
    mulw: [
      groups('The bubble gives each worker {b} extra hours, and there are {a} workers. How many extra hours is that?', 'hours'),
      rate('Inside the bubble, {b} hours go by for every hour outside. How many hours go by inside during {a} hours outside?', 'hours'),
    ],
    addsub: [
      join('The bubble was {a} yards wide. Then it grew {b} yards wider. How many yards wide is it now?', 'yards'),
      part('The bubble lasts {a} hours, and {b} hours have gone by. How many hours are left?', 'hours'),
    ],
    fest: about(
      'The bubble has used up {a} of its time. Cornelius wants to know how that compares with half.',
      'The roof needs {a} of the bubble’s time, and the paint needs {b} of it. Is there time for both?',
      'The roof needs {a} of an hour, and the paint needs {b} of an hour. Cornelius needs a quick estimate.',
      'A slow-motion rabbit added {a} of an hour and {b} of an hour. Check the sum.'),
    cmp: [more('Cornelius can keep one bubble. One will last {a} hours, and the other will last {b} hours. He wants the one that lasts longer.'), less('Two jobs will take {a} hours and {b} hours. Cornelius wants to start with the shorter one.')],
    round: say('The bubble is {a} yards wide. Cornelius’s notebook has room for the nearest {t}.'),
    divd: [
      deal('The big bubble pops into {a} tiny ones, and {b} rooftops get the same number each. How many tiny bubbles does each rooftop get?', 'bubbles'),
      share('The crew splits {a} hours of bubble time equally among {b} jobs. How many hours does each job get?', 'hours'),
      fit('Painting one fence takes {b} hours, and the bubble will last {a} more hours. How many fences can the crew paint?', 'fences'),
      size('The bubble will last {a} more hours, and painting one fence takes {b} hours.'),
    ],
  },
  'mana-storm': {
    scale: sizes('Before the storm, the lantern’s flame was {a:inch} tall. The cards show three flames now.',
      ['Red flame', 'Blue flame', 'Green flame'], 'Three candle flames were each {a:inch} tall. Then the mana storm blew through.'),
    fmul: portions(
      ['{a} jars each catch {b:cup} of storm water. How many cups is that?', 'cups'],
      ['{b} cabbages float by, and {a} of them glow. How many cabbages glow?', 'cabbages'],
      ['The storm is {b} miles wide, and {a} of it is purple. How many miles are purple?', 'miles'],
      ['Cornelius has {b:cup} of storm water and spills {a} of it. How many cups does he spill?', 'cups']),
    farea: plot('The storm’s shadow is {a:mile} long and {b:mile} wide. How many square miles is it?', 'square miles'),
    share: shares('cups', 'jars',
      'Cornelius pours {a} cups of storm water equally into {b} jars. How many cups go in each jar?',
      'Cornelius pours {a} cups of storm water equally into jars, and each jar gets {b:cup}. How many jars does he fill?',
      'Cornelius pours storm water equally into {a} jars, and each jar gets {b:cup}. How many cups is that in all?'),
    fadd: [
      join('Cornelius catches {a:gallon} of purple magic and {b:gallon} of teal. How many gallons are in the jar?', 'gallons'),
      part('The jar can hold {a:gallon}, and it has {b:gallon} of magic in it. How many more gallons will fit?', 'gallons'),
    ],
    fest: about(
      'The jar is {a} full of wild magic. Cornelius wants to know how that compares with half.',
      'The purple magic needs {a} of the jar, and the teal magic needs {b} of it. Will it all fit in one jar?',
      'Purple magic fills {a} of a jar, and teal magic fills {b} of a jar. Cornelius needs a quick estimate.',
      'A spark zapped Cornelius while he added {a} of a jar and {b} of a jar. Check his sum.'),
    addsub: [
      join('The storm is spinning {a} pounds of bread and {b} pounds of cabbages through the air. How many pounds of food is that?', 'pounds'),
      differ('The storm was {a} miles wide this morning. Now it is {b} miles wide. How many miles did it shrink?', 'miles'),
    ],
    read: say('Cornelius’s calming spell has a number in it. Read it exactly, or the spell fizzles.'),
    p10: [
      packs('The storm has {a} swirls, with {ten} sparks in each one. How many sparks is that?', 'sparks'),
      tens('Each spark carries {a} ounces of magic, and Cornelius catches {ten} sparks. How many ounces is that?', 'ounces', (a) => a < 40),
      tenth('Cornelius splits {a} pounds of wild magic equally into {ten} jars. How many pounds go in each jar?', 'pounds'),
      power('The jar’s label says it holds {ten} sparks. How many sparks is that?', 'sparks'),
    ],
    round: say('The storm is {a} miles wide. Cornelius’s chart has room for the nearest {t}.'),
  },
  aliens: {
    scale: sizes('The first starship is {a:mile} long. The cards show how long three more are.',
      ['Silver ship', 'Round ship', 'Striped ship'], 'Three starships were each {a:mile} long when they landed. Then the visitors pushed some buttons.'),
    fmul: portions(
      ['Each visitor eats {b:pound} of carrots, and there are {a} visitors. How many pounds is that?', 'pounds'],
      ['The saucer has {b} windows, and {a} of them are round. How many round windows is that?', 'windows'],
      ['The visitors have {b} gallons of moon juice and give you {a} of it. How many gallons do you get?', 'gallons'],
      ['A moon melon weighs {b:ton}, and {a} of it is seeds. How many tons of seeds is that?', 'tons']),
    farea: plot('The saucer flattens a patch of corn {a:mile} long and {b:mile} wide. How many square miles is that?', 'square miles'),
    share: shares('melons', 'pilots',
      'The visitors share {a} moon melons equally among their {b} pilots. How many melons does each pilot get?',
      'The visitors share {a} moon melons equally, and each pilot gets {b:melon}. How many pilots are there?',
      '{a} pilots share some moon melons equally, and each pilot gets {b:melon}. How many melons did they share?'),
    read: say('The visitors’ message has a number in it. Read it exactly, so you can answer them.'),
    pv: digit('The visitors say their star is {a} light-years away.', 'The visitors’ ship is hovering {a} miles up.'),
    p10: [
      packs('{a} saucers each beamed up {ten} carrots. How many carrots is that?', 'carrots'),
      tens('Each carrot weighs {a} ounces, and the visitors want {ten} of them. How many ounces is that?', 'ounces', (a) => a < 20),
      tenth('The visitors share {a} pounds of carrots equally among {ten} saucers. How many pounds does each saucer get?', 'pounds'),
      power('The visitors’ message asks for {ten} carrots. How many carrots is that?', 'carrots'),
    ],
    cmp: [more('Two saucers are hovering {a} miles up and {b} miles up. Rusty waves at the higher one.'), less('Two saucers are {a} miles away and {b} miles away. Rusty wants to talk to the closer one.')],
    addsub: [
      join('The visitors beamed up {a} pounds of carrots and {b} pounds of beets. How many pounds of crops is that?', 'pounds'),
      part('The visitors beamed up {a} pounds of carrots and gave back {b} pounds. How many pounds do they still have?', 'pounds'),
    ],
    mulw: [
      groups('Each hungry visitor wants {b} pounds of carrots, and there are {a} visitors. How many pounds is that?', 'pounds'),
      area('The saucer’s landing spot is {a} yards long and {b} yards wide. How many square yards is it?'),
    ],
    divd: [
      deal('The visitors beamed up {a} carrots, and they share them equally among {b} saucers. How many carrots does each saucer get?', 'carrots'),
      share('You give the visitors {a} pounds of carrots, and {b} saucers share them equally. How many pounds does each saucer get?', 'pounds'),
      fit('Each hungry visitor eats {b} pounds of carrots, and you have {a} pounds to give away. How many visitors can you feed?', 'visitors'),
      size('You have {a} pounds of carrots to give away, and each hungry visitor eats {b} pounds.'),
    ],
  },
  'goblin-king': {
    scale: sizes('The Goblin King’s tent is {a:yard} wide. The cards show how wide three other tents are.',
      ['Cook’s tent', 'Drum tent', 'Guard tent'], 'The Goblin King gave three goblins {a:cup} of stew each. Then the pushing and the spilling started.', ['Tall goblin', 'Short goblin', 'Loud goblin']),
    fmul: portions(
      ['Each goblin eats {b:mud pie}, and there are {a} goblins at the table. How many mud pies do they eat?', 'mud pies'],
      ['The Goblin King has {b} mud pies, and {a} of them fell off the table. How many mud pies fell?', 'mud pies'],
      ['The camp is {b} miles away, and a scout has gone {a} of the way. How many miles is that?', 'miles'],
      ['The Goblin King naps for {b:hour} and snores for {a} of it. How many hours does he snore?', 'hours']),
    farea: plot('The Goblin King’s tent has a hole {a:yard} long and {b:yard} wide. How many square yards of cloth will patch it?'),
    share: shares('mud pies', 'goblins',
      'The Goblin King shares {a} mud pies equally among {b} grumpy goblins. How many mud pies does each goblin get?',
      'The Goblin King shares {a} mud pies equally, and each goblin gets {b:mud pie}. How many goblins are there?',
      '{a} grumpy goblins share some mud pies equally, and each goblin gets {b:mud pie}. How many mud pies did they share?'),
    addsub: [
      join('One scout searched {a} miles of hills, and another searched {b} miles. How many miles did they search?', 'miles'),
      part('The camp is {a} miles from town, and a scout has gone {b} miles toward it. How many miles are left?', 'miles'),
      differ('One scout searched {a} miles of hills, and another searched {b} miles. How many more miles did the first one search?', 'miles'),
    ],
    fadd: [
      join('The goblins’ tracks go {a:mile} to a stream and {b:mile} past it. How many miles long are the tracks?', 'miles'),
      part('The goblins’ tracks are {a:mile} long, and a scout has followed them for {b:mile}. How many miles are left?', 'miles'),
    ],
    cmp: [less('Two scouts saw goblin smoke. One saw it {a} miles from town, and the other saw it {b} miles from town. Rusty wants to check the closer spot.'), more('Two goblin flagpoles are {a} yards and {b} yards tall. The Goblin King always takes the taller one.')],
    round: say('A scout says the camp is {a} miles away. Rusty’s map has room for the nearest {t}.'),
    pv: digit('A scout counted {a} goblin footprints.', 'A scout measured {a} miles to the camp.'),
    read: say('A scout’s note has a number in it, smudged with goblin stew. Read it exactly.'),
    fest: about(
      'The goblins have built {a} of their camp. Rusty wants to know how that compares with half.',
      'One goblin log reaches {a} of the way across the stream, and another reaches {b} of the way. End to end, do they reach across?',
      'A scout went {a} of a mile up the hill and {b} of a mile down the other side. Rusty needs a quick estimate.',
      'A tired scout added {a} of a mile and {b} of a mile. Check the sum.'),
  },
  typhoon: {
    scale: sizes('The first wave is {a:foot} tall. The cards show how tall the next three are.',
      ['Second wave', 'Third wave', 'Fourth wave'], 'Three sand hills were each {a:foot} tall. Then the typhoon blew the sand around.', ['North hill', 'South hill', 'East hill']),
    fmul: portions(
      ['Rusty loads {a} carts, one after another, and each one takes {b:hour}. How many hours is that?', 'hours'],
      ['Rusty stacks {b} sandbags, and {a} of them go by the gate. How many sandbags is that?', 'sandbags'],
      ['The wall is {b} yards long, and {a} of it has sandbags. How many yards is that?', 'yards'],
      ['The dock is {b:mile} long, and waves cover {a} of it. How many miles do they cover?', 'miles']),
    farea: plot('Rusty sews a patch {a:yard} long and {b:yard} wide onto a sail. How many square yards of cloth is that?'),
    share: shares('bags', 'doorways',
      'Rusty shares {a} bags of sand equally among {b} doorways. How many bags does each doorway get?',
      'Rusty shares {a} bags of sand equally, and each doorway gets {b:bag}. How many doorways are there?',
      '{a} doorways share Rusty’s sand equally, and each doorway gets {b:bag}. How many bags of sand is that in all?'),
    addsub: [
      join('The crew has {a} tons of wood and {b} tons of stone to move uphill. How many tons is that?', 'tons'),
      part('There are {a} tons of goods on the beach, and the crew has moved {b} tons. How many tons are left to move?', 'tons'),
      differ('The hilltop is {a} yards high, and the waves reach {b} yards high. How many yards above the waves is the hilltop?', 'yards'),
    ],
    mulw: [
      groups('Each cart carries {b} tons uphill, and the crew fills {a} carts. How many tons is that?', 'tons'),
      rate('The typhoon moves {b} miles every hour. How many miles will it move in {a} hours?', 'miles'),
    ],
    cmp: [more('Two hills are {a} yards and {b} yards high. Rusty wants the higher one.'), less('Two hills are {a} miles and {b} miles away. The typhoon is coming, so Rusty wants the closer one.')],
    round: say('The typhoon is {a} miles out to sea. Rusty’s warning sign has room for the nearest {t}.'),
    p10: [
      packs('The crew moves {a} crates, with {ten} apples in each one. How many apples is that?', 'apples'),
      tens('Each stone block weighs {a} pounds, and the crew moves {ten} blocks. How many pounds is that?', 'pounds', (a) => a >= 2),
      tenth('The crew loads {a} tons of goods equally onto {ten} carts. How many tons go on each cart?', 'tons'),
      power('A crate on the beach is marked {ten} apples. How many apples is that?', 'apples'),
    ],
    fadd: [
      join('Loading the carts takes {a:hour}, and the climb takes {b:hour}. How many hours will the move take?', 'hours'),
      part('The typhoon lands in {a:hour}, and moving everything takes {b:hour}. How many hours will be left?', 'hours'),
    ],
    divd: [
      deal('The crew packs {a} apples equally into {b} crates. How many apples go in each crate?', 'apples'),
      share('The crew loads {a} tons of stone equally onto {b} carts. How many tons go on each cart?', 'tons'),
      fit('Each cart carries {b} tons, and there are {a} tons to move. How many cartloads is that?', 'cartloads'),
      size('There are {a} tons to move, and each cart carries {b} tons.'),
    ],
  },
  tomb: {
    farea: plot('An old wall painting is {a:yard} tall and {b:yard} wide. How many square yards is it?'),
    pv: digit('The dial on the lock says {a}.', 'The dial on the lock says {a}.'),
    read: say('A number is carved on the lock. Read it exactly, and don’t wake anybody up.'),
    cmp: [more('Two keys are {a} inches and {b} inches long. The clue says to use the longer one.'), less('Two keys are {a} inches and {b} inches long. The clue says to use the shorter one.')],
    addsub: [
      join('The clue says to slide the bolt {a} inches and then {b} inches farther. How many inches is that?', 'inches'),
      part('The hallway is {a} yards long, and Rusty has tiptoed {b} yards. How many yards are left?', 'yards'),
    ],
    fadd: [
      join('The clue says to turn the key {a:turn} and then {b:turn} more. How many turns is that?', 'turns'),
      part('The lock opens after {a:turn} of the key, and Rusty has done {b:turn}. How many turns are left?', 'turns', (a) => a > 1),
    ],
    fest: about(
      'Rusty has tiptoed {a} of the way to the door. Rusty wants to know how that compares with halfway.',
      'The way in takes {a} of a lantern’s oil, and the way out takes {b} of a lantern’s oil. Is one lantern enough?',
      'The clue says to turn the key {a} of a turn and then {b} of a turn. Rusty needs a quick estimate first.',
      'Rusty added {a} of a turn and {b} of a turn in the dark. Check the sum.'),
    p10: [
      packs('The treasure room has {a} jars, with {ten} coins in each one. How many coins is that?', 'coins'),
      tens('Each gold cup weighs {a} ounces, and the tomb has {ten} of them. How many ounces is that?', 'ounces', (a) => a >= 2),
      tenth('The clue says to pour {a} pounds of sand equally into {ten} bowls. How many pounds go in each bowl?', 'pounds'),
      power('The clue says to count {ten} steps. How many steps is that?', 'steps'),
    ],
    divd: [
      deal('Rusty sorts {a} old keys into {b} equal piles. How many keys go in each pile?', 'keys'),
      share('Rusty pours {a} ounces of lamp oil equally into {b} lanterns. How many ounces go in each lantern?', 'ounces'),
      fit('Each squeaky padlock needs {b} ounces of oil, and Rusty’s can holds {a} ounces. How many padlocks can Rusty oil?', 'padlocks'),
      size('Rusty’s can holds {a} ounces of oil, and each squeaky padlock needs {b} ounces.'),
    ],
  },
  arcane: {
    scale: sizes('Cornelius’s flying machine is {a:foot} long. The cards show how long it is in three new plans.',
      ['Plan A', 'Plan B', 'Plan C'], 'Three plans each started {a:foot} long. Cornelius has been erasing and drawing all night.'),
    addsub: [
      join('On Cornelius’s map, the river runs {a} miles to a lake and {b} miles on to the sea. How many miles long is the river?', 'miles'),
      differ('The far mountains are {a} miles away, and the old forest is {b} miles away. How many more miles is it to the mountains?', 'miles'),
    ],
    round: say('Cornelius says the island is {a} miles wide. The map’s label has room for the nearest {t}.'),
    mulw: [
      groups('Each inch on the map stands for {b} miles. A road is {a} inches long on the map. How many miles long is the road?', 'miles'),
      rate('Each inch on the map stands for {b} miles. A road is {a} inches long on the map. How many miles long is the road?', 'miles'),
    ],
    p10: [
      packs('Cornelius draws {a} forests, with {ten} tiny trees in each one. How many trees is that?', 'trees'),
      tens('Each inch on the map stands for {ten} miles. The island is {a} inches wide on the map. How many miles wide is it?', 'miles', (a) => a < 30),
      tenth('Each inch on the map stands for {ten} miles. The island is {a} miles wide. How many inches wide is it on the map?', 'inches'),
      power('Cornelius says the faraway land is {ten} miles from here. How many miles is that?', 'miles'),
    ],
    fadd: [
      join('Cornelius uses {a:bottle} of blue ink and {b:bottle} of green ink. How many bottles is that?', 'bottles'),
      part('Cornelius had {a:bottle} of ink, and the map used {b:bottle}. How many bottles are left?', 'bottles'),
    ],
    cmp: [more('Two mountains on the map are {a} miles and {b} miles high. Cornelius draws the taller one first.'), less('Two faraway lands are {a} miles and {b} miles from the sea. Cornelius maps the closer one first.')],
  },
  'dragon-favor': {
    fmul: portions(
      ['“I nap for {b:hour} after each flight,” says the dragon. “How many hours do I nap after {a} flights?”', 'hours'],
      ['“I have {b} gold cups, and {a} of them have jewels,” says the dragon. “How many cups is that?”', 'cups'],
      ['“My tail is {b} yards long, and {a} of it is spiky,” says the dragon. “How many yards are spiky?”', 'yards'],
      ['“My pie weighed {b:ton}, and I ate {a} of it,” says the dragon. “How many tons did I eat?”', 'tons']),
    farea: plot('“My blanket is {a:mile} long and {b:mile} wide,” says the dragon. “How many square miles is it?”', 'square miles'),
    share: shares('pancakes', 'dragons',
      'The dragon shares {a} giant pancakes equally among {b} little dragons. How many pancakes does each one get?',
      'The dragon shares {a} giant pancakes equally, and each little dragon gets {b:pancake}. How many little dragons are there?',
      '{a} little dragons share some giant pancakes equally, and each one gets {b:pancake}. How many pancakes did they share?'),
    cmp: [more('The dragon holds up two nuggets of gold, one {a} pounds and one {b} pounds. It wants to know if you can spot the heavier one.'), less('The dragon’s two caves are {a} miles away and {b} miles away. It wants to know if you can find the closer one.')],
    mulw: [
      groups('“Each flap of my wings takes me {b} miles,” says the dragon. “How many miles do I go in {a} flaps?”', 'miles'),
      area('“My cave is {a} yards long and {b} yards wide,” says the dragon. “How many square yards is my floor?”'),
    ],
    pv: digit('“I have {a} gold coins,” says the dragon. “I know what every digit is worth. Do you?”', '“My longest claw is {a} inches,” says the dragon. “I know what every digit is worth. Do you?”'),
    p10: [
      packs('“I have {a} chests, with {ten} coins in each one,” says the dragon. “How many coins do I have?”', 'coins'),
      tens('“Each of my scales weighs {a} ounces, and I have {ten} scales,” says the dragon. “How many ounces is that?”', 'ounces', (a) => a >= 2),
      tenth('“I shared {a} pounds of gold equally among {ten} friends,” says the dragon. “How many pounds did each friend get?”', 'pounds'),
      power('“I am {ten} years old,” says the dragon. “How many years is that?”', 'years'),
    ],
    fest: about(
      '“{a} of my cave is full of gold,” says the dragon. “How does that compare with half?”',
      '“My gold needs {a} of this cave, and my jewels need {b} of it,” says the dragon. “Will they both fit?”',
      '“I ate {a} of a cartload of turnips and {b} of a cartload of beets,” says the dragon. “Give me a quick estimate.”',
      '“A knight once added {a} and {b} for me,” says the dragon. “Check the knight’s sum.”'),
    addsub: [
      join('“My tail is {a} yards long, and the rest of me is {b} yards long,” says the dragon. “How many yards long am I?”', 'yards'),
      part('“I am {a} yards long, and {b} yards of that is tail,” says the dragon. “How many yards is the rest of me?”', 'yards'),
    ],
    fadd: [
      join('“I napped for {a:hour} this morning and {b:hour} this afternoon,” says the dragon. “How many hours did I nap?”', 'hours'),
      part('“My nap was {a:hour} long, and I snored for {b:hour},” says the dragon. “How many hours was I quiet?”', 'hours'),
    ],
    divd: [
      deal('“I sleep on {a} gold coins in {b} equal piles,” says the dragon. “How many coins are in each pile?”', 'coins'),
      share('“I melted {a} pounds of gold and poured it equally into {b} crowns,” says the dragon. “How many pounds of gold are in each crown?”', 'pounds'),
      fit('“I eat {b} pounds of toast in one bite, and I have {a} pounds,” says the dragon. “How many bites is that?”', 'bites'),
      size('“I have {a} pounds of toast, and I eat {b} pounds in one bite,” says the dragon.'),
    ],
  },
  sphinx: {
    scale: sizes('“My number is {a},” says the sphinx. “I have three more for you. Don’t multiply them. Just look at them.”',
      ['First number', 'Second number', 'Third number'], '“I started with {a} three times,” says the sphinx, “and each time I multiplied by a secret number.”'),
    fmul: portions(
      ['“Each riddle takes me {b:hour},” says the sphinx. “How many hours do {a} riddles take?”', 'hours'],
      ['“I know {b} riddles, and {a} of them are about cats,” says the sphinx. “How many riddles is that?”', 'riddles'],
      ['“I’m thinking of a number,” says the sphinx. “It’s {a} of {b}. What’s my number?”', ''],
      ['“I’m thinking of a number,” says the sphinx. “It’s {a} of {b}. What’s my number?”', '']),
    share: shares('cakes', 'sphinxes',
      '“{b} sphinxes share {a} cakes equally,” says the sphinx. “How many cakes does each sphinx get?”',
      '“Some sphinxes share {a} cakes equally,” says the sphinx. “Each one gets {b:cake}. How many sphinxes are there?”',
      '“{a} sphinxes share some cakes equally,” says the sphinx. “Each one gets {b:cake}. How many cakes did they share?”'),
    addsub: [
      part('“I’m thinking of a number,” says the sphinx. “Add {b} to it, and you get {a}. What’s my number?”', ''),
      join('“I’m thinking of a number,” says the sphinx. “Take {a} away from it, and {b} is left. What’s my number?”', ''),
    ],
    fadd: [
      join('“One jar holds {a:cup} of sand, and another holds {b:cup},” says the sphinx. “I pour them together. How many cups is that?”', 'cups'),
      part('“A jar held {a:cup} of sand. I poured some out, and {b:cup} are left,” says the sphinx. “How many cups did I pour out?”', 'cups', (_a, b) => b > 1),
      part('“A jar holds {a:cup} of sand. I pour out {b:cup},” says the sphinx. “How many cups are left?”', 'cups'),
    ],
    fest: about(
      '“I napped through {a} of the day,” says the sphinx. “How does that compare with half?”',
      '“Sand fills {a} of one jar and {b} of another,” says the sphinx. “Would it all fit in one jar?”',
      '“Sand fills {a} of one jar and {b} of another,” says the sphinx. “Give me a quick estimate.”',
      '“The last traveler added {a} and {b},” says the sphinx. “Check that answer.”'),
    cmp: [more('“I’m thinking of two numbers, {a} and {b},” says the sphinx. “Tell me the greater one.”'), less('“I’m thinking of two numbers, {a} and {b},” says the sphinx. “Tell me the lesser one.”')],
    read: say('“Read my number exactly,” says the sphinx, “and we’ll see how clever you are.”'),
    pv: digit('“My number is {a},” says the sphinx. “Think about where each digit stands.”', '“My number is {a},” says the sphinx. “Think about where each digit stands.”'),
    p10: [
      packs('“{a} camels each carry {ten} dates,” says the sphinx. “How many dates is that?”', 'dates'),
      tens('“Each stone in my pyramid weighs {a} pounds, and I stacked {ten} of them,” says the sphinx. “How many pounds is that?”', 'pounds', (a) => a >= 2),
      tenth('“I pour {a} pounds of sand equally into {ten} jars,” says the sphinx. “How many pounds are in each jar?”', 'pounds'),
      power('“I have been waiting here for {ten} days,” says the sphinx. “How many days is that?”', 'days'),
    ],
    divd: [
      deal('“I’m thinking of a number,” says the sphinx. “Put {b} equal groups of it together, and you get {a}. What’s my number?”', ''),
      share('“I pour {a} cups of sand equally into {b} jars,” says the sphinx. “How many cups go in each jar?”', 'cups'),
      fit('“One sandcastle takes {b} cups of sand, and I have {a} cups,” says the sphinx. “How many sandcastles can I build?”', 'sandcastles'),
      size('“I have {a} cups of sand, and one sandcastle takes {b} cups,” says the sphinx.'),
    ],
  },
  'talking-cat': {
    scale: sizes('“My tail is {a:foot} long,” says the cat. “Here are the tails of three cats I know.”',
      ['Gray cat', 'Orange cat', 'Spotted cat'], '“Three cats each caught {a:pound} of fish last week,” says the cat. “This is how they did this week.”'),
    fmul: portions(
      ['“Each nap takes {b:hour},” says the cat. “How many hours do {a} naps take?”', 'hours'],
      ['“I own {b} pillows, and {a} of them are velvet,” says the cat. “How many velvet pillows is that?”', 'pillows'],
      ['“I was asleep for {a} of the last {b} hours,” says the cat. “How many hours is that?”', 'hours'],
      ['“I had {b:fish pie} and ate {a} of it,” says the cat. “How many fish pies did I eat?”', 'fish pies']),
    share: shares('fish pies', 'cats',
      '“{b} cats share {a} fish pies equally,” says the cat. “How many fish pies does each cat get?”',
      '“Some cats share {a} fish pies equally,” says the cat. “Each one gets {b:fish pie}. How many cats are there?”',
      '“{a} cats share some fish pies equally,” says the cat. “Each one gets {b:fish pie}. How many fish pies did they share?”'),
    fadd: [
      join('“My secret path goes {a:mile} to a stream and {b:mile} past it,” says the cat. “How many miles long is it?”', 'miles'),
      part('“My secret path is {a:mile} long, and we’ve gone {b:mile},” says the cat. “How many miles are left?”', 'miles'),
    ],
    addsub: [
      join('“I walked {a} miles last night and {b} miles this morning,” says the cat. “How many miles is that?”', 'miles'),
      differ('“The hidden stone pit is {a} miles away, and the hidden sawmill is {b} miles away,” says the cat. “How many more miles is it to the pit?”', 'miles'),
    ],
    round: say('“The hidden sawmill is {a} miles away,” says the cat. “I can’t be bothered with more than the nearest {t}.”'),
    cmp: [less('“One hidden sawmill is {a} miles away, and another is {b} miles away,” says the cat. “Go to the closer one.”'), more('“I caught two fish, one {a} pounds and one {b} pounds,” says the cat. “I kept the heavier one.”')],
    fest: about(
      '“I sleep for {a} of the day,” says the cat. “How does that compare with half?”',
      '“One sunbeam reaches {a} of the way across this wall, and another reaches {b} of the way,” says the cat. “End to end, do they cross it?”',
      '“I drank {a} of a bowl of milk and then {b} of a bowl,” says the cat. “A quick estimate will do.”',
      '“A dog once added {a} and {b},” says the cat. “I have my doubts. Check it.”'),
    read: say('“There’s a number carved on this wall,” says the cat. “Read it exactly, and I’ll tell you a secret.”'),
    mulw: [
      groups('“I walk {b} miles every night,” says the cat. “How many miles is that in {a} nights?”', 'miles'),
      rate('“I walk {b} miles every hour,” says the cat. “How many miles do I walk in {a} hours?”', 'miles'),
    ],
  },
  meteor: {
    scale: sizes('The first bar of star iron is {a:inch} long. The cards show how long three more bars are.',
      ['Red-hot bar', 'Black bar', 'Shiny bar'], 'Three bars of star iron were each {a:inch} long. Cornelius hammered some longer and cut some shorter.'),
    fmul: portions(
      ['Each bucket of coal burns for {b:hour}, and Cornelius has {a} buckets. How many hours will the forge stay hot?', 'hours'],
      ['The meteor breaks into {b} lumps, and {a} of them are star iron. How many lumps is that?', 'lumps'],
      ['The meteor weighs {b} pounds, and {a} of it is star iron. How many pounds is that?', 'pounds'],
      ['Cornelius has {b:pound} of silver, and the handle takes {a} of it. How many pounds does the handle take?', 'pounds']),
    fadd: [
      join('The star iron heats for {a:hour} and then cools for {b:hour}. How many hours is that?', 'hours'),
      part('The star iron has to glow for {a:hour}, and it has been glowing for {b:hour}. How many hours are left?', 'hours'),
    ],
    addsub: [
      join('The blade takes {a} pounds of star iron and {b} pounds of silver. How many pounds of metal is that?', 'pounds'),
      part('The meteor weighs {a} pounds, and the blade needs {b} pounds of it. How many pounds are left over?', 'pounds'),
    ],
    mulw: [
      groups('Each strike of the hammer makes the blade {b} inches longer. How many inches longer is it after {a} strikes?', 'inches', small),
      groups('Each bucket of coal burns for {b} hours, and Cornelius has {a} buckets. How many hours will the forge stay hot?', 'hours', big),
      rate('The forge burns {b} pounds of coal every hour. How many pounds does it burn in {a} hours?', 'pounds'),
    ],
    cmp: [more('Two lumps of star iron weigh {a} pounds and {b} pounds. The blade needs the heavier one.'), less('Two molds are {a} inches wide and {b} inches wide. The blade needs the narrower one.')],
    fest: about(
      'The star iron is {a} melted. Cornelius wants to know how that compares with half.',
      'One lump needs {a} of the mold, and another needs {b} of it. Will they both fit?',
      'One lump fills {a} of a mold, and another fills {b} of a mold. Cornelius needs a quick estimate.',
      'Cornelius’s goggles fogged up while he added {a} of a pound and {b} of a pound. Check his sum.'),
    round: say('The star iron weighs {a} pounds. The forge’s dial has room for the nearest {t}.'),
  },
};

/** Fraction stories and little pieces have their own file (M3k). */
for (const [id, t] of Object.entries(AMOUNTS)) TALES[id].fword = t;
for (const [id, t] of Object.entries(PIECES)) TALES[id].udiv = t;

/** Where else things get shared out: BB's festival, Hank's wagon, and the crew at a claimed spot. A neighbor's treaties and gifts have their own (rivals.ts). */
export const SHARED = {
  festival: shares('berry pies', 'tables', 'BB has {a} berry pies for {b} long tables, and every table gets the same. How many pies does each table get?',
    'BB shares {a} berry pies equally, and each long table gets {b:berry pie}. How many tables are there?',
    '{a} long tables share BB’s berry pies equally, and each table gets {b:berry pie}. How many pies did BB bake?'),
  hank: shares('crates', 'towns', 'Hank has {a} crates of apples for {b} towns, and every town gets the same. How many crates does each town get?',
    'Hank shares {a} crates of apples equally, and each town gets {b:crate}. How many towns does he visit?',
    '{a} towns share Hank’s apples equally, and each town gets {b:crate}. How many crates of apples does Hank have?'),
  sawmill: shares('wagonloads', 'sheds', 'The sawmill’s crew shares {a} wagonloads of logs equally among {b} sheds. How many wagonloads does each shed get?',
    'The sawmill’s crew shares {a} wagonloads of logs equally, and each shed gets {b:wagonload}. How many sheds are there?',
    '{a} sheds share the sawmill’s logs equally, and each shed gets {b:wagonload}. How many wagonloads of logs are there?'),
  pit: shares('cartloads', 'crews', '{b} crews share {a} cartloads of stone equally. How many cartloads does each crew get?',
    'Some crews share {a} cartloads of stone equally, and each crew gets {b:cartload}. How many crews are there?',
    '{a} crews share the pit’s stone equally, and each crew gets {b:cartload}. How many cartloads of stone are there?'),
  yard: shares('cartloads', 'crews', 'The Builder’s Yard shares {a} cartloads of boards equally among {b} crews. How many cartloads does each crew get?',
    'The Builder’s Yard shares {a} cartloads of boards equally, and each crew gets {b:cartload}. How many crews are there?',
    '{a} crews share the Yard’s boards equally, and each crew gets {b:cartload}. How many cartloads of boards are there?'),
};
export type ShareTales = ReturnType<typeof shares>;
export { plot, portions, shares, sizes };

/** Fractions of a number and areas with fractional sides, away from the events: Hank's wagon and the claimed spots (M3c). */
export const PORTIONS = {
  hank: portions(['Each customer wants {b:crate} of apples, and Hank has {a} customers. How many crates is that?', 'crates'], ['Hank has {b} melons, and {a} of them are already sold. How many melons are sold?', 'melons'],
    ['Hank has {b} gallons of cider, and {a} of it is for your town. How many gallons is that?', 'gallons'], ['Hank has {b:crate} of pears left, and you want {a} of it. How many crates is that?', 'crates']),
};
export const PLOTS = {
  hank: plot('Hank’s cloth is {a:yard} long and {b:yard} wide. How many square yards of cloth is that?'),
  sawmill: plot('The sawmill’s woods are {a:mile} long and {b:mile} wide. How many square miles is that?', 'square miles'),
  pit: plot('The stone pit is {a:mile} long and {b:mile} wide. How many square miles is that?', 'square miles'),
};
/** Things that stretch and shrink, away from the events (M3h) [Sean 12/24: "other spots for scaling besides just assistance from an ally"]: Hank’s sacks, the claimed spots, BB’s punch and Cornelius’s potions. */
export const SIZES = {
  hank: sizes('Hank’s old sack holds {a:pound} of flour. The cards show what his three new sacks hold.',
      ['Red sack', 'Blue sack', 'Striped sack'], 'Hank’s three sacks each held {a:pound} of flour. He’s been pouring back and forth all morning.'),
  sawmill: sizes('The sawmill’s old wagon carries {a:ton} of logs. The cards show what three new wagons carry.',
      ['Red wagon', 'Blue wagon', 'Green wagon'], 'Three wagons each carried {a:ton} of logs yesterday. The cards show what they carry today.'),
  pit: sizes('The pit’s old cart carries {a:ton} of stone. The cards show what three new carts carry.',
      ['Red cart', 'Blue cart', 'Green cart'], 'Three carts each carried {a:ton} of stone yesterday. The cards show what they carry today.'),
  festival: sizes('BB’s old recipe makes {a:gallon} of punch. The cards show how much three new recipes make.',
      ['Berry punch', 'Apple punch', 'Honey punch'], 'Three bowls each held {a:gallon} of punch. Some got filled up again, and some got gulped down.'),
  potion: sizes('The bean plant is {a:foot} tall. The cards show how tall each potion would make it.',
      ['Blue potion', 'Green potion', 'Gold potion'], 'Three bean plants were each {a:foot} tall. Then each one drank a different potion.', ['First plant', 'Second plant', 'Third plant']),
};
/** A foundation with fractional sides [Sean 12/23: "a sensible skill to incorporate into building problems"]. A step with small numbers measures something small: a tile, or the cornerstone. */
const FOUNDATION = ['The first row of the {R}’s foundation is {a:yard} long and {b:yard} wide. How many square yards is it?', 'Each floor tile for the {R} is {a:yard} long and {b:yard} wide. How many square yards does one tile cover?',
  'The {R}’s cornerstone is {a:yard} long and {b:yard} wide. How many square yards does it cover?', 'The {R}’s cornerstone is {a:yard} long and {b:yard} wide. How many square yards does it cover?', 'The {R}’s foundation is {a:yard} long and {b:yard} wide. How many square yards is it?'].map((t) => plot(t)[0]);
export const foundationWords = (p: Problem, name: string): Words | null => (p.skill === 'farea' ? filled(FOUNDATION[p.rung - 1], p, name) : null);

/** A story from one of those places, for a problem that fits it (its own, or its win-back twin). */
export const wordsFrom = (tales: Tale[], p: Problem, name = ''): Words | null => { const t = tales.find((x) => x.on === sortOfTale(p)); return t ? filled(t, p, name) : null; };

/** A sharing story from one of those places, for a fair shares problem (its own, or its win-back twin). */
export const shareWords = (tales: ShareTales, p: Problem): Words | null => { const t = tales.find((x) => x.on === sortOfTale(p)); return p.skill === 'share' && t ? filled(t, p) : null; };

/* ---------------------------------------------------------------- filling a line in */

/** A fraction's numbers as they'd be measured: "3/4 of a cup", "2 1/4 cups". */
function measured(x: string, unit: string): string {
  const many = { inch: 'inches', foot: 'feet', loaf: 'loaves' }[unit] ?? `${unit}s`; // 24 yards, 3.6 yards
  const [top, bottom] = x.split('/').map(Number);
  if (x.includes(' ') || !bottom || top > bottom) return `${x} ${x === '1' ? unit : many}`; // 5 yards, 2 1/4 cups, 5/4 miles
  return `${x} of ${/^(hour|inch|ounce|acre)$/.test(unit) ? 'an' : 'a'} ${unit}`;
}
/** An answer with its unit, the way you'd say it: "1 ton", "3/4 of a cup", "5.9 yards". */
export function withUnit(x: string, unit = ''): string {
  if (!unit) return x;
  const one = unit.replace(/feet$/, 'foot').replace(/inches$/, 'inch').replace(/loaves$/, 'loaf').replace(/([^s])s$/, '$1');
  if (x === '1') return `1 ${one}`;
  return x.includes('/') && !x.includes(' ') ? `${x} of ${/^(hour|inch|ounce|acre)$/.test(one) ? 'an' : 'a'} ${one}` : `${x} ${unit}`;
}
/** The power of ten in a problem, as it's written there: 100, or 10². */
export const tenIn = (p: Problem): string => (p.rung === 4 ? (p.spec.op === 'pow10' ? p.ask.split(' ')[0] : p.ask.split(' × ')[1].split(' ')[0]) : Q.dec(p.spec.args[1] ?? '1').toDecimal());
const PLACE = ['whole number', 'tenth', 'hundredth'];
/** A whole number with its commas; decimals and fractions as they are. */
export const written = (x = ''): string => (/^\d{4,}$/.test(x) ? Q.dec(x).toDecimal() : x);
/** Only for `when`: how big a number is, roughly. Nothing a student sees comes from this. */
const rough = (x = ''): number => { const m = x.match(/^(?:(\d+) )?(\d+)\/(\d+)$/); return m ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : Number(x || 0); };

const SETUP: Partial<Record<Kind, string>> = {
  join: 'You need the total, and these aren’t equal groups. Add',
  part: 'You know the total, and you need one part of it. Subtract',
  compare: 'You’re comparing two amounts, so the bigger one is the total. Subtract',
  groups: 'You need the total of equal groups. Multiply',
  of: 'You need part of an amount: equal groups of {parts}. Multiply', // the class's own words for it (flow.ts)
  area: 'Area is the length times the width. Multiply',
  split: 'You know the total, and it’s in equal groups. Divide',
};
/** The bare problem: "2.35 + 1.4". */
export const bare = (p: Problem): string => p.ask.replace(/ = \?$/, '');

/** What an event says for this problem, or null when none of its lines fits the numbers. */
export const tell = (event: string, p: Problem, seed = 0): Words | null => tellFrom(TALES[event] ?? {}, p, seed);
/** The same for any set of lines. `name` fills in {R}, a neighbor's name (embassy.ts). */
export function tellFrom(tales: Tales, p: Problem, seed = 0, name = ''): Words | null {
  const [a, b] = p.spec.args, on = sortOfTale(p);
  const fits = (tales[p.skill] ?? []).filter((t) => t.on === on && (!t.when || t.when(rough(a), rough(b))));
  if (!fits.length) return null;
  return filled(fits[seed % fits.length], p, name);
}

/** One line with the problem's own numbers in it. */
function filled(t: Tale, p: Problem, name = ''): Words {
  const [a, b] = p.spec.args;
  const text = t.text.replace(/\{(\w+)(?::([\w ]+))?\}/g, (_m, k: string, unit?: string) => {
    if (k === 'ten') return tenIn(p);
    if (k === 'R') return name;
    if (k === 't') return PLACE[Number(b)];
    const x = k === 'a' ? a : b;
    return unit ? measured(x, unit) : written(x);
  });
  if (t.unit === undefined) return { story: text, ...(t.names ? { names: t.names } : {}) };
  const flow = flowOf(p, t.on, t.text.match(/\{a:([\w ]+)\}/)?.[1], t.text.match(/\{b:([\w ]+)\}/)?.[1], t.about, measured);
  if (flow) return { ask: text, unit: t.unit, kind: t.kind, setup: flow.setup, flow };
  return { ask: text, unit: t.unit, ...(t.kind ? { kind: t.kind, setup: `${p.skill === 'share' ? `What’s being shared? ${a}. How many share it? ${b}. Divide` : SETUP[t.kind]!.replace('{parts}', () => groupsOf(a))}: ${bare(p)}.` } : {}) };
}

/* ---------------------------------------------------------------- choosing a different operation */

/** Ideas that mean the same thing in a story: the student used a different operation than the story needs. */
const OPERATION_IDEAS = new Set(['wrong-operation', 'times-as-add', 'wrong-direction']);
export const STORY_OPERATION = 'story-operation';

/** Every answer a different operation would give with this story's two numbers, each named by what it did. */
export function operationTraps(p: Problem): Trap[] {
  const [as, bs] = p.spec.args, right = p.answer.value && Q.fromJSON(p.answer.value);
  const mine = { add: '+', sub: '−', mul: '×', div: '÷' }[p.spec.op];
  if (!mine || !right || !bs || p.entry === 'choice' || p.skill === 'fword' || p.skill === 'udiv') return []; // those two name a different operation themselves, with what the numbers do in the story
  const q = (x: string) => Q.parse(x)!, A = q(as), B = q(bs), [x, y, xs, ys] = A.lt(B) ? [B, A, bs, as] : [A, B, as, bs];
  const sa = written(as), sb = p.skill === 'p10' ? tenIn(p) : written(bs);
  const made: [string, Q, string][] = [['+', A.add(B), `${sa} + ${sb}`], ['−', x.sub(y), `${xs === as ? sa : sb} − ${ys === as ? sa : sb}`], ['×', A.mul(B), `${sa} × ${sb}`], ['÷', A.div(B), `${sa} ÷ ${sb}`], ['÷', B.div(A), `${sb} ÷ ${sa}`]];
  const seen = new Set([right.toJSON()]), out: Trap[] = [];
  for (const [op, v, how] of made) {
    if (op === mine) continue; // dividing the other way round is its own idea (div-reversed)
    if (op === '÷' && p.entry === 'fraction') continue; // not taught until 6th grade
    if (v.n === 0 || seen.has(v.toJSON()) || (p.entry !== 'fraction' && !ends(v))) continue;
    seen.add(v.toJSON());
    // Part of an amount (KY.5.NF.4a): the two questions would point to dividing, which is only its first half, so this says what the story asks.
    const hint = p.skill === 'fmul' && p.rung > 1 ? `The story asks for ${sa} of ${sb}, so the answer is just part of ${sb}.` : p.skill === 'farea' ? 'Area is the length times the width.' : 'Ask the two questions: Do you know the total? Are there equal groups?';
    out.push({ value: v.toJSON(), misconception: STORY_OPERATION, explain: `That’s ${how}. ${hint}` });
  }
  return out;
}
/** Whether a number stops within ten-thousandths, so a student could type it. */
const ends = (v: Q): boolean => 10000 % v.d === 0;

/** An event's problem, with the answers a different operation would give named for what they are in a story. */
export function storied(p: Problem): Problem {
  const ops = operationTraps(p);
  if (!ops.length) return p;
  const own = new Set(ops.map((t) => t.value));
  return { ...p, traps: [...ops, ...(p.traps ?? []).filter((t) => !own.has(t.value) && !OPERATION_IDEAS.has(t.misconception))] };
}

/* ---------------------------------------------------------------- today's event */

/** The kinds of math that belong in an event. */
export const eventSkills = (event: string): SkillId[] => Object.keys(TALES[event] ?? {}) as SkillId[];

/** Today's event asks for the skill practiced longest ago, of the ones that belong in it, and keeps it all day (M2k). */
export function eventSkill(realm: Realm, packs: string[] = DEFAULT_PACKS): SkillId {
  const open = openSkills(packs), fits = eventSkills(realm.event?.id ?? '').filter((s) => open.includes(s)), kept = realm.event?.skill;
  if (kept && fits.includes(kept)) return kept;
  return leastPracticed(realm, fits, 0xe7e)[0] ?? reportSkill(realm, packs);
}

export interface EventProblem { skill: SkillId; problem: Problem; words: (q: Problem) => Words | null; twin: (idea: string | undefined, seed: number) => Problem }

/** Today's event's problem, from the student's own step, with a story whose numbers make sense. */
export function eventProblem(realm: Realm, packs: string[] = DEFAULT_PACKS): EventProblem {
  return storyProblem(realm, TALES[realm.event?.id ?? ''] ?? {}, eventSkill(realm, packs), daySeed(realm, 0x5eed), packs);
}

/** A problem from the student's own step on a skill, told with one of these lines: its win-back twin too. */
export function storyProblem(realm: Realm, tales: Tales, skill: SkillId, base: number, packs: string[] = DEFAULT_PACKS, name = ''): EventProblem {
  const rung = rungFor(realm, skill, packs);
  const words = (q: Problem) => tellFrom(tales, q, base, name);
  let problem = generate(skill, rung, base);
  for (let i = 1; i < 300 && !words(problem); i++) problem = generate(skill, rung, (base + i * 613) >>> 0);
  const twin = (idea: string | undefined, seed: number): Problem => {
    const same = idea === STORY_OPERATION ? undefined : idea; // a different operation can be chosen again in any story
    let q = twinOf(problem, same, seed);
    for (let i = 1; i < 40 && !words(q); i++) q = twinOf(problem, same, (seed + i * 7919) >>> 0);
    return storied(q);
  };
  return { skill, problem: storied(problem), words, twin };
}
