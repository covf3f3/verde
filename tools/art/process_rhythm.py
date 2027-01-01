"""Verde · the art of the rhythm in battle, the power batteries and the spells' flipbooks (M5) [Sean 12/30].

Run:  python3 tools/art/process_rhythm.py <review.png> drums=<picture> notes=… cricket=… slashes=… bursts=… track=… batteries=… bar=… fx-thornskin=… (any fx-<spell>)
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/beat/*.webp and beat.json, art/power/*.webp and power.json, art/fx/*.webp

Everything that moves is a strip of frames, side by side, each cut from the same square of its own cell, so nothing jumps from one to the next. The
sheets' colors behind the see-through parts are noise: they weigh nothing when a picture is made smaller (process_gear.shrink).

  drums      three rows (at rest, lit, struck), one column a drum: drum0, drum1, drum2
  arcade     the heavy buttons (M5b): the same three rows and columns, each arrow in a metal bed. drum0 to drum2 are the arrows alone, scuffed by `wear`, and
             bed0 to bed2 the beds with a hole where the arrow goes down, so it can move without them
  deck       the arcade panel, as long and low as the track: its middle runs on, turned round, and the stripes stop short of the words
  blocks     a perfect block, a plain one, and a hit that got through: blocked, partly, struck
  notes      ball, lit, cracked; then the ring: at rest, lit, with petals
  cricket    sticks up, left tap, right tap; both, a cheer, a bonk
  slashes    one strip an attack: slash0 (quick), slash1 (high), slash2 (wide)
  bursts     on, off, oops
  track      the lane's frame, made as long and low as the lane: its corners stay as they are, and the rails between them run on, turned round
  batteries  three empty jars over three full ones: jar-<mana|lore|cast> and full-<…>, on the same spot
  bar        the trough, made as long as the bar; the three blocks, as squares to fill a share with; the knob
  fx-…       eight frames
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from process_gear import shrink

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float)
    assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 26, 0, a[..., 3])
    return a
def save(im, folder, name, q=88):
    os.makedirs(os.path.join(ROOT, 'art', folder), exist_ok=True); im.save(os.path.join(ROOT, 'art', folder, f'{name}.webp'), quality=q, method=6)
def cell(a, cols, rows, c, r, dy=0, square=False):
    H, W = a.shape[:2]; w, h = W / cols, H / rows; x, y = round(c * w), round(r * h)
    out = a[y:y + int(h), x:x + int(w)].copy()
    if square and out.shape[1] > out.shape[0]: m = (out.shape[1] - out.shape[0]) // 2; out = out[:, m:m + out.shape[0]] # a sheet that came wider than 2:1: the same square in the middle of each cell
    if dy: out = np.roll(out, dy, axis=0); out[(slice(0, dy) if dy > 0 else slice(dy, None)), :, 3] = 0
    return out
def strip(frames, w, h):
    out = Image.new('RGBA', (w * len(frames), h))
    for k, f in enumerate(frames): out.paste(shrink(f, w, h), (k * w, 0))
    return out
def nine(a, s, W, H, l, r, t, b):
    """A frame made W by H (at scale s of the painting): corners as painted, rails that run on turned round, and the inside stretched."""
    h0, w0 = a.shape[:2]; w, h = round(W / s), round(H / s); out = np.zeros((h, w, 4))
    def run(rail, need): # its middle again and again, every other time turned round, so the wood's grain meets itself
        parts, k = [], 0
        while sum(p.shape[1] for p in parts) < need: parts.append(rail if k % 2 == 0 else rail[:, ::-1]); k += 1
        return np.concatenate(parts, axis=1)[:, :need]
    def big(x, ww, hh): return np.dstack([np.array(Image.fromarray(x[..., c].astype('float32'), 'F').resize((ww, hh), Image.BILINEAR)) for c in range(4)])
    out[t:h - b, l:w - r] = big(a[t:h0 - b, l:w0 - r], w - l - r, h - t - b)
    out[t:h - b, :l] = big(a[t:h0 - b, :l], l, h - t - b); out[t:h - b, w - r:] = big(a[t:h0 - b, w0 - r:], r, h - t - b)
    out[:t, l:w - r] = run(a[:t, l:w0 - r], w - l - r); out[h - b:, l:w - r] = run(a[h0 - b:, l:w0 - r], w - l - r)
    out[:t, :l] = a[:t, :l]; out[:t, w - r:] = a[:t, w0 - r:]; out[h - b:, :l] = a[h0 - b:, :l]; out[h - b:, w - r:] = a[h0 - b:, w0 - r:]
    return shrink(out, W, H)

def wear(a, m, seed, keep):
    """Forty years of thumbs: the paint rubbed thin in the middle, chips along the edge, scratches, and dirt in the corners. The same marks on every frame."""
    g = np.random.default_rng(seed); h, w = m.shape; Y, X = np.mgrid[0:h, 0:w]; yy, xx = np.nonzero(m); cy, cx = yy.mean(), xx.mean()
    def noise(n): # blotches n pixels wide, on the painting's own two-pixel grid
        small = g.random((h // n + 2, w // n + 2)).astype('float32'); return np.array(Image.fromarray(small, 'F').resize((w, h), Image.BICUBIC))
    fine, blot = np.repeat(np.repeat(g.random((h // 2 + 1, w // 2 + 1)), 2, 0), 2, 1)[:h, :w], noise(18); deep = ndimage.distance_transform_edt(m); rgb = a[..., :3].copy()
    def mix(where, colour, k): where = where & keep; rgb[where] = rgb[where] * (1 - k) + np.array(colour) * k
    r = np.hypot((X - cx) / 58, (Y - cy) / 40); mix(m & (r + (blot - 0.5) * 1.1 < 0.95) & (fine > 0.34), (236, 214, 176), 0.2); mix(m & (r + (blot - 0.5) * 1.3 < 0.55) & (fine > 0.6), (244, 228, 196), 0.24) # thumbs
    mix(m & (deep > 24) & (deep < 40) & (blot > 0.55), (20, 12, 8), 0.24) # dirt where the panel meets its frame
    for _ in range(15): # chips, down to the gray plastic
        k = g.integers(len(yy)); y, x = yy[k], xx[k]
        for _t in range(60):
            if deep[y, x] < 9: break
            k = g.integers(len(yy)); y, x = yy[k], xx[k]
        d = np.hypot((X - x) / g.uniform(4, 9), (Y - y) / g.uniform(3, 6)) + (fine - 0.5) * 0.7; mix(m & (d < 1), (84, 78, 72), 0.72); mix(m & (d >= 1) & (d < 1.35) & (Y < y), (250, 236, 205), 0.4)
    for _ in range(13): # scratches: a light line and its shadow
        x, y, t, n = g.uniform(cx - 85, cx + 85), g.uniform(cy - 70, cy + 70), g.uniform(-0.9, 0.5), g.uniform(16, 52); s = np.arange(0, n, 0.5); px, py = (x + np.cos(t) * s).astype(int), (y + np.sin(t) * s).astype(int); ok = (px > 1) & (px < w - 3) & (py > 1) & (py < h - 4); px, py = px[ok], py[ok]
        for (dx, dy, c, k) in ((0, 0, (252, 240, 214), 0.5), (1, 0, (252, 240, 214), 0.34), (0, 2, (18, 10, 6), 0.34)):
            q = np.zeros_like(m); q[py + dy, px + dx] = True; mix(q & m & (fine > 0.16), c, k)
    out = a.copy(); out[..., :3] = np.clip(rgb, 0, 255); return out
def arcade(path):
    """[three arrows by three frames], [three beds]: each on a square of the sheet a little smaller than its cell, so the button fills its place."""
    a = load(path); caps, beds = [], []; n = 308
    def at(c, r): x, y = round((c + 0.5) * 1024 / 3 - n / 2), round((r + 0.5) * 1024 / 3 - n / 2) + (20 if r else 12); y = min(max(y, 0), 1024 - n); return a[y:y + n, x:x + n].copy(), y - r * 1024 / 3
    for c in range(3):
        (rest, y0), (lit, y1), (down, y2) = at(c, 0), at(c, 1), at(c, 2)
        top = lambda q: np.nonzero((q[..., 3] > 200).sum(1) > 6)[0][0]
        lit, down = np.roll(lit, top(rest) - top(lit), 0), np.roll(down, top(rest) - top(down), 0)
        def arrow(q): # the arrow, its leaves and its outline, and none of the bed. Pressed, the painting's arrow has a thinner side, so it has an outline of its own
            rgb = q[..., :3]; sat = (rgb.max(2) - rgb.min(2)) / np.maximum(rgb.max(2), 1); solid = q[..., 3] > 160; lab, k = ndimage.label(solid & (sat > 0.3)); size = np.bincount(lab.ravel()); size[0] = 0
            m = ndimage.binary_fill_holes(ndimage.binary_dilation(lab == size.argmax(), iterations=3) & solid); return ndimage.binary_opening(m, iterations=2) | (m & (sat > 0.3))
        m, thin = arrow(rest), arrow(down)
        def only(q, m): q = q.copy(); q[~m] = 0; return q
        marks = ndimage.binary_erosion(m, iterations=2); caps.append([wear(only(q, k), marks, 40 + c, ndimage.binary_erosion(k, iterations=2)) for q, k in ((rest, m), (lit, m), (down, thin))])
        frames = caps[-1]; frames[2][..., :3] *= 0.93
        bed = rest.copy(); body = ndimage.binary_opening(m, iterations=9); hole = ndimage.binary_erosion(body, iterations=4); bed[m] = 0; bed[body] = [46, 40, 37, 255]; bed[hole] = [15, 9, 7, 255]; beds.append(bed)
    return caps, beds
def deck(path, W, H, words):
    """The panel W by H, from `words` on with no stripes: they wear away there, so nothing runs under the words."""
    a = np.dstack([np.array(Image.open(path).convert('RGB')).astype(float), np.full((640, 1493), 255.0)]); s = H / 640; w = round(W / s); L = R = 118; mid = a[:, L:1493 - R]; parts, k = [], 0
    while sum(p.shape[1] for p in parts) < w - L - R: parts.append(mid if k % 2 == 0 else mid[:, ::-1]); k += 1
    out = np.concatenate([a[:, :L], np.concatenate(parts, 1)[:, :w - L - R], a[:, 1493 - R:]], 1); g = np.random.default_rng(5); x0 = round(words / s)
    small = Image.fromarray(g.random((14, w // 30 + 2)).astype('float32'), 'F').resize((w, 72), Image.BICUBIC); fade = np.clip((np.arange(w) - x0) / 260, 0, 1); gone = np.array(small) < fade * 1.3 - 0.12; gone[:, w - 60:] = False
    clean = out[424:496][::-1]; band = out[494:566]; band[gone] = clean[gone]; out[494:566] = band
    return shrink(out, W, H)

LANE = (872, 108)  # as wide and tall as it's shown; the inside is LANE_IN from its edges
TROUGH = (586, 78)
def main():
    review, given = sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]); shown = []
    def keep(im, folder, name, q=88): save(im, folder, name, q); shown.append((f'{folder}/{name}', im))
    if 'drums' in given:
        a = load(given['drums'])
        for d in range(3): keep(strip([cell(a, 3, 3, d, r, 6 * (r == 2) * -1) for r in range(3)], 300, 300), 'beat', f'drum{d}')
    if 'arcade' in given:
        for d, (cap, bed) in enumerate(zip(*arcade(given['arcade']))): keep(strip(cap, 300, 300), 'beat', f'drum{d}'); keep(shrink(bed, 300, 300), 'beat', f'bed{d}')
    if 'deck' in given: keep(deck(given['deck'], 2048, 376, 760), 'beat', 'deck', 76)
    if 'notes' in given:
        a = load(given['notes'])
        keep(strip([cell(a, 3, 2, c, 0, -21) for c in range(3)], 210, 210), 'beat', 'note'); keep(strip([cell(a, 3, 2, c, 1) for c in range(3)], 260, 260), 'beat', 'ring')
    if 'cricket' in given:
        a = load(given['cricket']); keep(strip([cell(a, 3, 2, c, r) for r in range(2) for c in range(3)], 336, 336), 'beat', 'cricket')
    for sheet, names in (('slashes', ['slash0', 'slash1', 'slash2']), ('bursts', ['on', 'off', 'oops']), ('blocks', ['blocked', 'partly', 'struck'])):
        if sheet in given:
            a = load(given[sheet])
            for r, n in enumerate(names): keep(strip([cell(a, 4, 3, c, r) for c in range(3 if n == 'off' else 4)], 288, 288), 'beat', n) # (the silver ring's last frame came as a gray square: it fades out in the game)
    if 'track' in given:
        a = load(given['track'])[84:524, 36:1458]; keep(nine(a, 0.29 * 2, LANE[0] * 2, LANE[1] * 2, 130, 130, 112, 62), 'beat', 'lane', 84)
    if 'batteries' in given:
        a = load(given['batteries'])
        for c, n in enumerate(['mana', 'lore', 'cast']): # the full row was painted three pixels higher in its cells
            for r, kind in enumerate(['jar', 'full']): keep(shrink(cell(a, 3, 2, c, r, 3 * r), 256, 384), 'power', f'{kind}-{n}')
    if 'bar' in given:
        a = load(given['bar']); keep(nine(a[34:262, 34:1460], 0.34 * 2, TROUGH[0] * 2, TROUGH[1] * 2, 300, 300, 78, 78), 'power', 'trough')
        for n, (x0, y0, x1, y1) in {'mana': (62, 313, 337, 589), 'lore': (428, 306, 706, 598), 'cast': (792, 313, 1066, 589)}.items():
            m = 40 if n == 'lore' else 30; keep(shrink(a[y0 + m:y1 - m, x0 + m:x1 - m], 160, 160), 'power', f'block-{n}')
        keep(shrink(a[366:534, 1120:1450], 150, 76), 'power', 'knob')
    for k, p in given.items():
        if k.startswith('fx-'): a = load(p); keep(strip([cell(a, 4, 2, c, r, square=True) for r in range(2) for c in range(4)], 288, 288), 'fx', k[3:], 84)
    W = 1500; y = 10; rows = []
    for n, im in shown: s = min(1, (W - 20) / im.width, 170 / im.height); t = im.resize((round(im.width * s), round(im.height * s))); rows.append((n, t, y)); y += t.height + 30
    out = Image.new('RGB', (W, y), (96, 128, 88)); d = ImageDraw.Draw(out)
    for n, t, y in rows: d.text((10, y), n, fill='white'); out.paste(t, (10, y + 14), t)
    out.save(review); print(len(shown), 'pictures', sum(os.path.getsize(os.path.join(ROOT, 'art', f'{n}.webp')) for n, _ in shown) // 1024, 'KB')
main()
