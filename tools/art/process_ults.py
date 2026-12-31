"""Verde · the painted close-up for each unit's finishing move (Sean, 12/31; tools: src/game/ultimate.ts, ultPic).

Run:  python3 tools/art/process_ults.py <review.png> drone=<picture> beetle=<picture> ...
Out:  art/ult/<unit>.webp, 640 high (shown about 400 high, so it stays sharp on a bigger screen), cut at the right to what's painted.

- The pictures come see-through, cut off flat at the left and bottom edges on purpose: the screen's edge and the slanted band hide both.
- Heads stick out over the top of the band, so the top edge must not look cut. Where a picture runs into its top edge (an ear, a wing, a leaf,
  the mushroom's cap), `finish_top` rounds the end off: it follows the outline's own direction on both sides and closes it, in the colors just below.
- The Elder Treant's crown runs off the top over more than half the picture: he's a giant, so he gets no room on top. The picture is as tall as the
  space the game has for it, and the crown goes on past the top of the screen (`GIANT`).
- Specks smaller than 40 pixels that float loose are dropped.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'ult')
TALL, ROOM, GIANT = 640, 150, 900


def finish_top(a):
    """`a` is the picture (rows, columns, RGBA) with ROOM empty rows added on top."""
    solid = a[ROOM + 1, :, 3] > 100
    lab, n = nd.label(solid)
    for s in nd.find_objects(lab):
        x0, x1 = s[0].start, s[0].stop - 1
        if x1 - x0 < 8: continue
        def edge(row, near, side):  # where the outline is, that many rows down
            r = a[ROOM + row, :, 3] > 100; x = near
            step = -1 if side == 'l' else 1
            while 0 < x < r.size - 1 and r[x + step] : x += step
            while 0 < x < r.size - 1 and not r[x]: x -= step
            return x
        d = 26
        l, r = np.array([x0 - edge(d, x0, 'l'), -d], float), np.array([x1 - edge(d, x1, 'r'), -d], float)
        l /= np.hypot(*l); r /= np.hypot(*r); reach = min(ROOM * 1.2, (x1 - x0) * 0.62)
        p = [np.array([x0, 0.0]), np.array([x0, 0.0]) + l * reach, np.array([x1, 0.0]) + r * reach, np.array([x1, 0.0])]
        t = np.linspace(0, 1, 60)[:, None]
        curve = (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t ** 2 * p[2] + t ** 3 * p[3]
        big = 4; m = Image.new('L', ((x1 - x0 + 81) * big, (ROOM + 4) * big), 0); q = [((x - x0 + 40) * big, (ROOM + 2 + y) * big) for x, y in curve]
        ImageDraw.Draw(m).polygon(q, fill=255); line = Image.new('L', m.size, 0); w = 9 * big
        ImageDraw.Draw(line).line(q, fill=255, width=w, joint='curve')
        size = (x1 - x0 + 81, ROOM + 4); m, line = (np.array(i.resize(size, Image.LANCZOS), float) / 255 for i in (m, line))
        ink = np.median(np.concatenate([a[ROOM + 2:ROOM + 22, max(0, x0):x0 + 5, :3].reshape(-1, 3), a[ROOM + 2:ROOM + 22, x1 - 4:x1 + 1, :3].reshape(-1, 3)]), axis=0)
        lo, hi = max(0, x0 - 40), min(a.shape[1], x1 + 41); m, line = m[:, lo - (x0 - 40):lo - (x0 - 40) + hi - lo], line[:, lo - (x0 - 40):lo - (x0 - 40) + hi - lo]
        cols = np.clip(np.arange(lo, hi), x0 + 9, x1 - 9)
        for y in range(ROOM + 2):  # the colors under the cut, carried up in reverse
            src = a[ROOM + 3 + min(ROOM - 1, (ROOM + 1 - y))][cols].astype(float)
            inside, edge_ = m[y][:, None], (line[y] * (m[y] > 0))[:, None]
            rgb = src[:, :3] * (1 - edge_) + ink * edge_; al = np.maximum(src[:, 3:] * inside, 255 * line[y][:, None] * (m[y][:, None] > 0.02))
            keep = al[:, 0] > a[y, lo:hi, 3]
            a[y, lo:hi][keep] = np.concatenate([rgb, al], 1)[keep].clip(0, 255)
    return a


def ready(path):
    im = Image.open(path).convert('RGBA'); a = np.array(im)
    assert (a[..., 3] == 0).mean() > 0.2, f'{path}: the background is not see-through'
    lab, n = nd.label(a[..., 3] > 0); size = nd.sum(a[..., 3] > 0, lab, np.arange(n + 1)); a[(size < 40)[lab] & (lab > 0)] = 0
    room = 0 if (a[0, :, 3] > 100).sum() > GIANT else ROOM
    if room: a = finish_top(np.concatenate([np.zeros((ROOM, *a.shape[1:]), a.dtype), a]))
    a[a[..., 3] == 0] = 0
    k = TALL / im.height; h = round((im.height + room) * k)
    full = Image.fromarray(a).convert('RGBa').resize((round(im.width * k), h), Image.LANCZOS).convert('RGBA')
    b = Image.fromarray(((np.array(full)[..., 3] > 6) * 255).astype('uint8')).getbbox()
    return full.crop((0, 0, b[2], h))


if __name__ == '__main__':
    os.makedirs(ROOT, exist_ok=True); done = []
    for arg in sys.argv[2:]:
        unit, path = arg.split('=', 1); im = ready(path); out = os.path.join(ROOT, f'{unit}.webp')
        im.save(out, 'WEBP', quality=82, method=6, alpha_quality=90); done.append((unit, im)); print(unit, im.size, os.path.getsize(out) // 1024, 'KB')
    sheet = Image.new('RGB', (4 * 470, -(-len(done) // 4) * 340), (28, 14, 60))
    for k, (unit, im) in enumerate(done):
        t = im.resize((round(im.width * 330 / im.height), 330), Image.LANCZOS); sheet.paste(t, ((k % 4) * 470 + 4, (k // 4) * 340 + 6), t)
    sheet.save(sys.argv[1])
