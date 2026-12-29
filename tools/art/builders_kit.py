"""Verde · a builder's kit cut out of Sean's own pictures (12/28), to fill the stages he hasn't painted.

Run:  python3 tools/art/builders_kit.py cut foundation=<bramble-hall3-1> beams=<hive-hall2-2> roof=<bramble-hall2-3>
      python3 tools/art/builders_kit.py build <level>=<its own full-size picture> ...
Out:  cut:   tools/art/kit/*.png, each piece on its own: lumber, stones, a sawhorse, a wheelbarrow, a post, a scaffold, a crane.
      build: art/buildings/<name>-<stage>.webp for each stage in MADE: the building as it is now, with the pieces round it.
A stage Sean paints later replaces a made one: process_upgrades.py writes the same file (take it out of MADE then).
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.join(HERE, 'kit'); ROOT = os.path.join(HERE, '..', '..', 'art', 'buildings')
# piece: (picture, box, where it surely is (polygons), what surely isn't it (polygons)), in the picture's own pixels
CUT = {
    'lumber': ('foundation', (222, 848, 384, 966), [[(240, 880), (290, 864), (366, 910), (366, 928), (310, 942), (240, 898)]], []),
    'stones': ('foundation', (398, 868, 546, 972), [[(412, 918), (480, 882), (530, 908), (530, 940), (500, 958), (440, 954), (412, 930)]], []),
    'sawhorse': ('foundation', (148, 782, 246, 878), [[(164, 795), (232, 822), (230, 830), (164, 804)]], []),
    'barrow': ('foundation', (590, 862, 718, 968), [[(612, 894), (650, 884), (690, 906), (650, 930), (616, 916)]], []),
    'post': ('foundation', (43, 294, 64, 624), None, []),
    # timber only, piece by piece: three poles, two platforms, a rail and a ladder
    'scaffold': ('roof', (22, 516, 192, 830), 'wood', [[(29, 524), (41, 524), (41, 746), (29, 746)], [(66, 516), (78, 516), (78, 734), (66, 734)], [(155, 586), (168, 586), (168, 690), (155, 690)],
        [(24, 562), (61, 542), (186, 601), (186, 622), (168, 628), (24, 573)], [(24, 642), (60, 623), (160, 673), (155, 697), (24, 652)], [(26, 714), (76, 695), (77, 704), (28, 724)], [(112, 580), (151, 594), (105, 817), (64, 802)]]),
    'crane': ('beams', (560, 100, 724, 352), 'keep', [[(562, 190), (590, 140), (650, 104), (690, 104), (690, 180), (724, 195), (724, 240), (700, 262), (624, 262), (624, 200), (616, 224), (594, 224), (590, 204), (578, 200), (574, 188)]]),
}


def cut(args):
    src = dict(a.split('=', 1) for a in args); os.makedirs(KIT, exist_ok=True)
    for name, (pic, (x0, y0, x1, y1), sure, never) in CUT.items():
        a = np.array(Image.open(src[pic]).convert('RGBA')); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3]); c = a[y0:y1, x0:x1].copy(); h, w = c.shape[:2]
        off = lambda ps: [(np.array(p) - (x0, y0)).astype(np.int32) for p in ps]
        if isinstance(sure, str):  # only what's inside the shapes; for timber, only its own browns
            z = np.zeros((h, w), np.uint8); [cv2.fillPoly(z, [p], 1) for p in off(never)]
            if sure == 'wood':
                r, g, bl = (c[..., k].astype(int) for k in range(3)); z &= ((((r >= bl + 48) & (r >= g + 14)) | ((r < 78) & (r >= bl))) & ~((r > 225) & (g > 170))).astype(np.uint8)
                z = cv2.morphologyEx(z, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(z, connectivity=8)
                for k in range(1, n):
                    if st[k][4] < 40: z[lab == k] = 0
            c[z == 0, 3] = 0; never = []
        elif sure is not None:  # it stands on grass: find its edge
            m = np.full((h, w), cv2.GC_PR_BGD, np.uint8); green = (c[..., 1].astype(int) > c[..., 0].astype(int) + 8); m[~green] = cv2.GC_PR_FGD; m[green] = cv2.GC_BGD
            for p in off(sure): cv2.fillPoly(m, [p], cv2.GC_FGD)
            m[:2], m[-2:], m[:, :2], m[:, -2:] = [cv2.GC_BGD] * 4
            cv2.grabCut(cv2.cvtColor(c[..., :3], cv2.COLOR_RGB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
            keep = ((m == 1) | (m == 3)).astype(np.uint8)
            n, lab, st, _ = cv2.connectedComponentsWithStats(keep, connectivity=8); big = 1 + int(np.argmax(st[1:, 4])); keep = (lab == big).astype(np.uint8)
            c[..., 3] = np.minimum(c[..., 3], keep * 255)
        for p in off(never): cv2.fillPoly(z := np.zeros((h, w), np.uint8), [p], 1); c[z > 0, 3] = 0
        im = Image.fromarray(c); im = im.crop(im.getbbox()); im.save(os.path.join(KIT, name + '.png'), optimize=True); print(name, im.size)



# stage: (the level it is now, its feet's level, pieces behind it, pieces in front of it); a piece: (name, x of its middle, y of its foot, scale, turned round)
# in the pixels of the finished level's own 1024 x 1024 picture
SUPPLIES = [('sawhorse', 150, 915, 1, 0), ('lumber', 290, 985, 1.05, 0), ('stones', 455, 1000, 1, 0), ('barrow', 850, 935, 1.05, 0)]
SMALL = ([('post', 100, 730, 1, 0), ('post', 208, 470, .9, 0), ('post', 800, 440, .9, 0), ('post', 925, 740, 1, 0)], SUPPLIES)
WIDE = ([('post', 66, 640, 1, 0), ('post', 208, 470, .9, 0), ('post', 800, 440, .9, 0), ('post', 958, 650, 1, 0)], SUPPLIES)
BOARDS = [('lumber', 290, 985, 1.05, 0), ('stones', 455, 1000, .85, 0)]
MADE = {
    'hive-hall2-1': ('hive-hall', *SMALL), 'bramble-hall2-1': ('bramble-hall', *SMALL), 'bramble-hall4-1': ('bramble-hall3', *WIDE),
    'bramble-hall2-2': ('bramble-hall', [('crane', 660, 262, 1.15, 0)], [('scaffold', 125, 835, 1.1, 0), ('scaffold', 890, 800, 1.1, 1), *BOARDS]),
    'bramble-hall3-2': ('bramble-hall2', [('crane', 640, 296, 1.15, 0)], [('scaffold', 100, 835, 1.1, 0), ('scaffold', 925, 800, 1.1, 1), *BOARDS]),
    'bramble-hall4-2': ('bramble-hall3', [('crane', 660, 262, 1.15, 0), ('crane', 330, 330, 1, 1)], [('scaffold', 100, 835, 1.1, 0), ('scaffold', 925, 800, 1.1, 1), *BOARDS]),
    'bramble-dwelling2-1': ('bramble-dwelling', [('post', 170, 740, .9, 0), ('post', 330, 520, .8, 0), ('post', 720, 520, .8, 0), ('post', 880, 730, .9, 0)], [('sawhorse', 165, 860, .9, 0), ('lumber', 330, 905, .95, 0), ('barrow', 660, 900, .9, 0)]),
    'bramble-dwelling2-2': ('bramble-dwelling', [('crane', 640, 250, 1.15, 0)], [('scaffold', 215, 790, 1, 0), ('scaffold', 840, 780, 1, 1), ('lumber', 330, 905, .95, 0), ('stones', 650, 900, .75, 0)]),
}


def build(args):
    now = dict(a.split('=', 1) for a in args); path = os.path.join(ROOT, 'buildings.json'); meta = json.load(open(path)); M = 160
    for name, (ref, back, front) in MADE.items():
        a = np.array(Image.open(now[ref]).convert('RGBA')); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3]); done = Image.fromarray(a); bb, r = done.getbbox(), meta[ref]
        c = Image.new('RGBA', (1024 + 2 * M, 1024 + 2 * M))
        def put(ps):
            for piece, x, y, k, turned in ps:
                im = Image.open(os.path.join(KIT, piece + '.png')).convert('RGBa'); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
                if turned: im = im.transpose(Image.FLIP_LEFT_RIGHT)
                c.alpha_composite(im, (round(M + x - im.width / 2), round(M + y - im.height)))
        put(back); c.alpha_composite(done, (M, M)); put(front)
        g = r['w'] / (bb[2] - bb[0]); box = c.getbbox(); W, H = round((box[2] - box[0]) * g), round((box[3] - box[1]) * g); out = os.path.join(ROOT, name + '.webp')
        c.crop(box).convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA').save(out, 'WEBP', quality=84, method=6)
        meta[name] = {'w': W, 'h': H, 'ax': round((M + (bb[0] + bb[2]) / 2 - box[0]) * g, 1), 'ay': round((M + bb[3] - box[1]) * g, 1), 'scale': r['scale']}; print(name, W, H, os.path.getsize(out) // 1024, 'KB')
    json.dump(dict(sorted(meta.items())), open(path, 'w'), indent=1)


if __name__ == '__main__':
    if sys.argv[1] == 'cut': cut(sys.argv[2:])
    else: build(sys.argv[2:])
