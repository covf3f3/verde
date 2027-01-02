/** Verde · ruler creation data: the gallery, the talents (design doc §6a) and the two peoples. */

export type TalentId =
  | 'green-thumb' | 'coin-keeper' | 'silver-tongue' | 'keen-eye' | 'sharp-ear'
  | 'master-builder' | 'beast-friend' | 'sage' | 'wayfinder' | 'beloved' | 'drillmaster' | 'peacemaker';

export interface Talent {
  id: TalentId; icon: string; name: string; text: string; habit?: boolean;
  waits?: boolean; // what it helps with isn't built yet: nobody new can pick it, and a ruler who has it keeps it
}

/** Talents change rewards and strategy, never the math (Sean, 12/18). Milestone 1 set. */
export const TALENTS: Talent[] = [
  { id: 'green-thumb', icon: '🌾', name: 'Green Thumb', text: 'More food comes in on Harvest Day.' },
  { id: 'coin-keeper', icon: '🪙', name: 'Coin Keeper', text: 'Extra coins come in on Harvest Day.' },
  { id: 'silver-tongue', icon: '🗣️', name: 'Silver Tongue', text: 'Reading a story right the first time pays double.', habit: true },
  { id: 'keen-eye', icon: '🎯', name: 'Keen Eye', text: 'Close guesses on a number line pay double.', habit: true },
  { id: 'drillmaster', icon: '🥁', name: 'Drillmaster', text: 'Your troops hit a tenth harder, and get hit a tenth softer.' },
  { id: 'sharp-ear', icon: '🔍', name: 'Sharp Ear', text: 'Catch an advisor’s mistake for double Insight.', habit: true },
  { id: 'master-builder', icon: '🔨', name: 'Master Builder', text: 'Buildings finish a day sooner.' },
  { id: 'beast-friend', icon: '🐾', name: 'Beast Friend', text: 'Wandering creatures join you more often.' },
  { id: 'sage', icon: '📜', name: 'Sage', text: 'Your Lore Tree grows faster.' },
  { id: 'wayfinder', icon: '🗺️', name: 'Wayfinder', text: 'See more of the map. Armies move farther.' },
  { id: 'beloved', icon: '🎺', name: 'Beloved', text: 'Your towns start with one more citizen.' },
  { id: 'peacemaker', icon: '🕊️', name: 'Peacemaker', text: 'Other rulers start out trusting you 3 more.' },
];

/** The talents a new ruler can pick. */
export const PICKS = TALENTS.filter((t) => !t.waits);

export const LEAVES = 3;

/**
 * What a ruler can be called (M5h) [Sean 1/1/2027, 8:57 PM: "allow players to choose from a range of titles, at least one of which sounds gender-neutral, and they pick
 * their ruler's voice from one of the in-game options"]. Any title goes with any portrait and any voice. They're in alphabetical order, so none comes first for a reason.
 */
export const TITLES = ['Captain', 'Champion', 'Guardian', 'Keeper', 'King', 'Monarch', 'Queen', 'Wizard'] as const;
export type Title = (typeof TITLES)[number];
/** The voices a ruler can speak in, with the part each one plays in speech.ts. The first is the one that reads the screen, too. They have numbers on screen, never names. */
export type RulerVoice = 'norman' | 'cori' | 'john';
export const VOICES: { id: RulerVoice; role: 'narrator' | 'Queen' | 'King'; name: string }[] = [{ id: 'norman', role: 'narrator', name: 'Voice 1' }, { id: 'cori', role: 'Queen', name: 'Voice 2' }, { id: 'john', role: 'King', name: 'Voice 3' }];
/** The part that speaks for a ruler: the voice the student picked, or, in a realm from before there was a choice, the one it has always had. */
export const voiceOf = (c: Pick<RulerChoice, 'title' | 'voice'>): 'narrator' | 'Queen' | 'King' => VOICES.find((v) => v.id === c.voice)?.role ?? (c.title === 'King' || c.title === 'Queen' ? c.title : 'narrator');
export interface Ruler { id: string; scene: string; suggested: [TalentId, TalentId, TalentId]; name?: string } // name: filled in for a rival's portrait, and the student can change it

/** The gallery's portraits (art/rulers), with the talents each one suggests. A portrait says nothing about a title or a voice. */
export const RULERS: Ruler[] = [
  { id: 'ruler-01', scene: 'the firefly garden', suggested: ['beast-friend', 'green-thumb', 'beloved'] },
  { id: 'ruler-02', scene: 'the tower library', suggested: ['sage', 'drillmaster', 'keen-eye'] },
  { id: 'ruler-03', scene: 'the observatory', suggested: ['keen-eye', 'sage', 'wayfinder'] },
  { id: 'ruler-04', scene: 'the mountain falls', suggested: ['wayfinder', 'beast-friend', 'master-builder'] },
  { id: 'ruler-05', scene: 'the marigold fields', suggested: ['green-thumb', 'coin-keeper', 'beloved'] },
  { id: 'ruler-06', scene: 'the castle courtyard', suggested: ['beloved', 'master-builder', 'silver-tongue'] },
  { id: 'ruler-07', scene: 'the snowy pines', suggested: ['keen-eye', 'wayfinder', 'green-thumb'] },
  { id: 'ruler-08', scene: 'the river-town balcony', suggested: ['silver-tongue', 'coin-keeper', 'beloved'] },
  { id: 'ruler-09', scene: 'the desert canyon', suggested: ['drillmaster', 'silver-tongue', 'coin-keeper'] },
  { id: 'ruler-10', scene: 'the lantern lake', suggested: ['coin-keeper', 'sage', 'beast-friend'] },
  { id: 'ruler-11', scene: 'the workshop', suggested: ['master-builder', 'coin-keeper', 'keen-eye'] },
  { id: 'ruler-12', scene: 'the great tree', suggested: ['green-thumb', 'beast-friend', 'sage'] },
  // The four rivals (art/rivals), for a student who'd rather be one (M3v) [Sean 12/28]. That ruler then isn't a rival in the realm (castFor in rivals.ts).
  { id: 'rival-bea', scene: 'the golden honeycomb', suggested: ['beloved', 'coin-keeper', 'green-thumb'], name: 'Bea' },
  { id: 'rival-otto', scene: 'the riverside den', suggested: ['wayfinder', 'keen-eye', 'peacemaker'], name: 'Otto' },
  { id: 'rival-antonio', scene: 'the tunnel study', suggested: ['sharp-ear', 'silver-tongue', 'drillmaster'], name: 'Antonio' },
  { id: 'rival-peng', scene: 'the palace of ice', suggested: ['drillmaster', 'sage', 'master-builder'], name: 'Peng' },
];

export type PeopleId = 'hive' | 'bramble';
export interface People { id: PeopleId; name: string; short: string; text: string }

export const PEOPLES: People[] = [
  { id: 'hive', name: 'The Hive', short: 'Builders and fliers', text: 'Busy builders and buzzing fliers. Hive towns grow quickly, and their scouts see far from the sky.' },
  { id: 'bramble', name: 'The Bramble', short: 'Fighters and rangers', text: 'Sturdy fighters and forest rangers. Bramble towns stand behind thorny walls, and their troops are tough to move.' },
];

/** `voice` is missing in realms from before M5h (`voiceOf`). */
export interface RulerChoice { portrait: string; title: Title; voice?: RulerVoice; name: string; realm: string; people: PeopleId; talents: TalentId[] }

export function fullName(c: Pick<RulerChoice, 'title' | 'name' | 'realm'>): string {
  return `${c.title} ${c.name} of ${c.realm}`;
}

/** Ready to plant: every choice made, and exactly three different talents. */
export function choiceProblems(c: Partial<RulerChoice>): string[] {
  const out: string[] = [];
  if (!c.portrait || !RULERS.some((r) => r.id === c.portrait)) out.push('portrait');
  if (!c.title || !TITLES.includes(c.title)) out.push('title');
  if (c.voice !== undefined && !VOICES.some((v) => v.id === c.voice)) out.push('voice');
  if (!c.name || !c.name.trim()) out.push('name');
  if (!c.realm || !c.realm.trim()) out.push('realm');
  if (c.people !== 'hive' && c.people !== 'bramble') out.push('people');
  const t = c.talents || [];
  if (t.length !== LEAVES || new Set(t).size !== LEAVES || !t.every((id) => TALENTS.some((x) => x.id === id))) out.push('talents');
  return out;
}
