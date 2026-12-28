"""Verde · the ruler's artifacts (M3o) [Sean 12/25]: six sheets of six, cut apart, and the topiary they hang on.

Run:  python3 tools/art/process_gear.py <review.png> hands1=<picture> hands2=… hats=… necks=… rings=… boots=… stand=…
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/gear/<artifact>.webp and art/gear/stand.webp

Each sheet is a see-through picture with two rows of three, in the order of SHEETS. A piece belongs to the cell its middle
is in, so a banner that leans over a line still comes out whole. Then look at the review picture: every name has to be under
its own thing. The pedestal for the map goes through process_things.py as `artifact`.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SIZE, STAND = 256, 620  # an artifact's square, and how tall the stand is, for the biggest they're shown on a big screen
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'art/gear')
SHEETS = {
    'hands1': ['hickory-club', 'briar-sword', 'starsteel-blade', 'thornwood-spear', 'oakheart-hammer', 'moonpetal-staff'],
    'hands2': ['barkwood-buckler', 'burr-shield', 'sunflower-shield', 'sprout-wand', 'dandelion-banner', 'firefly-lantern'],
    'hats': ['acorn-cap', 'straw-hat', 'stargazer-hat', 'captains-plume', 'thistle-helm', 'oak-crown'],
    'necks': ['clover-charm', 'berry-beads', 'honey-locket', 'dewdrop-pendant', 'amber-heart', 'dragons-tear'],
    'rings': ['copper-band', 'vine-ring', 'honeycomb-ring', 'ladybug-ring', 'moonstone-ring', 'four-seasons'],
    'boots': ['puddle-boots', 'moss-slippers', 'goat-boots', 'fern-striders', 'windleaf-boots', 'cloudhopper-boots'],
}

def unwhite(a):
    """A sheet that came on white (the hats, 12/27): clear the paper, and the paper that shows through a gap. A shine on metal
    isn't paper: it's never as even as the paper is."""
    white = a[..., :3].min(axis=2) >= 244
    marks, n = ndimage.label(white)
    edge = set(np.unique(np.concatenate([marks[0], marks[-1], marks[:, 0], marks[:, -1]]))) - {0}
    even = ndimage.mean(a[..., :3].min(axis=2), marks, range(1, n + 1)); size = ndimage.sum(white, marks, range(1, n + 1))
    paper = np.isin(marks, [k + 1 for k in range(n) if k + 1 in edge or (size[k] >= 40 and even[k] >= 252.5)])
    a[..., 3] = np.where(paper, 0, 255)
    # the ring of half-white pixels the paper left round each outline
    rim = ndimage.binary_dilation(paper, iterations=2) & ~paper
    a[..., 3] = np.where(rim, np.clip((255 - a[..., :3].min(axis=2)) * 2.2, 0, 255), a[..., 3])
    return a

def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    if a[..., 3].min() == 255 and a[4, 4, :3].min() > 250: a = unwhite(a)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 40, 0, a[..., 3])
    return a

def shrink(a, w, h):
    """Resize with see-through pixels weighing nothing, so no gray creeps into the edges."""
    def f(x): return np.array(Image.fromarray(x.astype('float32'), 'F').resize((w, h), Image.LANCZOS))
    al = np.clip(f(a[..., 3]), 0, 255)
    rgb = np.dstack([f(a[..., c] * a[..., 3] / 255) for c in range(3)]) / np.maximum(al[..., None] / 255, 1e-3)
    al[al < 10] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype('uint8'), 'RGBA')

def cut(a, rows=2, cols=3):
    """The things on a sheet (two rows of three), each with only its own pixels."""
    H, W = a.shape[:2]
    near = ndimage.binary_dilation(a[..., 3] > 0, iterations=max(2, W // 300))  # a glow's loose sparkles stay with their thing
    marks, n = ndimage.label(near)
    size = ndimage.sum(a[..., 3] > 0, marks, range(1, n + 1))
    mid = ndimage.center_of_mass(near, marks, range(1, n + 1))
    cells = [np.zeros((H, W), bool) for _ in range(rows * cols)]
    for k in range(n):
        if size[k] < 12: continue
        y, x = mid[k]
        cells[min(rows - 1, int(y / (H / rows))) * cols + min(cols - 1, int(x / (W / cols)))] |= marks == k + 1
    out = []
    for c in cells:
        assert c.any(), f'a cell of the sheet is empty: is it {rows} rows of {cols}?'
        b = a.copy(); b[..., 3] = np.where(c, a[..., 3], 0)
        ys, xs = np.nonzero(b[..., 3] > 30)
        out.append(b[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return out

def square(b):
    """In the middle of a square, with a little room, all to one size."""
    h, w = b.shape[:2]; k = (SIZE - 12) / max(h, w)
    im = shrink(b, max(1, round(w * k)), max(1, round(h * k))); sq = Image.new('RGBA', (SIZE, SIZE))
    sq.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    return sq

def main(review, given):
    os.makedirs(OUT, exist_ok=True); shown = []
    for name, path in given.items():
        a = load(path)
        if name == 'stand':
            ys, xs = np.nonzero(a[..., 3] > 30); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            im = shrink(b, round(b.shape[1] * STAND / b.shape[0]), STAND); im.save(os.path.join(OUT, 'stand.webp'), quality=86, method=6); shown.append(('stand', im)); continue
        for item, b in zip(SHEETS[name], cut(a)):
            im = square(b); im.save(os.path.join(OUT, f'{item}.webp'), quality=86, method=6); shown.append((item, im))
    cols = 6; W, H = 200, 230; sheet = Image.new('RGB', (cols * W, -(-len(shown) // cols) * H), '#2c4a35'); d = ImageDraw.Draw(sheet)
    for k, (item, im) in enumerate(shown):
        t = im.copy(); t.thumbnail((180, 190)); x, y = k % cols * W, k // cols * H
        sheet.paste(t, (x + (W - t.width) // 2, y + 5), t); d.text((x + 10, y + 205), item, fill='white')
    sheet.save(review)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f'{len(shown)} pictures, {total / 1024:.0f} KB in art/gear')

if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
