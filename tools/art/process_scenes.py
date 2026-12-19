"""Verde · backgrounds: battlefields, town backdrops, the title screen and its sparkles.

Run:  python3 tools/art/process_scenes.py name=<picture> ...
      battle-<land>=...  (16:9 battlefield, e.g. battle-meadow)
      town-<people>=...  (21:9 town backdrop, e.g. town-hive)
      edge-<kind>=...    (see-through horizon strip the town backdrop's size: edge-forest, edge-hills, edge-sea)
      title=...          (16:9 title screen, 1672 x 941 from Sean, 12/19)
      sparkles=... sparkles-json=...  (the 4 x 4 sheet of title sparkles and its rectangles)
Out:  art/battle/<land>.webp, art/towns/<people>.webp, art/edges/<kind>.webp, art/title/title.webp,
      art/title/sparkles.png + sparkles.json. Sizes are what the game needs on a scaled-up
      Chromebook screen (about 1.3 times the 1024 x 576 stage), WebP for pictures, PNG for the
      sparkles' crisp see-through pixels.

- A battlefield is sized to 1200 wide; the battle screen lays it under the hex field.
- A town backdrop is scaled to the town scene's width (1024, at 1.5x) and cut to its height
  (418, at 1.5x) from the top, so the plots stay where scenes.ts (PAINTED_PLOTS) puts the
  buildings; only flowers at the bottom edge are lost.
- The title screen is the whole stage (16:9), at 1.5x.
- The sparkle sheet is drawn on a grid of about 4 picture pixels to one art pixel, so it's
  sampled down 4 times at the middle of each block: the art's own pixels, crisp at 1x or 2x.
"""
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art')
SEA_LIFT = 18  # picture pixels at 1.5x (12 scene pixels): the sea strip's bottom edge then clears the fence posts
args = dict(a.split('=', 1) for a in sys.argv[1:])

def save(im, *path, q=84):
    out = os.path.join(ROOT, *path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'WEBP', quality=q, method=6)
    print(path[-1], im.size, os.path.getsize(out) // 1024, 'KB')

for name, src in args.items():
    if name.startswith('battle-'):
        im = Image.open(src).convert('RGB')
        save(im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS), 'battle', name[7:] + '.webp', q=82)
    elif name.startswith('town-'):
        im = Image.open(src).convert('RGB')
        W, H = 1536, 627  # 1024 x 418 at 1.5x
        im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
        assert im.height >= H, f'{name}: too short for the town scene'
        save(im.crop((0, 0, W, H)), 'towns', name[5:] + '.webp', q=82)
    elif name.startswith('edge-'):
        # What lies beyond the town (forest, hills, sea): see-through strips the size of the town
        # painting, laid over its horizon when a town stands by the woods, the hills or the sea [Sean 12/19].
        a = np.array(Image.open(src).convert('RGBA'))
        a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # the faint haze across the picture goes
        im = Image.fromarray(a)
        W, H = 1536, 627
        im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
        # The sea's band reached down over the back plots' fence posts; it's lifted to end just above them.
        lift = SEA_LIFT if name == 'edge-sea' else 0
        save(im.crop((0, lift, W, H + lift)), 'edges', name[5:] + '.webp', q=82)
    elif name == 'title':
        im = Image.open(src).convert('RGB')
        save(im.resize((1536, 864), Image.LANCZOS), 'title', 'title.webp', q=85)
    elif name == 'sparkles':
        a = np.array(Image.open(src).convert('RGBA'))
        a[..., 3] = np.where(a[..., 3] < 40, 0, 255)  # the faint haze around the sheet goes; the art is solid
        B = 4
        small = a[B // 2::B, B // 2::B]
        out = os.path.join(ROOT, 'title', 'sparkles.png')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        Image.fromarray(small).save(out, optimize=True)
        rects = json.load(open(args['sparkles-json']))['frames']
        # Each sprite's own box inside its cell, in the small sheet's pixels.
        boxes = {}
        for k, r in rects.items():
            x0, y0, x1, y1 = r['x'] // B, r['y'] // B, (r['x'] + r['w']) // B, (r['y'] + r['h']) // B
            cell = small[y0:y1, x0:x1, 3]
            ys, xs = np.nonzero(cell)
            boxes[k] = [x0 + int(xs.min()), y0 + int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]
        json.dump(boxes, open(os.path.join(ROOT, 'title', 'sparkles.json'), 'w'), indent=1)
        print('sparkles.png', small.shape[1::-1], os.path.getsize(out) // 1024, 'KB', boxes)
