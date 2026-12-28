"""Verde · the plants on Look What I Can Do (M3v) [Sean 12/28: "Art for the Look What I Can Do tab especially for the skill ladders and their plants"].

Run:  python3 tools/art/process_plants.py <review.png> plants0=<picture> plants1=… plants2=… plants3=… plants4=…
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/plants/seed, sprout, young, packet, star, stone, and <skill>-3 (half grown), -4 (in bud), -5 (in bloom), all .webp

plants0 has two rows of three. The rest have a column for each skill and a row for each age. Every plant is cut at one size
and stands on the same line, with its soil in the middle, so a plant grows in place from one picture to the next.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from process_gear import shrink
from process_icons import load
from process_gear import cut

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'plants')
FIRST = ['seed', 'sprout', 'young', 'packet', 'star', 'stone']
SKILLS = {'plants1': ['pv', 'p10', 'read', 'cmp'], 'plants2': ['round', 'addsub', 'mulw', 'divd'], 'plants3': ['fadd', 'fest', 'share', 'fmul'], 'plants4': ['farea', 'scale', 'fword', 'udiv']}
W, H, SOIL = 240, 256, 160  # the box every plant stands in, and how wide its soil is, in the sheet's pixels
SHOWN = 220                 # how tall the box is stored


def soil(b):
    """Where the soil is: the middle and the width of the bottom rows of brown."""
    r, g, bl, al = (b[..., k] for k in range(4))
    brown = (al > 120) & (r > g * 1.12) & (g > bl * 1.02) & (r < 175); rows = range(int(b.shape[0] * 0.86), b.shape[0])
    xs = np.nonzero(brown[list(rows)].any(axis=0))[0]
    return (xs.min() + xs.max()) / 2, xs.max() - xs.min() + 1


def stand(b, k):
    """The plant in its box: soil in the middle, standing on the bottom."""
    mid, _ = soil(b); h, w = round(b.shape[0] * k), round(b.shape[1] * k)
    im = shrink(b, w, h); out = Image.new('RGBA', (W, H)); x = round(W / 2 - mid * k)
    x = min(max(x, 0), W - w) if w <= W else (W - w) // 2
    out.paste(im, (x, H - h)); return out


def smaller(b, k):
    """The plant k times as big on the same soil: a young plant has to stay shorter than the half-grown one after it."""
    from scipy import ndimage
    r, g, bl, al = (b[..., c] for c in range(4)); green = (al > 60) & (g > r * 1.05)
    marks, n = ndimage.label(green); size = ndimage.sum(green, marks, range(1, n + 1)); green = np.isin(marks, [i + 1 for i in range(n) if size[i] > 60])
    leaf = ndimage.binary_dilation(green, iterations=5) & (al > 0); foot = np.nonzero(green.any(axis=1))[0].max(); mid = int(soil(b)[0])
    top = ndimage.binary_dilation(ndimage.binary_closing(green, iterations=2), iterations=3)
    ground = b.copy(); hole = leaf & (np.arange(b.shape[0])[:, None] <= foot + 6)
    ys = np.nonzero((~hole & (al > 120)).sum(axis=1) > b.shape[1] * 0.25)[0].min()  # the first full row of soil
    ground[:ys, :, 3] = 0
    fill = hole.copy(); fill[:ys] = False
    idx = ndimage.distance_transform_edt(hole | (ground[..., 3] < 60), return_distances=False, return_indices=True)
    ground[fill] = ground[idx[0][fill], idx[1][fill]]  # soil where the stem came out
    plant = b.copy(); plant[..., 3] = np.where(top & (al > 0), al, 0)
    small = shrink(plant, round(b.shape[1] * k), round(b.shape[0] * k)); out = Image.fromarray(ground.round().clip(0, 255).astype('uint8'), 'RGBA')
    out.alpha_composite(small, (max(0, round(mid - mid * k)), round(foot - foot * k)))
    return np.array(out).astype(float)


def main(review, given):
    os.makedirs(OUT, exist_ok=True); shown = []
    for kind, path in given.items():
        a = load(path, 150)
        if kind == 'plants0': names, cells = FIRST, cut(a, 2, 3)
        else: names, cells = [f'{s}-{n}' for n in (3, 4, 5) for s in SKILLS[kind]], cut(a, 3, 4)
        for name, b in zip(names, cells):
            if name == 'young': b = smaller(b, 0.62)
            k = SOIL / (soil(b)[1] if kind == 'plants0' else SOIL)
            if name == 'packet': k *= 1.05
            im = stand(b, k); assert b.shape[0] * k <= H + 1, f'{name} is taller than its box: {b.shape[0] * k:.0f}'
            im = Image.fromarray(np.array(shrink(np.array(im).astype(float), round(W * SHOWN / H), SHOWN)))
            im.save(os.path.join(OUT, name + '.webp'), quality=84, method=6); shown.append((name, im))
    cols = 12; w, h = 150, 180; sheet = Image.new('RGB', (cols * w, -(-len(shown) // cols) * h), '#2a2350'); d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(shown):
        t = im.copy(); t.thumbnail((146, 156)); x, y = i % cols * w, i // cols * h
        sheet.paste(t, (x + (w - t.width) // 2, y + 2), t); d.text((x + 8, y + 163), name, fill='white')
    sheet.save(review); print(len(shown), 'plants,', f'{sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT)) / 1024:.0f} KB')


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
