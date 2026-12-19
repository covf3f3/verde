"""Verde · battle units: cut each frame out, size a unit's frames together, and mark its feet.

Run:  python3 tools/art/process_units.py <out-dir> <review.png> unit-frame=<picture> ...
      e.g. drone-stand=a.png drone-step=b.png ... (frames: stand, step, strike, hit, flee)
In:   Sean's Nano Banana pictures (12/19), one pose each, the unit facing right (flee turned
      away, facing left), on whatever background Gemini gave (a mottled gray so far).
Out:  art/units/<unit>-<frame>.webp and units.json: each frame's size and the point that stands
      on the hex (its feet: the bottom of the picture, and the middle of the body across).

How:
1. Cut the background out with rembg's isnet-anime model (made for drawn characters; it keeps
   a gray wolf on a gray background, and the drone's see-through wings).
2. Trim each frame to what's left.
3. Size a unit's frames with ONE scale, set by its stand frame fitting a FIT box, so a strike
   that lunges is wider and a flee that shrinks away is smaller, as drawn. Frames are kept at
   twice the size they're shown at, so they stay sharp on a scaled-up Chromebook screen.
4. The anchor: the bottom of the frame (feet or boots), and across, the middle of the body's
   lower half (weighted by how solid each pixel is), so a spear or a tail sticking out doesn't
   shift the unit off its hex between frames.

The source pictures are Sean's masters and stay out of the repo (art/README.md).
"""
import json, os, sys
import numpy as np
from PIL import Image
from rembg import remove, new_session

OUT, REVIEW = sys.argv[1], sys.argv[2]
FIT = (84, 76)  # the stand frame fits this many screen pixels (w, h); stored at 2x
SCALE2X = 2
FRAMES = ['stand', 'step', 'strike', 'hit', 'flee']

pairs = dict(a.split('=', 1) for a in sys.argv[3:])
units = sorted({k.split('-')[0] for k in pairs})
session = new_session('isnet-anime')
os.makedirs(OUT, exist_ok=True)
meta_path = os.path.join(OUT, 'units.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}

def cut(path):
    im = remove(Image.open(path).convert('RGB'), session=session)
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # drop the faint haze rembg leaves
    im = Image.fromarray(a)
    return im.crop(im.getbbox())

review = []
for u in units:
    frames = {f: cut(pairs[f'{u}-{f}']) for f in FRAMES if f'{u}-{f}' in pairs}
    assert 'stand' in frames, f'{u}: the stand frame sets the size'
    sw, sh = frames['stand'].size
    k = min(FIT[0] / sw, FIT[1] / sh) * SCALE2X
    meta[u] = {}
    for f, im in frames.items():
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        a = np.array(im)[..., 3].astype(float)
        low = a[h // 2:]  # the lower half: legs and body, not the spear or the ears
        cols = low.sum(axis=0)
        ax = float((cols * np.arange(w)).sum() / max(cols.sum(), 1))
        im.save(os.path.join(OUT, f'{u}-{f}.webp'), 'WEBP', quality=86, method=6)
        meta[u][f] = {'w': w, 'h': h, 'ax': round(ax, 1), 'ay': h, 'scale': SCALE2X}
        review.append((f'{u}-{f}', im))
json.dump(meta, open(meta_path, 'w'), indent=1)

# The review sheet: each frame on grass, its anchor marked, a unit to a row.
cell = (220, 200)
rows = [[r for r in review if r[0].startswith(u + '-')] for u in units]
sheet = Image.new('RGB', (cell[0] * 5, cell[1] * len(rows)), (60, 130, 70))
for y, row in enumerate(rows):
    for x, (name, im) in enumerate(row):
        u, f = name.split('-', 1)
        m = meta[u][f]
        ox, oy = x * cell[0] + cell[0] // 2 - round(m['ax']), y * cell[1] + cell[1] - 20 - m['ay']
        sheet.paste(im, (ox, oy), im)
        cx, cy = x * cell[0] + cell[0] // 2, y * cell[1] + cell[1] - 20
        sheet.paste((255, 220, 80), (cx - 6, cy - 1, cx + 6, cy + 1))
sheet.save(REVIEW)
print(json.dumps({u: {f: (v['w'], v['h']) for f, v in meta[u].items()} for u in units}))
