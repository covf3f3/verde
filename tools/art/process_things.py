"""Verde · what stands on the world map: Sean's painted towns, resource spots and lairs (12/21).

Run:  python3 tools/art/process_things.py <id>=<picture> ...
      <id>: sawmill, pit, or a lair's home (quarry, pond, ring, camp: the battlefields' names in
      fields.ts), or town-<people>-<rank> (rank 1 Hamlet, 2 Holdfast, 3 Town, 4 City, 5 Capital or
      Megalopolis), or artifact (the pedestal an artifact stands on, M3o). A rank with no picture shows the nearest one that has one, at its own size.
Out:  art/things/<id>.webp and things.json (each one's size in map units: a hex is 38 wide).

The pictures come see-through; a faint haze (alpha under 24) and stray specks are cleared, and each is
cut to its edges and scaled to its width on the map. They stand on the front of their hex.
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'things')
SCALE = 3  # stored pixels to a map unit: the map zooms to 2x, on a stage drawn up to about 1.3x
TOWN_SCALE = 3.5  # a Capital is drawn 1.22 times as big (TOWN_SIZE in scenes.ts)
WIDTH = {'sawmill': 38, 'pit': 38, 'quarry': 42, 'pond': 40, 'ring': 40, 'camp': 42, 'town': 46, 'artifact': 24}


def clean(path):
    a = np.array(Image.open(path).convert('RGBA'))
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    lab, n = ndimage.label(a[..., 3] > 0)
    sizes = ndimage.sum(a[..., 3] > 0, lab, range(1, n + 1))
    a[np.isin(lab, [k for k, s in enumerate(sizes, 1) if s < 50]), 3] = 0
    im = Image.fromarray(a)
    return im.crop(im.getbbox())


os.makedirs(ROOT, exist_ok=True)
meta_path = os.path.join(ROOT, 'things.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
for arg in sys.argv[1:]:
    tid, src = arg.split('=', 1)
    kind = 'town' if re.fullmatch(r'town-(hive|bramble)-[1-5]', tid) else tid
    assert kind in WIDTH, f'{tid}: not something on the map'
    im = clean(src)
    scale = TOWN_SCALE if kind == 'town' else SCALE
    w = round(WIDTH[kind] * scale)
    hh = round(im.height * w / im.width)
    out = os.path.join(ROOT, tid + '.webp')
    im.resize((w, hh), Image.LANCZOS).save(out, 'WEBP', quality=86, method=6)
    meta[tid] = {'w': WIDTH[kind], 'h': round(hh / scale, 2)}
    print(tid, (w, hh), os.path.getsize(out) // 1024, 'KB')
json.dump(dict(sorted(meta.items())), open(meta_path, 'w'), indent=1)
