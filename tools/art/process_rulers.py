"""Verde · ruler gallery portraits: crop, size, and build each talking frame.

Run:  python3 tools/art/process_rulers.py <source-dir> [out-dir] [review.png]
In:   ruler-NN.(png|jpg) and ruler-NN-talk.(png|jpg) for NN = 01..12, as Sean made them
      (ChatGPT or Gemini; sizes and formats can differ).
      The neighbors (12/23): python3 tools/art/process_rulers.py <folder> art/rivals <review.png> -- rival-otto rival-bea
      (Count Antonio and Emperor Peng came 12/24; the new names join the ones already in rivals.json)
Out:  art/rulers/ruler-NN.webp (548 x 500), ruler-NN-mouth.png (the talking mouth, see-through edges)
      and rulers.json (where each mouth goes), plus a review sheet.

The talking frame is the portrait with ONLY the mouth taken from the talking picture:
1. Line the talking picture up with the portrait (scale, then an affine fit with OpenCV's ECC).
2. Find where they differ most (the mouth), as one blob.
3. Blend the talking picture into the portrait inside a soft oval around that blob.
So when the game flips between the two frames, nothing but the mouth moves, even when the
talking picture was re-drawn at another size or saved as a JPEG.

The source pictures are Sean's masters and stay out of the repo: jsDelivr serves the repo, and
large binaries would push it toward jsDelivr's size limit.
"""
import glob, os, sys
import numpy as np
import cv2
from PIL import Image, ImageDraw

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'rulers')
REVIEW = sys.argv[3] if len(sys.argv) > 3 else ''
W, H = 548, 500
os.makedirs(OUT, exist_ok=True)


def load(stem):
    hits = sorted(glob.glob(os.path.join(SRC, stem + '.*')))
    assert hits, f'missing {stem}'
    return np.asarray(Image.open(hits[0]).convert('RGB'))


def frame_box(a):
    bright = a.astype(np.int32).sum(2) > 150
    rows = np.where(bright.mean(1) > 0.6)[0]
    cols = np.where(bright.mean(0) > 0.6)[0]
    return int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1


def align(base, talk):
    """Warp the talking picture onto the portrait's pixels."""
    h, w = base.shape[:2]
    t = cv2.resize(talk, (w, h), interpolation=cv2.INTER_AREA if talk.shape[1] > w else cv2.INTER_CUBIC)
    s = 512 / w
    g1 = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(base, None, fx=s, fy=s), cv2.COLOR_RGB2GRAY), (5, 5), 0).astype(np.float32)
    g2 = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(t, None, fx=s, fy=s), cv2.COLOR_RGB2GRAY), (5, 5), 0).astype(np.float32)
    m = np.eye(2, 3, dtype=np.float32)
    try:
        _, m = cv2.findTransformECC(g1, g2, m, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
    except cv2.error:
        pass
    m[:, 2] /= s
    return cv2.warpAffine(t, m, (w, h), flags=cv2.INTER_CUBIC + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT), m


# Where to look for the mouth, in the portrait's own pixels, when the talking picture changed
# something else more (ruler 02's talking picture also moved the eyes).
MOUTH_HINT = {'rival-bea': (0.58, 0.42)}  # e.g. {'ruler-02': (0.46, 0.47)}: x and y as fractions of the portrait's width and height

# A mouth in two halves (Count Antonio's jaws) or a long one (Emperor Peng's beak) is more than one blob, so its whole
# oval is given: the middle and the half-width and half-height, as fractions of the portrait's width.
MOUTH_OVAL = {'rival-antonio': (0.544, 0.511, 0.15, 0.092), 'rival-peng': (0.4, 0.346, 0.165, 0.09)}


def mouth_mask(base, warped, hint=None, oval=None):
    """A soft oval around the strongest difference between the two pictures."""
    h, w = base.shape[:2]
    if oval:
        cx, cy, rx, ry = (v * w for v in oval)
        yy, xx = np.mgrid[0:h, 0:w]
        r = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
        return np.clip((1.25 - r) / 0.5, 0, 1).astype(np.float32), (int(cx - rx * 1.25), int(cy - ry * 1.25), int(cx + rx * 1.25), int(cy + ry * 1.25))
    d = np.abs(base.astype(np.int32) - warped.astype(np.int32)).sum(2).astype(np.float32)
    d = cv2.GaussianBlur(d, (0, 0), w / 160)
    x0, y0, x1, y1 = frame_box(base)
    inner = np.zeros_like(d)
    pad = int(0.06 * w)
    inner[y0 + pad:y1 - pad, x0 + pad:x1 - pad] = 1          # ignore the frame and the black margin
    if hint:
        hint = (int(hint[0] * w), int(hint[1] * h))
        r0 = int(0.11 * w)
        near = np.zeros_like(inner)
        near[max(0, hint[1] - r0):hint[1] + r0, max(0, hint[0] - r0):hint[0] + r0] = 1
        inner *= near
    d *= inner
    thr = max(float(np.percentile(d[inner > 0], 99.6)), 0.45 * float(d.max()))
    n, lab, stats, _ = cv2.connectedComponentsWithStats((d >= thr).astype(np.uint8))
    best = max(range(1, n), key=lambda i: d[lab == i].sum())
    bx, by, bw, bh = stats[best][:4]
    cx, cy = bx + bw / 2, by + bh / 2
    rx, ry = max(bw * 0.85, w * 0.045), max(bh * 0.95, w * 0.035)
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    mask = np.clip((1.25 - r) / 0.5, 0, 1).astype(np.float32)   # solid inside, fading out over the edge
    return mask, (int(cx - rx * 1.25), int(cy - ry * 1.25), int(cx + rx * 1.25), int(cy + ry * 1.25))


def finish(a, box):
    x0, y0, x1, y1 = box
    return Image.fromarray(a[y0:y1, x0:x1]).resize((W, H), Image.LANCZOS)  # W is set for each neighbor below


# The twelve rulers, or the names given after `--` (the neighbors: rival-otto, rival-bea). Those go in art/rivals, with rivals.json.
STEMS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [f'ruler-{n:02d}' for n in range(1, 13)]
KIND = STEMS[0].split('-')[0] + 's'
sheet, manifest = [], []
for stem in STEMS:
    base = load(stem)
    talk = load(stem + '-talk')
    if KIND != 'rulers':  # Queen Bea's talking picture came without her portrait's black edge: start both at the gold frame
        base, talk = [a[y0:y1, x0:x1] for a in (base, talk) for x0, y0, x1, y1 in [frame_box(a)]]
    warped, m = align(base, talk)
    mask, mbox = mouth_mask(base, warped, MOUTH_HINT.get(stem), MOUTH_OVAL.get(stem))
    comp = (base * (1 - mask[..., None]) + warped * mask[..., None]).round().astype(np.uint8)
    box = frame_box(base)
    if KIND != 'rulers': W = round(H * (box[2] - box[0]) / (box[3] - box[1]))  # a neighbor keeps the shape it was painted in: King Otto's is square
    p, t = finish(base, box), finish(comp, box)
    p.save(os.path.join(OUT, stem + '.webp'), quality=82, method=6)
    # The talking frame ships as a small see-through mouth patch laid over the portrait, so the
    # two frames can't differ anywhere else (two separately compressed full frames would shimmer).
    rgb = np.asarray(finish(warped, box))
    alpha = np.asarray(finish((mask * 255).round().astype(np.uint8)[..., None].repeat(3, 2), box))[..., 0]
    ys, xs = np.where(alpha > 2)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    patch = Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], alpha[y0:y1, x0:x1]]), 'RGBA')
    patch.save(os.path.join(OUT, stem + '-mouth.png'), optimize=True)
    manifest.append({'id': stem, 'portrait': stem + '.webp', **({} if KIND == 'rulers' else {'size': [W, H]}), 'mouth': {'file': stem + '-mouth.png', 'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}})
    print(f'{stem}: frame {box[2]-box[0]}x{box[3]-box[1]} from {base.shape[1]}px, talking {talk.shape[1]}px, '
          f'warp scale {np.hypot(m[0,0], m[1,0]):.3f} shift ({m[0,2]:+.1f},{m[1,2]:+.1f}), mouth box {mbox}')
    if REVIEW:
        sx, sy = W / (box[2] - box[0]), H / (box[3] - box[1])
        mb = (int((mbox[0] - box[0]) * sx), int((mbox[1] - box[1]) * sy), int((mbox[2] - box[0]) * sx), int((mbox[3] - box[1]) * sy))
        zoom = lambda im: im.crop((max(0, mb[0] - 30), max(0, mb[1] - 40), min(W, mb[2] + 30), min(H, mb[3] + 25))).resize((220, 150), Image.LANCZOS)
        outlined = p.copy(); ImageDraw.Draw(outlined).ellipse(mb, outline=(0, 255, 120), width=3)
        sheet.append((stem, outlined.resize((274, 250)), zoom(p), zoom(t)))

if REVIEW:
    rowh = 260
    im = Image.new('RGB', (274 + 2 * 230 + 30, rowh * len(sheet)), (20, 18, 40))
    dr = ImageDraw.Draw(im)
    for i, (stem, a, z1, z2) in enumerate(sheet):
        y = i * rowh
        im.paste(a, (5, y + 5)); im.paste(z1, (290, y + 50)); im.paste(z2, (520, y + 50))
        dr.text((290, y + 20), stem + '  portrait  |  talking frame', fill=(240, 220, 160))
    im.save(REVIEW)
import json
MANIFEST = os.path.join(OUT, f'{KIND}.json')
if KIND != 'rulers' and os.path.exists(MANIFEST):  # new neighbors join the ones already painted, in the order they came
    done = {m['id'] for m in manifest}
    manifest = [m for m in json.load(open(MANIFEST))[KIND] if m['id'] not in done] + manifest
with open(MANIFEST, 'w') as f:
    json.dump({**({'size': [W, H]} if KIND == 'rulers' else {}), KIND: manifest}, f, indent=1)
print('wrote', os.path.normpath(OUT))
