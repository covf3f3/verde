"""Verde · open lawns: take the fenced plots out of Sean's town paintings [Sean 12/21: "we're going to end
up adding several more buildings to the towns... rather than having clearly defined plots"].

Run:  python3 tools/art/open_lawn.py town-hive=<painting> town-bramble=<painting>
Out:  art/towns/<people>.webp (1536 x 627: the town scene, 1024 x 418, at 1.5x).

The plots are filled with grass copied from the same painting (image quilting: small patches of its own
lawn, each picked to match what's beside it and joined along the seam where they differ least), laid
over the lawn's own slow change of color, carried in from around each plot. Where new grass meets the
painting, the join winds (a minimum cut) between stones and flowers instead of slicing them. `holes` are the plots (and
the Hive's side paths, which led to them), `donors` is clean lawn to copy from, `keep` is never touched
and in `hold` the join stays at the hole's edge (the Hive's path, where a winding join would run up the dirt);
all in the painting's own pixels. A new painting needs its own, or none if it's already open. Buildings
stand where scenes.ts says (PAINTED_LOTS), so nothing in a painting has to match them.
"""
import os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import breadth_first_order, maximum_flow

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'towns')
W, H = 1536, 627

TOWNS = {
    'bramble': dict(holes=[
        [[345, 284], [642, 286], [596, 432], [236, 432]],
        [[752, 280], [1168, 280], [1232, 478], [690, 480]],
        [[1276, 286], [1586, 286], [1684, 430], [1332, 434]],
        [[280, 488], [650, 492], [596, 696], [158, 696]],
        [[1274, 492], [1646, 490], [1764, 694], [1340, 700]],
    ], donors=[
        [[250, 436], [690, 482], [690, 560], [660, 600], [655, 492], [250, 480]],
        [[655, 500], [800, 500], [800, 590], [655, 590]],
        [[400, 250], [1230, 250], [1230, 282], [400, 282]],
        [[1100, 480], [1270, 480], [1270, 560], [1100, 560]],
        [[1235, 436], [1640, 436], [1640, 486], [1235, 486]],
        [[600, 600], [720, 600], [710, 650], [600, 660]],
        [[1100, 600], [1290, 600], [1290, 690], [1230, 690], [1220, 650], [1100, 640]],
        [[650, 290], [745, 290], [690, 430], [600, 430]],
        [[1180, 290], [1275, 290], [1320, 430], [1240, 430]],
    ], keep=[[[0, 640], [150, 640], [172, 672], [172, 740], [0, 740]]], patch={}),
    'hive': dict(holes=[
        [[284, 222], [508, 222], [508, 236], [462, 346], [188, 350], [190, 316], [284, 240]],
        [[590, 228], [900, 228], [948, 384], [546, 384]],
        [[984, 224], [1210, 222], [1304, 316], [1304, 348], [1046, 346], [984, 240]],
        [[230, 400], [508, 406], [508, 430], [452, 568], [130, 570], [130, 530]],
        [[986, 408], [1262, 400], [1364, 536], [1364, 564], [1042, 568]],
        [[275, 344], [520, 350], [530, 400], [640, 400], [640, 432], [540, 430], [420, 392], [275, 376]],
        [[965, 366], [1040, 350], [1215, 350], [1215, 374], [1090, 392], [965, 392]],
        [[470, 462], [572, 462], [590, 474], [580, 486], [598, 498], [586, 512], [592, 526], [570, 540], [470, 540]],
        [[1040, 462], [930, 462], [912, 474], [924, 486], [904, 500], [918, 512], [910, 528], [934, 542], [1040, 542]],
    ], donors=[
        [[505, 220], [590, 225], [545, 370], [470, 344], [505, 250]],
        [[905, 240], [985, 240], [1035, 350], [960, 360], [940, 370]],
        [[640, 195], [890, 195], [890, 226], [640, 226]],
        [[520, 440], [640, 440], [620, 466], [500, 468]],
        [[830, 400], [990, 405], [1000, 460], [880, 466]],
        [[460, 530], [620, 530], [600, 600], [560, 590], [460, 560]],
        [[880, 520], [1030, 520], [1035, 560], [960, 556], [880, 548]],
        [[300, 560], [480, 570], [480, 585], [330, 590]],
        [[80, 380], [215, 400], [190, 450], [140, 450]],
        [[1050, 350], [1300, 350], [1290, 400], [1220, 396], [1050, 400]],
        [[230, 355], [500, 400], [225, 398]],
    ], keep=[], hold=[[[560, 440], [945, 440], [945, 580], [560, 580]]], patch={'P': 40, 'O': 16, 'plain': 6000}),
}


def polymask(size, polys, grow=0):
    m=Image.new('L',size,0); d=ImageDraw.Draw(m)
    for p in polys: d.polygon([tuple(q) for q in p],fill=255)
    m=np.array(m); return cv2.dilate(m,np.ones((2*grow+1,2*grow+1),np.uint8)) if grow else m
def grassy(img):
    hsv=cv2.cvtColor(img.astype(np.uint8),cv2.COLOR_RGB2HSV); return (hsv[...,0]>24)&(hsv[...,0]<48)&(hsv[...,1]>90)&(hsv[...,2]>95)
def smooth_known(img,w,S):
    return cv2.GaussianBlur(img*w[...,None],(0,0),S), cv2.GaussianBlur(w,(0,0),S)
def base_field(img,hole,S0=9):
    """The lawn's slow color, carried across the holes from the grass around them (coarse to fine)."""
    w=((~hole)&grassy(img)).astype(np.float32); out=None
    for S in (120,60,30,15,S0):
        n,d=smooth_known(img,w,S); a=np.clip(d/0.25,0,1)[...,None]; f=n/np.maximum(d,1e-5)[...,None]
        out=f if out is None else f*a+out*(1-a)
    return cv2.GaussianBlur(out.astype(np.float32),(0,0),6)
def seam(cost):
    P,O=cost.shape; c=cost.copy()
    for i in range(1,P):
        prev=c[i-1]; l=np.concatenate([[np.inf],prev[:-1]]); r=np.concatenate([prev[1:],[np.inf]]); c[i]+=np.minimum(np.minimum(l,prev),r)
    j=int(c[-1].argmin()); path=[0]*P
    for i in range(P-1,-1,-1):
        path[i]=j
        if i: l=max(0,j-1); j=l+int(c[i-1,l:j+2].argmin())
    return path
def quilt(img,hole,don,P=52,O=20,seed=3,plain=2600):
    rng=np.random.default_rng(seed); H,W=hole.shape; base=base_field(img,hole)
    wd=don.astype(np.float32); n,d=smooth_known(img,wd,10); det=(img-n/np.maximum(d,1e-4)[...,None])*wd[...,None]
    full=cv2.erode(don.astype(np.uint8),np.ones((P,P),np.uint8),anchor=(0,0),borderValue=0)>0
    bare=cv2.boxFilter((~grassy(img)).astype(np.float32),-1,(P,P),anchor=(0,0))
    ys,xs=np.where(full); used=np.zeros(len(ys))
    out=np.where(hole[...,None],0,img-base).astype(np.float32); have=~hole; Y,X=np.where(hole); step=P-O
    for r,y in enumerate(range(max(0,Y.min()-O),min(H-P,Y.max())+1,step)):
        for x in range(max(0,X.min()-O-int(rng.integers(0,step))),min(W-P,X.max())+1,step):
            hp=hole[y:y+P,x:x+P]
            if not hp.any(): continue
            hv=have[y:y+P,x:x+P].copy(); cur=out[y:y+P,x:x+P].copy()
            c=rng.choice(len(ys),size=min(700,len(ys)),replace=False); sc=[]
            for k in c:
                q=det[ys[k]:ys[k]+P,xs[k]:xs[k]+P]; e=((q-cur)**2).sum(2)[hv]
                sc.append((e.mean() if e.size else 0)+abs(ys[k]-y)/H*1200+used[k]+bare[ys[k],xs[k]]*plain)
            order=np.argsort(sc)[:4]; k=c[order[int(rng.integers(0,len(order)))]]
            used[(np.abs(ys-ys[k])<16)&(np.abs(xs-xs[k])<16)]+=900 # don't lean on one spot
            q=det[ys[k]:ys[k]+P,xs[k]:xs[k]+P]; e=((q-cur)**2).sum(2); mk=np.ones((P,P),np.float32)
            if hv[:,:O].mean()>.5:
                for i,j in enumerate(seam(e[:,:O])): mk[i,:j]=0
            if hv[:O].mean()>.5:
                for i,j in enumerate(seam(e[:O].T)): mk[:j,i]=0
            mk=np.where(hv,mk,1); mk=np.where(hp,mk,0)
            out[y:y+P,x:x+P]=cur*(1-mk[...,None])+q*mk[...,None]; have[y:y+P,x:x+P]=True
    under=np.where(hole[...,None],out+base,img)
    return np.clip(under,0,255)


def join(img, new, hole, ring):
    """Which pixels take the new grass: all of `hole`, none past `ring`, and between them the cut where the two pictures differ least."""
    H, W = hole.shape
    diff = np.abs(img - new).sum(2)
    idx = -np.ones((H, W), int); band = ring & ~hole
    idx[band] = np.arange(band.sum()); S, T = band.sum(), band.sum() + 1
    node = np.where(hole, S, np.where(band, idx, T))
    rows, cols, caps = [], [], []
    for a, b, d in ((node[:, :-1], node[:, 1:], diff[:, :-1] + diff[:, 1:]), (node[:-1], node[1:], diff[:-1] + diff[1:])):
        m = (a != b); cap = (d[m] + 1).astype(int)
        rows += [a[m], b[m]]; cols += [b[m], a[m]]; caps += [cap, cap]
    g = coo_matrix((np.concatenate(caps), (np.concatenate(rows), np.concatenate(cols))), shape=(T + 1, T + 1)).tocsr().astype(np.int32)
    left = g - maximum_flow(g, int(S), int(T)).flow
    left.data = np.maximum(left.data, 0); left.eliminate_zeros()
    near = np.zeros(T + 1, bool); near[breadth_first_order(left, int(S), return_predecessors=False)] = True
    take = (near[node] & ring).astype(np.float32)
    return cv2.GaussianBlur(take, (0, 0), 0.8)[..., None]


for arg in sys.argv[1:]:
    name, src = arg.split('=', 1)
    people = name.removeprefix('town-')
    im = Image.open(src).convert('RGB')
    s = W / im.width
    a = np.array(im.resize((W, round(im.height * s)), Image.LANCZOS)).astype(np.float32)
    size = a.shape[1::-1]
    if people in TOWNS:
        t = TOWNS[people]
        scaled = lambda polys: [[(x * s, y * s) for x, y in p] for p in polys]
        hole, ring = (polymask(size, scaled(t['holes']), g) > 0 for g in (8, 30))
        if t['keep']: hole &= ~(polymask(size, scaled(t['keep'])) > 0); ring &= ~(polymask(size, scaled(t['keep'])) > 0)
        if t.get('hold'): ring = (ring & ~(polymask(size, scaled(t['hold'])) > 0)) | hole
        don = (polymask(size, scaled(t['donors'])) > 0) & ~(cv2.dilate(hole.astype('uint8'), np.ones((7, 7))) > 0)
        new = quilt(a, ring, don, **t['patch'])
        m = join(a, new, hole, ring)
        a = a * (1 - m) + new * m
    out = os.path.join(ROOT, people + '.webp')
    Image.fromarray(a.round().astype('uint8')).crop((0, 0, W, H)).save(out, 'WEBP', quality=82, method=6)
    print(people, (W, H), os.path.getsize(out) // 1024, 'KB')
