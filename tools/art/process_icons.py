"""Verde · the icons, button plates, talent leaves, staff and greenhouse (M3v) [Sean 12/28].

Run:  python3 tools/art/process_icons.py <review.png> icons1=<picture> icons2=… icons3=… plates=… talents=… staff=… newruler=… platinum=…
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/icons/<name>.webp, art/plates/<name>.webp, art/talents/<id>.webp and staff.webp, art/title/newruler.webp

Each sheet of icons is see-through, three rows of four, in the order of SHEETS. A soft glow round a picture (the moon's, the
Lore Tree's) is dropped: at the size of a button it's only a smudge. Then look at the review picture: every name has to be
under its own thing.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from process_gear import cut, shrink

ART = os.path.join(os.path.dirname(__file__), '..', '..', 'art')
SHEETS = {
    'icons1': ['gold', 'silver', 'copper', 'food', 'wood', 'stone', 'mana', 'sun', 'harvest', 'horn', 'music', 'sprout'],
    'icons2': ['town', 'map', 'build', 'troops', 'market', 'lore', 'rulers', 'moon', 'book', 'bag', 'door', 'find'],
    'icons3': ['worker', 'farmer', 'laborer', 'entertainer', 'citizens', 'guard', 'strength', 'work', 'gloomy', 'content', 'joyful', 'festival'],
}
TALENTS = ['green-thumb', 'coin-keeper', 'silver-tongue', 'keen-eye', 'drillmaster', 'sharp-ear', 'master-builder', 'beast-friend', 'sage', 'wayfinder', 'beloved', 'peacemaker']
PLATES = ['wide', 'widegold', 'panel', 'square', 'squaregold', 'round']
ICON, TALENT, STAFF = 96, 132, 760  # each picture's longest side, about twice the most it's shown at


def load(path, least=40):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < least, 0, a[..., 3])
    return a


def square(b, size, room=2):
    h, w = b.shape[:2]; k = (size - 2 * room) / max(h, w)
    im = shrink(b, max(1, round(w * k)), max(1, round(h * k))); sq = Image.new('RGBA', (size, size))
    sq.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return sq


def trim(a):
    ys, xs = np.nonzero(a[..., 3] > 30)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def save(im, folder, name, q=88):
    os.makedirs(os.path.join(ART, folder), exist_ok=True)
    im.save(os.path.join(ART, folder, name + '.webp'), quality=q, method=6)
    return (name, im)


def main(review, given):
    shown = []
    for kind, path in given.items():
        if kind in SHEETS:
            for name, b in zip(SHEETS[kind], cut(load(path, 200), 3, 4)): shown.append(save(square(b, ICON), 'icons', name))
        elif kind == 'platinum': shown.append(save(square(trim(load(path, 200)), ICON), 'icons', kind))  # one coin by itself (12/30)
        elif kind == 'talents':
            for name, b in zip(TALENTS, cut(load(path, 200), 3, 4)): shown.append(save(square(b, TALENT), 'talents', name))
        elif kind == 'plates':
            for name, b in zip(PLATES, cut(load(path, 250), 2, 3)): shown.append(save(shrink(b, b.shape[1] // 2, b.shape[0] // 2), 'plates', name, 92))
        elif kind == 'staff':
            b = trim(load(path, 200)); shown.append(save(shrink(b, round(b.shape[1] * STAFF / b.shape[0]), STAFF), 'talents', 'staff'))
        elif kind == 'newruler':
            im = Image.open(path).convert('RGB'); w, h = im.size; assert abs(w / h - 16 / 9) < 0.01, 'the room is 16 by 9'
            shown.append(save(im.resize((1536, 864), Image.LANCZOS), 'title', 'newruler', 80))
        else: sys.exit(f'{kind}? {__doc__}')
    cols = 8; W, H = 190, 200; sheet = Image.new('RGB', (cols * W, -(-len(shown) // cols) * H), '#2a2350'); d = ImageDraw.Draw(sheet)
    for k, (name, im) in enumerate(shown):
        t = im.convert('RGBA'); t.thumbnail((170, 160)); x, y = k % cols * W, k // cols * H
        sheet.paste(t, (x + (W - t.width) // 2, y + 6), t); d.text((x + 8, y + 178), f'{name} {im.width}x{im.height}', fill='white')
    sheet.save(review)
    for f in ('icons', 'plates', 'talents'):
        p = os.path.join(ART, f)
        if os.path.isdir(p): print(f, f'{sum(os.path.getsize(os.path.join(p, x)) for x in os.listdir(p)) / 1024:.0f} KB')


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
