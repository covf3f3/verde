"""Verde · the spells' icons and their pictures in the spellbook (M5) [Sean 12/30: "Spells all need their own special art and icons for the spellbook"].

Run:  python3 tools/art/process_spells.py <review.png> icons-1=<picture> … icons-7=… book-1=… … book-8=… icon-doom-bolt=… book-doom-bolt=…
      Any of them, in any order: what isn't given keeps what's there.
Out:  art/spells/<spell>.webp (a square icon) and art/spellbook/<spell>.webp (ink and watercolor on white: the game lays it on the page like ink)

The names are the game's own ids (spells.ts), and for the rivals' spells their names in rivals.ts, made plain.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from process_gear import cut, shrink

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ICONS = {1: 'bountiful-earth busy-hands golden-pollen blossom-festival stonesong homeward', 2: 'stubborn-weeds butterfingers magpie-moon droopy-petals crumblestone spellbreaker',
         3: 'thornskin rally lightning befuddle roots unravel', 4: 'clean-sweep wallflowers pixies spirit-bear treant olive-branch', 5: 'endless-summer moonlit-roads aurora-ward creeping-mist royal-nectar a-small-toll',
         6: 'the-long-winter sleepy-moss sticky-honey sweet-talk everybody-bow owl-watch', 7: 'candle-guard hidden-doors snowball-towers power casting asleep'}
BOOK = {1: 'bountiful-earth busy-hands golden-pollen blossom-festival', 2: 'stonesong homeward thornskin rally', 3: 'lightning befuddle roots unravel', 4: 'clean-sweep wallflowers spellbreaker olive-branch',
        5: 'pixies spirit-bear treant stubborn-weeds', 6: 'butterfingers magpie-moon droopy-petals crumblestone', 7: 'sleepy-moss sticky-honey sweet-talk everybody-bow', 8: 'owl-watch candle-guard hidden-doors snowball-towers'}
ICON, PAGE = 128, 460

def save(im, folder, name, q=88):
    os.makedirs(os.path.join(ROOT, 'art', folder), exist_ok=True); im.save(os.path.join(ROOT, 'art', folder, f'{name}.webp'), quality=q, method=6)
def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(float); assert (a[..., 3] < 24).mean() > 0.1, f'{path} is not see-through'
    a[..., 3] = np.where(a[..., 3] < 40, 0, a[..., 3]); return a
def square(a):
    """One thing, whole, in the middle of a square with a hair of room."""
    ys, xs = np.nonzero(a[..., 3] > 60); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w = b.shape[:2]; n = round(max(h, w) * 1.04); out = np.zeros((n, n, 4)); y, x = (n - h) // 2, (n - w) // 2
    out[y:y + h, x:x + w] = b; return shrink(out, ICON, ICON)
def plain_spires(im):
    """The owls' town came with crosses on its two spires. The game's art has no religious symbols, so the arms go and a plain point stays."""
    k = im.size[0] / 1932; a = np.array(im)
    for x, y, arm in ((388.8, 331, 4.6), (628.2, 312.4, 5.2)):
        x, y, arm, tall = round(x * k), round(y * k), round(arm * k), round(2.6 * k)
        for lo, hi in ((x - arm, x - 1), (x + 2, x + arm + 1)): a[y - tall:y + tall, lo:hi] = a[y - tall - 3 * tall:y + tall - 3 * tall, lo - arm:hi - arm] if lo < x else a[y - tall - 3 * tall:y + tall - 3 * tall, lo + arm:hi + arm]
    return Image.fromarray(a)
def paper(im):
    """A watercolor: cropped to its ink with a margin, and the paper round it made truly white, so nothing of its edge shows on the page."""
    a = np.array(im.convert('RGB')).astype(float); ink = ndimage.binary_opening(a.min(axis=2) < 236, iterations=2); ys, xs = np.nonzero(ink); m = round(max(a.shape) * 0.015)
    a = a[max(0, ys.min() - m):ys.max() + m, max(0, xs.min() - m):xs.max() + m]; a = np.clip(a * 255 / 249, 0, 255); h, w = a.shape[:2]; s = PAGE / max(h, w)
    return Image.fromarray(a.round().astype('uint8')).resize((round(w * s), round(h * s)), Image.LANCZOS)

def main():
    review, shown = sys.argv[1], []
    def keep(im, folder, name, q=88): save(im, folder, name, q); shown.append((name, im))
    for arg in sys.argv[2:]:
        k, path = arg.split('=', 1); kind, what = k.split('-', 1)
        if kind == 'icon': keep(square(load(path)), 'spells', what)
        elif kind == 'icons':
            for name, b in zip(ICONS[int(what)].split(), cut(load(path))): keep(square(b), 'spells', name)
        elif what.isdigit():
            im = Image.open(path).convert('RGB'); im = plain_spires(im) if what == '8' else im; w, h = im.size
            for i, name in enumerate(BOOK[int(what)].split()): keep(paper(im.crop((w // 2 * (i % 2), h // 2 * (i // 2), w // 2 * (i % 2 + 1), h // 2 * (i // 2 + 1)))), 'spellbook', name, 82)
        else: keep(paper(Image.open(path)), 'spellbook', what, 82)
    cols = 6; cw, ch = 240, 260; out = Image.new('RGB', (cols * cw, ch * ((len(shown) + cols - 1) // cols)), (236, 220, 180)); d = ImageDraw.Draw(out)
    for i, (n, im) in enumerate(shown):
        x, y = i % cols * cw, i // cols * ch; t = im.copy(); t.thumbnail((cw - 20, ch - 40)); d.text((x + 8, y + 4), n, fill='black'); out.paste(t, (x + 10, y + 24), t if t.mode == 'RGBA' else None)
    out.save(review); print(len(shown), 'pictures')
main()
