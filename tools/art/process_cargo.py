"""Verde · Hank's wagon and the wooden puzzle pieces (M4d) [Sean 12/30]: three sheets, cut apart for cargo.ts and planview.ts.

Run:  python3 tools/art/process_cargo.py <review.png> wagon=<picture> cargo1=<picture> cargo2=<picture>
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/cargo/<piece>.webp        the piece
      art/cargo/hole-<piece>.webp   the cut-out it came from, in its own shape, with the shadow inside its top edge
      art/cargo/wagon.webp          the wagon, its side made taller so a story's plan fits on it
      art/cargo/wagon-front.webp    the bed's front rail alone, which goes over a piece that's been loaded
      The numbers the game needs (where the side and the rail are) are printed at the end, for style.css and planview.ts.

Then look at the review picture: every name has to be under its own thing.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from process_gear import cut, shrink

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'art/cargo')
SHEETS = {
    'cargo1': ['logs', 'stones', 'food', 'bouquet', 'rope', 'ribbon', 'oddments', 'barrel', 'sack', 'eggs', 'cloth', 'honey'],
    'cargo2': ['coins', 'potion', 'hourglass', 'shield', 'cheese', 'pumpkin', 'apples', 'jug', 'candles', 'spice', 'signpost', 'map'],
}
W, H = 92, 74   # a piece fits in this box, in the stage's pixels
BIG = 2         # stored twice as big as it's shown
# The wagon, measured on its 1152 x 864 sheet
BODY = 125, 1028        # its sides, without the jigsaw tab that sticks out on the left
LONG = 240              # how wide the body is shown: four of them, hooked together, fill a row
TALLER, ROW = 150, 376  # rows added to its side, and where: below the leaves and above the tab, where the posts are plain
PANEL = 236, 320, 916, 583
RAIL = 292, 243, 868, 317
NECK, SOCKET = (546, 243, 606, 292), (532, 276, 620, 336)  # the gap in the rail: a loaded piece shows through it


def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 60, 0, a[..., 3])
    return a


def whole(b):
    """A gap inside a piece (the middle of the rope) is bare wood, not a hole."""
    on = b[..., 3] > 110; gap = ndimage.binary_fill_holes(on) & ~on
    soft = ndimage.binary_dilation(gap, iterations=2)
    k = b[..., 3:4] / 255; b[soft, :3] = (b[..., :3] * k + np.array([231, 192, 138]) * (1 - k))[soft]; b[soft, 3] = 255
    return b


def hole(im):
    """The piece's own shape, cut into the wood: dark under the top edge, and a thin lit edge at the bottom."""
    m = np.array(im)[..., 3] > 110; h, w = m.shape
    def down(k): s = np.zeros_like(m); s[max(0, k):h + min(0, k)] = m[max(0, -k):h - max(0, k)]; return s
    out = np.zeros((h, w, 4)); y = np.linspace(0, 1, h)[:, None, None]
    out[...] = np.concatenate([np.array([168, 118, 64]) * (1 - y) + np.array([190, 142, 84]) * y * np.ones((h, w, 1)), np.full((h, w, 1), 255)], axis=2)
    for k, c in ((9, (128, 84, 40)), (6, (98, 60, 26)), (3, (74, 43, 16))): out[m & ~down(k), :3] = c
    out[m & ~down(-3), :3] = (236, 205, 152)
    out[~m] = 0
    return Image.fromarray(out.astype(np.uint8))


def main(review, given):
    os.makedirs(OUT, exist_ok=True); shown = []
    save = lambda im, name: (im.save(os.path.join(OUT, f'{name}.webp'), quality=88, method=6), shown.append((name, im)))
    for name, path in given.items():
        a = load(path)
        if name == 'wagon':
            ys, xs = np.nonzero(a[..., 3] > 60); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            row = a[ROW - 5:ROW + 5]; more = np.concatenate([row, row[::-1]] * (TALLER // 20 + 1))[:TALLER]
            t = np.concatenate([a[:ROW], more, a[ROW:]])[y0:y1 + TALLER, x0:x1]
            k = LONG / (BODY[1] - BODY[0]); size = lambda b: (round(b.shape[1] * k * BIG), round(b.shape[0] * k * BIG))
            save(shrink(t, *size(t)), 'wagon')
            r = a[RAIL[1]:RAIL[3], RAIL[0]:RAIL[2]].copy(); gap = Image.new('L', (r.shape[1], r.shape[0]), 255); d = ImageDraw.Draw(gap)
            at = lambda b: tuple(v - RAIL[i % 2] for i, v in enumerate(b))
            d.rectangle(at(NECK), fill=0); d.ellipse(at(SOCKET), fill=0)
            r[..., 3] = np.minimum(r[..., 3], np.array(gap)); save(shrink(r, *size(r)), 'wagon-front')
            n = lambda v: round(v * k, 1)
            print(f'wagon {n(x1 - x0)} x {n(y1 - y0 + TALLER)}, its tab {n(BODY[0] - x0)}; the side at {n(PANEL[0] - x0)},{n(PANEL[1] - y0)}, {n(PANEL[2] - PANEL[0])} x {n(PANEL[3] - PANEL[1] + TALLER)}; the rail at {n(RAIL[0] - x0)},{n(RAIL[1] - y0)}, {n(RAIL[2] - RAIL[0])} x {n(RAIL[3] - RAIL[1])}')
            continue
        for item, b in zip(SHEETS[name], cut(a, 3, 4)):
            b = whole(b); k = min(W / b.shape[1], H / b.shape[0]) * BIG
            im = shrink(b, max(1, round(b.shape[1] * k)), max(1, round(b.shape[0] * k)))
            save(im, item); save(hole(im), f'hole-{item}')
    cols = 8; cw, ch = 230, 200; rows = -(-len(shown) // cols); sheet = Image.new('RGB', (cols * cw, rows * ch), '#e8c58c'); d = ImageDraw.Draw(sheet)
    for k, (item, im) in enumerate(shown):
        t = im.copy(); t.thumbnail((210, 165)); x, y = k % cols * cw, k // cols * ch
        sheet.paste(t, (x + (cw - t.width) // 2, y + 6), t); d.text((x + 10, y + 180), item, fill='#2a1d05')
    sheet.save(review)
    print(f'{len(shown)} pictures, {sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024} KB')


if __name__ == '__main__':
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
