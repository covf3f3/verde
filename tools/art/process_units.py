"""Verde · battle units: cut each frame out, size a unit's frames together, and mark its feet.

Run:  python3 tools/art/process_units.py <out-dir> <review.png> unit-frame=<picture> ...
      e.g. drone-stand=a.png drone-step=b.png ... (frames: stand, step, strike, hit, flee, idle1, idle2)
      Always give the stand: it sets the size and the feet. Frames not given stay as they are.
      Or two pictures for a unit (M3r): drone-stand=a.png drone-sheet=b.png, the sheet holding the
      other six in boxes, three across and two down: step, strike, hit / flee, idle1, idle2.
In:   Sean's Nano Banana pictures, one pose each, the unit facing right (flee turned away, facing
      left), see-through. A viewer that ignores transparency shows a mottled gray behind them; that
      gray isn't there. (On 12/19 it was cut out by mistake, which smudged the first units' wings.)
Out:  art/units/<unit>-<frame>.webp and units.json: each frame's size and the point that stands
      on the hex (its feet); and a labeled review sheet, a unit to a row.

How:
1. A see-through picture is used as it is, less its faint haze. One that really has a background
   (a JPEG, say) has it cut out with rembg's isnet-anime model, made for drawn characters.
2. Trim each frame to what's left.
3. Size a unit's frames with ONE scale, set by its stand frame fitting the unit's SIZE box, so a
   strike that lunges is wider and a flee that shrinks away is smaller, as drawn. Frames are kept
   at twice the size they're shown at, so they stay sharp on a scaled-up Chromebook screen.
4. The anchor. The stand's: the bottom of the frame (feet or boots), and across, the middle of the
   body's lower half (weighted by how solid each pixel is), so a spear or a tail sticking out
   doesn't count. Every other frame was made by editing the stand on the same canvas, so it keeps
   the stand's feet: the idle frames swap without a jump, and a leap leaves the ground.

A sheet's boxes are drawn smaller than the stand, so Idle 1 (the stand's own pose) is laid over the
stand to find how much smaller and how far over (`lay`), and all six boxes are moved the same way.

The source pictures are Sean's masters and stay out of the repo (art/README.md).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont


OUT, REVIEW = sys.argv[1], sys.argv[2]
FIT = (84, 76)  # the stand frame fits this many screen pixels (w, h); stored at 2x
# Units bigger or smaller than that, by how big they are in the story. A hex is 69 wide and rows are
# 60 apart; past about 100 tall, a unit in the top row would reach well over the bar above the field.
SIZE = {'treant': (104, 102), 'spirit-bear': (92, 90), 'pixie': (62, 62), 'dragonling': (98, 90), 'goblin': (74, 72),
        'golem': (100, 94), 'iron': (104, 100), 'hydra': (106, 100), 'wyrm': (112, 100), 'bandit': (80, 80),
        'conjurer': (90, 94), 'incantor': (90, 98), 'hornet': (104, 92), 'marauder': (100, 101), 'beetle': (98, 80), 'badger': (88, 86), 'mushroom': (66, 66), 'newt': (86, 64), 'fairy': (70, 68)}
# Where Gemini slid the whole unit over to make room for something (the newt's tongue): how far, in picture pixels.
MOVED = {'newt-strike': (-88, -4)}
# Where a big shield pulls the middle of the body off its feet: the feet's own middle, in picture pixels.
FEET_X = {'badger': 505}
# A long tail reaches past the field's edge from the first or last column, so these stand a little forward, in screen pixels.
FORWARD = {'marauder': 2, 'wyrm': 6, 'hydra': 3}
# An Idle 1 that came back the same as its stand (the badger's, 12/23: only its smile changed) would look
# frozen, so it takes a breath here: from `low` up to `high` the body stretches, and all above rises `lift`.
BREATH = {'badger-idle1': {'low': 800, 'high': 400, 'lift': 18}}
# In a sheet: where a pose reaches past its box (a glow), how far in sheet pixels, and where a picture stops dead at its
# box's edge (the wyrm's fire), over how many pixels it fades out instead.
SPILL = {'conjurer-strike': 44, 'iron-strike': 4, 'marauder-strike': 4}
FADE = {'wyrm-strike': 46, 'conjurer-strike': 26}
FLIES = {'hornet'}  # its height in the box is part of the pose; everyone else's feet go on the ground
SCALE2X = 2
FRAMES = ['stand', 'step', 'strike', 'hit', 'flee', 'idle1', 'idle2']
LABELS = {'stand': 'Stand', 'step': 'Move', 'strike': 'Attack', 'hit': 'Hit', 'flee': 'Knocked out', 'idle1': 'Idle 1', 'idle2': 'Idle 2'}

pairs = dict(a.split('=', 1) for a in sys.argv[3:])
units = sorted({k.rsplit('-', 1)[0] for k in pairs}) # spirit-bear-stand: the frame is the last word
_session = None
os.makedirs(OUT, exist_ok=True)
meta_path = os.path.join(OUT, 'units.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}

def cut(path):
    """The unit on its own canvas, everything else see-through; and whether it came that way."""
    global _session
    im = Image.open(path)
    clear = im.mode == 'RGBA' and (np.array(im)[..., 3] < 24).mean() > 0.1
    if not clear:
        from rembg import remove, new_session
        _session = _session or new_session('isnet-anime')
        im = remove(im.convert('RGB'), session=_session)
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # drop the faint haze
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a), clear


def lay(small, big):
    """How much bigger `small` has to be, and how far over, to lie on `big`: the same pose, drawn at two sizes."""
    def weigh(im):
        a = np.array(im).astype(float)
        return np.dstack([a[..., :3] * a[..., 3:] / 255 - 0.0, a[..., 3:] * 2])  # color where it's solid, and the outline counts double
    def fit(k, q):
        s = small.resize((max(1, round(small.width * k * q)), max(1, round(small.height * k * q))), Image.LANCZOS)
        b = big.resize((round(big.width * q), round(big.height * q)), Image.LANCZOS)
        n = max(s.width, s.height) + max(b.width, b.height)
        S, B = weigh(s), weigh(b)
        c = sum(np.fft.irfft2(np.fft.rfft2(B[..., i], (n, n)) * np.conj(np.fft.rfft2(S[..., i], (n, n))), (n, n)) for i in range(4))
        y, x = np.unravel_index(int(c.argmax()), c.shape)
        d = (B ** 2).sum() + (S ** 2).sum() - 2 * c[y, x]  # what's left over when they lie this way
        return d / ((B ** 2).sum() + (S ** 2).sum()), k, (x - n if x > n // 2 else x) / q, (y - n if y > n // 2 else y) / q
    first = min(fit(k, 0.25) for k in np.arange(1.6, 3.4, 0.05))[1]
    return min(fit(k, 0.5) for k in np.arange(first - 0.06, first + 0.061, 0.01))


def boxes(u, path, stand):
    """The six poses in a sheet, each on a canvas like the stand's, laid as Idle 1 lies on the stand."""
    sheet, _ = cut(path)
    w, h = sheet.width // 3, sheet.height // 2
    def box(i):
        f, x, y = FRAMES[i + 1], i % 3 * w, i // 3 * h
        def edge(j): return SPILL.get(f'{u}-{FRAMES[j + 1]}', 0)
        left, right = (edge(i - 1) if i % 3 else 0), edge(i)
        a = np.array(sheet.crop((x, y, min(sheet.width, x + w + right), y + h)))
        a[:, :left] = 0
        fade = FADE.get(f'{u}-{f}')
        if fade:
            out = np.clip((a.shape[1] - 1 - np.arange(a.shape[1])) / fade, 0, 1)
            rough = 0.75 + 0.25 * np.sin(np.arange(a.shape[0]) / 5.5) * np.sin(np.arange(a.shape[0]) / 13)  # not in a ruled line
            a[..., 3] = (a[..., 3] * np.clip(out[None, :] / rough[:, None], 0, 1)).round().astype('uint8')
            a[a[..., 3] == 0] = 0
        return f, Image.fromarray(a)
    poses = dict(box(i) for i in range(6))
    off, k, dx, dy = lay(poses['idle1'], stand)
    ground = solid(poses['idle1'])[3]
    print(f'{u}: the sheet is drawn 1/{k:.2f} the size; laid over the stand, {off:.0%} is left over')
    out = {}
    for f, im in poses.items():
        low = solid(im)[3]
        drop = ground - low if u not in FLIES and abs(ground - low) <= 24 else 0  # a leap stays a leap
        s = shrink(im, round(im.width * k), round(im.height * k))
        out[f] = (s, round(dx), round(dy + drop * k))
    return out


def breathe(im, low, high, lift):
    a = np.array(im).astype(float)
    a[..., :3] *= a[..., 3:] / 255  # see-through pixels weigh nothing
    out = np.arange(im.height, dtype=float)
    # Each row of the new picture, and the row of the old one it shows.
    src = np.where(out >= low, out, np.where(out <= high - lift, out + lift, low - (low - out) * (low - high) / (low - high + lift)))
    src = np.clip(src, 0, im.height - 1)
    i = np.floor(src).astype(int); j = np.minimum(i + 1, im.height - 1); t = (src - i)[:, None, None]
    b = a[i] * (1 - t) + a[j] * t
    b[..., :3] /= np.maximum(b[..., 3:] / 255, 1e-3)
    return Image.fromarray(np.clip(b, 0, 255).round().astype('uint8'), 'RGBA')


def shrink(im, w, h):
    """Resize with see-through pixels weighing nothing, so no background color creeps into the edges."""
    a = np.array(im).astype(float)
    al = a[..., 3:] / 255
    pre = [Image.fromarray((a[..., c:c + 1] * al)[..., 0].astype('float32'), 'F').resize((w, h), Image.LANCZOS) for c in range(3)]
    al2 = np.clip(np.array(Image.fromarray(a[..., 3].astype('float32'), 'F').resize((w, h), Image.LANCZOS)), 0, 255)
    rgb = np.dstack([np.array(p) for p in pre]) / np.maximum(al2[..., None] / 255, 1e-3)
    al2[al2 < 6] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al2]).round().astype('uint8'), 'RGBA')


def solid(im):
    """The box around the unit itself, without a glow round it (the Spirit Bear, the Pixie)."""
    return Image.fromarray(np.where(np.array(im)[..., 3] >= 200, 255, 0).astype('uint8')).getbbox()


def feet(im):
    """Where a trimmed frame stands: across, the middle of its lower half; down, its bottom."""
    a = np.array(im)[..., 3].astype(float)
    cols = a[im.height // 2:].sum(axis=0)  # the lower half: legs and body, not the spear or the ears
    return float((cols * np.arange(im.width)).sum() / max(cols.sum(), 1)), im.height

review = []
for u in units:
    frames = {f: cut(pairs[f'{u}-{f}']) for f in FRAMES if f'{u}-{f}' in pairs}
    assert 'stand' in frames, f'{u}: the stand frame sets the size'
    base, clear = frames['stand']
    if f'{u}-sheet' in pairs:  # onto canvases big enough for every pose, the stand's too
        laid = boxes(u, pairs[f'{u}-sheet'], base)
        x0, y0 = min(0, *(x for _, x, _ in laid.values())), min(0, *(y for _, _, y in laid.values()))
        size = (max(base.width, *(x + s.width for s, x, _ in laid.values())) - x0, max(base.height, *(y + s.height for s, _, y in laid.values())) - y0)
        def onto(s, x, y):
            c = Image.new('RGBA', size, (0, 0, 0, 0)); c.paste(s, (x - x0, y - y0)); return c
        frames = {'stand': (onto(base, 0, 0), True), **{f: (onto(*v), True) for f, v in laid.items()}}
        base = frames['stand'][0]
    sbox = solid(base) if clear else base.getbbox()  # its size and feet leave a glow out
    fit = SIZE.get(u, FIT)
    k = min(fit[0] / (sbox[2] - sbox[0]), fit[1] / (sbox[3] - sbox[1])) * SCALE2X
    fx, fy = feet(base.crop(sbox))
    fx, fy = FEET_X.get(u, fx + sbox[0]), fy + sbox[1]  # the stand's feet, on the canvas
    meta.setdefault(u, {})
    for f, (whole, _) in frames.items():
        # Shrink the whole canvas, then trim: every frame falls on the same pixels, so what didn't
        # change between Stand and Idle 1 doesn't shimmer.
        if f'{u}-{f}' in BREATH: whole = breathe(whole, **BREATH[f'{u}-{f}'])
        assert whole.size == base.size, f'{u}-{f}: a different size from its stand, so they cannot line up'
        im = shrink(whole, round(whole.width * k), round(whole.height * k))
        box = im.getbbox()
        im = im.crop(box)
        w, h = im.size
        if clear or f.startswith('idle'):
            mx, my = MOVED.get(f'{u}-{f}', (0, 0))
            ax, ay = (fx + mx) * k - box[0], (fy + my) * k - box[1]
        else:
            ax, ay = feet(im)
        ax -= FORWARD.get(u, 0) * SCALE2X
        im.save(os.path.join(OUT, f'{u}-{f}.webp'), 'WEBP', quality=86, method=6)
        meta[u][f] = {'w': w, 'h': h, 'ax': round(ax, 1), 'ay': round(ay, 1) if ay != h else h, 'scale': SCALE2X}
        review.append((f'{u}-{f}', im))
json.dump(meta, open(meta_path, 'w'), indent=1)

# The review sheet: each frame on grass, its anchor marked and its name under it, a unit to a row.
cell = (280, 280)
rows = [[r for r in review if r[0].rsplit('-', 1)[0] == u] for u in units]
sheet = Image.new('RGB', (cell[0] * 7, cell[1] * len(rows)), (60, 130, 70))
draw = ImageDraw.Draw(sheet)
font = ImageFont.load_default(size=22)
for y, row in enumerate(rows):
    for x, (name, im) in enumerate(row):
        u, f = name.rsplit('-', 1)
        m = meta[u][f]
        cx, cy = x * cell[0] + cell[0] // 2, y * cell[1] + cell[1] - 46
        sheet.paste(im, (cx - round(m['ax']), cy - round(m['ay'])), im)
        draw.text((cx, cy + 8), f'{u}: {LABELS[f]}', fill='white', font=font, anchor='ma')
        sheet.paste((255, 220, 80), (cx - 6, cy - 1, cx + 6, cy + 1))
sheet.save(REVIEW)
print(json.dumps({u: {f: (v['w'], v['h']) for f, v in meta[u].items()} for u in units}))
