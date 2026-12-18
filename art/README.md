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
