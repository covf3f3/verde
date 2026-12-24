"""Verde · the Lore Tree: Sean's painted tree at four ages, the bud, and a flower for each spell school (12/24).

Run:  python3 tools/art/process_lore.py tree-1=<picture> ... tree-4=<picture> bud=<picture> bud-open=<picture> \
      sunleaf=<picture> stormbloom=<picture> deeproot=<picture> wildwood=<picture> moonpetal=<picture>
Out:  art/lore/tree-<1..4>.webp (sapling, young, grown, great), bud.webp, bud-open.webp, <school>.webp, and
      lore.json: where the bud stands on each tree, and the shape of each see-through picture.

- The trees are whole night scenes with Cornelius in them. They're never cropped, and nothing is laid on them but the
  bud, which is part of the picture: every tree was painted with a bare twig at its top for the bud to grow on (TIP).
- The buds and flowers come see-through. They keep their soft glow and their sparks, and are cut to their edges. The two
  buds are cut with one box, so one can open into the other without a jump.
"""
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'lore')
TREE, FLOWER, BUD = 600, 264, 200  # stored heights: a tree is shown about 325 high, a flower about 130, a bud about 60
# Where the bud's stem meets each tree's twig, as fractions of the picture. A tall tree's twig nearly reaches the top of
# the picture, so its bud sits lower on the twig: a grown bud still has to fit under the picture's edge.
TIP = {1: (0.506, 0.504), 2: (0.499, 0.285), 3: (0.506, 0.21), 4: (0.507, 0.21)}
SCHOOLS = ['sunleaf', 'stormbloom', 'deeproot', 'wildwood', 'moonpetal']


def box(im):
    a = np.array(im)[..., 3]
    return Image.fromarray(((a > 16) * 255).astype('uint8')).getbbox()


def small(im, b, height):
    im = im.crop(b)
    return im.resize((round(im.width * height / im.height), height), Image.LANCZOS)


given = dict(a.split('=', 1) for a in sys.argv[1:])
os.makedirs(ROOT, exist_ok=True)
meta_path = os.path.join(ROOT, 'lore.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
out = {}
for k in TIP:
    if f'tree-{k}' in given:
        im = Image.open(given[f'tree-{k}']).convert('RGB')
        assert im.width == im.height, f'tree-{k}: the trees are square'
        out[f'tree-{k}'] = im.resize((TREE, TREE), Image.LANCZOS)
        meta[f'tree-{k}'] = {'w': TREE, 'h': TREE, 'tip': TIP[k]}
if 'bud' in given:
    pair = {n: Image.open(given[n]).convert('RGBA') for n in ('bud', 'bud-open')}
    bs = [box(im) for im in pair.values()]
    b = (min(x[0] for x in bs), min(x[1] for x in bs), max(x[2] for x in bs), max(x[3] for x in bs))
    for n, im in pair.items(): out[n] = small(im, b, BUD)
for s in SCHOOLS:
    if s in given:
        im = Image.open(given[s]).convert('RGBA')
        out[s] = small(im, box(im), FLOWER)
for name, im in out.items():
    path = os.path.join(ROOT, name + '.webp')
    im.save(path, 'WEBP', quality=84 if name.startswith('tree') else 88, method=6)
    meta.setdefault(name, {}).update({'w': im.width, 'h': im.height})
    print(name, im.size, os.path.getsize(path) // 1024, 'KB')
json.dump(dict(sorted(meta.items())), open(meta_path, 'w'), indent=1)
