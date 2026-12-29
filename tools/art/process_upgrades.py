"""Verde · buildings on their way to a new level: Sean's pictures of the work between two finished paintings (12/28).

Run:  python3 tools/art/process_upgrades.py now:<name>=<picture> <name>-<stage>=<picture> ...
      e.g. now:hive-hall=a.png now:hive-hall2=b.png hive-hall2-2=c.png hive-hall2-3=d.png
      "now:" gives a finished level's own full-size picture, for lining up. Stage 1 (foundation) shows the building as it is
      now, so it's lined up with the level before it; stages 2 (beams) and 3 (roof) with the level to come.
Out:  art/buildings/<name>-<stage>.webp and its row in buildings.json, each cut to its own edges.

The painter draws the same building a little bigger, smaller or to one side each time, mostly to fit the foundation stones in.
So each picture is matched to its finished building (points that look alike, and the one scale and shift that fits most of
them), and then lies exactly where that building stands in the game: nothing jumps when the work moves on. process_buildings.py
makes the finished levels first; this reads where they stand from buildings.json.
"""
import json, os, re, sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', 'art', 'buildings')
BEFORE = {'hall2': 'hall', 'hall3': 'hall2', 'hall4': 'hall3', 'dwelling2': 'dwelling'}


def clean(path):
    a = np.array(Image.open(path).convert('RGBA')); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 0).astype(np.uint8), connectivity=8)
    for k in range(1, n):
        if st[k][4] < 50: a[lab == k, 3] = 0
    return a


def gray(a):
    al = a[..., 3:].astype(float) / 255
    return cv2.cvtColor((a[..., :3] * al + 128 * (1 - al)).astype(np.uint8), cv2.COLOR_RGB2GRAY)


def fit(a, ref):
    """The scale and shift (no turn worth keeping) that lays picture `a` over `ref`."""
    s = cv2.SIFT_create(6000); (ka, da), (kb, db) = s.detectAndCompute(gray(a), (a[..., 3] > 0).astype(np.uint8)), s.detectAndCompute(gray(ref), (ref[..., 3] > 0).astype(np.uint8))
    good = [m for m, n in cv2.BFMatcher().knnMatch(da, db, k=2) if m.distance < 0.72 * n.distance]
    p, q = np.float32([ka[m.queryIdx].pt for m in good]), np.float32([kb[m.trainIdx].pt for m in good])
    M, ok = cv2.estimateAffinePartial2D(p, q, ransacReprojThreshold=4, maxIters=8000, confidence=0.999)
    k = float(np.hypot(M[0, 0], M[1, 0])); turn = float(np.degrees(np.arctan2(M[1, 0], M[0, 0]))); n = int(ok.sum())
    assert n >= 25 and abs(turn) < 1.5 and 0.7 < k < 1.4, f'no good fit: {n} points, turned {turn:.1f}, scale {k:.2f}'
    ok = ok.ravel().astype(bool); shift = np.median(q[ok] - k * p[ok], axis=0)
    return k, shift, n


def main():
    now, new = {}, {}
    for arg in sys.argv[1:]:
        name, src = arg.split('=', 1)
        if name.startswith('now:'): now[name[4:]] = clean(src)
        else: new[name] = clean(src)
    path = os.path.join(ROOT, 'buildings.json'); meta = json.load(open(path))
    for name, a in sorted(new.items()):
        m = re.fullmatch(r'(hive|bramble)-(hall[234]|dwelling2)-([123])', name); assert m, name
        ref = f'{m[1]}-{BEFORE[m[2]] if m[3] == "1" else m[2]}'; done, r = now[ref], meta[ref]
        k, shift, n = fit(a, done)
        # the finished building's own picture to the game's: its scale, and where its feet are
        ys, xs = np.where(done[..., 3] > 0); left, top, right, bottom = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        g = r['w'] / (right - left); feet = ((left + right) / 2, bottom)
        ya, xa = np.where(a[..., 3] > 0); box = [xa.min(), ya.min(), xa.max() + 1, ya.max() + 1]; t = k * g
        W, H = round((box[2] - box[0]) * t), round((box[3] - box[1]) * t)
        ax, ay = (feet[0] - (k * box[0] + shift[0])) * g, (feet[1] - (k * box[1] + shift[1])) * g
        out = os.path.join(ROOT, name + '.webp'); Image.fromarray(a).crop(box).convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA').save(out, 'WEBP', quality=84, method=6)
        meta[name] = {'w': W, 'h': H, 'ax': round(ax, 1), 'ay': round(ay, 1), 'scale': r['scale']}
        print(f'{name}: over {ref}, {n} points, x {k:.3f}, {W}x{H}, feet {ax:.0f},{ay:.0f}, {os.path.getsize(out) // 1024} KB')
    json.dump(dict(sorted(meta.items())), open(path, 'w'), indent=1)


if __name__ == '__main__': main()
