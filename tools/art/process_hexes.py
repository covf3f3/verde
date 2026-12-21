"""Verde · map tiles: Sean's painted hexes for the world map.

Run:  python3 tools/art/process_hexes.py <review.png> hex-<land>-<look>=<picture> ...
      <land>: water, beach, meadow, forest, hills or mountain; <look>: 1, 2 or 3 (the prompt sheet's names).
      Give all 18 in one run (or only those that changed: the others stay as they are).
Out:  art/hexes/<terrain>-<look>.webp (the game's terrain names: beach is sand, meadow is grass) and
      hexes.json: each land's ground color, the picture's size, and the hex's radius on it.

- Each picture is 1024 x 1024 with 4 x 4 pixel blocks: it's read back at one pixel a block (the middle
  of each, away from the JPEG's smudges), 256 x 256.
- Each picture is painted on one flat ground color. The game paints that color on the hex itself, so
  neighbors of the same land meet with no seam, and this keeps only what stands on it (trees, peaks,
  ripples), see-through everywhere else. So trees and peaks can reach a little past their own hex.
- RADIUS: how much of the picture one hex covers (from its middle to a corner, in 256ths). Measured
  on a mock-up of the real map: 128 leaves bare rings round every clump of trees; 104 closes them up.
"""
import json, os, re, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'hexes')
LANDS = {'water': 'water', 'beach': 'sand', 'meadow': 'grass', 'forest': 'forest', 'hills': 'hills', 'mountain': 'mountain'}
N, RADIUS = 256, 104
CLEAR, SOLID = 5, 16  # how far from the ground color a pixel is before it starts to show, and shows fully


def native(path):
    im = Image.open(path).convert('RGB')
    assert im.size == (1024, 1024), f'{path}: expected 1024 x 1024, got {im.size}'
    a = np.array(im).astype(float)
    return a.reshape(N, 4, N, 4, 3)[:, 1:3, :, 1:3].mean(axis=(1, 3))


def rim(a):
    return np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])


review, args = sys.argv[1], sys.argv[2:]
os.makedirs(ROOT, exist_ok=True)
meta_path = os.path.join(ROOT, 'hexes.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {'size': N, 'radius': RADIUS, 'ground': {}}
meta.update(size=N, radius=RADIUS)
done = []
for arg in args:
    name, src = arg.split('=', 1)
    m = re.fullmatch(r'hex-([a-z]+)-([123])', name)
    assert m and m.group(1) in LANDS, f'{name}: expected hex-<land>-<1..3>'
    land, look = LANDS[m.group(1)], int(m.group(2))
    a = native(src)
    edge = rim(a)
    ground = np.median(edge, axis=0)
    assert np.abs(edge - ground).max(axis=1).mean() < 6, f'{name}: its edges are not one flat color, so its ground cannot be told from what stands on it'
    if look == 1 or land not in meta['ground']:
        meta['ground'][land] = '#%02x%02x%02x' % tuple(int(round(v)) for v in ground)
    alpha = np.clip((np.abs(a - ground).max(axis=2) - CLEAR) / (SOLID - CLEAR), 0, 1)
    out = np.dstack([a, alpha * 255]).round().astype('uint8')
    out[out[..., 3] == 0] = 0
    path = os.path.join(ROOT, f'{land}-{look}.webp')
    Image.fromarray(out, 'RGBA').save(path, 'WEBP', quality=88, alpha_quality=100, method=6)
    done.append((land, look))
    print(name, '->', os.path.basename(path), os.path.getsize(path) // 1024, 'KB', 'ground', meta['ground'][land])
json.dump(meta, open(meta_path, 'w'), indent=1)

# The review sheet: every look on its own ground color, as the game will put them together.
order = ['water', 'sand', 'grass', 'forest', 'hills', 'mountain']
sheet = Image.new('RGB', (3 * 260, 6 * 260), 'white')
for r, land in enumerate(order):
    for c in range(3):
        path = os.path.join(ROOT, f'{land}-{c + 1}.webp')
        if not os.path.exists(path): continue
        tile = Image.new('RGBA', (N, N), meta['ground'][land])
        tile.alpha_composite(Image.open(path).convert('RGBA'))
        sheet.paste(tile.convert('RGB'), (c * 260, r * 260))
sheet.save(review)
