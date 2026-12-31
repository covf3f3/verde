"""Verde · the math facts' own plant, statue and cups, and the practice arena (M5) [Sean 12/31].

Run:  python3 tools/art/process_drums.py <review.png> sheet=<picture> arena=<picture>   (either one, or both)
Out:  art/plants/facts-3, -4, -5 (half grown, in bud, in bloom), art/statues/facts, art/trophies/drums and arena, and art/battle/arena, all .webp

One sheet of two rows of three: three ages of a drumstick allium, then the cricket's statue, the drums' cup and the arena's cup. Each goes in the same box,
at the same size, as the ones from process_plants, process_statues and process_trophies, so they stand in line with the rest.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from process_gear import cut, shrink
from process_icons import load
import process_plants as plants, process_statues as statues, process_trophies as cups

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
CUP = 0.276  # these cups' discs sit a little higher than the first six's, so they're drawn a little smaller: the disc's middle comes out at process_trophies.DISC


def main(review, given):
    shown = []
    if 'sheet' in given:
        a = load(given['sheet'], 150); parts = cut(a, 2, 3)
        for n, b in zip((3, 4, 5), parts):
            im = plants.stand(b, plants.SOIL / plants.soil(b)[1]); im = Image.fromarray(np.array(shrink(np.array(im).astype(float), round(plants.W * plants.SHOWN / plants.H), plants.SHOWN)))
            im.save(os.path.join(ROOT, 'plants', f'facts-{n}.webp'), quality=84, method=6); shown.append((f'facts-{n}', im)); shown.append((f'addsub-{n}', Image.open(os.path.join(ROOT, 'plants', f'addsub-{n}.webp')).convert('RGBA')))
        b = parts[3]; h, w = b.shape[:2]; k = min((statues.H - 4) / h, (statues.W - 4) / w); im = shrink(b, round(w * k), round(h * k)); box = Image.new('RGBA', (statues.W, statues.H))
        box.paste(im, ((statues.W - im.width) // 2, statues.H - 2 - im.height)); box.save(os.path.join(ROOT, 'statues', 'facts.webp'), quality=88, method=6); shown.append(('statue', box)); shown.append(('mulw', Image.open(os.path.join(ROOT, 'statues', 'mulw.webp')).convert('RGBA')))
        for shelf, b in zip(('drums', 'arena'), parts[4:]):
            h, w = b.shape[:2]; k = CUP * 593 / h; im = shrink(b, round(w * k), round(h * k)); box = Image.new('RGBA', (cups.S, cups.S)); foot = np.nonzero(np.asarray(im)[-12:, :, 3].max(axis=0) > 128)[0]
            box.paste(im, (round(cups.S / 2 - (foot[0] + foot[-1]) / 2), cups.S - 2 - im.height)); box.save(os.path.join(ROOT, 'trophies', f'{shelf}.webp'), quality=90, method=6)
            d = ImageDraw.Draw(box); d.rectangle([74, cups.DISC * cups.S - 26, 126, cups.DISC * cups.S + 26], outline='red'); shown.append((shelf, box))
        shown.append(('math', Image.open(os.path.join(ROOT, 'trophies', 'math.webp')).convert('RGBA')))
    if 'arena' in given:
        im = Image.open(given['arena']).convert('RGB').resize((1366, 768), Image.LANCZOS); im.save(os.path.join(ROOT, 'battle', 'arena.webp'), quality=80, method=6); shown.append(('arena', im.convert('RGBA')))
    sheet = Image.new('RGB', (6 * 250, -(-len(shown) // 6) * 270), '#4a6a4a'); d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(shown):
        t = im.copy(); t.thumbnail((244, 244)); x, y = i % 6 * 250, i // 6 * 270; sheet.paste(t, (x + (250 - t.width) // 2, y + 246 - t.height), t); d.text((x + 8, y + 252), name, fill='white')
    sheet.save(review); print(len(shown), 'shown')


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], dict(x.split('=', 1) for x in sys.argv[2:]))
