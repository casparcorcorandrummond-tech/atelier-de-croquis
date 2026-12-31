"""Images de test telles qu'un étudiant les déposerait (territoires jamais vus à l'entraînement) + vérité terrain."""
import sys,os,json,numpy as np,cv2
from territories import TEST,VAL,INDEP,SIZE
import math
root,out=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True); meta={}
for k,(lon,lat,ty,nom) in (INDEP if sys.argv[3:]==['indep'] else {**TEST,**({} if len(sys.argv)<4 else VAL)}).items():
    d=f"{root}/{k}"
    if not os.path.exists(d+"/ok"): print("absent",k); continue
    for n,src in(("plan","plan15"),("topo","synth0"),("photo","ortho")):
        a=np.load(f"{d}/{src}.npy",mmap_mode="r"); im=cv2.resize(np.array(a),(1600,1600),interpolation=cv2.INTER_AREA); cv2.imwrite(f"{out}/{k}_{n}.jpg",im[...,::-1],[1,84])
    np.savez_compressed(f"{out}/{k}_gt.npz",surf=np.load(d+"/surf.npy")[::2,::2],line=np.packbits(np.load(d+"/line.npy")[::2,::2]>0,axis=-1))
    meta[k]=dict(nom=nom,type=ty,lon=lon,lat=lat,mPerPx=SIZE/1600*math.cos(math.radians(lat)))
json.dump(meta,open(f"{out}/meta.json","w"),ensure_ascii=False,indent=1)
