"""Verde · the two peoples' emblems [Sean 12/28].

Run:  python3 tools/art/process_emblems.py hive=<picture> bramble=<picture>
Out:  art/emblems/<people>.webp (220 x 220, twice the biggest size it's shown at), cut to its edges and centered.
"""
import os, sys
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'emblems')
SIZE = 220
os.makedirs(OUT, exist_ok=True)
for arg in sys.argv[1:]:
    people, src = arg.split('=', 1)
    assert people in ('hive', 'bramble'), f'{people}: hive or bramble'
    a = np.array(Image.open(src).convert('RGBA'))
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # the faint haze goes
    assert (a[..., 3] == 0).mean() > 0.05, f'{people}: the background is not see-through'
    im = Image.fromarray(a); im = im.crop(im.getbbox())
    n = max(im.size); sq = Image.new('RGBa', (n, n)); sq.paste(im.convert('RGBa'), ((n - im.width) // 2, (n - im.height) // 2))
    sq.resize((SIZE, SIZE), Image.LANCZOS).convert('RGBA').save(os.path.join(OUT, people + '.webp'), 'WEBP', quality=88, method=6)
    print(people, os.path.getsize(os.path.join(OUT, people + '.webp')) // 1024, 'KB')
