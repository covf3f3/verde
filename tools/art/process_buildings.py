"""Verde · town buildings: Sean's painted buildings (and their stages) for the town screen.

Run:  python3 tools/art/process_buildings.py <people>-<building>[-<stage>]=<picture> ...
      e.g. hive-farm-1=a.png hive-farm-2=b.png hive-farm-3=c.png hive-farm-4=d.png hive-hall=e.png hive-cottage=f.png
      Stage 4 is the finished building (the prompt sheet's bld-<people>-<building>-4.png); a building
      with no stages (the hall, hall2 to hall4 for its higher levels, a cottage) has no number.
Out:  art/buildings/<people>-<building>.webp (finished), <people>-<building>-<1..3>.webp (going up:
      foundation, frame, nearly done), and buildings.json: each picture's size and where its feet stand.

- The pictures come with see-through backgrounds. A faint haze (alpha under 24) and stray specks
  (bits of fewer than 50 pixels apart from the building) are cleared.
- A building's stages were made by editing the finished picture "same spot, size and camera angle",
  so they're cut with one box (all their boxes together) and one scale: they stay lined up and the
  game can fade from one to the next.
- Each building is scaled to its width on the town scene (WIDTH, in scene pixels: the scene is
  1024 x 418) and stored at 1.5x, like the town backdrop.
- Its feet are the middle of the finished picture, at the bottom of the box: the front corner of its
  patch of grass, which the game stands on its lot (scenes.ts, PAINTED_LOTS). Scaffolding that sticks out
  to one side (the Wizard's Tower) makes the box wider but doesn't move the feet.
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'buildings')
SCALE = 1.5
# Width at the front of the lawn, in scene pixels; scenes.ts draws a building farther back smaller (Lot.k).
# Four buildings fit across the front and the hall is the biggest; the dwelling is a tower, so it's narrower.
WIDTH = {'hall': 190, 'hall2': 204, 'hall3': 212, 'hall4': 226, 'stage': 150, 'workshop': 165, 'tower': 136, 'palace': 236, 'farm': 170, 'lumber': 164, 'quarry': 170, 'market': 170, 'dwelling': 140, 'dwelling2': 158, 'cottage': 56,
         'bramble-dwelling': 172, 'bramble-dwelling2': 184}  # the Acorn Drey spreads its roots where the Drone Nest stands tall


def clean(path):
    a = np.array(Image.open(path).convert('RGBA'))
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    lab, n = ndimage.label(a[..., 3] > 0)
    if n > 1:
        sizes = ndimage.sum(a[..., 3] > 0, lab, range(1, n + 1))
        for k, s in enumerate(sizes, 1):
            if s < 50: a[lab == k, 3] = 0
    return Image.fromarray(a)


groups = {}
for arg in sys.argv[1:]:
    name, src = arg.split('=', 1)
    m = re.fullmatch(r'(hive|bramble)-(hall[234]|dwelling2|[a-z]+)(?:-([1-4]))?', name)
    assert m, f'{name}: expected <people>-<building>[-<stage>]'
    people, bid, stage = m.group(1), m.group(2), int(m.group(3) or 4)
    assert bid in WIDTH, f'{name}: no width for {bid}'
    groups.setdefault((people, bid), {})[stage] = clean(src)

os.makedirs(ROOT, exist_ok=True)
meta_path = os.path.join(ROOT, 'buildings.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
for (people, bid), stages in sorted(groups.items()):
    assert 4 in stages, f'{people}-{bid}: the finished picture (stage 4, or no number) is needed'
    sizes = {im.size for im in stages.values()}
    assert len(sizes) == 1, f'{people}-{bid}: the stages must be the same size, to line up: {sizes}'
    boxes = [im.getbbox() for im in stages.values()]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    w0 = box[2] - box[0]
    k = WIDTH.get(f'{people}-{bid}', WIDTH[bid]) * SCALE / w0
    W, H = round(w0 * k), round((box[3] - box[1]) * k)
    done = stages[4].getbbox()
    ax = round(((done[0] + done[2]) / 2 - box[0]) * k, 1)
    for stage, im in sorted(stages.items()):
        key = f'{people}-{bid}' + (f'-{stage}' if stage < 4 else '')
        out = os.path.join(ROOT, key + '.webp')
        im.crop(box).resize((W, H), Image.LANCZOS).save(out, 'WEBP', quality=84, method=6)
        meta[key] = {'w': W, 'h': H, 'ax': ax, 'ay': H, 'scale': SCALE}
        print(key, (W, H), os.path.getsize(out) // 1024, 'KB')
json.dump(dict(sorted(meta.items())), open(meta_path, 'w'), indent=1)
