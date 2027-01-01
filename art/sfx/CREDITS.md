# Verde's sound effects

All **CC0** (public domain), so no credit is required; we give it anyway, here, on the Credits page and on the game's Voices panel.

Two packs by **Kenney (kenney.nl)**, chosen by Sean by ear (12/19/2026). The license files came with the downloads:

- **RPG Audio** (`Kenney-RPG-Audio-License.txt`): "You may use these assets in personal and commercial projects. Credit (Kenney or www.kenney.nl) would be nice but is not mandatory."
- **Impact Sounds 1.0** (`Kenney-Impact-Sounds-License.txt`): "This content is free to use in personal, educational and commercial projects. Support us by crediting Kenney or www.kenney.nl (this is not mandatory)."

Two packs from OpenGameArt.org, both marked **CC0** on their pages (Sean's screenshots, 12/21/2026, 10:20 PM). Sean downloaded them; Claude matched three clips to each moment by their names, length and loudness, and Sean picked by ear on the sound board (12/22/2026). He changed five; the rest are Claude's first choices, which he kept:

- **RPG Sound Pack** by **artisticdude** (May 19, 2011).
- **80 CC0 creature SFX** by **rubberduck** (July 1, 2018).

The drums of the math facts (`art/kit/`, M5d, 12/31/2026) are recordings too:

- **Virtuosity Drums** by **Versilian Studios and Karoryfer Samples**, CC0 1.0 (the `LICENSE` file in https://github.com/sfzinstruments/virtuosity_drums, read 12/31/2026; https://versilian-studios.com/virtuosity-drums/). `tools/sfx/kit.json` lists the original file of every clip and what was done to it, and `tools/sfx/make_kit.py` makes them. Which clip plays where is `PICKS` in `src/game/kit.ts`; Sean picked by ear (12/31/2026) on the page `tools/sfx/kit_page.mjs` builds.

The repo is public, so **only CC0 or CC BY sounds may be added**, each recorded here with its source and license. `tools/sfx/make_sfx.py` made these files from Sean's downloads (mono Opus, trimmed, even peaks; it refuses a clip that comes out quiet). The build embeds them in the game file, so they play at once and offline (84 KB in all). `tools/sfx/choices.json` lists the first pick and two runners-up for each moment; `tools/sfx/preview.mjs` builds the sound board from it.

| File | Pack | Used for | Sean's note |
|---|---|---|---|
| `knifeSlice.ogg`, `knifeSlice2.ogg` | RPG Audio | The Drone Fighter's spear | Steel weapons |
| `chop.ogg` | RPG Audio | The Starsteel Blade's strike; slowed down, the Elder Treant's branch | Steel weapons |
| `metalPot1.ogg`, `metalPot3.ogg` | RPG Audio | Armor being hit (the Goblin's pot-lid shield) | Anything armored being hit |
| `impactPlate_heavy_001.ogg` | Impact Sounds | Armor being hit, taking turns with the pots | Armor getting hit |
| `impactMining_002.ogg` | Impact Sounds | A Rock Golem being hit | Anything made of rock or stone |
| `impactGeneric_light_000.ogg` | Impact Sounds | The Goblin's club; quickened, an acorn landing; slowed, the Elder Treant being hit | A small bonk with a wooden implement |
| `impactBell_heavy_000.ogg` | Impact Sounds | Lightning Bolt (a blast) and Befuddle (a curse) | A curse or blast |
| `footstep05.ogg` | RPG Audio | Thistle Wolf | The softest, closest to a paw |
| `footstep_carpet_000.ogg` | Impact Sounds | Squirrel Shooter | An even softer paw |
| `footstep09.ogg` | RPG Audio | Spirit Bear (slowed: a heavy paw) | |
| `footstep04.ogg` | RPG Audio | Marsh Newt | |
| `slime5.ogg` | RPG Sound Pack | Hydra (slowed: a swampy squelch) | Pick B, at 0.5×: by ear, 12/27, like the next four |
| `footstep_carpet_002.ogg` | Impact Sounds | Coccinellid Conjurer | Pick A |
| `footstep_grass_004.ogg` | Impact Sounds | Lagomorph Incantor | Pick B, at 0.9× |
| `cloth-heavy.ogg` | RPG Sound Pack | Fire Wyrm (slowed: a heavy drag) | Pick D |
| `footstep_carpet_004.ogg` | Impact Sounds | Stoat Bandit | Pick A |
| `footstep00.ogg` | RPG Audio | Goblin | |
| `footstep07.ogg` | RPG Audio | Grumpy Mushroom | |
| `footstep01.ogg` | RPG Audio | Rock Golem (slowed way down: heavy stone); slowed further, its slam | |
| `footstep03.ogg` | RPG Audio | Elder Treant (slowed: creaking roots) | |
| `footstep08.ogg` | RPG Audio | Kept for a hoofed unit | The closest to a hoof |
| `handleCoins.ogg` | RPG Audio | The Masked Marauder riding (M3r) | Perfect for an armored knight |
| `footstep02.ogg`, `footstep06.ogg` | RPG Audio | Kept | |
| `mnstr12.ogg` | RPG Sound Pack | The Thistle Wolf's snarl | Pick B |
| `bite-small2.ogg` | RPG Sound Pack | The snap after the snarl | |
| `ogre4.ogg` | RPG Sound Pack | The Spirit Bear's growl (slowed) | |
| `giant3.ogg` | RPG Sound Pack | The Dragonling's little roar (quickened) | Pick B |
| `random4.ogg` | RPG Sound Pack | The Dragonling's fire | |
| `slime7.ogg` | RPG Sound Pack | The Marsh Newt's tongue landing | |
| `troll_03.ogg` | 80 CC0 creature SFX | The Grumpy Mushroom's grumble (quickened) | |
| `misc_08.ogg` | 80 CC0 creature SFX | The Goblin's cry as it swings (quickened) | Pick B |
| `cute_05.ogg` | 80 CC0 creature SFX | The Stray Fairy | |
| `cute_08.ogg` | 80 CC0 creature SFX | The Pixie (quickened) | Pick C |
| `impactMining_001.ogg` | Impact Sounds | The Rock Golem's slam (slowed), with the footstep | |
| `door.ogg` | RPG Sound Pack | The Elder Treant's branch creaking before it falls | |
| `impactPunch_medium_002.ogg` | Impact Sounds | Anything soft being hit | |
| `impactPlank_medium_004.ogg` | Impact Sounds | The Elder Treant being hit | |
| `footstep_snow_000.ogg`, with `footstep_grass_002.ogg` between | Impact Sounds | Thornskin, and thorns hitting back: leaves rustling | Pick B |
| `magic1.ogg` | RPG Sound Pack | A spell starting to gather | |
| `cute_06.ogg` | 80 CC0 creature SFX | The Coccinellid Conjurer's sparks (quickened: a tiny voice) | Pick E, 12/27 |
| `impactMetal_medium_004.ogg` | Impact Sounds | Iron Golem's step (slowed: a deep clank) (M3r) | Pick A, 12/27 |
| `impactMetal_heavy_001.ogg` | Impact Sounds | Iron Golem's slam (slowed) (M3r) | Pick A, 12/27 |
| `impactGlass_light_001.ogg` | Impact Sounds | A crystal that doesn't fit, in Cornelius's potion room (slowed: a dull tap) (M4f) | Pick B, 12/30 |
| `impactPlank_medium_004.ogg` and `impactGeneric_light_000.ogg` | Impact Sounds | The right crystal: the wagon's wooden clack (M4f) | Pick B, 12/30 |
| `breath.ogg` | RPG Sound Pack | The Lagomorph Incantor's leaves (slowed: a breath of wind) | Pick D, 12/27 |
| `sword-unsheathe4.ogg` | RPG Sound Pack | The Hornet Harrier's strike (M3r) | Pick A, 12/27 |
| `barking_01.ogg` | 80 CC0 creature SFX | The Masked Marauder's dog, charging (M3r) | Pick A, 12/27 |
| `mnstr7.ogg` | RPG Sound Pack | The Hydra's bite, three heads at once (M3r) | Pick A, 12/27 |
| `mnstr5.ogg` | RPG Sound Pack | The Fire Wyrm's breath (slowed: a long growl) | Pick B, 12/27 |
| `swing.ogg` | RPG Sound Pack | The Stoat Bandit's arrow (quickened: a light whoosh) | Pick B, 12/27 |
| `swing3.ogg` | RPG Sound Pack | The air a big swing moves (the club, the branch, the bear's paw) | |

**One footstep per unit [Sean 12/19]:** every walking unit has its own footstep file, so each kind of unit always sounds the same. Fliers have wings made in code instead (the drone's buzz, a fairy's flutter, the dragonling's flaps). The slingshot, the sparkles, the mushroom's boing and the slide whistle of a stack knocked out are made in code too (`src/game/sfx.ts`).
