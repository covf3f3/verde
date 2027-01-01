/**
 * Verde · the credits [Sean 12/19: "Attribute all sources there, including myself, attributing
 * yourself as my indispensable colleague Claudius, visual assets from Gemini/ChatGPT, FCPS
 * framework, Learning Commons, music, sound effects, all the stuff"].
 *
 * Data only (main.ts draws the screen). tests/credits.test.ts checks that every track in
 * play/music/CREDITS.md and every pack in art/sfx/CREDITS.md is named here, so a new song or
 * sound can't ship without its credit. The license notices (Andika's and Readium's) are added by
 * the build from their own files (VERDE_ART.licenses), word for word.
 */
export interface CreditLine { who: string; what: string }
export interface CreditSection { icon: string; title: string; lines: CreditLine[] }

/** Every music track (play/music/CREDITS.md): all CC0, from OpenGameArt.org. */
export const MUSIC_TRACKS: { title: string; by: string; plays: string }[] = [
  { title: 'Fantasy Choir 1', by: 'César da Rocha (cesisco)', plays: 'the title screen, making a ruler, and the great spells' },
  { title: 'Town Theme RPG', by: 'cynicmusic', plays: 'Hive towns' },
  { title: 'Medieval: The Old Tower Inn', by: 'RandomMind', plays: 'Bramble towns' },
  { title: 'Forest Ambience', by: 'TinyWorlds (Rick Hoppmann)', plays: 'the map' },
  { title: 'Breves dies hominis', by: 'Magdalen Kadel, singing a song from the 1100s or 1200s (shared by ceninan)', plays: 'the Lore Tree' },
  { title: 'Epic Boss Battle', by: 'Juhani Junkala', plays: 'battles' },
  { title: 'A Legend Will Rise', by: 'CodeManu', plays: 'battles' },
  { title: 'Battle Theme', by: 'Wolfgang_', plays: 'battles' },
  { title: 'Fantasy Choir 3', by: 'César da Rocha (cesisco)', plays: 'battles' },
  { title: 'Determined Pursuit', by: 'Emma_MA', plays: 'battles' },
];

export const CREDITS: CreditSection[] = [
  { icon: '🌱', title: 'Made by', lines: [
    { who: 'Sean', what: 'Created Verde: its design, its people and stories, and every decision in it. A teacher who wanted a game where the math is the move.' },
    { who: 'Claudius', what: 'Sean’s indispensable colleague. Claude, an AI made by Anthropic: the code, the math engine, the pictures drawn in code, and the sounds made in code.' },
    { who: 'Cody', what: 'Game design support. The potion room was his idea: read the story, pick out the parts that matter, and find what they make.' },
  ] },
  { icon: '📐', title: 'The math and the reading', lines: [
    { who: 'Fayette County Public Schools', what: 'The Grade 5 Math frameworks and pacing guide for 2026–27: what Verde practices, and when.' },
    { who: 'Kentucky Academic Standards', what: 'Math: KY.5.NBT.1–4, NBT.7 and NF.1–7. Reading: RL.5.1, for Old Man Chekhovsky’s questions.' },
    { who: 'Learning Commons Knowledge Graph (Chan Zuckerberg Initiative)', what: 'The standards, how each skill builds on the one before, and common mix-ups to watch for, including ones curated from Illustrative Mathematics and ones from Eedi.' },
    { who: 'Habgood and Ainsworth (2011)', what: 'The research behind making the math the move: children learned more, and played longer, when the math was the game itself.' },
  ] },
  { icon: '🎨', title: 'Pictures', lines: [
    { who: 'Sean, with ChatGPT (OpenAI) and Gemini (Google)', what: 'The portraits of the rulers and the court, and the rulers’ talking mouths, from Claudius’s prompt sheets.' },
    { who: 'Sean, with Gemini (Google)', what: 'The title screen, the map’s painted land, the battlefields, the troops, the towns with their buildings and townsfolk, the events, Hank’s stall, the potion room and the spellbook, from Claudius’s prompt sheets.' },
    { who: 'Claudius', what: 'The emblems, the math pictures, and the buildings and map markers not painted yet, drawn in code.' },
  ] },
  { icon: '🎵', title: 'Music (all CC0, from OpenGameArt.org)', lines: MUSIC_TRACKS.map((t) => ({ who: t.title, what: `by ${t.by}. Plays in ${t.plays}.` })) },
  { icon: '🔔', title: 'Sound effects', lines: [
    { who: 'Kenney (kenney.nl)', what: 'RPG Audio and Impact Sounds (CC0): the footsteps, slices, chops, clangs, clinks, thumps and rustles. Most were chosen by Sean, by ear.' },
    { who: 'artisticdude (OpenGameArt.org)', what: 'RPG Sound Pack (CC0): the wolf’s snarl, the bear’s growl, the dragonling’s fire, creaks, whooshes and gathering spells.' },
    { who: 'Versilian Studios and Karoryfer Samples', what: 'Virtuosity Drums (CC0): every drum, stick and cymbal in the math facts.' },
    { who: 'rubberduck (OpenGameArt.org)', what: '80 CC0 creature SFX (CC0): the dragonling’s roar, the goblin, the grumpy mushroom, the fairy and the pixie.' },
    { who: 'Claudius', what: 'Wings, the slingshot, sparkles and the victory horn, made in code.' },
  ] },
  { icon: '🗣️', title: 'Voices and letters', lines: [
    { who: 'Bryce Beattie', what: 'Norman, who reads Verde aloud, Cori, who speaks for queens, and John, who speaks for kings: made from public-domain recordings by LibriVox’s volunteer readers. Picked by Sean, by ear.' },
    { who: 'Piper and ONNX Runtime', what: 'The tools that let your Chromebook make those voices itself (both MIT License).' },
    { who: 'Your Chromebook', what: 'Its own speech voices read until Norman, Cori and John arrive.' },
    { who: 'Readium Foundation', what: 'A list of speech voices that tells kings’ voices from queens’ (BSD 3-Clause License; notice below).' },
    { who: 'SIL International', what: 'Andika, the letters you’re reading: a font made for new readers (SIL Open Font License 1.1; notice below).' },
    { who: 'Pablo Impallari and the Caveat Project', what: 'Caveat and Caveat Brush, the handwriting in the spellbook (SIL Open Font License 1.1; notices below).' },
  ] },
  { icon: '🛠️', title: 'Behind the scenes', lines: [
    { who: 'jsDelivr', what: 'Brings the game and its music to your Chromebook.' },
    { who: 'Google Apps Script', what: 'Keeps your realms in your own Google account.' },
    { who: 'GitHub', what: 'Keeps Verde’s code.' },
    { who: 'esbuild, TypeScript, Vitest and Playwright', what: 'Build the game and test it before every update.' },
  ] },
  { icon: '🎮', title: 'Inspired by', lines: [
    { who: 'Heroes of Might and Magic, Master of Magic, and Civilization', what: 'Those games belong to their makers. Verde isn’t connected with them; it just loves them.' },
  ] },
  { icon: '💛', title: 'Thanks', lines: [
    { who: 'The fifth-grade team', what: 'For the lessons Verde follows. Old Man Chekhovsky and Magical Madam Bo are friendly nods to two of them.' },
    { who: 'The first players', what: 'The students who played Verde first and asked for more.' },
  ] },
];

/** The credits as words, for read-aloud (the license notices are left out). */
export function creditsWords(): string {
  return `Credits. ${CREDITS.map((s) => `${s.title}. ${s.lines.map((l) => `${l.who}: ${l.what}`).join(' ')}`).join(' ')}`;
}
