"""Mesure l'ancien prototype sur les mêmes images : on relit les aplats de sa planche exportée (cadre 40..940 × 86..986)."""
import sys,numpy as np,cv2
bench,comp=sys.argv[1:3]; G=1024
for t in("grenoble","aiguillon"):
    S=np.load(f"{bench}/{t}_gt.npz")["surf"]; g=np.full(S.shape,255); g[np.isin(S,[0,3,9,10,4])]=0; g[(S==1)|(S==7)]=1; g[S==2]=2; g[(S==5)|(S==6)]=5
    for d in("topo","plan"):
        a=cv2.imread(f"{comp}/{t}_{d}_v1.jpg")[88:984,42:938,::-1].astype(int); a=cv2.resize(cv2.GaussianBlur(a.astype(np.uint8),(0,0),4),(G,G)).astype(int); r,gr,b=a[...,0],a[...,1],a[...,2]
        p=np.zeros((G,G),int); p[(b>r+18)&(b>gr)]=1; p[(gr>r+18)&(gr>b+18)]=2; p[(r>gr+18)&(r>b+18)]=5; v=g!=255
        print(t,d,"exactitude",round(float((p==g)[v].mean()),2),{n:round(float(((p==c)&(g==c)).sum()/max(1,(((p==c)|(g==c))&v).sum())),2) for c,n in((0,"ouvert"),(1,"eau"),(2,"foret"),(5,"bati"))})
