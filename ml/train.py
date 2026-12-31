"""Entraîne le réseau de segmentation. usage: train.py DATA OUT --kind plain --mode carte|photo --steps N"""
import argparse,os,random,time,json,numpy as np,cv2,torch,torch.nn.functional as F
from territories import TRAIN,VAL,TEST
from labels import SURF,LINE
from model import Unet
cv2.setNumThreads(1)
CR=320
def rs(a,s,interp): return cv2.resize(a,(s,s),interpolation=interp)
class DS(torch.utils.data.Dataset):
    def __init__(s,root,ks,mode,n,bs,train=True,src=None): s.root=root;s.ks=ks;s.mode=mode;s.n=n;s.bs=bs;s.tr=train;s.src=src;s.c={}
    def __len__(s): return s.n
    def m(s,k,f):
        if (k,f) not in s.c: s.c[k,f]=np.load(f"{s.root}/{k}/{f}.npy",mmap_mode="r")
        return s.c[k,f]
    def one(s,r):
        k=r.choice(s.ks)
        if s.mode=="photo": src="ortho"; f=r.uniform(.75,2.2)
        else:
            src=s.src or r.choices(["synth0","synth1","plan16","plan15","plan14","bduni","scan50"],[4,4,3,2.5,1,1.2,1.0])[0]
            f={"synth0":(1.,4.6),"synth1":(1.,4.6),"plan16":(.8,1.7),"plan15":(.8,1.35),"plan14":(.75,1.1),"bduni":(.8,1.8),"scan50":(.7,1.3)}[src]; f=r.uniform(*f) if s.tr else sum(f)/2
        A=s.m(k,src); N=A.shape[0]; w=min(N,int(CR*f)); q=2048/N
        for t in range(4):
            x,y=r.randrange(0,N-w+1),r.randrange(0,N-w+1); X,Y,W=int(x*q),int(y*q),max(8,int(w*q))
            S=np.array(s.m(k,"psurf" if s.mode=="photo" else "surf")[Y:Y+W,X:X+W])
            v=np.bincount(S.ravel(),minlength=256)[:11]/S.size
            if v.max()<.93 or v.sum()<.2 and t==3 or not s.tr: break   # évite les cadres vides
        im=rs(np.array(A[y:y+w,x:x+w]),CR,cv2.INTER_AREA if f>1 else cv2.INTER_CUBIC); o=CR//2
        L=np.array(s.m(k,"line")[Y:Y+W,X:X+W]); S=rs(S,o,cv2.INTER_NEAREST)
        L=L.astype(np.float32); L=np.concatenate([cv2.resize(L[...,c:c+3],(o,o),interpolation=cv2.INTER_AREA) for c in(0,3,6)],-1); L=(L>.22).astype(np.uint8)
        wl=np.ones(9,np.float32)
        if src.startswith("synth"): 
            tx=np.array(s.m(k,src+"_txt")[Y:Y+W,X:X+W]).astype(np.float32); L[...,8]=cv2.resize(tx,(o,o),interpolation=cv2.INTER_AREA)>.15
        else: wl[8]=0
        if src=="scan50": # carte de 1950 : l'occupation du sol a changé, seuls eau, voie ferrée et relief restent comparables
            S=np.where(S==1,1,255).astype(np.uint8); wl[[0,1,2,5]]=0
        if s.mode=="carte" and src!="bduni": # zonage d'activités non figuré loin des bâtiments : hors perte
            r0=max(3,int(18*o/W)); S[(S==6)&(cv2.dilate(L[...,5].copy(),np.ones((2*r0+1,)*2,np.uint8))==0)]=255
        if s.mode=="carte" and src in("plan15","plan14"): S[S==4]=255  # vigne non figurée à ces échelles
        if s.mode=="photo": wl[6:8]=.3
        if s.tr:
            if r.random()<.25: im=im[:,::-1];S=S[:,::-1];L=L[:,::-1]
            if r.random()<.25 and s.mode=="photo": im=im[::-1];S=S[::-1];L=L[::-1]
            im=im.astype(np.float32)
            if r.random()<.7: im=im*np.array([r.uniform(.9,1.08) for _ in range(3)],np.float32)+r.uniform(-12,8)
            if r.random()<.4: g=im.mean(-1,keepdims=True); im=g+(im-g)*r.uniform(.6,1.35)
            if r.random()<.35: im=(im-128)*r.uniform(.75,1.2)+128
            if r.random()<.3: im=cv2.GaussianBlur(im,(0,0),r.uniform(.4,1.1))
            if r.random()<.3: im=im+np.random.default_rng(r.randrange(1<<30)).normal(0,r.uniform(2,8),im.shape)
            im=np.clip(im,0,255).astype(np.uint8)
            if r.random()<.4: im=cv2.imdecode(cv2.imencode(".jpg",im,[1,r.randint(35,90)])[1],1)
        return np.ascontiguousarray(im),np.ascontiguousarray(S),np.ascontiguousarray(L),wl
    def __getitem__(s,i):
        r=random.Random(i*7919+(0 if s.tr else 99)); b=[s.one(r) for _ in range(s.bs)]
        return tuple(torch.from_numpy(np.stack(x)) for x in zip(*b))
def loss(o,S,L,wl,cw):
    s,l=o[:,:11],o[:,11:]; ce=F.cross_entropy(s,S.long(),weight=cw,ignore_index=255) if (S!=255).any() else 0
    P=F.softmax(s,1); v=(S!=255)[:,None]; T=F.one_hot(torch.where(S==255,0,S).long(),11).permute(0,3,1,2)*v
    I=(P*T).sum((0,2,3));D=((P+T)*v).sum((0,2,3)); pr=T.sum((0,2,3))>50; ds=(1-(2*I+1)/(D+1))[pr].mean() if pr.any() else 0
    L=L.permute(0,3,1,2).float(); w=wl[:,:,None,None]; pw=torch.tensor([3,3,3,3,2.5,1.5,1,1.5,2.])[:,None,None]
    b=(F.binary_cross_entropy_with_logits(l,L,pos_weight=pw,reduction="none")*w).mean()
    p=torch.sigmoid(l)*w; Lw=L*w; I=(p*Lw).sum((0,2,3)); D=(p+Lw).sum((0,2,3)); dl=(1-(2*I+1)/(D+1)).mean()
    return ce+.5*ds+2*b+dl
@torch.no_grad()
def evaluate(m,root,ks,mode,srcs,n=10,bs=8):
    m.eval(); R={}
    for src in srcs:
        ds=DS(root,ks,mode,n,bs,False,src); C=np.zeros((11,11)); I=np.zeros(9);U=np.zeros(9)
        for i in range(n):
            x,S,L,wl=ds[i]; x=x.permute(0,3,1,2).float()/255
            with torch.autocast("cpu",torch.bfloat16): o=m(x.to(memory_format=torch.channels_last)).float()
            p=o[:,:11].argmax(1); v=S!=255; C+=np.bincount((S[v].long()*11+p[v]).numpy(),minlength=121).reshape(11,11)
            q=(o[:,11:]>0).numpy(); t=L.permute(0,3,1,2).numpy()>0; z=wl.numpy()[:,:,None,None]>0; I+=(q&t&z).sum((0,2,3)); U+=((q|t)&z).sum((0,2,3))
        iu=np.diag(C)/np.maximum(1,C.sum(0)+C.sum(1)-np.diag(C)); pres=C.sum(1)>C.sum()*.0005
        R[src or "ortho"]={"exactitude":round(float(np.diag(C).sum()/max(1,C.sum())),3),"IoU":{SURF[i]:round(float(iu[i]),3) for i in range(11) if pres[i]},"IoU_lignes":{LINE[i]:round(float(I[i]/U[i]),3) for i in range(9) if U[i]>50},"mIoU":round(float(iu[pres].mean()),3)}
    m.train(); return R
if __name__=="__main__":
    a=argparse.ArgumentParser(); a.add_argument("root");a.add_argument("out");a.add_argument("--kind",default="plain");a.add_argument("--mode",default="carte");a.add_argument("--steps",type=int,default=10000);a.add_argument("--bs",type=int,default=12);a.add_argument("--th",type=int,default=3);a.add_argument("--lr",type=float,default=2e-3);a.add_argument("--resume");a=a.parse_args()
    torch.set_num_threads(a.th); torch.manual_seed(0)
    have=lambda K:[k for k in K if os.path.exists(f"{a.root}/{k}/ok")]
    tr,va=have(TRAIN),have(VAL); print(len(tr),len(va),flush=True)
    m=Unet(kind=a.kind); 
    if a.resume: m.load_state_dict(torch.load(a.resume)["m"])
    m=m.to(memory_format=torch.channels_last); opt=torch.optim.AdamW(m.parameters(),a.lr,weight_decay=1e-2); sch=torch.optim.lr_scheduler.OneCycleLR(opt,a.lr,a.steps,pct_start=.08)
    cw=torch.tensor([1,1.2,1,2,2,1.3,2,2,2,1,1.5.__float__()]); ema={k:v.clone() for k,v in m.state_dict().items()}
    dl=torch.utils.data.DataLoader(DS(a.root,tr,a.mode,a.steps,a.bs),batch_size=None,num_workers=2,prefetch_factor=6)
    t=time.time(); run=0; srcs=[None] if a.mode=="photo" else ["synth0","plan15","plan16","bduni"]
    for i,(x,S,L,wl) in enumerate(dl):
        x=(x.permute(0,3,1,2).float()/255).to(memory_format=torch.channels_last)
        with torch.autocast("cpu",torch.bfloat16): o=m(x)
        l=loss(o.float(),S,L,wl,cw); opt.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(),3); opt.step(); sch.step(); run=.98*run+.02*float(l) if i else float(l)
        d=min(.998,(i+1)/(i+20))
        for k,v in m.state_dict().items():
            if v.dtype.is_floating_point: ema[k].mul_(d).add_(v,alpha=1-d)
            else: ema[k].copy_(v)
        if (i+1)%200==0: print(f"{i+1} perte={run:.3f} {(time.time()-t)/(i+1):.2f}s/pas",flush=True)
        if (i+1)%max(1000,a.steps//5)==0 or i+1==a.steps:
            e=Unet(kind=a.kind); e.load_state_dict(ema); e=e.to(memory_format=torch.channels_last); R=evaluate(e,a.root,va,a.mode,srcs); print(json.dumps({"pas":i+1,**R},ensure_ascii=False),flush=True); torch.save({"m":ema,"kind":a.kind,"mode":a.mode,"pas":i+1,"val":R},a.out)
