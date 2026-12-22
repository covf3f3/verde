"""Verde · the frames: Sean's screen frame, panel frame and title ribbon (12/21).

Run:  python3 tools/art/process_frames.py screen=<picture> panel=<picture> ribbon=<picture>
Out:  art/frame/screen.webp, panel.webp, ribbon.webp (all see-through).

- screen: the frame drawn round the whole 1024 x 576 game. The picture's corners, middle ornaments and
  sprigs are kept at one size (K) and set round a rectangle a little bigger than the game, with the gold
  rail drawn between them, so nothing is stretched. dom.ts leaves room for it round the stage (FRAME).
- panel: the four corners pulled together with a short bit of rail between them, for CSS border-image.
- ribbon: cut to its edges; CSS stretches only its plain middle.
"""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'frame')
os.makedirs(ROOT, exist_ok=True)
SCALE = 2  # stored pixels to a stage pixel


def load(p):
    a = np.array(Image.open(p).convert('RGBA'))
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    return Image.fromarray(a)


def small(im, k):
    """Shrunk with its colors weighted by how solid they are, so see-through pixels don't darken the edges."""
    a = np.array(im).astype(np.float32); a[..., :3] *= a[..., 3:] / 255
    size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
    ch = [np.array(Image.fromarray(a[..., c]).resize(size, Image.LANCZOS)) for c in range(4)]
    al = np.clip(ch[3], 0, 255); rgb = [np.where(al > 0, np.clip(c * 255 / np.maximum(al, 1), 0, 255), 0) for c in ch[:3]]
    return Image.fromarray(np.stack([*rgb, al], -1).round().astype('uint8'))


def save(im, name, **kw):
    out = os.path.join(ROOT, name + '.webp')
    im.save(out, 'WEBP', method=6, **kw)
    print(name, im.size, os.path.getsize(out) // 1024, 'KB')


for arg in sys.argv[1:]:
    kind, src = arg.split('=', 1)
    im = load(src)
    if kind == 'screen':
        assert im.size == (1672, 941), 'measured on the 1672 x 941 picture'
        K = 0.36 * SCALE                       # the ornaments' size on the stage: 0.36
        L, R, T, B = 45, 1627, 48, 892         # the middle of each rail in the picture
        X, Y = 12, -3                          # the rails stand 12 outside the game's sides, 3 inside its top and bottom
        PX, PY = 18, 16                        # room outside the rails for leaves
        W, H = 1024 + 2 * (X + PX), 576 + 2 * (Y + PY)
        out = Image.new('RGBA', (W * SCALE, H * SCALE), (0, 0, 0, 0))
        left, right, top, bot = PX * SCALE, (W - PX) * SCALE, PY * SCALE, (H - PY) * SCALE
        # The plain rails, stretched along their length only, from corner to corner.
        cut = round(60 * K)
        for box, at in (((300, T - 12, 560, T + 13), 'top'), ((300, B - 12, 560, B + 13), 'bot'), ((L - 12, 380, L + 13, 410), 'left'), ((R - 12, 380, R + 13, 410), 'right')):
            q = small(im.crop(box), K)
            if at in ('top', 'bot'): q = q.resize((right - left - 2 * cut, q.height)); out.alpha_composite(q, (left + cut, (top if at == 'top' else bot) - q.height // 2))
            else: q = q.resize((q.width, bot - top - 2 * cut)); out.alpha_composite(q, ((left if at == 'left' else right) - q.width // 2, top + cut))
        put = lambda box, rx, ry, x, y: (lambda q: out.paste(q, (round(x - (rx - box[0]) * K), round(y - (ry - box[1]) * K)), q))(small(im.crop(box), K))
        for bx, x0, x1 in ((L, 0, 272), (R, 1400, 1672)):
            put((x0, 0, x1, 222), bx, T, left if bx == L else right, top)
            put((x0, 728, x1, 941), bx, B, left if bx == L else right, bot)
        mid, vm = (left + right) / 2, (top + bot) / 2
        for ry, y0, y1, y in ((T, 0, 86, top), (B, 845, 925, bot)):
            put((780, y0, 892, y1), 836, ry, mid, y)
            for sx, x0, x1, f in ((664, 604, 722, 0.32), (1012, 952, 1072, 0.68)): put((x0, y0, x1, y1), sx, ry, left + (right - left) * f, y)
        for rx, x0, x1, x in ((L, 0, 84, left), (R, 1588, 1672, right)):
            put((x0, 412, x1, 512), rx, 462, x, vm)
            for sy, y0, y1, f in ((320, 270, 370, 0.33), (598, 546, 650, 0.67)): put((x0, y0, x1, y1), rx, sy, x, top + (bot - top) * f)
        save(out, 'screen', quality=88)
    elif kind == 'panel':
        im = im.crop(im.getbbox()); C, M = 96, 24
        w, h = im.size
        out = Image.new('RGBA', (2 * C + M, 2 * C + M))
        for sx, dx, sw in ((0, 0, C), (w // 2, C, M), (w - C, C + M, C)):
            for sy, dy, sh in ((0, 0, C), (h // 2, C, M), (h - C, C + M, C)):
                out.paste(im.crop((sx, sy, sx + sw, sy + sh)), (dx, dy))
        save(small(out, 0.5), 'panel', lossless=True)  # corners 48 pixels, middle 12
    elif kind == 'ribbon':
        im = im.crop(im.getbbox())
        print('ribbon cut to', im.size, 'plain from 345 to', im.width - 345)
        # The middle is plain: keep a short stretch of it.
        E, M = 350, 40
        out = Image.new('RGBA', (2 * E + M, im.height))
        out.paste(im.crop((0, 0, E, im.height)), (0, 0))
        out.paste(im.crop((im.width // 2, 0, im.width // 2 + M, im.height)), (E, 0))
        out.paste(im.crop((im.width - E, 0, im.width, im.height)), (E + M, 0))
        save(small(out, 0.4), 'ribbon', quality=92)  # ends 140 pixels, 156 tall
