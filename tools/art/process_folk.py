"""Verde · the townsfolk (M2y1) [Sean 12/22: "regular citizens, farmers, laborers, and entertainers… for both town types"].

Run:  python3 tools/art/process_folk.py <review.png> <people>-<who>-<1|2>=<picture> ...
      who: citizen, farmer, laborer, dancer (Hive) or banjo (Bramble); 1 stands, 2 moves.
      Always give both pictures of one, and always the people's citizen-1: it sets where the feet are.
Out:  art/folk/<people>-<who>-<1|2>.webp and folk.json

Sean's pictures are see-through 1024 × 1024 PNGs. Everyone was made by editing the people's citizen on one
canvas, and the Hive's and the Bramble's fill theirs the same way, so one scale serves both peoples and one
pair of feet each people: nobody changes size or slides when the job or the
picture changes. The two pictures of one share a box, so the game can lay one on the other and trade them.
"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw

TALL = 46   # the Hive's standing citizen, antennae and all, in town-scene pixels...
DRAWN = 864 # ...which fills this many of the canvas's 1024 pixels. Any taller, and hats touch the Town Hall's name.
SCALE = 3   # stored this many times bigger, for the bigger screens
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'art/folk')

def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 60, 0, a[..., 3])  # the soft haze Gemini leaves round a figure
    return a

def shrink(a, k):
    """Resize with see-through pixels weighing nothing, so no gray creeps into the edges."""
    size = (round(a.shape[1] * k), round(a.shape[0] * k))
    def f(x): return np.array(Image.fromarray(x.astype('float32'), 'F').resize(size, Image.LANCZOS))
    al = np.clip(f(a[..., 3]), 0, 255)
    rgb = np.dstack([f(a[..., c] * a[..., 3] / 255) for c in range(3)]) / np.maximum(al[..., None] / 255, 1e-3)
    al[al < 10] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype('uint8'), 'RGBA')

def solid(a): return Image.fromarray(np.where(a[..., 3] >= 200, 255, 0).astype('uint8')).getbbox()

def main(review, pairs):
    os.makedirs(OUT, exist_ok=True)
    meta_path = os.path.join(OUT, 'folk.json')
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    given, cells = dict(p.split('=', 1) for p in pairs), []
    for name in given:
        if not re.fullmatch(r'(hive|bramble)-(citizen|farmer|laborer|dancer|banjo)-[12]', name): sys.exit(f'not a townsperson: {name}')
    for people in sorted({n.split('-')[0] for n in given}):
        base = load(given[f'{people}-citizen-1']); box = solid(base)
        k = TALL * SCALE / DRAWN
        low = base[int(box[3] - (box[3] - box[1]) * .12):box[3], :, 3].sum(axis=0)  # the feet: the bottom eighth
        fx, fy = float((low * np.arange(low.size)).sum() / low.sum()), box[3]
        for who in sorted({n.split('-')[1] for n in given if n.startswith(people)}):
            two = [shrink(load(given[f'{people}-{who}-{n}']), k) for n in (1, 2)]
            boxes = [im.getbbox() for im in two]
            b = (min(x[0] for x in boxes), min(x[1] for x in boxes), max(x[2] for x in boxes), max(x[3] for x in boxes))
            meta[f'{people}-{who}'] = {'w': b[2] - b[0], 'h': b[3] - b[1], 'ax': round(fx * k - b[0], 1), 'ay': round(fy * k - b[1], 1), 'scale': SCALE}
            for n, im in zip((1, 2), two):
                f = os.path.join(OUT, f'{people}-{who}-{n}.webp')
                im.crop(b).save(f, 'WEBP', quality=88, method=6)
                cells.append((f'{people}-{who}-{n}', im.crop(b), meta[f'{people}-{who}'], os.path.getsize(f)))
    json.dump(dict(sorted(meta.items())), open(meta_path, 'w'), indent=1)
    sheet = Image.new('RGB', (4 * 230, 220 * ((len(cells) + 3) // 4)), (96, 150, 70)); d = ImageDraw.Draw(sheet)
    for i, (name, im, m, size) in enumerate(cells):
        x, y = (i % 4) * 230 + 115, (i // 4) * 220 + 185
        sheet.paste(im, (round(x - m['ax']), round(y - m['ay'])), im)
        d.line([x - 8, y, x + 8, y], fill='#ffcf4d', width=3); d.text((x, y + 8), f'{name}  {size / 1024:.0f} KB', fill='white', anchor='ma')
    sheet.save(review)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2:])
