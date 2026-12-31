/**
 * Verde · the spellbook (M1p) [Sean 12/18, 9:32 PM]: Master of Magic's research, with a Lore Tree.
 * One shared spellbook, 15 to start, 18 since the war (M3e), 20 since magic crossed the realms (M3f), 26 since the student can hex (M3g) 27 with the way home (M4d) and 28 with Doom Bolt (M5) (Sean: "a solid 20+ spells per school eventually … start with
 * the shared spell book … 15 really cool spells"). The kinds:
 * - the way home (M4d): works at once, for mana alone, and it's the first spell every Lore Tree grows;
 * - town enchantments: a boon on one town, with a daily mana upkeep;
 * - combat spells: cast in a battle, one a round, paid in mana, no charge. A battle's spells can cost no more
 *   mana in all than the realm's Casting [Sean 12/22] (fight.ts castSpell);
 * - summons: units that cost mana upkeep instead of food;
 * - global enchantments: something for the whole world, with a cutscene;
 * - spells across the realms (M3f, across.ts): breaking a neighbor's enchantment, which charges nothing and takes math,
 *   and the Olive Branch, which charges like a building;
 * - hexes (M3g) [Sean 12/24, 6:55 AM: "inverse versions of the current good city enchantments that can be used on rivals'
 *   cities"]: each is a town enchantment turned inside out (`twin`), costs what its twin costs, and goes on a rival's town.
 *   The Lore Tree offers one once the student knows its twin. Casting one counts as an attack (across.ts).
 * Town enchantments, hexes, summons and globals charge like buildings: Casting each day fills the charge.
 * Each spell carries a school color for when schools arrive (design doc §6a).
 *
 * Pure data, no realm code, so realm.ts can read it without an import loop. All amounts are whole
 * numbers: each town makes 20 Power a day, and the split's pieces (halves, fourths, fifths, tenths, twentieths) divide 20.
 * **Every one of those pieces is also a decimal in hundredths** (7/20 = 0.35), so each share can stand on a battery (M5) [Sean 12/30]. Until then a town made 12,
 * cut into thirds, sixths or twelfths, and 1/3 never comes out even as a decimal. Every cost went up to match: a share buys what it did.
 */
import type { UnitId } from './army';
import type { FeatureId } from './opens';

export type SpellKind = 'road' | 'town' | 'combat' | 'summon' | 'global' | 'across' | 'hex';
export type School = 'sunleaf' | 'stormbloom' | 'deeproot' | 'wildwood' | 'moonpetal';
export type SpellId =
  | 'bountiful-earth' | 'busy-hands' | 'golden-pollen' | 'blossom-festival' | 'stonesong'
  | 'thornskin' | 'rally' | 'lightning' | 'befuddle' | 'roots' | 'unravel' | 'clean-sweep'
  | 'pixies' | 'spirit-bear' | 'treant'
  | 'endless-summer' | 'moonlit-roads' | 'aurora-ward'
  | 'spellbreaker' | 'olive-branch'
  | 'stubborn-weeds' | 'butterfingers' | 'magpie-moon' | 'droopy-petals' | 'crumblestone'
  | 'wallflowers'
  | 'homeward' | 'doom-bolt';

export interface Spell {
  id: SpellId; name: string; icon: string; kind: SpellKind; school: School; tier: 1 | 2 | 3;
  lore: number; // Lore to research it
  mana: number; // mana to cast (paid when the charge starts; for a combat spell, in the battle, where it also uses up that much Casting)
  charge?: number; // Casting to charge it (not for combat spells)
  upkeep?: number; // mana a day while it lasts
  text: string; // what it does, in plain words (the reveal turns runes into this)
  unit?: UnitId; count?: number; // summons
  short?: string; // a combat spell on its button in a battle
  opens?: FeatureId; // the Lore Tree doesn't offer it before this has opened (opens.ts)
  twin?: SpellId; // a hex: the town enchantment it turns inside out. The Lore Tree doesn't offer it before its twin is known
}

/** What the combat spells do, exactly: the thorns' hit back, Rally's strength for each unit, and the bolt's hit. */
export const THORNS = '1.0', RALLY = '0.5', BOLT = '10.0', DOOM = '30.0';
/** What Wallflowers knocks down each time it's cast, and what two of the hexes do: tenths off a hungry guard's hits, and gold a day. */
export const TUMBLE = 2, WEEDS = 2, MAGPIES = '0.5';
/** What the world spells do (M5): food for each farmer, and what Aurora Ward's ring hits attackers for each round. */
export const SUMMER = 2, AURORA = '10.0';
/** Combat spells that land on one group of monsters; the others cover the whole army. */
export const AIMED: SpellId[] = ['lightning', 'befuddle', 'roots', 'doom-bolt'];
/** Spells that are a hit, and how big. */
export const BOLTS: Partial<Record<SpellId, string>> = { lightning: BOLT, 'doom-bolt': DOOM };
/** Spells that last on a side all battle, until somebody ends them. */
export const LASTING: SpellId[] = ['thornskin', 'rally'];

/** Lore to grow a spell (15, 45 and 90 until M5's bigger Power). Tier 2 was 30 and tier 3 was 60 until M3w [Sean 12/28: "the big spells are researched too quickly"]. */
export const LORE_COST = { 1: 24, 2: 66, 3: 132 } as const;
/** What right channeling is worth: a third of the charge, whatever the realm's Power is (M3w). Until then it was a day's Casting, which filled any charge at once in a realm of four towns. Every charge divides by 3. */
export const headStart = (s: Spell): number => Math.floor((s.charge ?? 0) / 3);
export const SCHOOL_COLOR: Record<School, string> = { sunleaf: '#f2c94c', stormbloom: '#6fa8dc', deeproot: '#b08968', wildwood: '#6aa84f', moonpetal: '#b4a7d6' };

export const SPELLS: Spell[] = [
  // Town enchantments
  { id: 'bountiful-earth', name: 'Bountiful Earth', icon: '🌾', kind: 'town', school: 'sunleaf', tier: 1, lore: LORE_COST[1], mana: 14, charge: 18, upkeep: 2,
    text: 'The soil of one town hums with life. Its farmers make 3 food a day instead of 2.' },
  { id: 'busy-hands', name: 'Busy Hands', icon: '🔨', kind: 'town', school: 'wildwood', tier: 1, lore: LORE_COST[1], mana: 14, charge: 18, upkeep: 2,
    text: 'Tools fly and hammers sing. One town does 2 more work a day.' },
  { id: 'golden-pollen', name: 'Golden Pollen', icon: '🪙', kind: 'town', school: 'sunleaf', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 2,
    text: 'Glittering pollen drifts over one town and settles as coins. It brings in 0.5 more gold a day.' },
  { id: 'blossom-festival', name: 'Blossom Festival', icon: '🌸', kind: 'town', school: 'moonpetal', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 2,
    text: 'Petals fall all week in one town. On Harvest Day it grows with half the usual food in the stores.' },
  { id: 'stonesong', name: 'Stonesong', icon: '🪨', kind: 'town', school: 'deeproot', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 4,
    text: 'The hills near one town hum a low tune, and wood and stone roll in. It brings in 1 wood and 1 stone a day.' },
  // Combat spells: cast in a battle (M2t). Thornskin costs what a new Lore Tree's share gives (0.30 of one town's 20), so it can be cast; the others need a half.
  { id: 'thornskin', name: 'Thornskin', icon: '🌿', kind: 'combat', school: 'wildwood', tier: 1, lore: LORE_COST[1], mana: 6, short: `Monsters that hit up close get ${THORNS} back, all battle.`,
    text: `Bark and thorns cover your soldiers for the whole battle. Monsters that hit them up close get ${THORNS} back.` },
  { id: 'rally', name: 'Rally', icon: '🦁', kind: 'combat', school: 'sunleaf', tier: 2, lore: LORE_COST[2], mana: 12, short: `Your units each hit with ${RALLY} more, all battle.`,
    text: `A golden roar lifts every heart. Each unit in your army hits with ${RALLY} more strength for the whole battle.` },
  { id: 'lightning', name: 'Lightning Bolt', icon: '⚡', kind: 'combat', school: 'stormbloom', tier: 2, lore: LORE_COST[2], mana: 9, short: `Hits one group for ${BOLT}.`,
    text: `A crackling bolt drops out of a clear sky onto one group of monsters. It hits for ${BOLT}.` },
  { id: 'befuddle', name: 'Befuddle', icon: '🌀', kind: 'combat', school: 'moonpetal', tier: 2, lore: LORE_COST[2], mana: 9, short: 'One group can’t hit back, and misses its next turn.',
    text: 'Swirling colors fill the air. One group of monsters gets dizzy: it can’t hit back, and it misses its next turn.' },
  // Summons: mana upkeep instead of food
  { id: 'pixies', name: 'Pixie Swarm', icon: '🧚', kind: 'summon', school: 'moonpetal', tier: 1, lore: LORE_COST[1], mana: 10, charge: 15, upkeep: 2, unit: 'pixie', count: 3,
    text: 'Three giggling pixies join your army, 0.8 strength each. They sip moonlight, not food.' },
  { id: 'spirit-bear', name: 'Spirit Bear', icon: '🐻', kind: 'summon', school: 'wildwood', tier: 2, lore: LORE_COST[2], mana: 20, charge: 27, upkeep: 4, unit: 'spirit-bear', count: 1,
    text: 'A great glowing bear pads out of the forest to join your army, 4.0 strength. It needs mana, not food.' },
  { id: 'treant', name: 'Elder Treant', icon: '🌲', kind: 'summon', school: 'deeproot', tier: 3, lore: LORE_COST[3], mana: 34, charge: 54, upkeep: 6, unit: 'treant', count: 1,
    text: 'An ancient tree walks beside your army, 6.0 strength. Once a battle, its roots can hold one group in place. It drinks mana, not food.' },
  // Global enchantments: the whole world. Since M5 they're the biggest thing magic does [Sean 12/30, 11:29 PM: "These things should take a week to charge for an empire of
  // six towns, some with wizard towers. They should suck tons of mana per turn"]: six towns with 0.30 in Casting and three Wizard's Towers charge 36 + 18 = 54 a night, so with the potion
  // right it's (540 − 180) ÷ 54, 7 nights. At 30 mana a day, 1 more food a farmer was worth less than Bountiful Earth in six towns, so each of the three does much more now.
  { id: 'endless-summer', name: 'Endless Summer', icon: '☀️', kind: 'global', school: 'sunleaf', tier: 3, lore: LORE_COST[3], mana: 120, charge: 540, upkeep: 30,
    text: 'The sun never sets on your fields. Every farmer in your realm makes 2 more food a day.' },
  { id: 'moonlit-roads', name: 'Moonlit Roads', icon: '🌙', kind: 'global', school: 'moonpetal', tier: 3, lore: LORE_COST[3], mana: 120, charge: 540, upkeep: 30,
    text: 'Silver paths glow across the land. Everyone walks twice as far, and your ruler can step from town to town in a blink.' },
  { id: 'aurora-ward', name: 'Aurora Ward', icon: '🌌', kind: 'global', school: 'stormbloom', tier: 3, lore: LORE_COST[3], mana: 120, charge: 540, upkeep: 30,
    text: `A crown of light rings every town. It hits your strongest attackers for ${AURORA} each round, and wandering bands stop growing and keep away.` },
  // The war's spells (M3e; new spells go last, so older realms keep their Lore Tree's order) [Sean 12/23, 9:23 and 9:27 PM]: roots, and two ways to end a spell in battle
  { id: 'roots', name: 'Grasping Roots', icon: '🪴', kind: 'combat', school: 'deeproot', tier: 1, lore: LORE_COST[1], mana: 6, short: 'One group can’t move on its next turn.',
    text: 'Roots curl up out of the ground and hold on tight. One group can’t move on its next turn. It can still hit anyone beside it.' },
  { id: 'unravel', name: 'Unravel', icon: '🧵', kind: 'combat', school: 'moonpetal', tier: 1, lore: LORE_COST[1], mana: 6, opens: 'war', short: 'Ends one spell in this battle.',
    text: 'Pull one loose thread, and a whole spell comes apart. It ends one spell in a battle, like a rival’s Thornskin.' },
  { id: 'clean-sweep', name: 'Clean Sweep', icon: '🧹', kind: 'combat', school: 'stormbloom', tier: 2, lore: LORE_COST[2], mana: 9, opens: 'war', short: 'Ends every spell in this battle, yours too.',
    text: 'A great broom of wind sweeps the whole field. It ends every spell in a battle, on both sides. Yours, too!' },
  // Magic across the realms (M3f) [Sean 12/23, 9:15 and 9:23 PM]: a neighbor's enchantments can be broken, and hurt feelings mended
  { id: 'spellbreaker', name: 'Spellbreaker', icon: '🗝️', kind: 'across', school: 'moonpetal', tier: 1, lore: LORE_COST[1], mana: 14, opens: 'across',
    text: 'Every spell has a lock, and every lock is a math problem. Solve it to end a rival’s enchantment. Miss it, and it stays.' },
  { id: 'olive-branch', name: 'Olive Branch', icon: '🫒', kind: 'across', school: 'sunleaf', tier: 2, lore: LORE_COST[2], mana: 18, charge: 18, opens: 'across',
    text: 'A silver branch flies to a neighbor’s window and blooms. They trust you 3 more. After a broken promise, it mends 3 of the hurt first.' },
  // Hexes (M3g) [Sean 12/24, 6:55 AM]: the five town enchantments turned inside out, for a rival's town. Each costs what its twin costs.
  { id: 'stubborn-weeds', name: 'Stubborn Weeds', icon: '🌵', kind: 'hex', school: 'sunleaf', tier: 1, lore: LORE_COST[1], mana: 14, charge: 18, upkeep: 2, opens: 'hexes', twin: 'bountiful-earth',
    text: `Weeds elbow into every garden row, and lunch runs short. When you attack the town, its hungry soldiers hit for ${WEEDS} tenths less.` },
  { id: 'butterfingers', name: 'Butterfingers', icon: '🧈', kind: 'hex', school: 'wildwood', tier: 1, lore: LORE_COST[1], mana: 14, charge: 18, upkeep: 2, opens: 'hexes', twin: 'busy-hands',
    text: 'Every handle in the town turns slippery, and spears keep landing on toes. It trains no new soldiers on Harvest Day.' },
  { id: 'magpie-moon', name: 'Magpie Moon', icon: '🐦', kind: 'hex', school: 'sunleaf', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 2, opens: 'hexes', twin: 'golden-pollen',
    text: `Magpies visit the town by moonlight and bring you anything that shines. You get ${MAGPIES} gold a day.` },
  { id: 'droopy-petals', name: 'Droopy Petals', icon: '🥀', kind: 'hex', school: 'moonpetal', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 2, opens: 'hexes', twin: 'blossom-festival',
    text: 'Every flower in the town hangs its head, and nobody new moves in. The town stops growing.' },
  { id: 'crumblestone', name: 'Crumblestone', icon: '⛏️', kind: 'hex', school: 'deeproot', tier: 2, lore: LORE_COST[2], mana: 14, charge: 18, upkeep: 4, opens: 'hexes', twin: 'stonesong',
    text: 'The stones forget their tune and start to slide. The town’s wall drops one level: its towers go quiet, or a plain wall falls flat.' },
  // For a battle at a rival's wall (M3g) [Sean 12/24, 6:55 AM: "a combat spell that can destroy random sections of an opponent's wall in a city battle"]. It costs what Thornskin does, and helps about as much; fliers get the least from it, because they never needed the gate (tools/game/war.ts)
  { id: 'wallflowers', name: 'Wallflowers', icon: '🌻', kind: 'combat', school: 'deeproot', tier: 1, lore: LORE_COST[1], mana: 6, opens: 'breach', short: `${TUMBLE} sections of their wall tumble down, picked by chance.`,
    text: `Flowers sprout in every crack of a rival’s wall, and push. ${TUMBLE} sections, picked by chance, come tumbling down until the battle ends.` },
  // The way home (M4d) [Sean 12/30, 10:45 AM: "the first spell you research should be something that returns your ruler to your capital. A later version of the spell could let you choose which town… players need a way to get them back from exploring to play defense as needed"]
  { id: 'homeward', name: 'Homeward Vine', icon: '🏡', kind: 'road', school: 'wildwood', tier: 1, lore: LORE_COST[1], mana: 10,
    text: 'A friendly vine carries your ruler and army home. It sets them down at the gate of your first town, right away, however far they’ve gone.' },
  // The elite one (M5) [Sean 12/30, 11:32 PM: "Can we add an homage spell to Master of Magic called Doom Bolt as an elite combat damage spell?"]
  { id: 'doom-bolt', name: 'Doom Bolt', icon: '🌩️', kind: 'combat', school: 'stormbloom', tier: 3, lore: LORE_COST[3], mana: 24, short: `Hits one group for ${DOOM}.`,
    text: `A storm cloud opens like a rose, and one gigantic crimson bolt comes crashing down. It hits one group of monsters for ${DOOM}.` },
];

export const spell = (id: string): Spell | undefined => SPELLS.find((s) => s.id === id);
export const KIND_NAME: Record<SpellKind, string> = { road: 'Travel spell', town: 'Town enchantment', combat: 'Combat spell', summon: 'Summoning', global: 'Global enchantment', across: 'Spell across the realms', hex: 'Hex for a rival’s town' };

/** Power each town makes a day. 20, so every piece comes out whole, and is a decimal in hundredths. */
export const POWER_PER_TOWN = 20;
/** The pieces the power bar can be cut into, and the ones from before M5 (a save's bar is cut again as it opens: realm.ts `mended`). */
export const PIECES = [2, 4, 5, 10, 20] as const, OLD_PIECES = [2, 3, 4, 6, 12] as const;
/** Sage: the Lore Tree grows faster (design doc §6a). */
export const SAGE_LORE = 5;
