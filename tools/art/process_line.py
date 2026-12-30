"""Verde · the number line's art (M4d) [Sean 12/30]: four sheets, cut apart for trailview.ts and pinview.ts.

Run:  python3 tools/art/process_line.py <review.png> paths=<picture> pieces=<picture> effects=<picture> bullseye=<picture>
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/line/*.webp and art/line/line.json

  paths     four strips, top to bottom: rod (a plain card), dirt (Rusty's trail), stone (a building site), shelf (a potion).
            Each one is made as long as its line, both end caps kept: its middle runs twice, the second time turned round, so
            nothing is stretched. `at`: how far down the strip the line itself runs.
  pieces    four rows of three across: pegs, the posts for the ends, then flag, seed, cottage and coin. The flag is cut into its
            pole and its cloth, and the cloth is dyed twice, because two numbers need two flags that look different.
  effects   the puff when a flag is planted, and the ring of leaves for a close guess: a strip of four frames each.
  bullseye  a strip of eight frames: the sunflower that opens on the exact spot. Frame 5 stays.

Then look at the review picture: every name has to be under its own thing.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from process_gear import cut, shrink

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'art/line')
STRIPS = {'rod': (0.5, 608), 'dirt': (0.42, 906), 'stone': (0.42, 906), 'shelf': (0.42, 906)}  # how big it's shown, against the sheet, and how long
ON = {'rod': 0.5, 'dirt': 0.30, 'stone': 0.24, 'shelf': 0.22}  # where the line runs, from the strip's top
PIECES = ['peg-rod', 'peg-dirt', 'peg-stone', 'peg-shelf', 'post-rod', 'post-dirt', 'post-stone', 'post-shelf', 'flag', 'seed', 'cottage', 'coin']
TALL = {'peg': 34, 'post': 78, 'flag': 160, 'seed': 34, 'cottage': 62, 'coin': 40}  # how tall it's shown at the most, in the scene's units
DYES = {'cloth-0': (255, 214, 158), 'cloth-1': (186, 221, 255)}  # the same two colors the flags always had
BIG = 2  # stored twice as big as it's shown

def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 40, 0, a[..., 3])
    return a

def box(a):
    ys, xs = np.nonzero(a[..., 3] > 60)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def save(im, name):
    im.save(os.path.join(OUT, f'{name}.webp'), quality=88, method=6)

def strips(a, meta, shown):
    rows = np.nonzero((a[..., 3] > 60).sum(axis=1) > 8)[0]
    cuts = np.split(rows, np.nonzero(np.diff(rows) > 6)[0] + 1)
    cuts = [c for c in cuts if len(c) > 40]
    assert len(cuts) == 4, f'{len(cuts)} strips on the sheet, and it should have 4'
    for (name, (size, long)), c in zip(STRIPS.items(), cuts):
        s = box(a[c.min():c.max() + 1]); h, w = s.shape[:2]; want = round(long / size); cap = 70
        if want > w:  # the middle again, turned round, so its stones and tufts don't line up into a pattern
            mid = s[:, cap:w - cap]; need = want - 2 * cap; row = [mid, mid[:, ::-1], mid]
            s = np.concatenate([s[:, :cap], np.concatenate(row, axis=1)[:, :need], s[:, w - cap:]], axis=1)
        tall = round(h * size)
        im = shrink(s, long * BIG, tall * BIG)
        save(im, name); meta[name] = {'w': long, 'h': tall, 'at': round(tall * ON[name], 1)}; shown.append((name, im))

def pieces(a, meta, shown):
    for name, b in zip(PIECES, cut(a, 3, 4)):
        b = box(b)
        if name == 'flag':
            flag(b, meta, shown); continue
        tall = TALL[name.split('-')[0]]; k = tall / b.shape[0]; w = round(b.shape[1] * k, 1)
        im = shrink(b, round(w * BIG), tall * BIG); save(im, name); meta[name] = {'w': w, 'h': tall}; shown.append((name, im))
        # where it stands: the middle of its foot, not of a leaf that sticks out
        foot = np.nonzero(b[int(b.shape[0] * 0.8):, :, 3].max(axis=0) > 60)[0]
        meta[name]['x'] = round((foot.min() + foot.max()) / 2 * k, 1)

def flag(b, meta, shown):
    k = TALL['flag'] / b.shape[0]; solid = b[..., 3] > 60
    high = solid[: int(b.shape[0] * 0.6)]; mast = np.nonzero(solid[int(b.shape[0] * 0.62):int(b.shape[0] * 0.75)].any(axis=0))[0]  # the pole alone, below the cloth
    left, right = mast.min(), mast.max() + 1
    ys = np.nonzero(high[:, right + 12:].any(axis=1))[0]; top, low = ys.min(), ys.max() + 1
    pole = b.copy(); pole[top - 2:low + 4, right:, 3] = 0
    cloth = box(b[top:low, right - 1:].copy())
    ph = shrink(pole, round(b.shape[1] * k * BIG), TALL['flag'] * BIG); save(ph, 'pole')
    meta['pole'] = {'w': round(b.shape[1] * k, 1), 'h': TALL['flag'], 'x': round((left + right) / 2 * k, 1), 'top': round(top * k, 1)}; shown.append(('pole', ph))
    light = cloth[..., :3].mean(axis=2, keepdims=True) / cloth[..., :3][cloth[..., 3] > 200].mean()
    for name, rgb in DYES.items():
        c = cloth.copy(); c[..., :3] = np.clip(np.array(rgb) * np.clip(light, 0.25, 1.12), 0, 255)
        im = shrink(c, round(cloth.shape[1] * k * BIG * 1.3), round(cloth.shape[0] * k * BIG * 1.3)); save(im, name)
        meta[name] = {'w': round(cloth.shape[1] * k, 1), 'h': round(cloth.shape[0] * k, 1)}; shown.append((name, im))

def frames(a, name, cells, side, meta, shown):
    """A film strip: each frame keeps its place in its own cell, so nothing jumps."""
    H, W = a.shape[:2]; ch, cw = H // 2, W // 4
    ims = [shrink(a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], side, side) for r, c in cells]
    strip = Image.new('RGBA', (side * len(ims), side))
    for i, im in enumerate(ims): strip.paste(im, (i * side, 0))
    strip.save(os.path.join(OUT, f'{name}.webp'), quality=84, method=6)
    meta[name] = {'n': len(ims)}; shown.append((name, strip))

def main(review, given):
    os.makedirs(OUT, exist_ok=True)
    at = os.path.join(OUT, 'line.json'); meta = json.load(open(at)) if os.path.exists(at) else {}; shown = []
    for name, path in given.items():
        a = load(path)
        if name == 'paths': strips(a, meta, shown)
        elif name == 'pieces': pieces(a, meta, shown)
        elif name == 'effects':
            frames(a, 'puff', [(0, c) for c in range(4)], 176, meta, shown); frames(a, 'leaves', [(1, c) for c in range(4)], 200, meta, shown)
        elif name == 'bullseye': frames(a, 'bullseye', [(r, c) for r in range(2) for c in range(4)], 220, meta, shown)
        else: raise SystemExit(f'no sheet called {name}')
    json.dump(meta, open(at, 'w'), indent=1, sort_keys=True)
    y, page = 10, Image.new('RGB', (1840, 4000), (150, 178, 96)); d = ImageDraw.Draw(page); x, row = 10, 0
    for name, im in shown:
        if x + im.width > 1830: x, y, row = 10, y + row + 26, 0
        page.paste(im, (x, y), im); d.text((x, y + im.height + 2), name, fill=(0, 0, 0)); x += im.width + 20; row = max(row, im.height)
    page.crop((0, 0, 1840, y + row + 30)).save(review)
    print(f'{len(shown)} pictures, {sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e3:.0f} KB in art/line')

if __name__ == '__main__':
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
