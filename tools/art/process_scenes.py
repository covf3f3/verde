"""Verde · backgrounds: battlefields, town backdrops, the title screen and its sparkles.

Run:  python3 tools/art/process_scenes.py name=<picture> ...
      battle-<land>=...  (16:9 battlefield, e.g. battle-meadow)
      town-<people>=...  (21:9 town backdrop with an open lawn; one with fenced plots goes through open_lawn.py instead)
      edge-<kind>=...    (see-through horizon strip the town backdrop's size: edge-forest, edge-hills, edge-sea)
      edge-<people>-<kind>=...  (the same, made for one people's painting: it passes behind the bushes and trunks near_mask.py found)
      title=...          (16:9 title screen, 1672 x 941 from Sean, 12/19)
      sparkles=... sparkles-json=...  (the 4 x 4 sheet of title sparkles and its rectangles)
Out:  art/battle/<land>.webp, art/towns/<people>.webp, art/edges/<kind>.webp, art/title/title.webp,
      art/title/sparkles.png + sparkles.json. Sizes are what the game needs on a scaled-up
      Chromebook screen (about 1.3 times the 1024 x 576 stage), WebP for pictures, PNG for the
      sparkles' crisp see-through pixels.

- A battlefield is cut to the battle screen's field (797 x 440, at 1.5x) so that its ground starts
  just under the top of the first row of hexes (GROUND: where the ground starts on each painting, as
  a share of its height, measured by eye on the pictures; the pond's and the quarry's start much
  lower than the forest's). Whatever that needs is taken off the top, and off the sides evenly,
  keeping the bottom edge; the picture may be stretched taller by up to a tenth, to keep more of its sides.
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
# Where the ground starts on each battlefield painting (0 the top, 1 the bottom).
GROUND = {'meadow': 0.21, 'forest': 0.21, 'hills': 0.21, 'beach': 0.255, 'mountain': 0.265, 'quarry': 0.352, 'pond': 0.358, 'ring': 0.31, 'camp': 0.27}
FIELD_W, FIELD_H, GROUND_Y = 797, 440, 56  # fightview.ts: the field, and how far down it the ground should start
SEA_LIFT = 18  # picture pixels at 1.5x (12 scene pixels): the sea strip's bottom edge then clears the fence posts
args = dict(a.split('=', 1) for a in sys.argv[1:])

def save(im, *path, q=84):
    out = os.path.join(ROOT, *path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'WEBP', quality=q, method=6)
    print(path[-1], im.size, os.path.getsize(out) // 1024, 'KB')

def boulders(gray):
    """Each big gray shape, filled in, with a pixel around it for its dark outline."""
    import cv2
    out = np.zeros(gray.shape, np.uint8)
    for c in cv2.findContours(cv2.morphologyEx(gray.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        if cv2.contourArea(c) > 250: cv2.drawContours(out, [c], -1, 1, -1)
    return cv2.dilate(out, np.ones((3, 3), np.uint8)) > 0

for name, src in args.items():
    if name.startswith('battle-'):
        im = Image.open(src).convert('RGB')
        tall = (FIELD_H - GROUND_Y) / (1 - GROUND[name[7:]])  # the whole picture's height on the field
        wide = tall * im.width / im.height
        wide /= max(1, min(1.1, wide / (FIELD_W * 1.1)))
        x0, y0 = (1 - FIELD_W / wide) / 2 * im.width, (1 - FIELD_H / tall) * im.height
        assert x0 >= 0 and y0 >= 0, f'{name}: too small to fill the field'
        save(im.resize((round(FIELD_W * 1.5), round(FIELD_H * 1.5)), Image.LANCZOS, box=(x0, y0, im.width - x0, im.height)), 'battle', name[7:] + '.webp', q=80)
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
        near = os.path.join(os.path.dirname(__file__), f'near-{name[5:].split("-")[0]}.png')
        if name.count('-') == 2 and os.path.exists(near):
            # A strip made for one people's painting passes behind what stands near in it (near_mask.py), except boulders: they sit in front of the bushes.
            m = np.array(Image.open(near).convert('L')) > 0
            c = a[..., :3].astype(int); gray = (a[..., 3] > 128) & (c.max(axis=2) - c.min(axis=2) < 42)
            if name.endswith('hills'): m &= ~boulders(gray)
            a[..., 3] = np.where(m, 0, a[..., 3]); im = Image.fromarray(a)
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
