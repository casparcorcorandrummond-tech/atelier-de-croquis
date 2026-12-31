"""Convertit chaque territoire en tableaux .npy (accès mémoire mappée) + étiquettes photo issues de CoSIA."""
import sys,os,numpy as np,cv2
from PIL import Image
from territories import ALL
import labels,synth
Image.MAX_IMAGE_PIXELS=None
# Couleurs de la nomenclature CoSIA -> classes communes (voir labels.SURF)
PAL=[((206,112,121),5),((166,170,183),255),((152,119,82),255),((187,176,150),10),((51,117,161),1),((233,239,254),8),((216,194,170),3),((76,145,41),2),((18,100,33),2),((181,195,53),3),((140,215,106),9),((222,207,85),0),((208,163,73),0),((176,130,144),4),((185,226,212),255),((61,230,235),255),((255,255,255),255)]
def cosia(d,bt):
    a=np.asarray(Image.open(f"{d}/cosia.png").convert("RGB")).astype(np.int16); D=np.stack([np.abs(a-np.array(c)).sum(-1) for c,_ in PAL]); i=D.argmin(0); m=D.min(0)
    s=np.array([v for _,v in PAL],np.uint8)[i]; s[m>45]=255
    return s,i,m
def one(a):
    root,k=a; d=f"{root}/{k}"
    if os.path.exists(f"{d}/ok"): return k
    labels.build(root,k); z=np.load(f"{d}/labels.npz"); np.save(f"{d}/surf.npy",z["surf"]); np.save(f"{d}/line.npy",np.unpackbits(z["line"],axis=-1).transpose(1,2,0))
    for s in(0,1): synth.main((root,k,s))
    for n in("plan16.png","plan15.png","plan14.png","bduni.png","scan50.jpg","ortho.jpg","synth0.png","synth1.png"): 
        np.save(f"{d}/{n.split('.')[0]}.npy",np.asarray(Image.open(f"{d}/{n}").convert("RGB")))
    for s in(0,1): np.save(f"{d}/synth{s}_txt.npy",np.asarray(Image.open(f"{d}/synth{s}_txt.png"))>60)
    c,_,_=cosia(d,None); L=np.load(f"{d}/line.npy",mmap_mode="r"); S=z["surf"]
    # tissu urbain/activités repris de la carte ; la photo garde les sols réels ailleurs
    c=cv2.medianBlur(c,5); p=c.copy(); p[(c==255)&(S==1)]=1; p[(S==5)&(c!=2)&(c!=1)]=5; p[(S==6)&(c!=2)&(c!=1)]=6; p[(S==4)&(c!=1)&(c!=2)]=4; p[(S==7)&(c!=1)]=7; p[(c==5)&(S!=5)&(S!=6)]=255; np.save(f"{d}/psurf.npy",p)
    for n in("synth0.png","synth1.png","plan16.png"): os.remove(f"{d}/{n}")
    open(f"{d}/ok","w").write("1"); return k
if __name__=="__main__":
    from multiprocessing import Pool
    from download import VEC
    root=sys.argv[1]; ks=[k for k in ALL if all(os.path.exists(f"{root}/{k}/{v}.json.gz") for v in VEC) and os.path.exists(f"{root}/{k}/elev.bil")]
    with Pool(int(sys.argv[2])) as p:
        for k in p.imap_unordered(one,[(root,k) for k in ks]): print(k,end=" ",flush=True)
