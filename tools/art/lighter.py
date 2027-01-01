"""Verde · make painted pictures lighter: WebP to AVIF, the same picture at about half the size (M5d) [Sean 12/31, 6:00 PM: "Is there any way we can squeeze the space down more?"].

    python3 tools/art/lighter.py art/ult art/spellbook ...      every .webp in these folders becomes an .avif, when that's smaller
    python3 tools/art/lighter.py --try art/ult ...              only says how much it would save, and how close the pictures stay

Run it last, after the folder's own process_*.py tool, which goes on writing .webp: the build takes whichever is there. Quality 58 is the lowest at which Claude
couldn't tell them apart at the game's size; `ssim` is how alike they are (1 is the same). See-through pictures keep their edges.
"""
import io, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter

QUALITY, LEAST = 58, 0.955


def like(a, b):
    def flat(im):
        im = im.convert('RGBA'); under = Image.new('RGBA', im.size, (120, 140, 110, 255)); under.alpha_composite(im); return np.asarray(under.convert('L'), float)
    a, b = flat(a), flat(b); m = lambda x: uniform_filter(x, 8); ma, mb = m(a), m(b); va, vb, c = m(a * a) - ma * ma, m(b * b) - mb * mb, m(a * b) - ma * mb
    return float((((2 * ma * mb + 6.5) * (2 * c + 58.5)) / ((ma * ma + mb * mb + 6.5) * (va + vb + 58.5))).mean())


def one(job):
    path, only_try = job
    im = Image.open(path); im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB'); had = os.path.getsize(path)
    for q in (QUALITY, 66, 74):  # a picture that loses too much gets a higher quality
        out = io.BytesIO(); im.save(out, 'AVIF', quality=q, speed=3); near = like(im, Image.open(io.BytesIO(out.getvalue())))
        if near >= LEAST: break
    n = len(out.getvalue())
    if n > 0.92 * had: return path, had, had, 1.0
    if not only_try:
        open(path[:-5] + '.avif', 'wb').write(out.getvalue()); os.remove(path)
    return path, had, n, near


if __name__ == '__main__':
    only_try = '--try' in sys.argv; dirs = [a for a in sys.argv[1:] if not a.startswith('--')]; was = now = 0
    with Pool(int(os.environ.get('JOBS', '2'))) as pool:
        for d in dirs:
            got = pool.map(one, [(os.path.join(d, f), only_try) for f in sorted(os.listdir(d)) if f.endswith('.webp')], chunksize=1)
            if not got: continue
            a, b = sum(g[1] for g in got), sum(g[2] for g in got); was += a; now += b; worst = min(got, key=lambda g: g[3])
            print(f'{d}: {a / 1e6:.2f} -> {b / 1e6:.2f} MB, {len(got)} pictures, the least alike {worst[3]:.3f} ({os.path.basename(worst[0])})', flush=True)
    print(f'all: {was / 1e6:.2f} -> {now / 1e6:.2f} MB')
