"""Verde · the trophy cups (M3u) [Sean 12/27]: one sheet of six, cut apart. One cup for each shelf of My Trophies.

Run:  python3 tools/art/process_trophies.py <review.png> <picture>
Out:  art/trophies/<shelf>.webp, each one in the middle of the same square

The game puts each trophy's own little picture on the cup's blank cream disc (.cup i in style.css). The review picture marks where
the game will put it: if the discs on a new sheet sit higher or lower, move `.cup i` to match.
"""
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from process_gear import cut, load, shrink

S = 200  # 72 on the page, on a screen up to 2x
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'art/trophies')
SHELVES = ['math', 'realm', 'quest', 'magic', 'friends', 'surprise']  # SHELVES in src/game/trophies.ts, in reading order

def main(review, path):
    os.makedirs(OUT, exist_ok=True); parts = cut(load(path), 2, 3)
    k = min((S - 4) / max(b.shape[0] for b in parts), (S - 4) / max(b.shape[1] for b in parts))
    sheet = Image.new('RGB', (6 * 220, 250), '#261f47'); d = ImageDraw.Draw(sheet)
    for i, (shelf, b) in enumerate(zip(SHELVES, parts)):
        h, w = b.shape[:2]; im = shrink(b, max(1, round(w * k)), max(1, round(h * k))); box = Image.new('RGBA', (S, S))
        box.paste(im, ((S - im.width) // 2, (S - im.height) // 2)); box.save(os.path.join(OUT, f'{shelf}.webp'), quality=90, method=6)
        x = i * 220 + 10; sheet.paste(box, (x, 10), box); d.rectangle([x + 62, 10 + 0.2 * S, x + 138, 10 + 0.58 * S], outline='red'); d.text((x, 222), shelf, fill='white')
    sheet.save(review)
    print(f'{len(parts)} cups in art/trophies')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
