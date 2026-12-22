"""Verde · the Bramble quarry's frame, moved onto the right ground (12/21).

Gemini drew three of the quarry's four stages on a diamond of grass, but its frame on the old fenced
plot. This keeps the frame's shed and crane and puts the other stages' ground under them, so the
ground doesn't jump as the quarry goes up. All four pictures line up pixel for pixel.

Run:  python3 tools/art/quarry_frame.py <frame> <nearly-done> <finished> <out.png>
Then: python3 tools/art/process_buildings.py bramble-quarry-1=... bramble-quarry-2=<out.png> ...
"""
import sys
import numpy as np
from PIL import Image, ImageDraw

F, N, D = (np.array(Image.open(p).convert('RGBA')) for p in sys.argv[1:4])
H, W = F.shape[:2]


def area(*pts):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(list(pts), fill=255)
    return np.array(m) > 0


yy, xx = np.mgrid[:H, :W]
out = np.zeros_like(F)
# The ground: the finished stage's left corner (bush, wall), the nearly-done stage's front and right.
left = (xx < 345) & (yy > 560) | (xx < 163) & (yy > 515)
out[left] = D[left]
right = ((xx >= 345) & (yy >= 600)) | (yy >= 794) | ((xx >= 612) & (yy >= 440) & ~((xx < 632) & (yy < 530)))
out[right] = N[right]
# The frame's crane, and its shed down to the foot of the walls.
crane = area((612, 290), (872, 290), (872, 470), (612, 470)) & ~((xx < 632) & (yy > 400))
shed = area((150, 440), (255, 325), (530, 238), (632, 408), (612, 445), (612, 622), (560, 612), (440, 600), (436, 655), (380, 695),
            (340, 700), (300, 690), (262, 700), (225, 690), (235, 640), (195, 628), (195, 585), (165, 585), (165, 450))
pile = (xx >= 612) & (xx < 640) & (yy >= 440) & (yy < 540)
for m in (crane, shed, pile): out[m] = F[m]
# The old plot's back wall shows behind the shed: out it goes.
behind = area((198, 481), (255, 481), (330, 508), (198, 566)) | ((xx < 172) & (yy > 476) & (yy < 560))
out[behind] = 0
gap = area((505, 470), (583, 437), (583, 520), (505, 480))
out[gap] = N[gap]
Image.fromarray(out).save(sys.argv[4])
