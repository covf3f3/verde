/**
 * Verde · the lines for fraction stories (KY.5.NF.6, Lesson 22) and dividing with unit fractions (KY.5.NF.7, Lessons 23 and 24),
 * wherever they come up (M3k) [Sean 12/24, 4:27 PM: both ladders approved].
 *
 * **Fraction stories** come as a pair on purpose: the same rope and the same sentence, and only "{p}" changes. "He ties down the
 * woodpile with 2/5 of it" is a part of the rope, so it multiplies. "He ties it down with 1/3 of a yard" is an amount by itself,
 * so what's left subtracts. That one phrase is what step 2 is for.
 *   {w} the whole amount · {p} the part, as "2/5 of it" or "1/3 of a yard" · join: {a} and {b} · each: {a} groups of {b}
 * Amounts run from 1/12 of a unit to 48 units, so nothing here can be too small or too big for its unit. `each` has to make sense
 * for 2 1/2 groups.
 *
 * **Little pieces**, five ways: `fit` {a} wholes in pieces of {b}; `deal` {a}, one piece, shared by {b}; `each` {a} groups of {b};
 * `size` {a} wholes made {b} equal pieces, so how big is one; `start` {a} sharers got {b} each, so how much was there. `scene`
 * sets up step 3, three stories to match.
 *
 * The Unit 3 test's own stories stay out: no ribbons and bows, trails, laps, blueberries or pizza.
 */
import type { Tale } from './tales';

/** What a story is about, for the flowchart's questions (flow.ts): the thing the fraction could be a part of, and the unit it could be a part of instead. */
export interface About { whole: string; unit: string; it?: string }

interface Amounts { unit: string; many?: string; whole: string; it?: 'it' | 'them'; has: string; uses: string; used: string; left: string; join: [string, string]; each: [string, string] }
const PLURAL: Record<string, string> = { inch: 'inches', foot: 'feet' };

/** The four fraction stories of one place. `of`: a part of the whole amount. `left`: an amount taken away. */
function amounts(x: Amounts): Tale[] {
  const many = x.many ?? PLURAL[x.unit] ?? `${x.unit}s`, it = x.it ?? 'it', about: About = { whole: x.whole, unit: x.unit, it };
  const tell = (whole: string, p: string, q: string) => `${x.has.replace('{w}', whole)} ${x.uses.replace('{p}', p)} ${q}`;
  return [
    { on: 'of', kind: 'of', unit: many, about, text: tell(`{b:${x.unit}}`, `{a} of ${it}`, x.used) },
    { on: 'left', kind: 'part', unit: many, about, text: tell(`{a:${x.unit}}`, `{b:${x.unit}}`, x.left) },
    { on: 'join', kind: 'join', unit: x.join[1], text: x.join[0] },
    { on: 'each', kind: 'groups', unit: x.each[1], text: x.each[0] },
  ];
}

interface Pieces { fit: [string, string]; deal: [string, string]; each: [string, string]; size: [string, string]; start: [string, string]; scene: string }
/** The six ways little pieces come up in one place. */
const pieces = (x: Pieces): Tale[] => [
  { on: 'fit', kind: 'split', text: x.fit[0], unit: x.fit[1] }, { on: 'deal', kind: 'split', text: x.deal[0], unit: x.deal[1] }, { on: 'each', kind: 'groups', text: x.each[0], unit: x.each[1] },
  { on: 'size', kind: 'split', text: x.size[0], unit: x.size[1] }, { on: 'start', kind: 'groups', text: x.start[0], unit: x.start[1] }, { on: 'match', text: x.scene }];

/* ---------------------------------------------------------------- fraction stories */

export const AMOUNTS: Record<string, Tale[]> = {
  storm: amounts({ unit: 'yard', whole: 'the rope', has: 'Rusty has {w} of rope.', uses: 'He ties down the woodpile with {p}.', used: 'How many yards does he use?', left: 'How many yards are left?',
    join: ['Rusty ties {a:yard} of old rope to {b:yard} of new rope. How many yards of rope is that?', 'yards'], each: ['The storm blows away {b:pound} of hay every hour, and it blows for {a:hour}. How many pounds of hay is that?', 'pounds'] }),
  mice: amounts({ unit: 'ounce', whole: 'the cheese', has: 'BB has {w} of cheese in the pantry.', uses: 'The mice pack up {p}.', used: 'How many ounces do they pack?', left: 'How many ounces are left?',
    join: ['One mouse packs {a:ounce} of crackers, and another packs {b:ounce}. How many ounces is that?', 'ounces'], each: ['Each suitcase holds {b:cup} of crumbs, and the mice fill {a} suitcases. How many cups of crumbs is that?', 'cups'] }),
  trickster: amounts({ unit: 'pound', whole: 'the sugar', has: 'Your wagon carries {w} of sugar.', uses: 'Pip wants {p} for the toll.', used: 'How many pounds does Pip want?', left: 'How many pounds would be left?',
    join: ['The toll is {a:cup} of raisins at the first gate and {b:cup} at the second. How many cups is that?', 'cups'], each: ['The toll is {b:cup} of nuts for every mile, and the road is {a:mile} long. How many cups of nuts is that?', 'cups'] }),
  sniffles: amounts({ unit: 'cup', whole: 'the tea', has: 'BB’s pot holds {w} of tea.', uses: 'The sneezy citizens drink {p}.', used: 'How many cups do they drink?', left: 'How many cups are left?',
    join: ['BB stirs {a:cup} of honey and {b:cup} of lemon into the tea. How many cups is that?', 'cups'], each: ['One batch of soup takes {b:cup} of noodles, and BB makes {a} batches. How many cups of noodles is that?', 'cups'] }),
  caravan: amounts({ unit: 'yard', whole: 'the silk', has: 'The caravan brings {w} of silk.', uses: 'Your town buys {p}.', used: 'How many yards does your town buy?', left: 'How many yards are left?',
    join: ['One camel carries {a:ton} of salt, and another carries {b:ton}. How many tons is that?', 'tons'], each: ['The camels walk {b:mile} every hour. How many miles do they walk in {a:hour}?', 'miles'] }),
  bumper: amounts({ unit: 'bushel', whole: 'the peaches', it: 'them', has: 'Hank picks {w} of peaches.', uses: 'He makes jam with {p}.', used: 'How many bushels go into the jam?', left: 'How many bushels are left?',
    join: ['One field grows {a:ton} of squash, and another grows {b:ton}. How many tons is that?', 'tons'], each: ['Each cart holds {b:ton} of corn, and the crop fills {a} carts. How many tons of corn is that?', 'tons'] }),
  vein: amounts({ unit: 'ton', whole: 'the ore', has: 'The miners dig up {w} of silver ore.', uses: 'They melt down {p}.', used: 'How many tons do they melt down?', left: 'How many tons are left?',
    join: ['The first tunnel is {a:mile} long, and the second is {b:mile} long. How many miles of tunnel is that?', 'miles'], each: ['The miners dig {b:yard} deeper every hour. How many yards do they dig in {a:hour}?', 'yards'] }),
  traveler: amounts({ unit: 'mile', whole: 'the road', has: 'The road to the next town is {w} long.', uses: 'The traveler walks {p} before lunch.', used: 'How many miles does the traveler walk?', left: 'How many miles are left to walk?',
    join: ['The traveler walks {a:mile} in the morning and {b:mile} at night. How many miles is that?', 'miles'], each: ['One bowl of stew takes {b:cup} of beans, and the traveler eats {a} bowls. How many cups of beans is that?', 'cups'] }),
  'dragon-egg': amounts({ unit: 'pound', whole: 'the straw', has: 'The scouts bring {w} of straw.', uses: 'They tuck {p} around the egg.', used: 'How many pounds go around the egg?', left: 'How many pounds are left?',
    join: ['Rusty carries the egg for {a:hour}, and then BB carries it for {b:hour}. How many hours is that?', 'hours'], each: ['The baby dragon eats {b:pound} of berries every hour. How many pounds does it eat in {a:hour}?', 'pounds'] }),
  'madam-bo': amounts({ unit: 'yard', whole: 'the cloth', has: 'Madam Bo has {w} of sparkly cloth.', uses: 'She makes a cape out of {p}.', used: 'How many yards go into the cape?', left: 'How many yards are left?',
    join: ['Madam Bo mixes {a:cup} of stardust with {b:cup} of moonlight. How many cups is that?', 'cups'], each: ['One of Madam Bo’s shows lasts {b:hour}. How many hours do {a} shows last?', 'hours'] }),
  labyrinth: amounts({ unit: 'yard', whole: 'the string', has: 'You have {w} of string to mark the way.', uses: 'The first hallway uses up {p}.', used: 'How many yards does it use up?', left: 'How many yards are left?',
    join: ['One hallway is {a:mile} long, and the next is {b:mile} long. How many miles is that?', 'miles'], each: ['Each torch burns for {b:hour}, and you light {a} torches, one after another. How many hours of light is that?', 'hours'] }),
  blocky: amounts({ unit: 'ton', whole: 'the sand', has: 'The block builders have {w} of sand.', uses: 'They turn {p} into glass.', used: 'How many tons turn into glass?', left: 'How many tons are left?',
    join: ['The builders stack a tower {a:yard} tall on top of a wall {b:yard} tall. How many yards tall is it now?', 'yards'], each: ['The builders finish {b:yard} of road every hour. How many yards do they finish in {a:hour}?', 'yards'] }),
  'time-bubble': amounts({ unit: 'yard', whole: 'the fence', has: 'The bubble swallows {w} of fence.', uses: 'By noon, it has let go of {p}.', used: 'How many yards has it let go of?', left: 'How many yards are still inside?',
    join: ['The bubble gives the workers {a:hour} extra in the morning and {b:hour} at night. How many hours is that?', 'hours'], each: ['Inside the bubble, the workers build {b:yard} of wall every hour. How many yards do they build in {a:hour}?', 'yards'] }),
  'mana-storm': amounts({ unit: 'gallon', whole: 'the rain', has: 'Cornelius catches {w} of glowing rain.', uses: 'He saves {p} for potions.', used: 'How many gallons does he save?', left: 'How many gallons are left over?',
    join: ['One purple cloud is {a:mile} wide, and the one beside it is {b:mile} wide. How many miles wide are they together?', 'miles'], each: ['The storm drifts {b:mile} every hour. How many miles does it drift in {a:hour}?', 'miles'] }),
  aliens: amounts({ unit: 'gallon', whole: 'the fuel', has: 'The visitors’ ship holds {w} of star fuel.', uses: 'The trip home burns {p}.', used: 'How many gallons does the trip burn?', left: 'How many gallons are left?',
    join: ['A visitor {a:foot} tall stands on the head of another one, {b:foot} tall. How many feet tall are they together?', 'feet'], each: ['The visitors plant {b:acre} of moon corn every day. How many acres do they plant in {a} days?', 'acres'] }),
  'goblin-king': amounts({ unit: 'gallon', whole: 'the stew', has: 'The Goblin King’s pot holds {w} of stew.', uses: 'His goblins gulp down {p}.', used: 'How many gallons do they gulp down?', left: 'How many gallons are left?',
    join: ['The Goblin King’s hat is {a:foot} tall, and the feather on top is {b:foot} tall. How many feet tall is that?', 'feet'], each: ['The goblins march {b:mile} every hour. How many miles do they march in {a:hour}?', 'miles'] }),
  typhoon: amounts({ unit: 'ton', whole: 'the sand', has: 'Rusty has {w} of sand.', uses: 'He piles {p} by the sea wall.', used: 'How many tons go by the sea wall?', left: 'How many tons are left?',
    join: ['The sea rises {a:foot} in the morning and {b:foot} at night. How many feet is that?', 'feet'], each: ['The rain falls {b:inch} every hour. How many inches fall in {a:hour}?', 'inches'] }),
  arcane: amounts({ unit: 'yard', whole: 'the wire', has: 'Cornelius has {w} of copper wire.', uses: 'He bends {p} into a wing.', used: 'How many yards go into the wing?', left: 'How many yards are left?',
    join: ['The flying machine’s body is {a:yard} long, and its tail is {b:yard} long. How many yards long is it in all?', 'yards'], each: ['Each page of notes takes {b:hour}, and Cornelius writes {a} pages. How many hours is that?', 'hours'] }),
  sphinx: amounts({ unit: 'foot', whole: 'the tail', has: '“My tail is {w} long,” says the sphinx.', uses: '“Sand covers {p}.', used: 'How many feet are covered?”', left: 'How many feet aren’t covered?”',
    join: ['“One paw is {a:foot} long, and the other is {b:foot} long,” says the sphinx. “How many feet is that?”', 'feet'], each: ['“I nap for {b:hour} every day,” says the sphinx. “How many hours is that in {a} days?”', 'hours'] }),
  'talking-cat': amounts({ unit: 'yard', whole: 'the yarn', has: '“I own {w} of yarn,” says the cat.', uses: '“I have tangled {p}.', used: 'How many yards are tangled?”', left: 'How many yards aren’t tangled yet?”',
    join: ['“I caught {a:pound} of fish today and {b:pound} yesterday,” says the cat. “How many pounds is that?”', 'pounds'], each: ['“I eat {b:pound} of fish every day,” says the cat. “How many pounds is that in {a} days?”', 'pounds'] }),
  meteor: amounts({ unit: 'pound', whole: 'the iron', has: 'Cornelius has {w} of star iron.', uses: 'He hammers {p} into a blade.', used: 'How many pounds go into the blade?', left: 'How many pounds are left?',
    join: ['One crater is {a:yard} wide, and the one beside it is {b:yard} wide. How many yards wide are they together?', 'yards'], each: ['The forge burns {b:bucket} of coal every hour. How many buckets does it burn in {a:hour}?', 'buckets'] }),
};

/** Away from the events: Hank's wagon, Cornelius's pot, the crew's beams, BB's festival and the claimed spots. */
export const AMOUNTS_AT = {
  hank: amounts({ unit: 'pound', whole: 'the flour', has: 'Hank’s wagon carries {w} of flour.', uses: 'Your town gets {p}.', used: 'How many pounds does your town get?', left: 'How many pounds are left for Hank?',
    join: ['Hank mixes {a:pound} of raisins with {b:pound} of nuts. How many pounds is that?', 'pounds'], each: ['Each sack holds {b:pound} of oats, and Hank fills {a} sacks. How many pounds is that?', 'pounds'] }),
  potion: amounts({ unit: 'cup', whole: 'the moonwater', has: 'Cornelius has {w} of moonwater.', uses: 'The potion takes {p}.', used: 'How many cups go in the pot?', left: 'How many cups are left?',
    join: ['The pot has {a:cup} of starlight in it, and Cornelius adds {b:cup} of mist. How many cups is that?', 'cups'], each: ['One batch takes {b:cup} of dew, and Cornelius makes {a} batches. How many cups of dew is that?', 'cups'] }),
  beams: amounts({ unit: 'yard', whole: 'the wood', has: 'The crew has a piece of wood {w} long.', uses: 'They saw off {p} for a beam.', used: 'How many yards long is the beam?', left: 'How many yards of wood are left?',
    join: ['The crew joins two pieces of wood end to end: {a:yard} and {b:yard}. How many yards long is the beam?', 'yards'], each: ['Each board is {b:yard} long, and the crew lays {a} boards end to end. How many yards is that?', 'yards'] }),
  festival: amounts({ unit: 'gallon', whole: 'the punch', has: 'BB makes {w} of berry punch.', uses: 'The dancers drink {p}.', used: 'How many gallons do they drink?', left: 'How many gallons are left?',
    join: ['BB plays for {a:hour} before supper and {b:hour} after it. How many hours is that?', 'hours'], each: ['One tray of cakes takes {b:cup} of honey, and BB bakes {a} trays. How many cups of honey is that?', 'cups'] }),
  sawmill: amounts({ unit: 'ton', whole: 'the logs', it: 'them', has: 'The sawmill has {w} of logs.', uses: 'The crew cuts up {p}.', used: 'How many tons do they cut up?', left: 'How many tons are left?',
    join: ['One wagon carries {a:ton} of boards, and another carries {b:ton}. How many tons is that?', 'tons'], each: ['The saw cuts {b:ton} of wood every hour. How many tons does it cut in {a:hour}?', 'tons'] }),
  pit: amounts({ unit: 'ton', whole: 'the stone', has: 'The pit has {w} of stone ready to go.', uses: 'The first cart takes {p}.', used: 'How many tons does it take?', left: 'How many tons are left?',
    join: ['One cart carries {a:ton} of gravel, and another carries {b:ton}. How many tons is that?', 'tons'], each: ['The crew digs {b:ton} of stone every hour. How many tons do they dig in {a:hour}?', 'tons'] }),
};

/** With a neighbor ({R}): gifts, treaties, truces, breaking a spell, and a friend's help. */
export const AMOUNTS_WITH = {
  gift: amounts({ unit: 'pound', whole: 'the tea', has: 'Your gift for {R} is {w} of fine tea.', uses: '{R} serves {p} at a party.', used: 'How many pounds does {R} serve?', left: 'How many pounds are left?',
    join: ['The gift box holds {a:pound} of candy and {b:pound} of nuts. How many pounds is that?', 'pounds'], each: ['The gift wagon’s ponies eat {b:pound} of oats every hour, and the trip takes {a:hour}. How many pounds is that?', 'pounds'] }),
  treaty: amounts({ unit: 'mile', whole: 'the riverbank', has: 'The treaty covers {w} of riverbank.', uses: 'Your side looks after {p}.', used: 'How many miles does your side look after?', left: 'How many miles are left for {R}?',
    join: ['The border runs {a:mile} along the river and {b:mile} through the hills. How many miles is that?', 'miles'], each: ['The mapmaker draws {b:mile} of the border every hour. How many miles in {a:hour}?', 'miles'] }),
  peace: amounts({ unit: 'mile', whole: 'the fence', has: 'The border fence is {w} long.', uses: 'The truce takes down {p}.', used: 'How many miles come down?', left: 'How many miles still stand?',
    join: ['{R}’s soldiers walk {a:mile} home, and yours walk {b:mile}. How many miles is that?', 'miles'], each: ['The crew fixes {b:mile} of road every day. How many miles do they fix in {a} days?', 'miles'] }),
  spell: amounts({ unit: 'foot', whole: 'the chain', has: 'The chain on the lock is {w} long.', uses: 'Cornelius melts {p}.', used: 'How many feet does he melt?', left: 'How many feet are left?',
    join: ['Two chains hold the lock, {a:foot} and {b:foot} long. How many feet of chain is that?', 'feet'], each: ['The spell grows {b:foot} of chain every hour. How many feet does it grow in {a:hour}?', 'feet'] }),
  aid: amounts({ unit: 'mile', whole: 'the road', has: 'The road to your gate is {w} long.', uses: '{R}’s scouts block {p}.', used: 'How many miles do they block?', left: 'How many miles are still open?',
    join: ['{R}’s scouts ride {a:mile}, rest, and ride {b:mile} more. How many miles is that?', 'miles'], each: ['{R}’s scouts ride {b:mile} every hour. How many miles do they ride in {a:hour}?', 'miles'] }),
};

/* ---------------------------------------------------------------- little pieces */

export const PIECES: Record<string, Tale[]> = {
  storm: pieces({ fit: ['Rusty cuts {a:yard} of rope into ties that are each {b:yard} long. How many ties does he get?', 'ties'], deal: ['{a:yard} of rope is left, and {b} sheds share it equally. How many yards does each shed get?', 'yards'],
    each: ['{a} sheds each need {b:yard} of rope. How many yards is that?', 'yards'], size: ['Rusty cuts {a:yard} of rope into {b} equal ties. How many yards long is each tie?', 'yards'],
    start: ['{a} sheds shared a piece of rope equally, and each one got {b:yard}. How many yards long was the piece?', 'yards'], scene: 'Rusty wrote three stories on the shed door, and the rain washed off the math.' }),
  mice: pieces({ fit: ['The mice cut {a:pound} of cheese into slices that each weigh {b:pound}. How many slices is that?', 'slices'], deal: ['{b} mice share {a:pound} of cheese equally. How many pounds does each mouse get?', 'pounds'],
    each: ['{a} mice each carry {b:pound} of cheese. How many pounds is that?', 'pounds'], size: ['The mice cut {a:pound} of cheese into {b} equal slices. How many pounds does each slice weigh?', 'pounds'],
    start: ['{a} mice shared a piece of cheese equally, and each one got {b:pound}. How many pounds was the piece?', 'pounds'], scene: 'The mice left three notes behind, all with the same two numbers.' }),
  sniffles: pieces({ fit: ['BB has {a:cup} of sniffle syrup, and each spoonful is {b:cup}. How many spoonfuls is that?', 'spoonfuls'], deal: ['{b} sneezy citizens share {a:cup} of honey equally. How many cups does each one get?', 'cups'],
    each: ['{a} sneezy citizens each need {b:cup} of honey. How many cups is that?', 'cups'], size: ['BB pours {a:cup} of syrup into {b} equal doses. How many cups are in each dose?', 'cups'],
    start: ['{a} citizens shared some honey equally, and each one got {b:cup}. How many cups of honey was that?', 'cups'], scene: 'BB’s story cards got sneezed on. Three of them have the same two numbers.' }),
  caravan: pieces({ fit: ['The caravan has {a:pound} of spice, and each jar holds {b:pound}. How many jars does it fill?', 'jars'], deal: ['{b} camels share {a:ton} of hay equally. How many tons does each camel get?', 'tons'],
    each: ['{a} camels each carry {b:ton} of salt. How many tons is that?', 'tons'], size: ['The caravan packs {a:pound} of spice into {b} equal jars. How many pounds are in each jar?', 'pounds'],
    start: ['{a} camels shared a bale of hay equally, and each one got {b:ton}. How many tons was the bale?', 'tons'], scene: 'The caravan’s leader tells three stories from the road, all with the same two numbers.' }),
  bumper: pieces({ fit: ['Hank has {a:bushel} of plums, and each basket holds {b:bushel}. How many baskets does he fill?', 'baskets'], deal: ['{b} families share {a:bushel} of plums equally. How many bushels does each family get?', 'bushels'],
    each: ['{a} families each pick {b:bushel} of plums. How many bushels is that?', 'bushels'], size: ['Hank packs {a:bushel} of plums into {b} equal baskets. How many bushels are in each one?', 'bushels'],
    start: ['{a} families shared some plums equally, and each one got {b:bushel}. How many bushels was that?', 'bushels'], scene: 'Hank tells three stories while the wagons fill up, all with the same two numbers.' }),
  vein: pieces({ fit: ['The miners melt {a:pound} of silver into bars that each weigh {b:pound}. How many bars is that?', 'bars'], deal: ['{b} miners share {a:pound} of silver equally. How many pounds does each miner get?', 'pounds'],
    each: ['{a} miners each find {b:pound} of silver. How many pounds is that?', 'pounds'], size: ['The miners melt {a:pound} of silver into {b} equal bars. How many pounds does each bar weigh?', 'pounds'],
    start: ['{a} miners shared a lump of silver equally, and each one got {b:pound}. How many pounds was the lump?', 'pounds'], scene: 'Three signs hang in the mine, all with the same two numbers.' }),
  traveler: pieces({ fit: ['The traveler has {a:loaf} of bread and eats {b:loaf} a day. How many days will the bread last?', 'days'], deal: ['The traveler splits {a:loaf} of bread equally among {b} ducks. How much of a loaf does each duck get?', 'loaves'],
    each: ['The traveler eats {b:loaf} of bread a day for {a} days. How many loaves is that?', 'loaves'], size: ['The traveler makes {a:loaf} of bread last {b} days, the same amount each day. How much of a loaf is that a day?', 'loaves'],
    start: ['{a} ducks shared some bread equally, and each one got {b:loaf}. How much of a loaf was there?', 'loaves'], scene: 'The traveler tells three stories, and they all have the same two numbers.' }),
  'dragon-egg': pieces({ fit: ['Each blanket keeps the egg warm for {b:hour}. How many blankets does it take for {a:hour}?', 'blankets'], deal: ['{b} scouts split a turn of {a:hour} equally. How many hours does each scout get?', 'hours'],
    each: ['{a} scouts each warm the egg for {b:hour}, one after another. How many hours is that?', 'hours'], size: ['{b} scouts take equal turns for {a:hour}, one after another. How many hours is each turn?', 'hours'],
    start: ['{a} scouts split a turn equally, and each one got {b:hour}. How many hours was the turn?', 'hours'], scene: 'Rusty’s notes on the egg have three stories, all with the same two numbers.' }),
  'madam-bo': pieces({ fit: ['Madam Bo has {a:yard} of magic cloth, and each hanky takes {b:yard}. How many hankies is that?', 'hankies'], deal: ['Madam Bo snips {a:yard} of magic cloth into {b} equal hankies. How many yards long is each one?', 'yards'],
    each: ['Madam Bo needs {b:yard} of magic cloth for each of {a} hankies. How many yards is that?', 'yards'], size: ['Madam Bo cuts {a:yard} of magic cloth into {b} equal hankies. How many yards long is each one?', 'yards'],
    start: ['Madam Bo cut a scrap into {a} equal hankies, each {b:yard} long. How many yards long was the scrap?', 'yards'], scene: 'Madam Bo pulls three stories out of her hat.' }),
  labyrinth: pieces({ fit: ['You have {a:hour} of candlelight, and each hallway takes {b:hour}. How many hallways can you walk?', 'hallways'], deal: ['{a:cup} of water is left, and {b} of you share it equally. How many cups does each one get?', 'cups'],
    each: ['You walk {a} hallways, and each one takes {b:hour}. How many hours is that?', 'hours'], size: ['You walk {b} hallways in {a:hour}, and each one takes the same time. How many hours is each hallway?', 'hours'],
    start: ['{a} of you shared the last of the water equally, and each one got {b:cup}. How many cups was that?', 'cups'], scene: 'Three stories are carved into the labyrinth’s wall.' }),
  blocky: pieces({ fit: ['The builders cut {a:yard} of glass into blocks that are each {b:yard} wide. How many blocks is that?', 'blocks'], deal: ['{b} builders share {a:ton} of clay equally. How many tons does each builder get?', 'tons'],
    each: ['The builders line up {a} blocks, and each one is {b:yard} wide. How many yards is that?', 'yards'], size: ['The builders cut {a:yard} of glass into {b} equal blocks. How many yards wide is each block?', 'yards'],
    start: ['{a} builders shared a pile of clay equally, and each one got {b:ton}. How many tons was the pile?', 'tons'], scene: 'Three signs in Blocky World have the same two numbers.' }),
  'mana-storm': pieces({ fit: ['Cornelius catches {a:gallon} of storm water, and each bottle holds {b:gallon}. How many bottles is that?', 'bottles'], deal: ['Cornelius pours {a:gallon} of storm water equally into {b} bottles. How many gallons go in each?', 'gallons'],
    each: ['{a} bottles each catch {b:gallon} of storm water. How many gallons is that?', 'gallons'], size: ['Cornelius pours {a:gallon} of storm water into {b} equal bottles. How many gallons are in each one?', 'gallons'],
    start: ['{a} bottles shared a jug of storm water equally, and each one got {b:gallon}. How many gallons was the jug?', 'gallons'], scene: 'The storm shuffled Cornelius’s notes. Three of them have the same two numbers.' }),
  aliens: pieces({ fit: ['The visitors’ dance lasts {b:hour}. How many times can they do it in {a:hour}?', 'times'], deal: ['{b} visitors share {a:gallon} of purple juice equally. How many gallons does each one get?', 'gallons'],
    each: ['{a} visitors each drink {b:gallon} of purple juice. How many gallons is that?', 'gallons'], size: ['The visitors pour {a:gallon} of purple juice into {b} equal cups. How many gallons are in each cup?', 'gallons'],
    start: ['{a} visitors shared some purple juice equally, and each one got {b:gallon}. How many gallons was that?', 'gallons'], scene: 'The visitors’ screen shows three stories, all with the same two numbers.' }),
  'goblin-king': pieces({ fit: ['The Goblin King has {a:mud pie}, and each goblin gets {b:mud pie}. How many goblins can he feed?', 'goblins'], deal: ['{b} goblins share {a:mud pie} equally. How much of a mud pie does each goblin get?', 'mud pies'],
    each: ['{a} goblins each eat {b:mud pie}. How many mud pies is that?', 'mud pies'], size: ['{b} goblins share {a:mud pie} equally. How much of a mud pie does each goblin get?', 'mud pies'],
    start: ['{a} goblins shared a piece of mud pie equally, and each one got {b:mud pie}. How much of a mud pie was the piece?', 'mud pies'], scene: 'Three goblins tell their stories at the same time, with the same two numbers.' }),
  typhoon: pieces({ fit: ['Rusty has {a:ton} of sand, and each sandbag wall takes {b:ton}. How many walls can he build?', 'walls'], deal: ['Rusty spreads {a:ton} of sand equally along {b} doors. How many tons go by each door?', 'tons'],
    each: ['{a} doors each need {b:ton} of sand. How many tons is that?', 'tons'], size: ['Rusty spreads {a:ton} of sand equally along {b} doors. How many tons go by each door?', 'tons'],
    start: ['{a} doors shared a load of sand equally, and each one got {b:ton}. How many tons was the load?', 'tons'], scene: 'Rusty shouts three stories over the wind, all with the same two numbers.' }),
  arcane: pieces({ fit: ['Cornelius cuts {a:foot} of copper pipe into rings that are each {b:foot} long. How many rings is that?', 'rings'], deal: ['Cornelius cuts {a:foot} of copper pipe into {b} equal rings. How many feet long is each ring?', 'feet'],
    each: ['Cornelius lines up {a} gears, and each one is {b:foot} wide. How many feet is that?', 'feet'], size: ['Cornelius cuts {a:foot} of copper pipe into {b} equal rings. How many feet long is each ring?', 'feet'],
    start: ['Cornelius cut a pipe into {a} equal rings, each {b:foot} long. How many feet long was the pipe?', 'feet'], scene: 'Three stories in Cornelius’s notebook have the same two numbers.' }),
  sphinx: pieces({ fit: ['“Each riddle takes me {b:hour},” says the sphinx. “How many riddles can I tell in {a:hour}?”', 'riddles'], deal: ['“{b} cats shared {a:hour} of my time equally,” says the sphinx. “How many hours did each cat get?”', 'hours'],
    each: ['“{a} cats each visit me for {b:hour},” says the sphinx. “How many hours is that?”', 'hours'], size: ['“I tell {b} riddles in {a:hour}, all the same length,” says the sphinx. “How many hours is each riddle?”', 'hours'],
    start: ['“{a} cats shared my time equally, and each got {b:hour},” says the sphinx. “How many hours was that in all?”', 'hours'], scene: '“Three riddles, and the same two numbers in every one,” says the sphinx.' }),
  'talking-cat': pieces({ fit: ['“I have {a:pound} of fish, and I eat {b:pound} at a time,” says the cat. “How many times can I eat?”', 'times'], deal: ['“{b} kittens share {a:pound} of fish equally,” says the cat. “How many pounds does each kitten get?”', 'pounds'],
    each: ['“{a} kittens each eat {b:pound} of fish,” says the cat. “How many pounds is that?”', 'pounds'], size: ['“I cut {a:pound} of fish into {b} equal bites,” says the cat. “How many pounds is each bite?”', 'pounds'],
    start: ['“{a} kittens shared a fish equally, and each got {b:pound},” says the cat. “How many pounds was the fish?”', 'pounds'], scene: '“I know three stories,” says the cat, “and the same two numbers are in every one.”' }),
  meteor: pieces({ fit: ['Cornelius hammers {a:pound} of star iron into nails that each weigh {b:pound}. How many nails is that?', 'nails'], deal: ['Cornelius splits {a:pound} of star iron equally into {b} rings. How many pounds is each ring?', 'pounds'],
    each: ['Cornelius makes {a} rings, and each one takes {b:pound} of star iron. How many pounds is that?', 'pounds'], size: ['Cornelius hammers {a:pound} of star iron into {b} equal nails. How many pounds does each nail weigh?', 'pounds'],
    start: ['Cornelius made {a} equal rings from one lump of star iron, each {b:pound}. How many pounds was the lump?', 'pounds'], scene: 'Cornelius scratched three stories in the ash, all with the same two numbers.' }),
};

export const PIECES_AT = {
  hank: pieces({ fit: ['Hank has {a:pound} of pepper, and each jar holds {b:pound}. How many jars does he fill?', 'jars'], deal: ['Hank splits {a:pound} of pepper equally into {b} jars. How many pounds go in each jar?', 'pounds'],
    each: ['Hank sells {a} jars, and each one holds {b:pound} of pepper. How many pounds is that?', 'pounds'], size: ['Hank packs {a:pound} of pepper into {b} equal jars. How many pounds are in each jar?', 'pounds'],
    start: ['Hank split some pepper equally into {a} jars, and each one got {b:pound}. How many pounds was that?', 'pounds'], scene: 'Hank tells three stories from the road, all with the same two numbers.' }),
  potion: pieces({ fit: ['Cornelius has {a:cup} of moonwater, and each vial holds {b:cup}. How many vials does he fill?', 'vials'], deal: ['Cornelius pours {a:cup} of moonwater equally into {b} vials. How many cups go in each vial?', 'cups'],
    each: ['The spell takes {a} vials, and each one holds {b:cup} of moonwater. How many cups is that?', 'cups'], size: ['Cornelius pours {a:cup} of moonwater into {b} equal vials. How many cups are in each vial?', 'cups'],
    start: ['Cornelius poured some moonwater equally into {a} vials, and each one got {b:cup}. How many cups was that?', 'cups'], scene: 'Cornelius tells three stories while the potion boils, all with the same two numbers.' }),
  roof: pieces({ fit: ['The roof is {a:yard} long, and each row of tiles covers {b:yard}. How many rows does it take?', 'rows'], deal: ['{b} workers share {a:ton} of roof tiles equally. How many tons does each worker carry?', 'tons'],
    each: ['The crew lays {a} rows of tiles, and each row covers {b:yard}. How many yards is that?', 'yards'], size: ['{b} equal rows of tiles cover {a:yard} of roof. How many yards does each row cover?', 'yards'],
    start: ['{a} workers shared a load of tiles equally, and each one carried {b:ton}. How many tons was the load?', 'tons'], scene: 'The roof crew left three notes, all with the same two numbers.' }),
  festival: pieces({ fit: ['BB has {a:gallon} of punch, and each jug holds {b:gallon}. How many jugs does BB fill?', 'jugs'], deal: ['{b} tables share {a:gallon} of punch equally. How many gallons does each table get?', 'gallons'],
    each: ['{a} tables each drink {b:gallon} of punch. How many gallons is that?', 'gallons'], size: ['BB pours {a:gallon} of punch into {b} equal jugs. How many gallons are in each jug?', 'gallons'],
    start: ['{a} tables shared some punch equally, and each one got {b:gallon}. How many gallons was that?', 'gallons'], scene: 'BB sings three stories, all with the same two numbers.' }),
  sawmill: pieces({ fit: ['The saw cuts {a:yard} of log into blocks that are each {b:yard} long. How many blocks is that?', 'blocks'], deal: ['{b} wagons share {a:ton} of boards equally. How many tons go on each wagon?', 'tons'],
    each: ['{a} wagons each carry {b:ton} of boards. How many tons is that?', 'tons'], size: ['The saw cuts {a:yard} of log into {b} equal blocks. How many yards long is each block?', 'yards'],
    start: ['{a} wagons shared a stack of boards equally, and each one got {b:ton}. How many tons was the stack?', 'tons'], scene: 'The sawmill’s crew left three notes, all with the same two numbers.' }),
  pit: pieces({ fit: ['The pit has {a:ton} of gravel, and each cart holds {b:ton}. How many carts does it fill?', 'carts'], deal: ['{b} carts share {a:ton} of gravel equally. How many tons go in each cart?', 'tons'],
    each: ['{a} carts each carry {b:ton} of gravel. How many tons is that?', 'tons'], size: ['The crew splits {a:ton} of gravel into {b} equal cartloads. How many tons is each one?', 'tons'],
    start: ['{a} carts shared a pile of gravel equally, and each one got {b:ton}. How many tons was the pile?', 'tons'], scene: 'The pit’s crew left three notes, all with the same two numbers.' }),
};

export const PIECES_WITH = {
  gift: pieces({ fit: ['Your gift is {a:pound} of candy, and each bag holds {b:pound}. How many bags is that?', 'bags'], deal: ['{R} shares {a:pound} of your candy equally among {b} guests. How many pounds does each guest get?', 'pounds'],
    each: ['You send {a} jars, and each one holds {b:pound} of candy. How many pounds is that?', 'pounds'], size: ['You pack {a:pound} of candy into {b} equal bags. How many pounds are in each bag?', 'pounds'],
    start: ['{R}’s {a} guests shared some candy equally, and each one got {b:pound}. How many pounds was that?', 'pounds'], scene: '{R}’s thank-you note tells three stories with the same two numbers.' }),
  treaty: pieces({ fit: ['The border is {a:mile} long, and each guard walks {b:mile} of it. How many guards does it take?', 'guards'], deal: ['{b} towns share {a:mile} of riverbank equally. How many miles does each town get?', 'miles'],
    each: ['{a} towns each look after {b:mile} of riverbank. How many miles is that?', 'miles'], size: ['{b} towns share {a:mile} of riverbank equally. How many miles does each town get?', 'miles'],
    start: ['{a} towns shared some riverbank equally, and each one got {b:mile}. How many miles was that?', 'miles'], scene: 'The treaty’s last page tells three stories with the same two numbers.' }),
  peace: pieces({ fit: ['The road is {a:mile} long, and each crew fixes {b:mile} of it. How many crews does it take?', 'crews'], deal: ['{b} crews share {a:mile} of road equally. How many miles does each crew fix?', 'miles'],
    each: ['{a} crews each fix {b:mile} of road. How many miles is that?', 'miles'], size: ['{b} crews share {a:mile} of road equally. How many miles does each crew fix?', 'miles'],
    start: ['{a} crews shared a stretch of road equally, and each one fixed {b:mile}. How many miles was that?', 'miles'], scene: 'The truce begins with three stories, all with the same two numbers.' }),
  spell: pieces({ fit: ['Cornelius cuts {a:foot} of the spell’s chain into links that are each {b:foot} long. How many links is that?', 'links'], deal: ['Cornelius pours {a:cup} of moonlight equally over {b} locks. How many cups does each lock get?', 'cups'],
    each: ['{a} locks each need {b:cup} of moonlight. How many cups is that?', 'cups'], size: ['{a:foot} of the spell’s chain has {b} equal links. How many feet long is each link?', 'feet'],
    start: ['{a} locks shared some moonlight equally, and each one got {b:cup}. How many cups was that?', 'cups'], scene: 'Three locks hold the spell. Each one tells a story, and they all have the same two numbers.' }),
  aid: pieces({ fit: ['Each pony can run for {b:hour}. How many ponies do {R}’s scouts need for {a:hour} of riding?', 'ponies'], deal: ['{b} scouts split {a:hour} of guard duty equally. How many hours does each scout get?', 'hours'],
    each: ['{a} scouts each stand guard for {b:hour}, one after another. How many hours is that?', 'hours'], size: ['{b} scouts take equal turns for {a:hour}, one after another. How many hours is each turn?', 'hours'],
    start: ['{a} scouts split a turn equally, and each one got {b:hour}. How many hours was the turn?', 'hours'], scene: '{R}’s scouts send back three notes, all with the same two numbers.' }),
};
