#!/usr/bin/env python3
"""
Verde · Hank's market stall (M4e) [Sean's two pictures, 12/30: "setting up the market stall out of the back of the wagon like a traveling trader"].

Two pictures from one spot, 1344 by 756: the stall while it's being set up, and open for business. This crops both to the part of the stage under
the top bar (1024 by 516), so the stall is as big as it can be and the wagon runs off the left edge. On the first one it also makes the four blank
signs bigger, out of their own corners, edges and paper, because a story's plan has to be easy to read on them. It writes where each tray, its
front rail and each sign's paper are, in stage pixels, for cargo.ts.

  python3 tools/art/process_stall.py <review.png> <empty stall> <open stall>
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'art' / 'stall'
K, LEFT, TOP = 0.88, 128, 126                       # stage pixels for one picture pixel, and the crop's corner
COLS, ROWS = (0, 327), (0, 228)                     # the four places are the first one moved over and down
SIGN = (619, 353, 870, 447)                         # the first sign, frame and all, as painted
WIDER = [(602, 898), (914, 1210)]                   # as wide as the leaves on the posts allow
TALL = 110                                          # down to the next tray's back rail
HOOKS = [(642, 331, 659, 370), (831, 331, 846, 370)]
RAIL = [(604, 893), (921, 1204)]                    # each tray's front rail, from its top edge (304) to its bottom (337)
CUT = 13                                            # the sign's corners are cut off this far


def grown(im: Image.Image) -> Image.Image:
    """The first sign, cut out and stretched to its new size: corners as they are, edges and paper pulled out between them."""
    x0, y0, x1, y1 = SIGN
    w, h = x1 - x0, y1 - y0
    s = im.crop(SIGN).convert('RGBA')
    clean = s.crop((60, 0, 90, h))                   # a piece with no hook on it, for the top edge and the paper under the hooks
    for hx0, _, hx1, hy1 in HOOKS:
        s.paste(clean.crop((0, 0, hx1 - hx0, hy1 - y0)), (hx0 - x0, 0))
    W, H, c, e = WIDER[0][1] - WIDER[0][0], TALL, 22, 22
    xs, ys = [(0, c, 0, c), (c, w - c, c, W - c), (w - c, w, W - c, W)], [(0, e, 0, e), (e, h - e, e, H - e), (h - e, h, H - e, H)]
    out = Image.new('RGBA', (W, H))
    for sx0, sx1, dx0, dx1 in xs:
        for sy0, sy1, dy0, dy1 in ys:
            out.paste(s.crop((sx0, sy0, sx1, sy1)).resize((dx1 - dx0, dy1 - dy0), Image.NEAREST), (dx0, dy0))
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon([(CUT, 0), (W - 1 - CUT, 0), (W - 1, CUT), (W - 1, H - 1 - CUT), (W - 1 - CUT, H - 1), (CUT, H - 1), (0, H - 1 - CUT), (0, CUT)], fill=255)
    out.putalpha(mask)
    return out


def stage(x0, y0, x1, y1):
    return [round((x0 - LEFT) * K), round((y0 - TOP) * K), round((x1 - x0) * K), round((y1 - y0) * K)]


def main():
    review, empty, opened = sys.argv[1:4]
    one, two = Image.open(empty).convert('RGB'), Image.open(opened).convert('RGB')
    assert one.size == two.size == (1344, 756), 'both pictures should be 1344 by 756'
    sign, before = grown(one), one.copy()
    for dy in ROWS:
        for c, dx in enumerate(COLS):
            one.paste(sign, (WIDER[c][0], SIGN[1] + dy), sign)
            for x0, y0, x1, y1 in HOOKS:             # the hooks hang where they always did
                hook = before.crop((x0 + dx, y0 + dy, x1 + dx, y1 + dy))
                one.paste(hook, (x0 + dx, y0 + dy))
    box = (LEFT, TOP, LEFT + round(1024 / K), TOP + round(516 / K))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, im in (('stall-1', one), ('stall-2', two)):
        im.crop(box).save(OUT / f'{name}.webp', quality=88, method=6)
    wide = max(b - a for a, b in RAIL)               # all four the same, so no tray looks like a better fit
    trays = [stage(a, 304 + dy - 92, a + wide, 337 + dy) for dy in ROWS for a, b in RAIL]
    rails = [stage(a, 304 + dy, b, 337 + dy) for dy in ROWS for a, b in RAIL]
    signs = [stage(a + 9, SIGN[1] + dy + 10, b - 9, SIGN[1] + dy + TALL - 11) for dy in ROWS for a, b in WIDER]
    (OUT / 'stall.json').write_text(json.dumps({'trays': trays, 'rails': rails, 'signs': signs}) + '\n')
    look = one.crop(box).resize((1024, 516), Image.LANCZOS)
    d = ImageDraw.Draw(look)
    for group, color in ((trays, 'red'), (rails, 'blue'), (signs, 'green')):
        for x, y, w, h in group:
            d.rectangle((x, y, x + w, y + h), outline=color)
    sheet = Image.new('RGB', (1024, 1032))
    sheet.paste(look, (0, 0))
    sheet.paste(two.crop(box).resize((1024, 516), Image.LANCZOS), (0, 516))
    sheet.save(review)
    print(json.dumps({'trays': trays, 'rails': rails, 'signs': signs}))


main()
