"""Verde · the rhythm games outside of battle (M5c) [Sean 12/31, 4:55 PM: "drum games in the other spots that match the theme"; 5:18 PM: "I think this is all the new art"].

Run:  python3 tools/art/process_songs.py <review.png> <name>=<picture> ...
      names: <people>-<laborer|farmer|dancer|banjo> and wand (six poses on a sheet, three across: ready, left, up; right, wind, done), notes (four rows of
      four: a note, the same one lit, a small burst, a big one; for build, wand, harvest and dance), and scene-<build|wand|harvest|dance> (one wide picture)
Out:  art/songs/<name>-<pose>.webp and songs.json; note-<game>.webp (three in a row: a note, lit, and missed); burst-<game>-<1|2>.webp; scene-<game>.webp

STANDS says where each pose stands: the middle of its feet (the wand's: under the glove), in the sheet's pixels over 2.5, read off a grid by eye. So nobody
slides or changes size from one pose to the next. One scale serves everybody, because he drew them all from the townsfolk on one canvas.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'art/songs'
POSES = ['ready', 'left', 'up', 'right', 'wind', 'done']; GAMES = ['build', 'wand', 'harvest', 'dance']
CELL, STAGE, SCALE = 832, 0.317, 1.3  # a sheet's cell; the game's pixels for each of the sheet's; and stored this many times bigger, for the bigger screens
STANDS = {
    'bramble-banjo': [(150, 318), (510, 318), (812, 312), (150, 648), (508, 645), (850, 640)], 'hive-dancer': [(150, 308), (525, 308), (818, 307), (132, 641), (495, 640), (825, 641)],
    'bramble-farmer': [(150, 308), (535, 308), (835, 318), (130, 640), (500, 639), (830, 640)], 'hive-farmer': [(155, 313), (530, 312), (845, 321), (135, 644), (500, 640), (820, 646)],
    'bramble-laborer': [(165, 313), (530, 311), (825, 313), (135, 637), (500, 640), (815, 645)], 'hive-laborer': [(165, 304), (540, 300), (845, 320), (115, 634), (485, 638), (820, 636)],
    'wand': [(175, 311), (530, 306), (840, 311), (150, 636), (445, 601), (790, 646)],
}


def load(path, haze):
    a = np.array(Image.open(path).convert('RGBA')).astype(float); assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < haze, 0, a[..., 3]); return a


def shrink(a, k, size=None):
    """Resize with see-through pixels weighing nothing, so no gray creeps into the edges."""
    size = size or (max(1, round(a.shape[1] * k)), max(1, round(a.shape[0] * k)))
    f = lambda x: np.array(Image.fromarray(x.astype('float32'), 'F').resize(size, Image.LANCZOS))
    al = np.clip(f(a[..., 3]), 0, 255); rgb = np.dstack([f(a[..., c] * a[..., 3] / 255) for c in range(3)]) / np.maximum(al[..., None] / 255, 1e-3); al[al < 5] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype('uint8'), 'RGBA')


def main():
    review, given = sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]); OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / 'songs.json'; meta = json.loads(path.read_text()) if path.exists() else {}; cells = []
    for name, src in given.items():
        if name in STANDS:
            a, k = load(src, 14 if name == 'wand' else 60), STAGE * SCALE
            for i, p in enumerate(POSES):
                X, Y = i % 3 * CELL, i // 3 * CELL; c = a[Y:Y + CELL, X:X + CELL]; im = shrink(c, k); b = im.getbbox(); sx, sy = STANDS[name][i]
                im = im.crop(b); im.save(OUT / f'{name}-{p}.webp', quality=74, method=6, alpha_quality=75)
                meta[f'{name}-{p}'] = {'w': im.width, 'h': im.height, 'ax': round((sx * 2.5 - X) * k - b[0], 1), 'ay': round((sy * 2.5 - Y) * k - b[1], 1), 'scale': SCALE}; cells.append((f'{name}-{p}', im, meta[f'{name}-{p}']))
        elif name == 'notes':
            a = load(src, 6); q = a.shape[0] // 4
            for r, g in enumerate(GAMES):
                get = lambda n: a[r * q:(r + 1) * q, n * q:(n + 1) * q]
                box = np.where(get(0)[..., 3] > 200); cx, cy = (box[1].min() + box[1].max()) / 2, {'dance': 270, 'harvest': 272}.get(g, (box[0].min() + box[0].max()) / 2); wide = box[1].max() - box[1].min(); k = 128 / wide; h = 105 / k  # the round part, 128 of a 210 frame across, like the gold one
                strip = Image.new('RGBA', (630, 210))
                for n in (0, 1, 2):
                    src2 = get(min(n, 1) if n < 2 else 0).copy()
                    pad = np.zeros((q * 3, q * 3, 4)); pad[q:2 * q, q:2 * q] = src2; x0, y0 = round(q + cx - h), round(q + cy - h); s = round(2 * h); f = pad[y0:y0 + s, x0:x0 + s]
                    if n == 2: lum = f[..., :3] @ [0.3, 0.59, 0.11]; f = np.dstack([(lum * m * 0.72 + 26) for m in (1, 1, 1.06)] + [f[..., 3]])  # missed: gone gray
                    strip.paste(shrink(f, 0, (210, 210)), (n * 210, 0))
                strip.save(OUT / f'note-{g}.webp', quality=80, method=6); cells.append((f'note-{g}', strip, None))
                for n in (1, 2): im = shrink(get(n + 1), 0, (300, 300) if n == 2 else (220, 220)); im.save(OUT / f'burst-{g}-{n}.webp', quality=70, method=6, alpha_quality=70); cells.append((f'burst-{g}-{n}', im, None))
        elif name.startswith('scene-') and name[6:] in GAMES:
            im = Image.open(src).convert('RGB'); w, h = im.size; t = round(w * 9 / 16); im = im.crop((0, max(0, (h - t) // 2), w, max(0, (h - t) // 2) + min(h, t))).resize((1366, 768), Image.LANCZOS); im.save(OUT / f'{name}.webp', quality=80, method=6); cells.append((name, im.convert('RGBA'), None))
        else: sys.exit(f'no such picture: {name}')
    path.write_text(json.dumps(meta, separators=(',', ':')))
    print(len(cells), 'pictures,', sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB in all')
    # the review sheet: everybody on their own spot, over a line for the floor
    cw, ch = 330, 330; big = Image.new('RGBA', (cw * 6, ch * -(-len(cells) // 6)), (118, 132, 156, 255)); d = ImageDraw.Draw(big)
    for i, (n, im, m) in enumerate(cells):
        X, Y = i % 6 * cw, i // 6 * ch
        if m: d.line([(X, Y + 290), (X + cw, Y + 290)], fill=(60, 60, 80)); d.line([(X + 165, Y), (X + 165, Y + ch)], fill=(60, 60, 80)); s = 0.82; t = im.resize((round(im.width * s), round(im.height * s))); big.alpha_composite(t, (max(0, round(X + 165 - m['ax'] * s)), max(0, round(Y + 290 - m['ay'] * s))))
        else: t = im.copy(); t.thumbnail((cw - 10, ch - 30)); big.alpha_composite(t, (X + 5, Y + 5))
        d.text((X + 4, Y + ch - 14), n, fill=(255, 255, 255))
    big.convert('RGB').save(review)


main()
