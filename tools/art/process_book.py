#!/usr/bin/env python3
"""
Verde · the spellbook (M4e) [Sean 12/30, 3:19 PM: "an animated spell book turning for the spellbook in game to have smooth animation, as well as
improved ribbons and base art"].

Three pictures: the open book on green (1920 by 1080), a sheet of six ribbons on magenta, and a page turning on green (a GIF: 640 by 360, 30 frames).

Only the page that turns is taken from the animation, with its shadow. Everything else is see-through, so the sharp book stays put and the words on
the pages under it show until the page covers them. In each frame two outlines were traced by hand: FRONT, the part of the page still facing the
student (its words are on it), and BACK, the part that has turned over. The shadow is worked out from how much darker the book got.

  python3 tools/art/process_book.py <review.png> book=… ribbons=… turn=…
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageSequence
from scipy import ndimage

OUT = Path(__file__).resolve().parents[2] / 'art' / 'book'
KINDS = ['town', 'global', 'summon', 'combat', 'across', 'hex']
S = 320  # the spine, and the book's feet are at (320, 284)
FOOT, HEAD = (320, 284), (320, 116)
# (frame: outline of the page still face up; outline of what has turned over). Curves are smoothed between «|» corners, written as None.
low = lambda *p: [*p, (380, 273), (360, 275), (340, 278), (330, 281), FOOT]
FRONT = {
    1: [HEAD, (340, 109), (380, 109), (420, 110), (460, 112), (500, 113), (540, 114), (565, 113), None, (566, 140), (566, 170), (566, 200), (565, 235), (564, 269), None, (545, 273), (525, 276), (500, 277), (460, 279), (440, 277), (400, 274), (380, 274), (360, 277), (340, 279), (330, 281), FOOT],
    2: [HEAD, (340, 109), (380, 109), (420, 110), (460, 111), (500, 112), (540, 113), (565, 112), None, (566, 140), (566, 180), (566, 210), (564, 235), (560, 260), None, (545, 265), (525, 271), (500, 276), (470, 277), (440, 276), (420, 275), (395, 273), (380, 274), (360, 277), (340, 279), (330, 282), FOOT],
    3: [HEAD, (340, 109), (380, 108), (420, 109), (460, 111), (500, 112), (540, 110), (565, 109), None, (566, 130), (565, 160), (564, 185), (562, 205), (561, 220), (556, 232), (548, 242), (538, 250), (521, 260), (500, 268), (480, 272), (460, 274), (440, 274), (420, 274), (400, 273), (380, 273), (360, 276), (340, 278), (330, 281), FOOT],
    4: [HEAD, (340, 109), (380, 108), (420, 108), (460, 110), (500, 110), (540, 108), (565, 106), None, (565, 125), (564, 150), (562, 175), (560, 200), (557, 210), (550, 220), (540, 225), None, (530, 239), (516, 250), (500, 260), (480, 267), (460, 270), (440, 272), (420, 272), (400, 272), (380, 272), (360, 274), (340, 277), (330, 280), FOOT],
    5: [HEAD, (340, 109), (380, 108), (420, 107), (460, 108), (500, 106), (530, 103), (561, 99), None, (562, 115), (560, 135), (559, 155), (555, 177), (551, 192), (545, 202), (537, 207), (524, 210), None, (515, 224), (505, 238), (495, 248), (480, 257), (465, 262), (450, 266), (435, 269), (420, 270), (400, 271), (380, 271), (360, 273), (340, 277), (330, 280), FOOT],
    6: [HEAD, (340, 110), (360, 108), (400, 106), (440, 104), (480, 102), (500, 100), (520, 97), (540, 92), (555, 88), None, (554, 103), (551, 120), (549, 135), (545, 150), (540, 162), (533, 172), (525, 179), (515, 183), (505, 186), (495, 185), None, (491, 198), (487, 212), (481, 227), (470, 241), (455, 252), (440, 260), (420, 265), (400, 268), (380, 270), (360, 273), (340, 276), (330, 280), FOOT],
    7: [HEAD, (340, 109), (360, 107), (400, 104), (440, 101), (460, 100), (480, 97), (500, 93), (520, 87), (535, 81), (544, 78), None, (543, 95), (540, 110), (538, 121), (533, 135), (525, 148), (515, 158), (505, 164), (495, 168), (483, 171), (468, 172), None, (467, 185), (466, 198), (463, 212), (460, 226), (453, 238), (440, 250), (425, 256), (410, 261), (390, 266), (380, 267), (360, 271), (340, 276), (330, 280), FOOT],
    8: [HEAD, (340, 109), (360, 105), (381, 103), (400, 100), (420, 98), (440, 95), (460, 90), (480, 83), (500, 74), (510, 68), (520, 61), None, (517, 78), (513, 92), (508, 102), (501, 113), (495, 121), (487, 130), (475, 138), (460, 144), (440, 152), (426, 157), None, (428, 172), (431, 190), (432, 205), (432, 222), (430, 232), (424, 243), (415, 252), (400, 259), (383, 263), (360, 271), (340, 276), (328, 281), FOOT],
    9: [HEAD, (340, 109), (360, 104), (380, 101), (400, 97), (420, 93), (440, 87), (460, 79), (475, 71), (488, 60), (497, 50), None, (492, 66), (486, 80), (478, 94), (470, 104), (462, 111), (452, 119), (440, 127), (425, 135), (410, 143), (392, 151), None, (399, 165), (405, 181), (410, 203), (413, 224), (412, 233), (407, 243), (398, 252), (388, 258), (378, 260), (360, 267), (340, 274), (328, 280), FOOT],
    10: [HEAD, (340, 109), (355, 105), (365, 101), (385, 95), (400, 91), (420, 84), (440, 74), (455, 63), (463, 51), (467, 41), None, (464, 50), (457, 66), (447, 82), (435, 93), (420, 104), (405, 116), (390, 126), (375, 137), (358, 147), None, (366, 161), (376, 175), (384, 190), (390, 203), (394, 215), (395, 222), (394, 232), (391, 241), (385, 251), (375, 257), (360, 264), (345, 270), (333, 277), FOOT],
    11: [HEAD, (340, 107), (354, 100), None, (360, 150), (369, 226), None, (369, 236), (366, 245), (358, 253), (347, 260), (337, 266), (328, 275), FOOT],
    12: [(320, 190), (332, 203), (340, 213), (350, 224), (355, 238), (353, 248), (347, 258), (335, 269), (327, 276), FOOT],
    13: [(320, 222), (330, 235), (335, 248), (333, 258), (328, 268), (320, 283)],
    14: [(320, 238), (324, 248), (326, 258), (323, 268), (320, 283)],
}
BACK = {
    6: [(495, 185), (505, 186), (518, 183), None, (500, 207), (481, 227), None, (487, 212), (491, 198), (495, 185)],
    7: [(468, 172), (483, 171), (495, 168), (508, 163), None, (500, 174), (480, 200), (460, 226), None, (463, 212), (466, 198), (467, 185), (468, 172)],
    8: [(426, 157), (440, 152), (460, 144), (475, 138), (487, 130), (498, 118), None, (482, 146), (459, 182), (447, 202), (432, 222), None, (432, 205), (431, 190), (428, 172), (426, 157)],
    9: [(392, 151), (410, 143), (425, 135), (440, 127), (452, 119), (462, 111), (474, 100), None, (468, 114), (460, 132), (450, 147), (440, 165), (430, 185), (420, 205), (413, 224), None, (412, 210), (408, 195), (405, 181), (399, 165), (392, 151)],
    10: [(358, 147), (375, 137), (390, 126), (405, 116), (420, 104), (435, 93), (447, 82), (457, 66), (467, 41), None, (464, 54), (459, 68), (455, 78), (451, 90), (447, 100), (443, 112), (432, 135), (425, 152), (415, 175), (406, 198), (395, 222), None, (394, 215), (390, 203), (384, 190), (376, 175), (366, 161), (358, 147)],
    11: [(310, 147), (318, 137), (330, 124), (345, 109), (355, 99), (370, 80), (383, 64), (395, 50), (403, 36), (410, 23), None, (415, 35), (417, 50), (413, 68), (407, 82), (403, 98), (400, 115), (396, 135), (391, 155), (385, 175), (380, 198), (376, 215), (369, 229), None, (366, 219), (358, 207), (350, 196), (340, 183), (332, 172), (325, 168), (318, 158), (310, 147)],
    12: [(274, 152), (283, 141), (292, 128), (300, 117), (312, 102), (326, 86), (340, 62), (350, 50), (358, 31), (367, 17), None, (375, 27), (382, 38), (385, 50), (385, 62), (382, 80), (379, 98), (377, 115), (373, 140), (369, 165), (365, 185), (361, 205), (358, 222), (354, 239), None, (350, 224), (340, 213), (332, 203), (320, 191), (310, 182), (297, 172), (285, 161), (274, 152)],
    13: [(227, 166), None, (233, 155), (241, 139), (247, 126), (258, 101), (270, 75), (280, 57), (284, 49), (290, 35), (298, 15), None, (310, 22), (322, 31), (334, 42), (343, 53), (348, 65), (350, 78), (349, 88), (346, 105), (344, 130), (342, 160), (340, 190), (338, 215), (336, 240), (334, 256), (328, 268), None, (333, 255), (330, 235), (322, 222), (312, 214), (300, 204), (285, 195), (270, 187), (255, 180), (240, 173), (227, 166)],
    14: [(199, 177), None, (204, 163), (210, 147), (220, 118), (229, 95), (236, 76), (242, 60), (247, 42), (254, 20), None, (262, 22), (275, 27), (290, 34), (302, 41), (314, 51), (323, 62), (329, 73), (331, 85), (330, 100), (329, 130), (328, 170), (327, 200), (327, 230), (326, 255), (322, 270), None, (322, 252), (318, 238), (310, 229), (298, 219), (285, 210), (270, 203), (255, 197), (240, 193), (222, 186), (210, 181), (199, 177)],
    15: [(176, 188), None, (177, 179), (183, 159), (190, 137), (196, 110), (200, 87), (205, 69), (208, 60), (211, 45), (215, 27), None, (230, 31), (245, 36), (260, 41), (275, 47), (290, 55), (302, 64), (311, 74), (317, 85), (320, 98), (321, 115), None, (320, 200), (320, 280), None, (317, 262), (313, 250), (304, 239), (293, 229), (280, 220), (265, 214), (250, 209), (235, 204), (220, 199), (205, 195), (190, 192), (176, 188)],
    16: [(147, 201), None, (149, 187), (152, 165), (156, 140), (159, 115), (161, 95), (163, 80), (166, 60), (170, 41), None, (185, 43), (200, 46), (220, 51), (240, 57), (260, 64), (275, 71), (290, 80), (302, 90), (312, 102), (320, 117), None, (320, 284), None, (315, 274), (308, 263), (300, 252), (288, 242), (275, 233), (260, 226), (240, 219), (220, 214), (200, 210), (186, 207), (172, 205), (160, 203), (147, 201)],
    17: [(131, 207), None, (133, 185), (136, 160), (139, 135), (140, 110), (142, 90), (144, 70), (145, 51), None, (165, 53), (180, 55), (200, 59), (220, 64), (240, 69), (260, 75), (280, 85), (297, 96), (308, 105), (320, 117), None, FOOT, None, (310, 271), (300, 261), (290, 253), (270, 243), (250, 234), (230, 227), (210, 221), (190, 216), (172, 213), (145, 210), (131, 207)],
    18: [(114, 213), None, (114, 190), (115, 165), (116, 140), (116, 120), (117, 100), (117, 80), (118, 63), None, (140, 64), (160, 66), (180, 68), (200, 72), (220, 76), (240, 81), (260, 87), (280, 95), (300, 104), (312, 111), (320, 117), None, FOOT, None, (307, 272), (295, 264), (280, 257), (260, 250), (240, 243), (220, 236), (200, 230), (180, 225), (155, 219), (138, 217), (125, 215), (114, 213)],
    19: [(106, 217), None, (105, 195), (106, 170), (106, 145), (105, 125), (106, 105), (106, 85), (107, 69), None, (125, 70), (145, 72), (165, 74), (185, 77), (205, 80), (225, 84), (245, 89), (265, 95), (280, 100), (295, 106), (308, 111), (320, 117), None, FOOT, None, (310, 277), (300, 271), (285, 264), (268, 257), (245, 251), (225, 245), (205, 239), (185, 233), (165, 228), (147, 224), (130, 221), (118, 219), (106, 217)],
    20: [(100, 218), None, (98, 195), (97, 170), (97, 145), (96, 122), (97, 105), (97, 90), (97, 73), None, (115, 75), (135, 77), (155, 79), (175, 81), (200, 85), (225, 90), (245, 94), (262, 99), (280, 102), (295, 106), (308, 111), (320, 117), None, FOOT, None, (312, 280), (303, 275), (290, 269), (275, 263), (258, 258), (235, 253), (215, 249), (195, 244), (175, 238), (155, 232), (138, 227), (125, 226), (112, 222), (100, 218)],
    21: [(94, 222), None, (93, 205), (92, 185), (91, 165), (90, 145), (88, 125), (89, 112), (88, 100), (88, 77), None, (105, 79), (120, 81), (140, 85), (160, 87), (180, 90), (200, 93), (220, 97), (240, 100), (260, 102), (280, 106), (295, 108), (308, 112), (320, 117), None, FOOT, None, (312, 281), (300, 276), (285, 271), (270, 267), (252, 263), (235, 261), (215, 257), (195, 253), (175, 249), (160, 245), (145, 240), (130, 235), (117, 231), (105, 226), (94, 222)],
    22: [(92, 227), None, (90, 210), (88, 190), (87, 170), (86, 150), (85, 130), (86, 112), (85, 98), (85, 78), None, (100, 82), (120, 86), (140, 90), (160, 94), (180, 97), (205, 99), (230, 101), (255, 103), (275, 106), (295, 109), (308, 112), (320, 117), None, FOOT, None, (312, 281), (300, 277), (285, 273), (270, 269), (252, 266), (240, 265), (220, 262), (195, 259), (175, 255), (155, 250), (140, 246), (125, 240), (110, 236), (100, 231), (92, 227)],
    23: [(87, 236), None, (85, 220), (84, 200), (82, 180), (82, 160), (81, 140), (82, 122), (80, 110), (81, 83), None, (95, 87), (110, 91), (125, 94), (140, 97), (160, 100), (180, 101), (205, 103), (230, 104), (255, 106), (275, 107), (295, 110), (308, 112), (320, 117), None, FOOT, None, (312, 282), (300, 278), (285, 274), (270, 271), (250, 269), (238, 269), (215, 268), (190, 266), (170, 263), (150, 259), (135, 255), (120, 250), (105, 245), (95, 240), (87, 236)],
    24: [(84, 241), None, (82, 225), (81, 205), (80, 185), (79, 165), (78, 145), (79, 120), (78, 108), (79, 88), None, (92, 91), (108, 95), (125, 98), (145, 101), (165, 103), (190, 104), (220, 106), (250, 107), (275, 108), (295, 110), (308, 112), (320, 117), None, FOOT, None, (312, 282), (300, 278), (285, 275), (270, 272), (250, 271), (238, 270), (215, 270), (190, 269), (165, 266), (145, 263), (130, 259), (115, 255), (101, 250), (92, 245), (84, 241)],
    25: [(81, 250), None, (79, 235), (78, 215), (77, 195), (77, 175), (76, 155), (77, 135), (75, 118), (77, 93), None, (90, 96), (105, 98), (120, 100), (140, 104), (160, 106), (190, 107), (220, 107), (250, 107), (275, 109), (295, 111), (308, 113), (320, 117), None, FOOT, None, (312, 282), (300, 279), (285, 276), (270, 274), (250, 272), (237, 272), (215, 272), (190, 272), (165, 271), (145, 268), (130, 265), (115, 261), (102, 259), (90, 254), (81, 250)],
    26: [(77, 258), None, (75, 245), (75, 225), (74, 200), (74, 170), (74, 145), (75, 135), (73, 115), (74, 100), None, (88, 100), (100, 102), (115, 105), (135, 108), (160, 109), (190, 109), (220, 108), (250, 108), (275, 109), (295, 111), (308, 113), (320, 117), None, FOOT, None, (312, 282), (300, 279), (285, 276), (270, 274), (250, 273), (235, 273), (205, 274), (175, 274), (150, 273), (130, 271), (115, 269), (100, 266), (88, 262), (77, 258)],
    27: [(76, 263), None, (74, 245), (74, 220), (73, 195), (73, 170), (74, 145), (73, 125), (74, 105), None, (90, 107), (105, 108), (125, 109), (150, 111), (175, 111), (205, 109), (235, 109), (260, 109), (280, 110), (295, 112), (308, 113), (320, 117), None, FOOT, None, (312, 282), (300, 279), (285, 276), (270, 274), (250, 273), (235, 273), (205, 274), (175, 275), (150, 275), (130, 274), (115, 272), (97, 270), (85, 267), (76, 263)],
    28: [(76, 269), None, (74, 250), (74, 220), (73, 195), (73, 170), (74, 145), (73, 125), (74, 109), None, (90, 110), (110, 111), (130, 112), (150, 112), (175, 111), (205, 109), (235, 109), (260, 109), (280, 110), (295, 112), (308, 113), (320, 117), None, FOOT, None, (312, 282), (300, 279), (285, 276), (270, 274), (250, 273), (235, 273), (205, 275), (175, 277), (150, 277), (130, 277), (115, 276), (97, 275), (85, 272), (76, 269)],
}


def smooth(path):
    """The traced points, curved from corner to corner (Catmull-Rom)."""
    runs, run = [], []
    for p in path:
        if p is None:
            last = run[-1]; runs.append(run); run = [last]
        else: run.append(p)
    runs.append(run)
    out = []
    for r in runs:
        q = [r[0], *r, r[-1]]
        for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
            for t in np.linspace(0, 1, 6, endpoint=False):
                out.append(tuple(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
        out.append(r[-1])
    return out


def mask(paths, size, z=6):
    im = Image.new('L', (size[0] * z, size[1] * z), 0); d = ImageDraw.Draw(im)
    for p in paths: d.polygon([((x + 0.0) * z, (y + 0.0) * z) for x, y in p], fill=255)
    return np.asarray(im.resize(size, Image.BOX)).astype(float) / 255


def spread(rgb, good):
    """Every pixel outside `good` takes the color of the nearest one inside, so no edge keeps the green or the page beneath it."""
    i = ndimage.distance_transform_edt(~good, return_distances=False, return_indices=True)
    return rgb[i[0], i[1]]


def keyed(rgb, key, near=70, far=150):
    a = rgb.astype(float); d = np.sqrt(((a - key) ** 2).sum(2)); alpha = np.clip((d - near) / (far - near), 0, 1)
    solid = ndimage.binary_erosion(alpha > 0.98, iterations=1)
    return np.dstack([spread(rgb, solid), (alpha * 255).round().astype(np.uint8)])


def main():
    review = sys.argv[1]; src = dict(x.split('=', 1) for x in sys.argv[2:])
    OUT.mkdir(parents=True, exist_ok=True)
    # ---- the open book
    book = np.asarray(Image.open(src['book']).convert('RGB')); k = keyed(book, np.array([0, 255, 0]))
    ys, xs = np.where(k[..., 3] > 128); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    cut = Image.fromarray(k[y0:y1, x0:x1]); cut.save(OUT / 'book.webp', quality=90, method=6)
    W, H = cut.size
    # ---- where the animation's book lies on it
    fr = [np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(Image.open(src['turn']))]
    g0 = cv2.cvtColor(fr[0], cv2.COLOR_RGB2GRAY).astype(np.float32); g1 = cv2.cvtColor(np.asarray(Image.fromarray(book).resize((640, 360), Image.LANCZOS)), cv2.COLOR_RGB2GRAY).astype(np.float32)
    M = np.array([[0.957, 0, 13.6], [0, 0.957, 6.2]], np.float32)  # from the animation to the picture, both at 640 by 360
    _, M = cv2.findTransformECC(g0, g1, M, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 400, 1e-7), None, 5)
    sx, sy, tx, ty = float(M[0, 0]) * 3, float(M[1, 1]) * 3, float(M[0, 2]) * 3 - x0, float(M[1, 2]) * 3 - y0
    print('book', W, H, 'animation → book', M.round(4).tolist())
    lay = lambda p: ((p[0] * sx + tx) / W, (p[1] * sy + ty) / H)  # in parts of the book
    # ---- the page, and its shadow
    lum = lambda a: a.astype(float) @ np.array([0.3, 0.59, 0.11])
    L0 = ndimage.gaussian_filter(lum(fr[0]), 1.0); size = (640, 360); cells, fronts = [], {}
    red = (fr[0][..., 1].astype(int) - fr[0][..., 0]) < 40  # the book, not the green
    onbook = ndimage.binary_erosion(red & (L0 > 70), iterations=1); onbook[:, :52] = onbook[:, 590:] = False
    ink = np.array([42, 36, 28.0])
    page = (slice(150, 240), slice(350, 540)); sharp = np.asarray(Image.fromarray(book).resize((640, 360), Image.BOX)).astype(float)
    tint = sharp[page].mean((0, 1)) / fr[0][page].astype(float).mean((0, 1)); print('the page is matched to the book by', tint.round(3))
    for i in range(1, 29):
        paths = [smooth(p[i]) for p in (FRONT, BACK) if i in p]; m = mask(paths, size)
        f = fr[i].astype(int); green = f[..., 1] - np.maximum(f[..., 0], f[..., 2]); m = m * np.clip(1 - (green - 25) / 60, 0, 1)
        rgb = cv2.bilateralFilter(fr[i], 5, 28, 2.2)  # the GIF's speckles
        sure = (m > 0.99) & (green < 6)
        rgb = spread(rgb, ndimage.binary_erosion(sure, iterations=1) if i <= 5 else ndimage.binary_erosion(sure, iterations=2)).astype(float)
        rgb[..., 1] = np.maximum(rgb[..., 1], (rgb[..., 0] + rgb[..., 2]) / 2)  # the GIF's few colors turned some of the page's dark side pink
        rgb = np.clip(rgb * tint, 0, 255)
        sh = np.clip((L0 - ndimage.gaussian_filter(lum(fr[i]), 0.8)) / np.maximum(L0 - ink @ [0.3, 0.59, 0.11], 60), 0, 0.8)
        sh = np.where(onbook & (sh > 0.1), sh, 0)
        lab, n = ndimage.label(ndimage.binary_opening(sh > 0.3, iterations=2)); core = ndimage.binary_dilation(lab > 0, iterations=7)
        sh = ndimage.gaussian_filter(np.where(core, sh, 0), 0.8)
        under = ndimage.binary_dilation(m > 0.02, iterations=2)  # the shadow runs in under the page's edge, so no light line shows between them
        inner = core & ~under; sh = np.where(under & core, spread(sh[..., None], inner)[..., 0] if inner.any() else 0, sh)
        a = m + sh * (1 - m); c = (rgb * m[..., None] + ink * (sh * (1 - m))[..., None]) / np.maximum(a, 1e-4)[..., None]
        out = np.dstack([np.clip(c, 0, 255), a * 255]).round().astype(np.uint8)
        yy, xx = np.where(a > 0.02); box = (xx.min(), yy.min(), xx.max() + 1, yy.max() + 1)
        cells.append((Image.fromarray(out).crop(box), box))
        if i in FRONT and i <= 11: fronts[i] = [tuple(round(v, 3) for v in lay(p)) for p in smooth(FRONT[i])[::3]]
    # ---- packed on one sheet, tallest first
    order = sorted(range(len(cells)), key=lambda k: -cells[k][0].height); SW, x, y, row, at = 2048, 0, 0, 0, {}
    for k in order:
        w, h = cells[k][0].size
        if x + w + 2 > SW: x, y, row = 0, y + row + 2, 0
        at[k] = (x, y); x += w + 2; row = max(row, h)
    sheet = Image.new('RGBA', (SW, y + row))
    for k, (x, y) in at.items(): sheet.paste(cells[k][0], (x, y))
    sheet.save(OUT / 'turn.webp', quality=82, method=6)
    frames = [[*at[k], *cells[k][0].size, *(round(v, 4) for v in (*lay(cells[k][1][:2]), *(b - a for a, b in zip(lay(cells[k][1][:2]), lay(cells[k][1][2:])))))] for k in range(len(cells))]
    # ---- the ribbons, and a stone-gray one for travel (the seventh kind)
    rib = np.asarray(Image.open(src['ribbons']).convert('RGB')); q = keyed(rib, np.array([255, 0, 255]), 90, 170)
    lab, n = ndimage.label(q[..., 3] > 128); boxes = sorted([b for b in ndimage.find_objects(lab) if (b[1].stop - b[1].start) > 100], key=lambda b: b[1].start)
    assert len(boxes) == 6, len(boxes)
    pics = {kind: q[b[0].start:b[0].stop, b[1].start:b[1].stop] for kind, b in zip(KINDS, boxes)}
    hsv = cv2.cvtColor(pics['global'][..., :3], cv2.COLOR_RGB2HSV).astype(float); thread = (hsv[..., 0] < 45) & (hsv[..., 1] > 60)  # the gold thread stays gold
    gray = hsv.copy(); gray[..., 0] = 105; gray[..., 1] *= 0.22; gray[..., 2] *= 0.92
    pics['road'] = np.dstack([cv2.cvtColor(np.where(thread[..., None], hsv, gray).clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB), pics['global'][..., 3]])
    for kind, p in pics.items(): Image.fromarray(p).resize((188, 75), Image.LANCZOS).save(OUT / f'ribbon-{kind}.webp', quality=92, method=6)
    (OUT / 'book.json').write_text(json.dumps({'size': [W, H], 'frames': frames, 'fronts': [[list(p) for p in fronts[i]] for i in range(1, 12)]}, separators=(',', ':')) + '\n')
    # ---- a sheet to look at
    rv = Image.new('RGB', (4 * 520, 7 * 300 + 90), '#241a47'); small = cut.resize((460, round(460 * H / W)), Image.LANCZOS)
    for k, (cell, _) in enumerate(cells):
        f = frames[k]; X, Y = (k % 4) * 520 + 30, (k // 4) * 300 + 100
        rv.paste(small, (X, Y), small); c = cell.resize((round(f[6] * small.width), round(f[7] * small.height)), Image.LANCZOS); rv.paste(c, (X + round(f[4] * small.width), Y + round(f[5] * small.height)), c)
        ImageDraw.Draw(rv).text((X, Y - 60), str(k + 1), fill='white')
    for j, kind in enumerate(['road', *KINDS]): p = Image.open(OUT / f'ribbon-{kind}.webp'); rv.paste(p, (j * 200 + 10, 7 * 300 + 8), p)
    rv.save(review); print({p.name: p.stat().st_size for p in OUT.iterdir()}, sheet.size)


main()
