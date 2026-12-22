"""Verde · the events' pictures (M2p) [Sean 12/22]: two for each event, what happens (1) and how it turns out well (2).

Run:  python3 tools/art/process_events.py <review.png> <event>-<1|2>=<picture> ...
Out:  play/events/<event>-<1|2>.webp

They load from jsDelivr pinned to the commit that holds them (EVENTS_REF in src/game/eventart.ts), like the
music, and never ride in the game file: 50 of them would double it. After adding pictures: commit them, then
point EVENTS_REF at that commit and list the event in PAINTED with its middle.

The game shows each picture whole, so nothing is cropped here. The review sheet marks the tall middle part
(PAINTED's `at`) that stays beside the problem: the main character should be inside it.
"""
import json, os, re, sys
from PIL import Image, ImageDraw

SIZE = (1344, 756)  # 16:9, a little over the widest a student Chromebook shows (about 1,100 pixels)
QUALITY = 82
STRIP = 196 / 330  # the tall middle part's shape on the problem screen (eventview.ts, .evstrip)
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')

def middles():
    src = open(os.path.join(ROOT, 'src/game/eventart.ts'), encoding='utf8').read() if os.path.exists(os.path.join(ROOT, 'src/game/eventart.ts')) else ''
    return {m[0].strip("'"): [int(m[1]), int(m[2])] for m in re.findall(r"^  ('?[\w-]+'?): \[(\d+), (\d+)\]", src, re.M)}

def main(review, pairs):
    at, cells = middles(), []
    for pair in sorted(pairs):
        name, path = pair.split('=', 1)
        if not re.fullmatch(r'[a-z-]+-[12]', name): sys.exit(f'not an event picture: {name}')
        im = Image.open(path).convert('RGB')
        if abs(im.width / im.height - 16 / 9) > 0.02: sys.exit(f'{name} is {im.size}, not 16:9')
        im = im.resize(SIZE, Image.LANCZOS) if im.size != SIZE else im
        out = os.path.join(ROOT, 'play/events', f'{name}.webp')
        im.save(out, 'WEBP', quality=QUALITY, method=6)
        event, k = name.rsplit('-', 1)
        mid = at.get(event, [50, 50])[int(k) - 1]
        t = im.resize((672, 378)); d = ImageDraw.Draw(t); w = 378 * STRIP; x = (672 - w) * mid / 100
        d.rectangle([x, 1, x + w, 376], outline='#ffcf4d', width=3); d.rectangle([0, 0, 190, 18], fill='black'); d.text((4, 3), f'{name}  {os.path.getsize(out) // 1024} KB', fill='white')
        cells.append(t)
    sheet = Image.new('RGB', (672 * 2 + 8, (378 + 8) * ((len(cells) + 1) // 2)), 'white')
    for i, t in enumerate(cells): sheet.paste(t, ((i % 2) * 680, (i // 2) * 386))
    sheet.save(review)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2:])
