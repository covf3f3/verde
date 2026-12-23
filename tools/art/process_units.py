"""Verde · battle units: cut each frame out, size a unit's frames together, and mark its feet.

Run:  python3 tools/art/process_units.py <out-dir> <review.png> unit-frame=<picture> ...
      e.g. drone-stand=a.png drone-step=b.png ... (frames: stand, step, strike, hit, flee, idle1, idle2)
      Always give the stand: it sets the size and the feet. Frames not given stay as they are.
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

The source pictures are Sean's masters and stay out of the repo (art/README.md).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from rembg import remove, new_session

OUT, REVIEW = sys.argv[1], sys.argv[2]
FIT = (84, 76)  # the stand frame fits this many screen pixels (w, h); stored at 2x
# Units bigger or smaller than that, by how big they are in the story. A hex is 69 wide and rows are
# 60 apart; past about 100 tall, a unit in the top row would reach well over the bar above the field.
SIZE = {'treant': (104, 102), 'spirit-bear': (92, 90), 'pixie': (62, 62), 'dragonling': (98, 90), 'goblin': (74, 72),
        'golem': (100, 94), 'beetle': (98, 80), 'badger': (88, 86), 'mushroom': (66, 66), 'newt': (86, 64), 'fairy': (70, 68)}
# Where Gemini slid the whole unit over to make room for something (the newt's tongue): how far, in picture pixels.
MOVED = {'newt-strike': (-88, -4)}
# Where a big shield pulls the middle of the body off its feet: the feet's own middle, in picture pixels.
FEET_X = {'badger': 505}
# An Idle 1 that came back the same as its stand (the badger's, 12/23: only its smile changed) would look
# frozen, so it takes a breath here: from `low` up to `high` the body stretches, and all above rises `lift`.
BREATH = {'badger-idle1': {'low': 800, 'high': 400, 'lift': 18}}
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
        _session = _session or new_session('isnet-anime')
        im = remove(im.convert('RGB'), session=_session)
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # drop the faint haze
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a), clear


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
