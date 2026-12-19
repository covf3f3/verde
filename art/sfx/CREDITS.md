# Verde's sound effects

Chosen by Sean by ear (12/19/2026) from two packs by **Kenney (kenney.nl)**, both **CC0** (public domain). We credit Kenney anyway, here and on the game's Voices panel. The license files came with the downloads:

- **RPG Audio** (`Kenney-RPG-Audio-License.txt`): "You may use these assets in personal and commercial projects. Credit (Kenney or www.kenney.nl) would be nice but is not mandatory."
- **Impact Sounds 1.0** (`Kenney-Impact-Sounds-License.txt`): "This content is free to use in personal, educational and commercial projects. Support us by crediting Kenney or www.kenney.nl (this is not mandatory)."

The repo is public, so **only CC0 or CC BY sounds may be added**, each recorded here with its source and license. `tools/sfx/make_sfx.py` made these files from Sean's downloads (mono Opus, trimmed, even peaks; it refuses a clip that comes out quiet). The build embeds them in the game file, so they play at once and offline (48 KB in all).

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
| `footstep00.ogg` | RPG Audio | Goblin | |
| `footstep07.ogg` | RPG Audio | Grumpy Mushroom | |
| `footstep01.ogg` | RPG Audio | Rock Golem (slowed way down: heavy stone); slowed further, its slam | |
| `footstep03.ogg` | RPG Audio | Elder Treant (slowed: creaking roots) | |
| `footstep08.ogg` | RPG Audio | Kept for a hoofed unit | The closest to a hoof |
| `handleCoins.ogg` | RPG Audio | Kept for an armored knight on the move | Perfect for an armored knight |
| `footstep02.ogg`, `footstep06.ogg` | RPG Audio | Kept | |

**One footstep per unit [Sean 12/19]:** every walking unit has its own footstep file, so each kind of unit always sounds the same. Fliers have wings made in code instead (the drone's buzz, a fairy's flutter, the dragonling's flaps), and so do the slingshot, bites, thumps, sparkles and the other spells (`src/game/sfx.ts`).
