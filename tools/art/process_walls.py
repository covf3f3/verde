"""Verde · a town's wall, its gate and its shooter towers: Sean's paintings (12/23) for the town screen and the battlefield.

Run:  python3 tools/art/process_walls.py <people>-<piece>=<picture> ...   (block, tower, section, gate, post)
      python3 tools/art/process_walls.py pillars   (the gate's post without its flag, for the rest of the battlefield's wall; run it again after a new post)
Out:  art/walls/<people>-<piece>.webp and walls.json: each picture's size, where it stands, and how much bigger than shown.

- The pictures come with see-through backgrounds. A faint haze (alpha under 24) and stray specks are cleared.
- `HIGH` is how tall each piece is shown, in pixels: the town's pieces on the town scene, the battlefield's on the field.
  Everything is stored at twice that, because the tower is shown in both places at different sizes.
- The Bramble's gate came with a stretch of hedge on each side. Only the gate and its two trees are kept: the town
  screen lays its own hedge up to them.
- A piece stands on the middle of its bottom edge, except where `FEET_X` says its middle is somewhere else.
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'walls')
HIGH = {'block': 78, 'tower': 118, 'section': 40, 'gate': 58, 'post': 84}
SCALE = 2
CROP = {'bramble-gate': (512, 0, 1538, 512)}
FEET_X = {}
# Where each post's flag and its pole are, as shares of the picture: left, top, right, bottom.
FLAG = {'hive': [(0.655, 0, 1, 0.22)], 'bramble': [(0, 0, 1, 0.128), (0.45, 0.125, 0.54, 0.15)]}


def clean(path):
    a = np.array(Image.open(path).convert('RGBA'))
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    lab, n = ndimage.label(a[..., 3] > 0)
    for k, s in enumerate(ndimage.sum(a[..., 3] > 0, lab, range(1, n + 1)), 1):
        if s < 60: a[lab == k, 3] = 0
    return Image.fromarray(a)


os.makedirs(ROOT, exist_ok=True)
path = os.path.join(ROOT, 'walls.json')
meta = json.load(open(path)) if os.path.exists(path) else {}
for arg in sys.argv[1:]:
    if arg == 'pillars':
        for people, boxes in FLAG.items():
            a = np.array(Image.open(os.path.join(ROOT, f'{people}-post.webp')).convert('RGBA')); h, w = a.shape[:2]
            for x0, y0, x1, y1 in boxes: a[round(y0 * h):round(y1 * h), round(x0 * w):round(x1 * w), 3] = 0
            Image.fromarray(a).save(os.path.join(ROOT, f'{people}-pillar.webp'), quality=90, method=6)
            meta[f'{people}-pillar'] = dict(meta[f'{people}-post'])
            print(f'{people}-pillar', (w, h))
        continue
    name, src = arg.split('=', 1)
    m = re.fullmatch(r'(hive|bramble)-(block|tower|section|gate|post)', name)
    assert m, f'{name}: expected <people>-<block|tower|section|gate|post>'
    im = clean(src)
    if name in CROP: im = im.crop(CROP[name])
    im = im.crop(im.getbbox())
    h = HIGH[m[2]] * SCALE
    w = round(im.width * h / im.height)
    out = im.resize((w, h), Image.LANCZOS)
    out.save(os.path.join(ROOT, f'{name}.webp'), quality=86, method=6)
    meta[name] = {'w': w, 'h': h, 'ax': round(FEET_X.get(name, 0.5) * w), 'ay': h, 'scale': SCALE}
    print(name, im.size, '->', (w, h), os.path.getsize(os.path.join(ROOT, f'{name}.webp')) // 1024, 'KB')
json.dump(meta, open(path, 'w'), indent=1, sort_keys=True)
