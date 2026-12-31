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
MOVES = {'summer-2': [0.68, 0, -0.215], 'summer-4': [1.04, 0, 0.02], 'moon-3': [1.06, 0, -0.045], 'moon-4': [0.7, 0, 0.115], 'moon-5': [1, 0, 0.05]}
SOFT = {'mist-2', 'aurora-4'}  # made of light or mist all through: no paper edge
STILL_IN = {'moon-1': 'moon-3'}  # this sky came with its star still in it
GROUND = {'moon-2'}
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
def grounded(full):
    """Land that stops partway down goes on to the bottom of the frame in its own colors, darker as it goes: the pieces in front stand on it."""
    out = full.copy(); op = full[..., 3] > 200; last = np.where(op.any(0), H - 1 - op[::-1].argmax(0), 0)
    edge = np.stack([full[max(0, y - 9):max(1, y - 3), x, :3].mean(0) if y else np.zeros(3) for x, y in enumerate(last)]); edge = ndimage.gaussian_filter1d(edge, 18, axis=0)
    for x in range(W):
        y0 = last[x] - 3
        if y0 > 0: t = np.linspace(1, 0.62, H - y0)[:, None]; out[y0:, x, :3] = edge[x] * t; out[y0:, x, 3] = 255
    return out
def layer(name, im, seen):
    if name.endswith('-1'):
        sky = im.convert('RGB').resize((W, H), Image.LANCZOS)
        return without(sky, seen[STILL_IN[name]]) if name in STILL_IN else sky
    k, dx, dy = MOVES.get(name, [1, 0, 0]); w, h = round(W * k), round(H * k); small = pre(im, w, h); small[..., 3][small[..., 3] < 6] = 0
    full = np.zeros((H, W, 4)); x0, y0 = round((W - w) / 2 + dx * W), round((H - h) / 2 + dy * H)
    sx, sy, ex, ey = max(0, -x0), max(0, -y0), min(w, W - x0), min(h, H - y0); full[y0 + sy:y0 + ey, x0 + sx:x0 + ex] = small[sy:ey, sx:ex]
    if name in GROUND: full = grounded(full)
    if name in SOFT: return Image.fromarray(full.round().astype('uint8'), 'RGBA')
    solid = full[..., 3] >= 190; tags, n = ndimage.label(solid); sizes = ndimage.sum(solid, tags, range(1, n + 1)); solid = np.isin(tags, [i + 1 for i, s in enumerate(sizes) if s > 24])
    pad = np.pad(solid, 12); far = ndimage.distance_transform_edt(~pad)[12:-12, 12:-12]
    rim = np.clip(EDGE + 0.5 - far, 0, 1) * 255; shade = np.array(Image.fromarray(np.roll(rim, 4, 0).astype('uint8')).filter(ImageFilter.GaussianBlur(3))).astype(float) * 0.42
    return Image.fromarray(np.clip(over(full, over(flat(PAPER, rim), flat((40, 24, 10), shade))), 0, 255).round().astype('uint8'), 'RGBA')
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
