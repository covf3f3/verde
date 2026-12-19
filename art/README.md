# Verde art

Pictures that need more than coded SVG or pixel drawing are made by Sean in ChatGPT or Gemini (Nano Banana), from prompt sheets Claude writes. Claude processes them into this folder.

## Rules

- **Keep the repo small.** jsDelivr stops serving a GitHub repo over 50 MB, and any file over 20 MB. Art goes in compressed and sized for the game (WebP for pictures, PNG only where see-through edges are needed). Sean keeps the full-size originals; they don't go in the repo.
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

- **Units (`units/`):** `<unit>-<frame>.webp` for the Drone Fighter, Squirrel Shooter and Thistle Wolf, five frames each (stand, step, strike, hit, flee), and `units.json` (each frame's size and the point it stands on). Made by `tools/art/process_units.py`: rembg's `isnet-anime` cuts out Gemini's gray background, a unit's frames share one scale (set by its stand frame fitting 84 × 76), and the anchor is the frame's bottom and the middle of its lower half. Frames are stored at 2× and face right; the battle screen turns the monsters. A unit without frames keeps its coded drawing.
- **Battlefields (`battle/`):** `meadow.webp`, 1200 wide. A land without its own painting uses the meadow for now.
- **Town backdrops (`towns/`):** `hive.webp`, 1536 × 627 (the town scene at 1.5×), cut from the top so the five fenced plots stay where `PAINTED_PLOTS` in `scenes.ts` puts the buildings. A Bramble town keeps the coded scene until its painting arrives.
- **Title (`title/`):** `title.webp` (the whole stage at 1.5×; the live menu sits in its green panel) and `sparkles.png` + `sparkles.json` (the 16 sparkles at their own pixel size, sampled 1 in 4 from Sean's sheet, with each sprite's box). `src/game/sparkles.ts` draws them on the title and while making a ruler, never during play.

To add more: `python3 tools/art/process_units.py art/units <review.png> <unit>-<frame>=<picture> ...` (check the review sheet: each frame's gold mark should sit under its feet), and `python3 tools/art/process_scenes.py battle-<land>=... town-<people>=...`.
