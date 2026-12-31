"""Calibrage sur la validation (jamais le test) : seuils des réseaux et densité bâtie réelle. usage : calibre.py DATA ckpt.pt"""
import sys,torch,numpy as np,torch.nn.functional as F
from train import DS; from model import Unet; from territories import VAL; from labels import LINE
ck=torch.load(sys.argv[2]); m=Unet(kind=ck["kind"]); m.load_state_dict(ck["m"]); m.eval(); torch.set_num_threads(2)
for src in ("synth0","plan16","plan15"):
    ds=DS(sys.argv[1],list(VAL),"carte",5,8,False,src); P=[];T=[];db=[]
    with torch.no_grad():
        for i in range(5):
            x,S,L,wl=ds[i]; o=m(x.permute(0,3,1,2).float()/255); p=torch.sigmoid(o[:,11:]); P.append(p); T.append(L.permute(0,3,1,2).float())
    P=torch.cat(P);T=torch.cat(T); r=[]
    for c in (0,1,2,3,4,6,7):
        b=None
        for th in (.3,.4,.5,.6,.7,.8):
            q=F.avg_pool2d(P[:,c:c+1],3,1,1)>th; t=T[:,c:c+1]; near=F.max_pool2d(t,9,1,4); pr=float((near*q).sum()/max(1,q.sum())); re=float((F.max_pool2d(q.float(),9,1,4)*t).sum()/max(1,t.sum())); f=2*pr*re/max(1e-6,pr+re); r.append((LINE[c],th,round(pr,2),round(re,2),round(f,2)))
    print(src); [print("  ",LINE[c]," ".join(f"{t}:{a}/{b}" for n,t,a,b,_ in r if n==LINE[c])) for c in (0,1,2,3,4,6,7)]
    k=33; a=F.avg_pool2d(P[:,5:6],k,8)[:].flatten(); b=F.avg_pool2d(T[:,5:6],k,8).flatten(); s=b>.05; A=np.polyfit(b[s].numpy(),a[s].numpy(),1); print("   densité : prédit =",A.round(3),"corr",round(float(np.corrcoef(a[s],b[s])[0,1]),2))
