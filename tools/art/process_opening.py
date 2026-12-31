"""Verde · the storybook opens (M5c) [Sean 12/31, 4:43 PM: "clean up the transition between the book opening and the start of the global enchantment…
Might be another animated gif job for Gemini, since the spellbook turned out looking spectacular"; his animation came six minutes later].

Run:  python3 tools/art/process_opening.py <review.png> <video of the book closing, on flat blue>
Out:  play/popup/opening.webp, FRAMES moments on one sheet, and src/game/opening.ts, which says where each one is and where it goes, in parts of the open book.

He was asked for the book **closing**, starting from the open book the game already has (play/popup/open.webp, 1180 of 1920 across). Played backward, it
opens, and it can't miss: its last moment is that picture. The moments are picked so the book moves about as far from each one to the next. The shut
book is kept sharp, because it's looked at; the rest go by.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage
ROOT = Path(__file__).resolve().parents[2]
SHUT, OPEN, FRAMES, SMALL, WIDE = 196, 20, 34, 0.62, 4096  # the video's frames where the book is shut and where it starts to move; the sheet's width
PUT = (370, 1920, 1180)  # where the open book was on the picture he started from: its left side, that picture's width, and the book's


def keyed(rgb, key, near=60, far=135):
    """Off the blue, with no blue left on the edges: every edge pixel takes the color of the nearest solid one."""
    a = rgb.astype(float); alpha = np.clip((np.sqrt(((a - key) ** 2).sum(2)) - near) / (far - near), 0, 1)
    blue = a[..., 2] - np.maximum(a[..., 0], a[..., 1]); alpha = np.where(blue > 90, np.minimum(alpha, np.clip(1 - (blue - 90) / 70, 0, 1)), alpha)
    lab, n = ndimage.label(alpha > 0.5); big = ndimage.sum(alpha > 0.5, lab, range(1, n + 1))
    keep = ndimage.binary_dilation(np.isin(lab, 1 + np.where(big > 60)[0]), iterations=2); alpha = alpha * keep
    solid = ndimage.binary_erosion(alpha > 0.98, iterations=2) & (blue < 25)
    i = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True); near_solid = rgb[i[0], i[1]]
    edge = (~solid)[..., None]
    return np.dstack([np.where(edge, near_solid, rgb), (alpha * 255).round()]).astype(np.uint8)


def main():
    review, video = sys.argv[1:3]
    v = cv2.VideoCapture(video); fr = []
    while True:
        ok, f = v.read()
        if not ok: break
        fr.append(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
    key = np.median(np.concatenate([f[:40].reshape(-1, 3) for f in fr[::20]]), 0); H, W = fr[0].shape[:2]; print(len(fr), 'frames', W, H, 'blue', key)
    # how far the book moves from one frame to the next, and moments an even way apart
    small = [cv2.GaussianBlur(cv2.resize(f, (320, 180), interpolation=cv2.INTER_AREA), (0, 0), 1.5).astype(float) for f in fr]
    step = np.array([0.0] + [np.abs(small[k] - small[k - 1]).mean() for k in range(OPEN + 1, SHUT + 1)]); step = np.minimum(step, np.percentile(step, 92)); far = np.cumsum(step + step.mean() * 0.35); far /= far[-1]
    pick = [OPEN + int(np.argmin(np.abs(far - t))) for t in np.linspace(1, 0, FRAMES)]; pick = sorted(set(pick), reverse=True); print('moments', pick)
    # the open book, in the video's pixels
    o = Image.open(ROOT / 'play/popup/open.webp'); s = W / PUT[1]; bw = PUT[2] * s; bh = round(o.height * PUT[2] / o.width) * s; bx, by = PUT[0] * s, (1080 - 50) * s - bh
    k0 = keyed(fr[0], key); ys, xs = np.where(k0[..., 3] > 128); print('the open book: put at', [round(x, 1) for x in (bx, by, bx + bw, by + bh)], 'found at', [int(x) for x in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)])
    cells, meta = [], []
    for n, i in enumerate(pick):
        k = keyed(fr[i], key); ys, xs = np.where(k[..., 3] > 8); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        im = Image.fromarray(k[y0:y1, x0:x1], 'RGBA'); q = 1 if n == 0 else SMALL
        if q != 1:
            a = np.asarray(im).astype(float); al = a[..., 3:] / 255; w, h = round(im.width * q), round(im.height * q)
            pre = cv2.resize(np.dstack([a[..., :3] * al, a[..., 3:]]), (w, h), interpolation=cv2.INTER_AREA); im = Image.fromarray(np.dstack([np.clip(pre[..., :3] / np.maximum(pre[..., 3:] / 255, 1e-3), 0, 255), pre[..., 3]]).round().astype(np.uint8), 'RGBA')
        cells.append(im); meta.append([(x0 - bx) / bw, (y0 - by) / bh, (x1 - x0) / bw, (y1 - y0) / bh])
    # packed in rows, tallest first
    at, x, y, row = {}, 0, 0, 0
    for n in sorted(range(len(cells)), key=lambda n: -cells[n].height):
        c = cells[n]
        if x + c.width + 2 > WIDE: x, y, row = 0, y + row + 2, 0
        at[n] = (x, y); x += c.width + 2; row = max(row, c.height)
    sheet = Image.new('RGBA', (WIDE, y + row)); [sheet.paste(c, at[n]) for n, c in enumerate(cells)]
    out = ROOT / 'play/popup/opening.webp'; sheet.save(out, quality=64, method=6, alpha_quality=70); print('sheet', sheet.size, out.stat().st_size // 1024, 'KB', round(sheet.width * sheet.height * 4 / 1e6), 'MB in memory')
    rows = [[*at[n], *cells[n].size, *[round(float(z), 4) for z in meta[n]]] for n in range(len(cells))]
    (ROOT / 'src/game/opening.ts').write_text('/** Made by tools/art/process_opening.py: where each moment of the storybook opening is on its sheet (x, y, w, h), and where it goes, in parts of the open book (x, y, w, h). */\nexport const MOMENTS: [number, number, number, number, number, number, number, number][] = [\n' + ''.join(f"  [{', '.join(str(z) for z in r)}],\n" for r in rows) + '];\n')
    # the review sheet: on dark, on pale
    tw, th = 320, 230; big = Image.new('RGB', (tw * 6, th * -(-len(cells) // 6)), (30, 24, 60)); back = Image.new('RGB', (tw, th), (222, 228, 236))
    for n, c in enumerate(cells):
        X, Y = n % 6 * tw, n // 6 * th
        if (n % 6 + n // 6) % 2: big.paste(back, (X, Y))
        k = tw * 0.9 / 1.02; mx, my, mw, mh = meta[n]; t = c.resize((max(1, round(mw * k)), max(1, round(mh * k * bh / bw))), Image.LANCZOS); big.paste(t, (X + round(tw * 0.05 + mx * k), Y + round(th - 8 - (1 - my) * k * bh / bw)), t)
    big.save(review)


main()
