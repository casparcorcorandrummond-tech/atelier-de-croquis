"""Compare les croquis produits à la vérité terrain BD TOPO. Mesures par objet : une surface dessinée sans support réel est une invention."""
import sys,json,numpy as np,cv2,os
from labels import SURF
from collections import defaultdict
bench,out=sys.argv[1:3]; ids=sys.argv[3:]; meta=json.load(open(bench+"/meta.json")); G=1024
CLS={"espace_ouvert":[0,9,10,3,4],"versant_ouvert":[0,3,9,10],"plan_eau":[1],"mer":[1,7],"foret":[2],"foret_pente":[2],"lande":[3],"vigne":[4],"urbain":[5,6],"urbain_dense":[5,6],"activites":[6,5],"estran":[7,1],"glacier":[8]}
LN={"autoroute":[0,1],"route_principale":[1,0,2],"route_secondaire":[2,1],"voie_ferree":[3],"cours_eau":[4]}
tot=defaultdict(list); fab=[]
for i in ids:
    if not os.path.exists(f"{out}/{i}.json"): print(i,"absent"); continue
    k=i.rsplit("_",1)[0]; P=json.load(open(f"{out}/{i}.json"))["project"]; z=np.load(f"{bench}/{k}_gt.npz"); S=z["surf"]; L=np.unpackbits(z["line"],axis=-1)[...,:9]; f=G/P["W"]; r={}
    pred=np.full((G,G),255,np.uint8); pts=lambda R:[np.round(np.array(q)*f*16).astype(np.int32) for q in R]; bad=0;nz=0
    GRP={0:0,9:0,10:0,3:0,4:4,1:1,7:7,2:2,5:5,6:5,8:8}; gg=np.vectorize(lambda v:GRP.get(int(v),255))(S).astype(np.uint8)
    PG={"espace_ouvert":0,"versant_ouvert":0,"lande":0,"vigne":4,"plan_eau":1,"mer":1,"estran":7,"foret":2,"foret_pente":2,"urbain":5,"urbain_dense":5,"activites":5,"glacier":8,"prairie":0,"sol_nu":0}
    for o in P["features"]:
        if o.get("hidden"): continue
        if o["kind"]=="zone" and o["cat"] in CLS:
            m=np.zeros((G,G),np.uint8); cv2.fillPoly(m,pts(o["rings"]),1,cv2.LINE_8,4); m=m>0; pred[m]=PG[o["cat"]]; v=m&(S!=255); 
            if v.sum()<40: continue
            nz+=1; p=float(np.isin(S[v],CLS[o["cat"]]).mean()); 
            if o["cat"]=="versant_ouvert" or o["cat"]=="foret_pente": p=min(p,1.) if L[...,6][v].mean()>.4 else 0
            if p<.25: bad+=1; fab.append((i,o["cat"],round(p,2),round(float(m.mean())*100,1)))
        elif o["kind"]=="line" and o["cat"] in LN:
            t=np.isin(1,1)&0 if False else (L[...,LN[o["cat"]]].max(-1)>0).astype(np.uint8); dt=cv2.distanceTransform(1-t,cv2.DIST_L2,3); mpp=meta[k]["mPerPx"]*1600/G
            a=np.array(o["rings"][0])*f; q=[];
            for s,e in zip(a[:-1],a[1:]):
                n=max(1,int(np.hypot(*(e-s))/2)); q+= [s+(e-s)*j/n for j in range(n)]
            q=np.array(q).round().astype(int).clip(0,G-1); d=dt[q[:,1],q[:,0]]*mpp; ok=float((d<60).mean()); r.setdefault("ligne_"+o["cat"],[]).append((ok,len(q))); 
            if ok<.3: fab.append((i,o["cat"],round(ok,2),"ligne"))
    v=(gg!=255)&(pred!=255); acc=float((gg[v]==pred[v]).mean()); I={}
    for c,n in((0,"ouvert"),(1,"eau"),(2,"foret"),(4,"vigne"),(5,"bati"),(7,"estran")):
        u=((gg==c)|(pred==c))&v; 
        if (gg==c).mean()>.02: I[n]=round(float(((gg==c)&(pred==c)&v).sum()/max(1,u.sum())),2)
    li={a[6:]:round(sum(x*n for x,n in b)/sum(n for _,n in b),2) for a,b in r.items()}
    ge=P["geo"]; W=P["W"]; true=meta[k]["mPerPx"]*1600/W; es=None if not ge else round(100*(ge["mPerPx"]/true-1),1)
    print(f"{i:22s} exact={acc:.2f} IoU={I} lignes={li} surfaces={nz} sans_support={bad} échelle={'—' if es is None else f'{es:+}%'}")
    tot["acc"].append(acc); tot["cal"].append(es is not None); tot["bad"].append(bad); tot["nz"].append(nz)
    if es is not None: tot["es"].append(abs(es))
    for a,b in I.items(): tot["IoU "+a].append(b)
    for a,b in li.items(): tot["préc. "+a].append(b)
print("MOYENNES",{a:round(float(np.mean(b)),3) for a,b in tot.items()}); print("SANS SUPPORT",fab)
