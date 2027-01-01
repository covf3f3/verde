"""Verde · the units' new attacks, for the rhythm in battle (M5) [Sean 12/30: "creating two additional attack distinct animations for each unit sprite"].

Run:  python3 tools/art/process_moves.py <review.png> <unit>=<sheet> ...
In:   a see-through sheet a unit, three across and two down: Ready, High wind-up, High landing / Wide wind-up, Wide landing, Showing off.
Out:  art/units/<unit>-<high1|high2|wide1|wide2|cheer>.webp, and their places in units.json, beside the seven from process_units.py.

A sheet three across and only one down is a guard (M5b): ready, holding (guard2), hitting back (guard3). It's laid over the stand the same way.

The Ready pose is the stand's own body, so it's laid over the finished stand to find how much smaller the sheet has to be and where its feet go; the
other five move the same way. A sheet's two rows can stand a few pixels apart, so everyone who walks is set down on the ground.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
ARGS = sys.argv[1:]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'art', 'units')
NAMES = ['ready', 'high1', 'high2', 'wide1', 'wide2', 'cheer']
GUARDS = ['guard1', 'guard2', 'guard3']
FLIES = {'drone', 'hornet', 'pixie', 'fairy'}
# How far over a finished stand the Ready pose lies when the search can't tell (a different pose): [scale, x, y], found by eye.
BY_HAND = {}

def shrink(im, w, h):
    a = np.array(im).astype(float); al = a[..., 3:] / 255
    pre = [Image.fromarray((a[..., c] * al[..., 0]).astype('float32'), 'F').resize((w, h), Image.LANCZOS) for c in range(3)]
    al2 = np.clip(np.array(Image.fromarray(a[..., 3].astype('float32'), 'F').resize((w, h), Image.LANCZOS)), 0, 255)
    rgb = np.dstack([np.array(p) for p in pre]) / np.maximum(al2[..., None] / 255, 1e-3); al2[al2 < 6] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al2]).round().astype('uint8'), 'RGBA')
def solid(im, t=200): return Image.fromarray(np.where(np.array(im)[..., 3] >= t, 255, 0).astype('uint8')).getbbox()
def weigh(im):
    a = np.array(im).astype(float); return np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3:] * 2])
def lay(small, big):
    """The scale and place at which `small` best covers `big`, both see-through."""
    B = weigh(big)
    def fit(k):
        s = shrink(small, round(small.width * k), round(small.height * k)); S = weigh(s); n = max(s.size) + max(big.size)
        c = sum(np.fft.irfft2(np.fft.rfft2(B[..., i], (n, n)) * np.conj(np.fft.rfft2(S[..., i], (n, n))), (n, n)) for i in range(4))
        y, x = np.unravel_index(int(c.argmax()), c.shape)
        return ((B ** 2).sum() + (S ** 2).sum() - 2 * c[y, x]) / ((B ** 2).sum() + (S ** 2).sum()), k, (x - n if x > n // 2 else x), (y - n if y > n // 2 else y)
    first = min(fit(k) for k in np.arange(0.12, 0.52, 0.01))[1]
    return min(fit(k) for k in np.arange(first - 0.012, first + 0.0121, 0.003))

EDGE_ = 70  # a spear or a swoosh may reach this far into the next box
def parts(im, down=2):
    """The poses, each whole: a piece that crosses into the next box goes with the box that holds most of it."""
    a = np.array(im); w, h = im.width // 3, im.height // down; EDGE = EDGE_ if down == 2 else round(w * 0.32); lab, n = ndimage.label(a[..., 3] > 0, structure=np.ones((3, 3))); out = []
    ys, xs = np.indices(lab.shape); box = (ys // h).clip(0, down - 1) * 3 + (xs // w).clip(0, 2); best = np.zeros(n + 1, int)
    count = np.stack([np.bincount(lab[box == b], minlength=n + 1) for b in range(3 * down)]); best = count.argmax(axis=0)
    if down == 1: # a guard's bits of leaf and spark go with the body they're nearest to
        size = np.bincount(lab.ravel(), minlength=n + 1); size[0] = 0; big = size > 0.02 * w * h
        bodies = np.where(big[lab], best[lab], -1); far = np.stack([ndimage.distance_transform_edt(bodies != b) for b in range(3)]); own = np.where(lab > 0, bodies, -1)
        bits, m = ndimage.label(ndimage.binary_dilation((lab > 0) & ~big[lab], iterations=max(6, w // 45))); bits = np.where((lab > 0) & ~big[lab], bits, 0) # a puff and the specks round it are one thing, and go together
        if m: to = np.stack([ndimage.mean(far[b], bits, range(1, m + 1)) for b in range(3)]).argmin(0); own = np.where(bits > 0, to[np.maximum(bits, 1) - 1], own)
    else: own = best[lab]
    for b in range(3 * down):
        keep = np.where((own == b)[..., None], a, 0); c = Image.new('RGBA', (w + 2 * EDGE, h + 2 * EDGE)); x, y = b % 3 * w - EDGE, b // 3 * h - EDGE
        c.paste(Image.fromarray(keep.astype('uint8')).crop((x, y, x + w + 2 * EDGE, y + h + 2 * EDGE)), (0, 0)); out.append(c)
    return out

def main():
    review = ARGS[0]; meta = json.load(open(os.path.join(OUT, 'units.json'))); rows = []
    for arg in ARGS[1:]:
        u, path = arg.split('=', 1); im = Image.open(path).convert('RGBA'); a = np.array(im); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3]); a[a[..., 3] == 0] = 0; im = Image.fromarray(a)
        guard = im.width > 2 * im.height; cells = parts(im, 1 if guard else 2); w = cells[0].width
        stand = Image.open(os.path.join(OUT, f'{u}-stand.webp')).convert('RGBA'); m = meta[u]['stand']
        off, k, dx, dy = lay(cells[0], stand)
        if u in BY_HAND: k, dx, dy = BY_HAND[u]
        fx, fy = (m['ax'] - dx) / k, (m['ay'] - dy) / k  # the stand's feet, in a cell
        ground = solid(cells[0])[3]
        print(f'{u}: at {k:.3f} of its size, {off:.0%} left over; feet at {fx:.0f}, {fy:.0f} of {w}; the ground at {ground}')
        row = [(f'{u}-stand', stand, m)]
        for f, c in list(zip(GUARDS if guard else NAMES, cells))[1:]:  # the Ready pose is the stand again, so it only sets the size
            low = solid(c)[3]; gap = low - ground if u not in FLIES and abs(low - ground) <= 26 else 0
            s = shrink(c, round(c.width * k), round(c.height * k)); box = s.getbbox(); s = s.crop(box)
            ax, ay = fx * k - box[0], (fy + gap) * k - box[1]
            s.save(os.path.join(OUT, f'{u}-{f}.webp'), 'WEBP', quality=86, method=6)
            meta[u][f] = {'w': s.width, 'h': s.height, 'ax': round(ax, 1), 'ay': round(ay, 1), 'scale': 2}; row.append((f'{u}-{f}', s, meta[u][f]))
        rows.append(row)
    json.dump(meta, open(os.path.join(OUT, 'units.json'), 'w'), indent=1)
    cw, ch = 300, 300; sheet = Image.new('RGB', (cw * 7, ch * len(rows)), (60, 130, 70)); d = ImageDraw.Draw(sheet)
    for y, row in enumerate(rows):
        for x, (name, im, m) in enumerate(row):
            cx, cy = x * cw + cw // 2 - 20, y * ch + ch - 40
            d.line((x * cw, cy, x * cw + cw, cy), fill=(90, 160, 100)); sheet.paste(im, (round(cx - m['ax']), round(cy - m['ay'])), im); d.text((cx - 60, cy + 12), name, fill='white')
            d.ellipse((cx - 5, cy - 3, cx + 5, cy + 3), fill=(255, 220, 80))
    sheet.save(review)
main()
