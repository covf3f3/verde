# Verde art

Pictures that need more than coded SVG or pixel drawing are made by Sean in ChatGPT or Gemini (Nano Banana), from prompt sheets Claude writes. Claude processes them into this folder.

## Rules

- **Keep the repo small.** jsDelivr stops serving a GitHub repo over 50 MB, and any file over 20 MB. Art goes in compressed and sized for the game (AVIF since M5d, PNG only where see-through edges are needed). **The last step for any new picture is `python3 tools/art/lighter.py <its folder>`:** it turns the WebP that folder's own tool wrote into AVIF, the same picture at a bit over half the size, and takes the WebP out. This page says `.webp` below, as the tools do; the game, the build and the tests take whichever is there (`painted()` in `build.mjs`, `tests/pics.ts`). Sean keeps the full-size originals; they don't go in the repo.
- **Match the court portraits:** detailed 16-bit pixel art, rich saturated color, warm dusky light, an ornate gold frame with square corner ornaments.
- **No text in pictures.** Words on screen are drawn by the game, so they can be read aloud.

## Ruler gallery (`rulers/`, 12/18/2026)

Twelve young wizard rulers, six queens and six kings, for ruler creation. Each holds a sapling staff with three leaves (the three starting talents).

- `ruler-NN.webp`: the portrait, cropped to its gold frame, 548 × 500.
- `ruler-NN-mouth.png`: the talking mouth, a small patch with see-through edges.
- `rulers.json`: where each mouth patch goes on its portrait.

To make a ruler talk, draw the portrait, then draw the mouth patch at its x and y while the read-aloud voice is speaking. Nothing outside the patch changes, so the portrait never shimmers.

To redo one, put Sean's `ruler-NN.*` and `ruler-NN-talk.*` with the others in a folder and run `python3 tools/art/process_rulers.py <folder> art/rulers <review.png>`. Check the review sheet: the green oval should sit on the mouth. If it doesn't, add a hint to `MOUTH_HINT` in the script (x and y as fractions of the portrait).

## The court (`court/`, 12/18/2026)

The advisors who bring the math moves: `hank.webp` (Honest Hank), `rusty.webp` (Rusty), `cornelius.webp` (Cornelius), `bb.webp` (BB, the bear bard) and `bea.webp` (Queen Bea, a rival). Each is one of Sean's portraits, cropped to its gold frame and 300 pixels wide. They don't talk yet: the reader voices their lines.

## Painted battles, towns and title (12/19/2026)

Sean's first Nano Banana set, from the "Start here" cards of the art prompt sheet, plus a title screen and its sparkles.

- **Units (`units/`):** see the units section below (all twenty-two, seven frames each). The first three were cut out with rembg on 12/19 by mistake (Sean's PNGs were see-through already) and redone from his originals on 12/21.
- **Battlefields (`battle/`):** nine, 1196 × 660 (the battle screen's 797 × 440 field at 1.5×): `meadow`, `forest`, `hills`, `beach`, `mountain` for the land, and `quarry`, `pond`, `ring`, `camp` for the lairs (`src/game/fields.ts` picks). `GROUND` in `process_scenes.py` says where the ground starts on each painting, and each is cut so that it starts just under the top of the first row of hexes; nobody stands on the water or a cliff. A new one needs its `GROUND` value. JPEGs are fine for these.
- **Town backdrops (`towns/`):** `hive.webp` and `bramble.webp`, 1536 × 627 (the town scene at 1.5×), cut from the top. See "Open towns" below.
- **Title (`title/`):** `title.webp` (the whole stage at 1.5×; the live menu sits in its green panel) and `sparkles.png` + `sparkles.json` (the 16 sparkles at their own pixel size, sampled 1 in 4 from Sean's sheet, with each sprite's box). `src/game/sparkles.ts` draws them on the title and while making a ruler, never during play.

## Units: see-through pictures, idle frames and sizes (`units/`, from 12/21/2026)

- Sean's PNGs now arrive see-through, so `process_units.py` uses them as they are (less a faint haze) and cuts out only pictures with a background. Every frame keeps the feet of the unit's stand frame, since all were made by editing it on one canvas.
- **Idle frames:** `<unit>-idle1.webp` (the loop: a breath or a wingbeat) and `<unit>-idle2.webp` (the fidget).
- **Size:** most units fit an 84 × 76 box on screen; `SIZE` in the script gives a unit its own (the Elder Treant is 102 tall). Keep every unit under 110 tall, or the top row's units reach over the bar above the battlefield.
- **The second units (12/23):** the Rhino Beetle and the Badger Warrior, seven frames each, so every unit is painted. Gemini gave back the badger's Idle 1 with only its smile changed, so the script lifts its chest about 3 pixels (`BREATH`); a new Idle 1 with a real breath can replace it (then take it out of `BREATH`).
- **The third and fourth units, and the monsters from farther out (12/27):** the Coccinellid Conjurer, Lagomorph Incantor, Hornet Harrier, Masked Marauder, Iron Golem, Hydra, Fire Wyrm and Stoat Bandit, from two pictures each: the stand, and a sheet with the other six poses in boxes (move, attack, hit / knocked out, idle 1, idle 2). `python3 tools/art/process_units.py art/units <review.png> <unit>-stand=… <unit>-sheet=…` finds how much smaller the sheet is by laying its idle 1 over the stand, then cuts the boxes. `SPILL` is for a pose that reaches past its box, `FADE` for one that stops dead at its edge (the wyrm's fire).
- **Always give the stand frame,** even when adding only the idle pictures: it sets the size and the feet. The review sheet labels every frame.

## World map hexes (`hexes/`, 12/21/2026, M2d)

- **`<terrain>-<1|2|3>.webp`:** three looks for each land, in the game's terrain names (beach is `sand`, meadow is `grass`), 256 × 256, one pixel for each painted pixel. `hexes.json` holds each land's ground color, the picture size, and `radius`, how much of the picture one hex covers (104 of 128; 128 left bare rings round every clump of trees).
- **Made by `tools/art/process_hexes.py`** from Sean's 1024 × 1024 pictures. Each is painted on one flat ground color, so the script takes that color out and keeps what stands on it. The game paints the ground color itself, so hexes of one land meet with no seam and trees and peaks can reach a little past their own hex.
- **To redo one:** `python3 tools/art/process_hexes.py <review.png> hex-<land>-<look>=<picture>`, with the prompt sheet's names (`hex-beach-2`). JPEGs are fine for these, since they have no see-through parts.

## Town buildings and what lies beyond the town (12/19/2026, M2c)

- **Buildings (`buildings/`):** `<people>-<building>.webp` finished, `<people>-<building>-<1|2|3>.webp` going up (foundation, frame, nearly done), and `buildings.json` (size, feet, scale 1.5). Each people has the Town Hall and a cottage, and the farm, lumber camp, quarry, market and dwelling (`dwelling`: the Drone Nest or the Acorn Drey) in all four stages. The Bramble quarry's frame came on the old fenced plot, so `tools/art/quarry_frame.py` stood its shed and crane on the other stages' ground. Made by `tools/art/process_buildings.py`: the faint haze and stray specks go, a building's stages share one box and one scale so they line up, and each is scaled to its width at the front of the lawn (`WIDTH` there, in scene pixels). Its feet are the bottom middle of its patch of grass, stood on its lot.
- **The Town Hall's levels:** `<people>-hall.webp` and `<people>-hall2.webp` to `<people>-hall4.webp` (12/23), each people's four from one Gemini chat on one canvas, so the door and the front wall stay put as it grows.
- **The grown homes and the Workshop:** `<people>-dwelling2.webp` (the Grand Nest and the Grand Drey) and `hive-workshop` in all four stages (12/23).
- **The stages (12/24, M3j):** `hive-stage` (the Dance Floor) and `bramble-stage` (the Bandstand), each in all four stages. With them, every building is painted; the coded drawings only show if a picture is missing.
- **The Wizard's Towers and the palaces, both peoples', and the Bramble's Workshop** (`<people>-tower`, `<people>-palace`, `bramble-workshop`), each in all four stages (12/24). `ax` is the middle of the finished picture, because a stage's scaffolding can stick out to one side.
- **Going up:** a building with all four pictures shows the stage for its work (under a third: foundation; under two thirds: frame; then nearly done) and fades from the stage last seen to today's, through any between (`stageAt`, `fadeStage` in `scenes.ts`). One with only its finished picture shows it faintly and fills it in pixel by pixel. One with none keeps its coded drawing and scaffolding.
- **What lies beyond (`edges/`):** `forest.webp`, `hills.webp`, `sea.webp`, see-through strips the town backdrop's size, laid over its horizon when the town is next to forest, hills or the sea (the sea last, so trees and hills stand on its far shore). The sea strip is lifted 18 pixels (`SEA_LIFT` in `process_scenes.py`), from when the back plots had fence posts. The strips are shared by both peoples.

To add more: `python3 tools/art/process_units.py art/units <review.png> <unit>-<frame>=<picture> ...` (check the review sheet: each frame's gold mark should sit under its feet), `python3 tools/art/process_scenes.py battle-<land>=... edge-<kind>=...`, `python3 tools/art/open_lawn.py town-<people>=...`, and `python3 tools/art/process_buildings.py <people>-<building>[-<stage>]=...` (stage 4 is the finished picture; give all of a building's stages in one run so they share a box).

## Open towns (12/21/2026, M2f)

Sean's two town paintings had five fenced plots, which left no place for more buildings. `tools/art/open_lawn.py` takes the plots out and fills them with grass copied from the same painting, so no new paintings were needed. The game says where buildings stand (`LAWN` and `PAINTED_LOTS` in `src/game/scenes.ts`): twelve lots around the Town Hall.

- **Asking for a new building picture:** same angle and light as the others, on its own patch of grass, see-through background, 1024 × 1024 PNG. A path that opens toward the lower left goes right of the road; one toward the lower right goes left of it.
- **Hive farm and lumber camp:** Gemini's set (12/21) replaced ChatGPT's first pictures (12/19).

## The map's pictures and the frame (12/21/2026, M2g)

- **On the map (`things/`):** `sawmill.webp`, `pit.webp`, the lairs' homes (`quarry`, `pond`, `ring`, `camp`) and towns by rank (`town-<people>-<rank>`: 1 Hamlet, 2 Holdfast, 3 Town, 4 City, 5 Capital or Megalopolis). Sean's ten town pictures came 12/23. His first one for each people (12/21) had no wall, so it didn't fit between a Holdfast and a Town, and it's out, with the Village rank [Sean: "5 is plenty"]. A rank with no picture shows the nearest one that has one. Made by `tools/art/process_things.py`, 3 pixels to a map unit (3.5 for towns); `things.json` has their sizes.
- **The frame (`frame/`):** `screen.webp` goes round the whole game, `panel.webp` round pop-ups, and `ribbon.webp` behind big titles. Made by `tools/art/process_frames.py`, which keeps the ornaments at one size and stretches only the plain rails.

## The events' pictures (`play/events/`, from 12/22/2026, M2p)

Two for each event, 16:9: `<event>-1.webp` (what happens) and `<event>-2.webp` (how it turns out well), 1344 × 756, about 180 KB each. They live in `play/`, not here, because the game loads them from jsDelivr instead of carrying them. The eight everyday events came 12/22 and the 17 special ones 12/23 (Sean, with Gemini), so all 25 are in.

- **Made by `tools/art/process_events.py`.** JPEGs are fine. The review sheet marks the tall middle part that stays beside the problem: the main character should be inside it. If not, change `at` for that event in `src/game/eventart.ts`.
- **To add pictures (since M5a, when `play/events/` left the newest commits to make room):** `node tools/media.cjs put play/events`, make the new ones, commit and push all of the folder, point `EVENTS_REF` in `eventart.ts` at that commit, and take the files out again in the next one.
- **The second picture is an edit of the first,** so everything that doesn't change stays in the same place, and one can fade into the other.

## The townsfolk (`folk/`, 12/23/2026, M2y1 and M2y2)

Two pictures for each job, `<people>-<who>-<1|2>.webp` (1 stands, 2 moves), about 7 to 11 KB each, and `folk.json` (size and feet). Each people has a citizen, a farmer, a laborer and one entertainer: the Hive's `dancer` and the Bramble's `banjo` player. One look for each job, so students can tell the jobs apart (Sean, 12/23).

- **Made by `tools/art/process_folk.py`** from see-through 1024 × 1024 PNGs, all edited from the people's citizen on one canvas. Always give `<people>-citizen-1`: it sets one pair of feet for everyone, so nobody slides when the picture or the job changes.
- **One scale for everyone:** a Hive citizen stands 46 town-scene pixels tall, stored three times bigger. Any taller, and hats touch the Town Hall's name.

## The walls (`walls/`, 12/23/2026, M3b)

Five pieces for each people, `<people>-<piece>.webp`, and `walls.json` (sizes and feet): `section` (repeats across the front of the town), `gate` (stands in the road), `tower` (the shooter tower, in the town and on the battlefield), `block` (one hex of wall on the battlefield) and `post` (the two sides of the battlefield's gate).

- **Made by `tools/art/process_walls.py`** from see-through PNGs. The section's two ends are matched, so it repeats with no seam.

## The rivals (`rivals/`, 12/23/2026, M3b)

`rival-otto.webp` and `rival-bea.webp`, each with its talking mouth, as in the ruler gallery, and `rivals.json`. Each keeps its own shape, so `size` says how big it is. The same tool makes them: `python3 tools/art/process_rulers.py <folder> art/rivals <review.png> -- rival-otto rival-bea`. Both pictures are cropped to the gold frame first, because Queen Bea's talking picture came back in a wider margin. The court's `bea.webp` is her older picture without a talking mouth.

`rival-antonio.webp` and `rival-peng.webp` came 12/24 (M3j) and join the first two in `rivals.json`. Count Antonio's jaws and Emperor Peng's beak are more than one blob of change, so the tool is told each mouth's whole oval (`MOUTH_OVAL`).

## The Lore Tree (`lore/`, 12/24/2026, M3j)

The tree at four ages (`tree-1` to `tree-4`, whole night scenes with Cornelius in them, 600 × 600), the bud (`bud`, `bud-open`), a flower for each spell school (`sunleaf`, `stormbloom`, `deeproot`, `wildwood`, `moonpetal`), and `lore.json`, which says where the bud stands on each tree.

- **Made by `tools/art/process_lore.py`.** Every tree was painted with a bare twig at its top for the bud. A tall tree's twig nearly reaches the top of the picture, so its bud sits lower on it (`TIP`), and a grown bud still fits.
- **The two buds share one box,** so one opens into the other without a jump.

## The ruler's artifacts (`gear/`, 12/27/2026, M3p)

- **`<artifact>.webp`:** all 36, one for each row of `GEAR` in `src/game/gear.ts`, in the middle of a 256 × 256 square. `stand.webp` is the topiary they hang on, 620 tall. `things/artifact.webp` is the pedestal on the map.
- **Made by `tools/art/process_gear.py`** from Sean's six sheets of six (two rows of three, in the order of `SHEETS`) and the stand. A sheet that comes on white paper works too (the hats did): the script clears the paper and the gaps it shows through. The review picture puts each name under its own thing.
- **The pedestal** goes through `tools/art/process_things.py` as `artifact=<picture>`.

## The keepsake statues (`statues/`, 12/27/2026, M3t)

- **`<skill>.webp`:** all 16, one for each skill's top star (`KEEPSAKES` in `src/game/rewards.ts` has their names), each standing on the bottom edge of the same 180 × 240 box.
- **Made by `tools/art/process_statues.py`** from Sean's three sheets (6, 6 and 4), in the order of `SHEETS`. The game puts them on the town's lawn and on the reward card, and adds the sparkles itself.

## The trophy cups (`trophies/`, 12/27/2026, M3u)

- **`<shelf>.webp`:** six cups, one for each shelf of My Trophies (`SHELVES` in `src/game/trophies.ts`), each on the bottom of a 200 x 200 square with its foot in the middle. The game puts the trophy's own little picture on the blank cream disc, so six cups cover every trophy.
- **Made by `tools/art/process_trophies.py`** from Sean's one sheet of six.

## Icons, buttons, talents, plants and the greenhouse (M3v) [Sean 12/28/2026]

- `art/icons/` 37 icons (Sean's platinum coin came by itself on 12/30), `art/plates/` six blank buttons, `art/talents/` a leaf for each talent and the staff they hang on, and `art/title/newruler.webp`, the greenhouse behind ruler creation: `tools/art/process_icons.py`.
- `art/plants/` the plants on Look What I Can Do: a seed, a sprout and a young plant that every skill starts from, then three ages for each of the 16 skills (`pv-3` half grown, `pv-4` in bud, `pv-5` in bloom), a seed packet for a skill that isn't open yet, and a star earned or not: `tools/art/process_plants.py`.

## The number line (`line/`, 12/30/2026, M4d)

- **The paths:** `rod.webp` (a plain card's gold rod and vine), `dirt.webp` (Rusty's trail), `stone.webp` (a building site) and `shelf.webp` (a potion). Each is as long as its line in the scene's units, stored twice as big. A long one's middle runs twice, the second time turned round, so nothing is stretched. `line.json` says how far down each strip the line runs (`at`).
- **What stands on them:** `peg-…` for a mark and `post-…` for an end, one of each for every path; `cottage.webp` over the place where a number lives (not on a bull's-eye, since M4f), `seed.webp` on the exact spot, and `coin.webp`, the silver leaf beside what a good guess or a good plan pays.
- **The flag:** `pole.webp`, and its cloth dyed twice (`cloth-0`, `cloth-1`), because two numbers need two flags that look different. The game writes the number on it.
- **The flashes:** film strips of square frames. `puff.webp` (4) when a flag goes in, `leaves.webp` (4) for a close guess, `bullseye.webp` (8) for the exact spot, where the open sunflower stays. They play on clock time in `style.css` (`.flash`), and with less motion only the open sunflower shows.
- **Made by `tools/art/process_line.py`** from Sean's four sheets. `src/game/trailview.ts` and `pinview.ts` draw them, and still draw the coded line if a picture is missing.

## Hank's wagon and the wooden pieces (`cargo/`, 12/30/2026, M4d)

- **24 pieces,** one for whatever a story is about (`cargoOf` in `src/game/cargo.ts` picks it), each with `hole-<piece>.webp`, the cut-out it came from in its own shape. A piece and its cut-out are the same size, so they line up exactly.
- **The wagon** isn't in the game anymore: the stall below replaced it (M4e). `process_cargo.py` can still cut it from Sean's sheet.
- **Made by `tools/art/process_cargo.py`** from Sean's three sheets. It prints where the wagon's side and rail are, for `style.css`. The game draws its own pieces and wagons until these load.

## Hank's market stall (`stall/`, 12/30/2026, M4e)

- `stall-1.webp` (being set up) and `stall-2.webp` (open for business, with Hank and three shoppers), from one spot, and `stall.json`: where each tray, its front rail and each sign's paper are, in stage pixels (1024 by 516, the stage under the top bar).
- **Made by `tools/art/process_stall.py`** from Sean's two pictures. It crops both the same way, so the stall is as big as it can be, and makes the first one's four signs bigger out of their own corners, edges and paper, because a story's plan has to be easy to read on them.

## Cornelius's potion room (`potion/`, 12/30/2026, M4e)

- `potion-1.webp` and `potion-2.webp`: the room, and the room when the spell takes hold. `cauldron-1` to `-4`: one cauldron with four brews, cut from the same box, so they lie exactly on each other. `jar-<ingredient>`: twelve. `mod-0` to `-3` (+ − × ÷) and their `-lit` ones.
- `potion.json`: the parchment, the rack's hollows, the three stands and the hearth, in stage pixels; and where each jar's label and each crystal's disk is, as parts of its own picture. The game writes every number and sign itself.
- **Made by `tools/art/process_potion.py`** from Sean's five pictures. A jar loses the glow round it; a lit crystal keeps its own, faded out before the cut.

## The spellbook (`book/`, 12/30/2026, M4e)

Sean's three pictures: the open book (1920 by 1080, on green), six ribbons (on magenta), and a page turning (a GIF, 640 by 360, 30 frames, on green).
`tools/art/process_book.py <review.png> book=… ribbons=… turn=…` makes `book.webp`, a ribbon for each kind of spell, and `turn.webp`: only the page that turns and its shadow, at 28 moments on one sheet. `book.json` says where each one goes, in parts of the book. The page's outlines were traced by hand from that GIF, so a new animation needs new ones. Travel's gray ribbon is made from the blue one, since there were six.

## Drums, batteries, spells and the storybook (12/30 and 12/31/2026, M5)

- **The drums (`beat/`):** the lane, three drums (`drum0` to `drum2`: at rest, lit, struck), the note, the ring, a slash for each attack, the three bursts and the cricket, each a strip of frames cut from the same square. `beat.json` says how many. **The power batteries (`power/`):** a jar and a full jar for each share, on the same spot, so the game can fill one to any decimal; and the bar's trough, blocks and knob. **The battle spells (`fx/`):** eight frames each. All from `tools/art/process_rhythm.py`.
- **Three attacks and a cheer:** `units/<unit>-high1`, `-high2`, `-wide1`, `-wide2` and `-cheer` for all 22 units, laid on the same feet as their other seven frames: `tools/art/process_moves.py`.
- **Spells:** `spells/<spell>.webp`, an icon for every spell, the rivals' too, and `spellbook/<spell>.webp`, an ink and watercolor picture on white that the game lays on the page like ink: `tools/art/process_spells.py`.
- **The pop-up storybook** isn't in `art/`: `play/popup/` loads late, from the commit `POPUP_REF` names in `popscenes.ts`. All seven scenes are painted, in five layers each: `tools/art/process_popup.py`.
- **The math facts plant's last three ages** (`plants/facts-3` to `-5`), **its statue** (`statues/facts`), **the drums' and the arena's cups** (`trophies/drums`, `trophies/arena`) and **the practice arena** (`battle/arena.webp`, behind the drum jam and its lobby): `tools/art/process_drums.py`, from Sean's sheet of six and one wide picture (12/31).
- **The arcade buttons and the block (12/31, M5b):** `beat/drum0` to `drum2` are now the arrows of three heavy buttons (at rest, lit, pressed), and `bed0` to `bed2` the metal beds they go down into, each with a hole where its arrow was. The scuffs, chips and scratches are drawn on by `wear` in `tools/art/process_rhythm.py`, the same marks on every frame. `beat/deck.webp` is the old arcade panel, made as long as the track; its stripes wear away where the words go. `beat/blocked`, `partly` and `struck` are a perfect block, a plain one and a hit that got through. **Guards:** `units/<unit>-guard2` (holding) and `-guard3` (hitting back), from a sheet three poses wide, with `tools/art/process_moves.py`; the sheet's first pose is the stand again, so it only sets the size. A unit with none holds its own nearest pose. `trophies/perfect.webp` is the Flawless shelf's cup, made with `process_trophies.py <review> perfect=<picture>`.
- **A close-up for each finishing move (`ult/`, 12/31):** `ult/<unit>.webp` for all 22 units, 640 pixels high plus a little room on top. The left and bottom edges are cut flat on purpose: the screen's edge and the slanted band hide them. The head stands out over the top of the band, so where a painting runs into its top edge (an ear, a wing, a leaf, a cap, a bow), `tools/art/process_ults.py` rounds that end off (the Elder Treant's crown goes on past the top of the screen instead). `npx tsx tools/game/see_ults.ts <folder> [unit]` pictures them all in place, in a few seconds.

## Rhythm games outside of battle, and the storybook's opening (12/31/2026, M5c)

- **`songs/`:** `<people>-<laborer|farmer|dancer|banjo>-<pose>.webp` and `wand-<pose>.webp`, six poses each (ready, left, up, right, wind, done), all to one scale and standing on one spot; `note-<game>.webp` (a note, lit, and missed, side by side); `burst-<game>-1.webp` and `-2`. `songs.json` says where the feet are. **Made by `tools/art/process_songs.py`** from Sean's eight sheets. A `scene-<game>.webp` for any of the four games drops in the same way.
- **`play/popup/opening.webp`** isn't in `art/`: it loads with the storybook. **Made by `tools/art/process_opening.py`** from Sean's video (10 seconds, 1280 by 720, on blue) of the book closing.

