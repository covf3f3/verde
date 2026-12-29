"""Verde · what stands near in a town painting (12/28), so the sea, the woods and the hills can pass behind it.

Run:  python3 tools/art/near_mask.py <Sean's painting of the Bramble town>
Out:  tools/art/near-bramble.png (white: the lawn, bushes, flowers, trunks and vines; black: sky, hills and far fields).

The shapes below are only hints, in the painting's own pixels: the middles of near things, and what's surely far. OpenCV's
GrabCut finds the edges between, a piece at a time, because near and far on the hazy left look alike to one model for the
whole picture. Vines and ferns are picked out by how dark they are. A new painting needs its own hints.
"""
import os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw

b=np.array(Image.open(sys.argv[1]).convert('RGB')); H,W=b.shape[:2]
def poly(ps):
    m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
    for p in ps: d.polygon([tuple(q) for q in p],fill=255)
    return np.array(m)>0
# surely near: the lawn, the middles of the bushes, the trunks; surely far: sky, hills, the far fields
near=poly([[(0,250),(230,250),(330,238),(480,222),(600,212),(640,196),(860,196),(880,212),(1030,220),(1180,240),(1300,262),(1493,262),(1493,640),(0,640)],
 [(0,60),(34,40),(60,30),(44,70),(28,110),(20,160),(26,225),(0,225)], [(1440,40),(1493,30),(1493,215),(1470,235),(1468,160),(1458,100)],
 [(178,215),(182,205),(205,202),(236,215),(236,235),(190,235)], [(238,195),(258,170),(290,165),(318,175),(332,200),(330,232),(250,232)], [(345,195),(372,188),(395,200),(395,222),(345,222)],
 [(496,195),(545,176),(575,192),(575,210),(500,208)], [(920,195),(950,178),(985,190),(985,210),(925,206)],[(1070,190),(1095,185),(1115,200),(1112,220),(1070,216)],[(1145,185),(1175,172),(1205,178),(1222,205),(1215,232),(1150,230)],[(1240,205),(1262,198),(1290,215),(1290,240),(1245,240)],[(1315,240),(1390,235),(1415,250),(1300,262)]])
far=poly([[(470,0),(1185,0),(1185,60),(1290,95),(1395,90),(1400,130),(1380,185),(1330,190),(1235,185),(1190,150),(1130,160),(1050,172),(1000,164),(880,172),(860,184),(640,184),(610,160),(530,155),(480,172),(470,160),(400,158),(330,158),(230,150),(210,185),(130,190),(70,175),(60,150),(110,130),(160,90),(330,30),(330,0)]])
maybe=np.full((H,W),cv2.GC_PR_BGD,np.uint8); maybe[near]=cv2.GC_FGD; maybe[far]=cv2.GC_BGD
bg=np.zeros((1,65)); fg=np.zeros((1,65)); out=maybe.copy()
# piece by piece: the light on the left makes near and far there look alike to one model for the whole picture
res=near.copy()
for x0,x1 in ((0,200),(170,480),(440,680),(820,1060),(1010,1330),(1230,1493)):
    m=maybe[90:290,x0:x1].copy(); cv2.grabCut(cv2.cvtColor(b[90:290,x0:x1],cv2.COLOR_RGB2BGR),m,None,bg*0,fg*0,8,cv2.GC_INIT_WITH_MASK); res[90:290,x0:x1]|=(m==1)|(m==3)
lum=b.astype(float)@[.3,.59,.11]
# the lawn's own far edge, between the bushes: its thin dark line and everything below
res[188:,630:890]=True
for y in range(183,190):
    for x in range(600,900): 
        if b[y,x,2]<95 and lum[y,x]<175: res[y:190,x]=True
# vines and ferns: darker than the pale field behind them
def dark(x0,y0,x1,y1,t):
    m=lum[y0:y1,x0:x1]<t; res[y0:y1,x0:x1]|=m
dark(60,60,95,172,150); dark(120,60,175,110,150); dark(1345,60,1425,145,120)
dark(52,196,122,240,140); dark(388,165,470,200,172); dark(1370,186,1410,225,120)
n,lab,st,_=cv2.connectedComponentsWithStats(res.astype(np.uint8),connectivity=8)
for k in range(1,n):
    if st[k][4]<14: res[lab==k]=False
res=~res; n,lab,st,_=cv2.connectedComponentsWithStats(res.astype(np.uint8),connectivity=4)
for k in range(1,n):
    if st[k][4]<30: res[lab==k]=False
res=~res
out = os.path.join(os.path.dirname(__file__), 'near-bramble.png')
Image.fromarray((res * 255).astype(np.uint8)).convert('1').save(out, optimize=True)
print(out, os.path.getsize(out), 'bytes')
