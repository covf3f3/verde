#!/usr/bin/env python3
"""
Verde · Cornelius's potion room (M4e) [Sean's five pictures, 12/30: "visual assets for the modifiers and ingredients"].

Two rooms from one spot, 1344 by 756, cropped to the stage under the top bar (1024 by 516), and three see-through sheets: twelve ingredients, the
four modifier crystals plain and lit, and one cauldron with four brews. Every brew is cut from the same box, so they lie exactly on each other.
It writes where things are, in stage pixels, and where each ingredient's label is, as parts of its own picture, for brewview.ts.

  python3 tools/art/process_potion.py <review.png> room=… glow=… jars=… crystals=… cauldron=…
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

OUT = Path(__file__).resolve().parents[2] / 'art' / 'potion'
K, TOP = 1024 / 1344, 79
JARS = ['moonwater', 'starlight', 'dew', 'honey', 'juice', 'firefly', 'rain', 'petals', 'powder', 'sand', 'vials', 'cup']
at = lambda x, y: [round(x * K), round((y - TOP) * K)]
SPOTS = {
    'paper': at(112, 236) + [round(510 * K), round(260 * K)],            # the writing on the parchment
    'hollows': [at(x, 592) for x in (146, 293, 440, 586)],               # the middle of each hollow in the rack
    'stands': [at(818, 340), at(996, 347), at(1174, 340)],               # the top of each stand: an ingredient, the modifier, an ingredient
    'cauldron': at(996, 672),                                            # the middle of the hearth, where its feet stand
}


def sheet(path):
    a = np.array(Image.open(path).convert('RGBA'))
    assert (a[..., 3] == 0).mean() > 0.3, f'{path} is not see-through'
    return a


def body(cell):
    """The thing itself, without the glow round it: what's solid, and what it holds."""
    solid = cell[..., 3] > 235
    lab, n = ndimage.label(ndimage.binary_opening(solid, iterations=1))
    big = ndimage.sum(solid, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(big) if s > 0.02 * max(big)])
    return ndimage.binary_fill_holes(ndimage.binary_dilation(keep, iterations=1) & (cell[..., 3] > 120)) & (cell[..., 3] > 40)  # but the cup's handle stays open


def box(mask):
    ys, xs = np.where(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    review, args = sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:])
    OUT.mkdir(parents=True, exist_ok=True)
    meta = json.loads((OUT / 'potion.json').read_text()) if (OUT / 'potion.json').exists() else {}
    meta.update(SPOTS)
    for name, key in (('potion-1', 'room'), ('potion-2', 'glow')):
        if key in args:
            im = Image.open(args[key]).convert('RGB')
            assert im.size == (1344, 756), im.size
            im.crop((0, TOP, 1344, 756)).save(OUT / f'{name}.webp', quality=88, method=6)
    if 'jars' in args:
        a, labels = sheet(args['jars']), {}
        h, w = a.shape[0] // 3, a.shape[1] // 4
        for i, name in enumerate(JARS):
            r, c = divmod(i, 4)
            cell = a[r * h:(r + 1) * h, c * w:(c + 1) * w].copy()
            on = body(cell)
            cell[..., 3] = np.where(on, 255, 0)
            soft = ndimage.binary_dilation(on, iterations=1) & ~on      # one soft pixel of edge
            cell[..., 3][soft] = 90
            x0, y0, x1, y1 = box(on)
            cell = cell[y0:y1, x0:x1]
            rgb = cell[..., :3].astype(int)
            cream = (rgb[..., 0] > 215) & (rgb[..., 1] > 195) & (rgb[..., 2] > 150) & (rgb[..., 0] - rgb[..., 2] > 12) & (rgb[..., 0] - rgb[..., 2] < 90)
            cream[: int(0.3 * cream.shape[0])] = False                   # not the cork, and not the honey's cloth
            lab, n = ndimage.label(ndimage.binary_opening(cream, iterations=2))
            sizes = ndimage.sum(cream, lab, range(1, n + 1))
            lx0, ly0, lx1, ly1 = box(lab == int(np.argmax(sizes)) + 1)
            H, W = cream.shape
            labels[name] = [round((lx0 + lx1) / 2 / W, 3), round((ly0 + ly1) / 2 / H, 3), round((lx1 - lx0) / W, 3), round((ly1 - ly0) / H, 3), round(W / H, 3)]
            Image.fromarray(cell).save(OUT / f'jar-{name}.webp', quality=90, method=6)
        meta['labels'] = labels
    if 'crystals' in args:
        a = sheet(args['crystals'])
        h, w, disks = a.shape[0] // 2, a.shape[1] // 4, []
        for c in range(4):
            top, low = a[:h, c * w:(c + 1) * w].copy(), a[h:, c * w:(c + 1) * w].copy()
            on = body(top)
            top[..., 3] = np.where(on, 255, 0)
            x0, y0, x1, y1 = box(on)
            cx, cy, half = (x0 + x1) // 2, (y0 + y1) // 2, 150
            disk = lambda m: np.pad(m, ((half, half), (half, half), (0, 0)))[cy:cy + 2 * half, cx:cx + 2 * half]  # one square round the same middle, plain or lit
            rgb = disk(top).astype(int)
            cream = (rgb[..., 3] > 200) & (rgb[..., 0] > 225) & (rgb[..., 1] > 215) & (rgb[..., 2] > 185) & (rgb[..., 0] - rgb[..., 2] < 50)
            lab, n = ndimage.label(ndimage.binary_opening(cream, iterations=3))
            dx0, dy0, dx1, dy1 = box(lab == int(np.argmax(ndimage.sum(cream, lab, range(1, n + 1)))) + 1)
            disks.append([round((dx0 + dx1) / 4 / half, 3), round((dy0 + dy1) / 4 / half, 3), round((dx1 - dx0) / 2 / half, 3)])
            Image.fromarray(disk(top)).resize((180, 180), Image.LANCZOS).save(OUT / f'mod-{c}.webp', quality=90, method=6)
            y, x = np.mgrid[0:h, 0:w]                                     # the glow fades out before the cut
            far = np.hypot(x - cx, y - cy)
            low[..., 3] = (low[..., 3] * np.clip((172 - far) / 34, 0, 1)).astype(np.uint8)
            Image.fromarray(disk(low)).resize((180, 180), Image.LANCZOS).save(OUT / f'mod-{c}-lit.webp', quality=88, method=6)
        meta['disks'] = disks                                            # where each crystal's blank disk is, for its sign
    if 'cauldron' in args:
        a = sheet(args['cauldron'])
        for i in range(4):
            r, c = divmod(i, 2)
            cell = a[r * 512:(r + 1) * 512, c * 512:(c + 1) * 512].copy()
            cell[..., 3] = np.where(cell[..., 3] < 24, 0, cell[..., 3])
            Image.fromarray(cell[0:472, 40:472]).resize((432, 472), Image.LANCZOS).save(OUT / f'cauldron-{i + 1}.webp', quality=88, method=6)
    (OUT / 'potion.json').write_text(json.dumps(meta) + '\n')
    files = sorted(p for p in OUT.glob('*.webp') if not p.stem.startswith('potion'))
    look = Image.new('RGB', (1200, 180 * ((len(files) + 7) // 8)), (70, 60, 90))
    d = ImageDraw.Draw(look)
    for i, p in enumerate(files):
        im = Image.open(p).convert('RGBA')
        im.thumbnail((140, 150))
        look.paste(im, (150 * (i % 8), 180 * (i // 8)), im)
        d.text((150 * (i % 8) + 4, 180 * (i // 8) + 156), p.stem, fill='white')
    look.save(review)
    print(json.dumps(meta))


main()
