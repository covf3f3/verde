"""Verde · the art of the rhythm in battle, the power batteries and the spells' flipbooks (M5) [Sean 12/30].

Run:  python3 tools/art/process_rhythm.py <review.png> drums=<picture> notes=… cricket=… slashes=… bursts=… track=… batteries=… bar=… fx-thornskin=… (any fx-<spell>)
      Any of them, in any order: a sheet that isn't given keeps what's there.
Out:  art/beat/*.webp and beat.json, art/power/*.webp and power.json, art/fx/*.webp

Everything that moves is a strip of frames, side by side, each cut from the same square of its own cell, so nothing jumps from one to the next. The
sheets' colors behind the see-through parts are noise: they weigh nothing when a picture is made smaller (process_gear.shrink).

  drums      three rows (at rest, lit, struck), one column a drum: drum0, drum1, drum2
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

LANE = (872, 108)  # as wide and tall as it's shown; the inside is LANE_IN from its edges
TROUGH = (541, 64)
def main():
    review, given = sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]); shown = []
    def keep(im, folder, name, q=88): save(im, folder, name, q); shown.append((f'{folder}/{name}', im))
    if 'drums' in given:
        a = load(given['drums'])
        for d in range(3): keep(strip([cell(a, 3, 3, d, r, 6 * (r == 2) * -1) for r in range(3)], 300, 300), 'beat', f'drum{d}')
    if 'notes' in given:
        a = load(given['notes'])
        keep(strip([cell(a, 3, 2, c, 0, -21) for c in range(3)], 210, 210), 'beat', 'note'); keep(strip([cell(a, 3, 2, c, 1) for c in range(3)], 260, 260), 'beat', 'ring')
    if 'cricket' in given:
        a = load(given['cricket']); keep(strip([cell(a, 3, 2, c, r) for r in range(2) for c in range(3)], 336, 336), 'beat', 'cricket')
    for sheet, names in (('slashes', ['slash0', 'slash1', 'slash2']), ('bursts', ['on', 'off', 'oops'])):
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
        a = load(given['bar']); keep(nine(a[34:262, 34:1460], 0.38 * 2, TROUGH[0] * 2, TROUGH[1] * 2 + 20, 180, 180, 78, 78), 'power', 'trough')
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
