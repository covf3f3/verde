"""Verde · the keepsake statues (M3t) [Sean 12/27]: three sheets, cut apart. One statue for each skill's top star.

Run:  python3 tools/art/process_statues.py <review.png> statues1=<picture> statues2=… statues3=…
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/statues/<skill>.webp, each one standing on the bottom edge of the same 3:4 box (STATUE_W and STATUE_H in scenes.ts)

The statues on a sheet keep their sizes beside each other: the tallest one fills the box, and the rest are drawn at its scale.
Only a wide one is drawn smaller, to fit across the box, so the bread and the hills don't shrink everything else.
Then look at the review picture: every skill has to be under its own statue, once big and once as small as it stands in town.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from process_gear import cut, load, shrink

W, H = 180, 240  # 36 by 48 in the town's picture, and about 90 by 121 on the reward card, on a screen up to 2x
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'art/statues')
SHEETS = {  # rows, columns, and the skills in reading order (KEEPSAKES in rewards.ts has the names)
    'statues1': (2, 3, ['pv', 'p10', 'read', 'cmp', 'round', 'addsub']),
    'statues2': (2, 3, ['mulw', 'divd', 'fadd', 'fest', 'share', 'fmul']),
    'statues3': (2, 2, ['farea', 'scale', 'fword', 'udiv']),
}

def main(review, given):
    os.makedirs(OUT, exist_ok=True); shown = []
    for name, path in given.items():
        rows, cols, ids = SHEETS[name]
        parts = cut(load(path), rows, cols)
        tall = (H - 4) / max(b.shape[0] for b in parts)
        for skill, b in zip(ids, parts):
            h, w = b.shape[:2]; k = min(tall, (W - 4) / w); im = shrink(b, max(1, round(w * k)), max(1, round(h * k))); box = Image.new('RGBA', (W, H))
            box.paste(im, ((W - im.width) // 2, H - 2 - im.height))
            box.save(os.path.join(OUT, f'{skill}.webp'), quality=88, method=6); shown.append((skill, box))
    cw, ch = 250, 280; sheet = Image.new('RGB', (6 * cw, -(-len(shown) // 6) * ch), '#7fae5a'); d = ImageDraw.Draw(sheet)
    for i, (skill, im) in enumerate(shown):
        x, y = i % 6 * cw, i // 6 * ch
        sheet.paste(im, (x + 6, y + 6), im); small = im.resize((47, 62), Image.LANCZOS); sheet.paste(small, (x + 192, y + 184), small)
        d.text((x + 10, y + 256), skill, fill='black')
    sheet.save(review)
    print(f'{len(shown)} statues, {sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1024:.0f} KB in art/statues')

if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
