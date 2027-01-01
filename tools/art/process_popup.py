"""Verde · the pop-up storybook's pictures (M5) [Sean 12/30, 11:29 PM: "this folding storybook type thing where more and more layers open up"].

Run:  python3 tools/art/process_popup.py <review.png> <name>=<picture> ...
      names: cover, open, and <scene>-<1..5> (1 is the sky, at the back; popscenes.ts has the scenes)
Out:  play/popup/<name>.webp, which popup.ts loads late from the commit POPUP_REF names.

Every layer of a scene shares one 16:9 frame. A layer that's been cut out gets a cream paper edge and its shadow baked in, so a Chromebook has
nothing to filter as the book turns. Light, mist and beams fade out by themselves, so only what's solid gets an edge. MOVES sets a piece a little
bigger, smaller, higher or lower in the frame, when Sean's own layers don't quite meet: [scale, across, down], in parts of the frame, about its middle. The moon pours
its road out over the hills, so it's moon-3 and they're moon-2 (`painted` in popscenes.ts says so).
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'play', 'popup')
W, H, EDGE, PAPER = 1024, 576, 2.0, (251, 241, 216)
MOVES = {'summer-2': [0.68, 0, -0.215], 'summer-4': [1.04, 0, 0.02], 'moon-3': [1.06, 0, -0.045], 'moon-4': [0.7, 0, 0.115], 'moon-5': [1, 0, 0.065], 'aurora-3': [0.74, 0, 0.017], 'aurora-4': [1.165, 0, 0.0], 'mist-5': [1.06, 0, 0.07], 'toll-2': [1.05, 0, 0.004], 'toll-4': [0.47, 0.004, 0.162], 'winter-4': [0.68, 0.02, 0.105], 'winter-5': [1.06, 0, 0]}
SOFT = {'mist-3', 'aurora-4'}  # made of light or mist all through: no paper edge
STILL_IN = {'moon-1': 'moon-3'}  # this sky came with its star still in it
GROUND = {'moon-2', 'aurora-2', 'aurora-3', 'mist-2', 'nectar-2', 'toll-2', 'winter-2'}
SINK = {'winter-3': (0.70, 0.80)}  # a piece that goes down into the snow: it thins out from here down to here, with no paper edge along the snow
BOOK_IN = {'aurora-5': (0.86, 0.15, 0.87)}  # a book painted along the bottom of the piece (from this far down, between these sides): the pop-up has its own, so the snow goes on over it
ON_BOOK = {'mist-5': (0.245, 0.325, 0.855)}  # its plants stand on a painted book with its cover showing: only the plants stay (and whatever is between these sides, down to here: a frog's belly is as cream as a page)
FADE = {'mist-3': (0.31, 0.69, 0.43, 0.60)}  # light or mist that thins out: between these sides, from here down to here

CLEAR = {'nectar-3': [(0.615, 0.33, 0.64, 0.365), (0.291, 0.255, 0.3, 0.27), (0.225, 0.27, 0.262, 0.318), (0.26, 0.262, 0.37, 0.322), (0.24, 0.27, 0.262, 0.324), (0.223, 0.29, 0.232, 0.312), (0.296, 0.24, 0.37, 0.27), (0.322, 0.262, 0.456, 0.355), (0.36, 0.34, 0.456, 0.375), (0.427, 0.29, 0.49, 0.42), (0.512, 0.29, 0.574, 0.545), (0.544, 0.28, 0.6275, 0.415), (0.562, 0.28, 0.712, 0.343)]}  # painted on two pieces: the nectar pours from the crown, so the flowers wait for it. Boxes to clear, in parts of the picture
ROUND = {'aurora-4': ('aurora-3', 0.577), 'toll-3': ('toll-2', 0.6, (0.519, 0.612))}  # a piece that goes round another: above this line it's behind it, except between these sides (the Count stands behind the hills, and holds his bag out in front of them)
Q = {'back': 80, 'cut': 82}

def pre(im, w, h):
    a = np.array(im.convert('RGBA')).astype(float); al = a[..., 3] / 255
    ch = [np.array(Image.fromarray((a[..., c] * al).astype('float32'), 'F').resize((w, h), Image.LANCZOS)) for c in range(3)]
    al2 = np.clip(np.array(Image.fromarray(a[..., 3].astype('float32'), 'F').resize((w, h), Image.LANCZOS)), 0, 255)
    return np.dstack([np.clip(np.dstack(ch) / np.maximum(al2[..., None] / 255, 1e-3), 0, 255), al2])
def over(top, under):
    a, b = top[..., 3:] / 255, under[..., 3:] / 255; o = a + b * (1 - a)
    return np.dstack([(top[..., :3] * a + under[..., :3] * b * (1 - a)) / np.maximum(o, 1e-6), o[..., 0] * 255])
def flat(color, alpha): return np.dstack([np.full(alpha.shape, float(c)) for c in color] + [alpha])
def without(sky, star):
    """A sky that still has its star in it: paint the star out with each row's own plain sky, and put a few small stars where it was. `star`: Sean's own layer of it."""
    a = np.array(sky).astype(float); al = pre(star, W, H)[..., 3]; hole = ndimage.binary_dilation(al > 10, iterations=26); far = ndimage.distance_transform_edt(hole)
    low = np.array([np.percentile(a[y][~hole[y]], 35, axis=0) for y in range(H)]) # each row's plain sky, under any clouds
    fill = np.repeat(ndimage.gaussian_filter1d(low, 10, axis=0)[:, None], W, axis=1)
    k = np.clip(far / 24, 0, 1)[..., None]; out = a * (1 - k) + fill * k + np.random.default_rng(5).normal(0, 1.2, a.shape) * k
    rng = np.random.default_rng(12)
    for _ in range(34):
        x, y = int(rng.integers(8, W - 8)), int(rng.integers(6, H // 2))
        if far[y, x] > 16: r = rng.choice([1, 1, 2]); out[y:y + r, x:x + r] = (214, 232, 250)
    return Image.fromarray(np.clip(out, 0, 255).round().astype('uint8'))
def grounded(full, dim=0.62):
    """Land that stops partway down goes on to the bottom of the frame in its own colors, darker as it goes: the pieces in front stand on it. Past its
    sides, the ground slopes gently away to the edges of the frame."""
    out = full.copy(); op = full[..., 3] > 200; cols = np.flatnonzero(op.any(0)); x0, x1 = cols[0], cols[-1]; last = np.where(op.any(0), H - 1 - op[::-1].argmax(0), 0)
    edge = np.stack([full[max(0, y - 9):max(1, y - 3), x, :3].mean(0) if y else np.zeros(3) for x, y in enumerate(last)]); edge[:x0 + 6] = edge[x0 + 6]; edge[x1 - 5:] = edge[x1 - 6]
    edge = np.stack([ndimage.gaussian_filter1d(ndimage.median_filter(edge[:, c], 141, mode='nearest'), 26, mode='nearest') for c in range(3)], 1)
    for x in range(W):
        y0 = int(last[x0 + 6] + (x0 - x) * 0.16) if x < x0 + 6 else int(last[x1 - 6] + (x - x1) * 0.16) if x > x1 - 6 else last[x] - 3
        if y0 >= H - 1: continue
        t = np.linspace(1, dim, H - y0)[:, None]; new = np.dstack([(edge[x] * t)[:, None], np.full((H - y0, 1), 255.0)[..., None]])[:, 0]
        seen = out[y0:, x, 3:] / 255 if x < x0 + 6 or x > x1 - 6 else 0; out[y0:, x, :3] = out[y0:, x, :3] * seen + new[:, :3] * (1 - seen); out[y0:, x, 3] = 255
    return out
def unbooked(full, down, left, right):
    out = full.copy(); y0, x0, x1 = round(H * down), round(W * left), round(W * right); rgb = full[..., :3]; lum = rgb @ np.array([0.3, 0.59, 0.11])
    book = ((rgb[..., 0] > rgb[..., 2] + 4) & (lum < 208)) | ((lum < 90) & (rgb[..., 2] < rgb[..., 0] + 24)) | (full[..., 3] < 200); book[:y0] = False; book[:, :x0] = False; book[:, x1:] = False
    tags, n = ndimage.label(ndimage.binary_closing(book, iterations=2) | book); sizes = ndimage.sum(np.ones_like(tags), tags, range(1, n + 1)); book = ndimage.binary_dilation(np.isin(tags, [i + 1 for i, v in enumerate(sizes) if v > 900]), iterations=3); book[:y0 - 2] = False
    fill = rgb.copy()
    for y in range(1, H): fill[y] = np.where(book[y][:, None], fill[y - 1] * 0.997, fill[y])
    w = ndimage.gaussian_filter(book.astype(float), (3, 42)) + 1e-6; bright = np.where((fill @ np.array([0.3, 0.59, 0.11]) > 120)[..., None], fill, np.array([176, 200, 228])) # the fold's shadow isn't carried down
    fill = np.stack([ndimage.gaussian_filter(bright[..., c] * book, (3, 42)) / w for c in range(3)], -1); out[..., :3] = np.where(book[..., None], fill, rgb); out[..., 3] = np.where(book, 255, full[..., 3])
    return out
def off_book(im, keep0, keep1, down):
    """Only what grows on the painted book: its cream pages, their brown edges and its blue cover go, by color."""
    a = np.array(im.convert('RGBA')); r, g, b = (a[..., c].astype(int) for c in range(3)); h, w = r.shape; y = np.arange(h)[:, None] / h; x = np.arange(w)[None] / w; top = np.maximum(np.maximum(r, g), b); low = np.minimum(np.minimum(r, g), b); lum = 0.3 * r + 0.59 * g + 0.11 * b
    side = (x < 0.108) | (x > 0.89)
    page = (y > 0.785) & (r > 186) & (r >= g) & (r - b > 14) & (r - b < 96) & ((top - low) < 0.4 * top)
    edge = ((y > 0.862) | (side & (y > 0.74))) & (r > g + 6) & (r - b > 22) & (r - b < 120) & (lum > 50)
    cover = ((y > 0.925) | (side & (y > 0.74))) & (b > r + 8) & (lum < 135)
    line = (y > 0.862) & (lum < 60) & (r >= g)
    page &= ~((x > keep0) & (x < keep1) & (y < down))
    out = page | edge | cover | line | (y > 0.908); out = ndimage.binary_opening(out, iterations=1) | (y > 0.908); keep = (a[..., 3] > 0) & ~ndimage.binary_dilation(out, iterations=2)
    tags, n = ndimage.label(keep); sizes = ndimage.sum(keep, tags, range(1, n + 1)); keep = np.isin(tags, [i + 1 for i, v in enumerate(sizes) if v > 900])
    a[..., 3] = np.where(keep, a[..., 3], 0); return Image.fromarray(a, 'RGBA')
def placed(name, im):
    k, dx, dy = MOVES.get(name, [1, 0, 0]); w, h = round(W * k), round(H * k); small = pre(im, w, h); small[..., 3][small[..., 3] < 6] = 0
    full = np.zeros((H, W, 4)); x0, y0 = round((W - w) / 2 + dx * W), round((H - h) / 2 + dy * H)
    sx, sy, ex, ey = max(0, -x0), max(0, -y0), min(w, W - x0), min(h, H - y0); full[y0 + sy:y0 + ey, x0 + sx:x0 + ex] = small[sy:ey, sx:ex]
    return full
def cleared(im, boxes):
    a = np.array(im.convert('RGBA')); h, w = a.shape[:2]
    for x0, y0, x1, y1 in boxes: a[round(y0 * h):round(y1 * h), round(x0 * w):round(x1 * w), 3] = 0
    return Image.fromarray(a, 'RGBA')
def layer(name, im, seen):
    if name in CLEAR: im = cleared(im, CLEAR[name])
    if name.endswith('-1'):
        sky = im.convert('RGB').resize((W, H), Image.LANCZOS)
        return without(sky, seen[STILL_IN[name]]) if name in STILL_IN else sky
    full = placed(name, off_book(im, *ON_BOOK[name]) if name in ON_BOOK else im)
    if name in FADE:
        x0, x1, y0, y1 = FADE[name]; yy = np.arange(H)[:, None] / H; xx = np.arange(W)[None] / W; mid = np.clip(np.minimum(xx - x0, x1 - xx) / 0.05, 0, 1); full[..., 3] *= 1 - mid * np.clip((yy - y0) / (y1 - y0), 0, 1)
    if name in BOOK_IN: full = unbooked(full, *BOOK_IN[name])
    if name in ROUND:
        behind, line, *front = ROUND[name]; there = placed(behind, seen[behind])[..., 3] / 255
        for x0, x1 in front: there[:, round(W * x0):round(W * x1)] = 0
        full[:round(H * line), :, 3] *= 1 - there[:round(H * line)]
    if name in GROUND: full = grounded(full, 1.06 if name == 'winter-2' else 0.62) # snow stays bright
    if name in SOFT: return Image.fromarray(full.round().astype('uint8'), 'RGBA')
    solid = full[..., 3] >= 190; tags, n = ndimage.label(solid); sizes = ndimage.sum(solid, tags, range(1, n + 1)); solid = np.isin(tags, [i + 1 for i, s in enumerate(sizes) if s > 24])
    pad = np.pad(solid, 12); far = ndimage.distance_transform_edt(~pad)[12:-12, 12:-12]
    # the shadow is the rim moved 4 down: never np.roll, which brought the bottom's shadow round to the top as a dark line (M5c)
    rim = np.clip(EDGE + 0.5 - far, 0, 1) * 255; shade = np.array(Image.fromarray(np.vstack([np.zeros((4, rim.shape[1])), rim[:-4]]).astype('uint8')).filter(ImageFilter.GaussianBlur(3))).astype(float) * 0.42
    out = np.clip(over(full, over(flat(PAPER, rim), flat((40, 24, 10), shade))), 0, 255)
    if name in SINK: y0, y1 = SINK[name]; out[..., 3] *= 1 - np.clip((np.arange(H)[:, None] / H - y0) / (y1 - y0), 0, 1)
    return Image.fromarray(out.round().astype('uint8'), 'RGBA')
def alone(im, w):
    im = im.convert('RGBA'); box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); im = im.crop(box); a = pre(im, w, round(im.height * w / im.width)); a[..., 3][a[..., 3] < 6] = 0
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')

os.makedirs(OUT, exist_ok=True); done = []; given = dict(a.split('=', 1) for a in sys.argv[2:]); seen = {n: Image.open(f) for n, f in given.items()}
for arg in sys.argv[2:]:
    name, src = arg.split('=', 1); im = Image.open(src)
    out = alone(im, 560) if name == 'cover' else alone(im, 1300) if name == 'open' else layer(name, im, seen)
    p = os.path.join(OUT, f'{name}.webp'); out.save(p, quality=Q['back' if name.endswith('-1') else 'cut'], method=6, **({'alpha_quality': 90} if out.mode == 'RGBA' else {}))
    print(f'{name}: {out.width} x {out.height}, {os.path.getsize(p) // 1024} KB'); done.append((name, out))
scenes = sorted({n.rsplit('-', 1)[0] for n, _ in done if n[-2:-1] == '-'}); sheet = Image.new('RGB', (W * 2, (H + 12) * (len(done) + len(scenes) + 1) // 2 + H), '#234')
x = y = 0
for name, im in done:
    t = im.convert('RGBA'); t.thumbnail((W - 12, H)); sheet.paste(t, (x, y), t); x += W
    if x >= W * 2: x, y = 0, y + H + 12
for s in scenes: # the whole scene, stacked
    full = Image.new('RGBA', (W, H), '#345')
    for k in range(1, 6):
        p = os.path.join(OUT, f'{s}-{k}.webp')
        if os.path.exists(p): full.alpha_composite(Image.open(p).convert('RGBA'))
    sheet.paste(full.convert('RGB'), (x, y)); x += W
    if x >= W * 2: x, y = 0, y + H + 12
sheet.crop((0, 0, W * 2, y + (H if x else 0))).resize((W, (y + (H if x else 0)) // 2)).save(sys.argv[1])
