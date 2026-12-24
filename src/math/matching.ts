/**
 * Verde · three stories, the same two numbers (KY.5.NF.7, step 3) [Sean 12/24, 4:27 PM: ladder approved].
 *
 * The class's Operation Corners: "Same three numbers in every story, so only the story changes." Every set below is about one
 * thing, told three ways: how many pieces fit (n ÷ 1/d), one piece shared (1/d ÷ n), and n groups of a piece (n × 1/d).
 * {n} is the whole number and {f} the unit fraction. Learning Commons' curated Illustrative Mathematics notes for this
 * standard are nearly all about matching a story to its expression.
 *
 * The verifier tells the three kinds apart by their words (verify_math.py, `story_kind`), so a new line needs to fit its rules.
 */
export type StoryKind = 'fit' | 'deal' | 'each';
export const KINDS: StoryKind[] = ['fit', 'deal', 'each'];

export const SETS: { thing: string; unit: string; stories: Record<StoryKind, string[]> }[] = [
  { thing: 'rope', unit: 'yard', stories: {
    fit: ['{n} yards of rope get cut into pieces {f} yard long. How many pieces?', 'A rope is {n} yards long, and each knot uses {f} yard. How many knots?'],
    deal: ['{f} yard of rope is shared equally by {n} scouts. How much for each?', 'A piece of rope {f} yard long gets cut into {n} equal ties. How long is each?'],
    each: ['{n} scouts each need {f} yard of rope. How much rope in all?', '{n} ropes, each {f} yard long, get tied end to end. How long are they together?'] } },
  { thing: 'tea', unit: 'cup', stories: {
    fit: ['{n} cups of tea get poured into mugs that hold {f} cup each. How many mugs?', 'BB has {n} cups of tea and sips {f} cup at a time. How many sips?'],
    deal: ['{f} cup of tea is shared equally by {n} mice. How much for each?', '{f} cup of tea gets poured equally into {n} tiny mugs. How much in each?'],
    each: ['{n} mice each drink {f} cup of tea. How much tea in all?', '{n} mugs each hold {f} cup of tea. How much tea in all?'] } },
  { thing: 'seeds', unit: 'pound', stories: {
    fit: ['{n} pounds of seeds go into bags that hold {f} pound each. How many bags?', 'Hank has {n} pounds of seeds. Each pot needs {f} pound. How many pots can he fill?'],
    deal: ['{f} pound of seeds is split equally into {n} pots. How much in each?', '{f} pound of seeds is shared equally by {n} birds. How much for each?'],
    each: ['{n} birds each eat {f} pound of seeds. How many pounds in all?', '{n} bags each hold {f} pound of seeds. How many pounds in all?'] } },
  { thing: 'work', unit: 'hour', stories: {
    fit: ['A job takes {n} hours, in turns of {f} hour each. How many turns?', 'BB plays for {n} hours. Each song lasts {f} hour. How many songs?'],
    deal: ['Rusty has {f} hour and splits it equally among {n} jobs. How long for each?', '{n} bears share a turn of {f} hour equally. How long does each one get?'],
    each: ['BB plays {n} songs, and each one lasts {f} hour. How long in all?', '{n} bears each work for {f} hour, one after another. How long in all?'] } },
  { thing: 'paint', unit: 'gallon', stories: {
    fit: ['{n} gallons of paint go into cans that hold {f} gallon each. How many cans?', 'Each shield takes {f} gallon of paint. How many shields can {n} gallons paint?'],
    deal: ['{f} gallon of paint is split equally among {n} shields. How much on each?', '{f} gallon of paint is poured equally into {n} jars. How much in each?'],
    each: ['{n} shields each take {f} gallon of paint. How much paint in all?', '{n} cans each hold {f} gallon of paint. How much paint in all?'] } },
];
