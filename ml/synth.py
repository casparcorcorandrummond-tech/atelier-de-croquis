"""Rendu procédural « façon carte topographique au 1/25 000 » à partir de géométries réelles BD TOPO + RGE ALTI.
DONNÉE SYNTHÉTIQUE : géométries réelles, symbolisation imitée et randomisée. Aucun pixel de SCAN 25® n'est utilisé."""
import sys,os,random,math,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from labels import T,load,elev,SIZE
from territories import ALL
N=4096
FONTS=["/usr/share/fonts/truetype/liberation/LiberationSans%s.ttf","/usr/share/fonts/truetype/liberation/LiberationSerif%s.ttf","/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf"]
def font(sz,bold=False,ital=False,fam=0):
    f=FONTS[fam]; s="-Bold" if bold else "-Italic" if ital and "Dejavu" not in f and fam<2 else ("" if fam==2 else "-Regular")
    p=f%s
    return ImageFont.truetype(p if os.path.exists(p) else FONTS[0]%"-Regular",sz)
def j(c,r,a=10): return tuple(int(np.clip(v+r.randint(-a,a),0,255)) for v in c)
def render(root,k,seed):
    r=random.Random(seed); d=f"{root}/{k}"; t=T(k,N); P=lambda f:f["properties"]; n=lambda f:P(f)["nature"] or ""
    old=r.random()<.4  # édition ancienne : bâti noir, figurés plus contrastés
    im=np.full((N,N,3),j((254,254,252),r,2),np.uint8); w=r.uniform(.85,1.25)
    col=dict(foret=j((200,226,166) if r.random()<.6 else (190,222,180),r,14),eau=j((186,222,243),r,14),trait=j((40,140,205),r,22),courbe=j((222,160,105),r,22),
      bati=j((45,42,45) if old else r.choice([(95,92,98),(120,110,110),(150,120,105)]),r,14),indus=j((90,90,95) if old else (170,168,175),r,14),
      auto=j(r.choice([(225,70,45),(236,110,50),(220,40,90)]),r,14),prim=j(r.choice([(225,60,60),(240,120,60),(230,70,110)]),r,16),sec=j(r.choice([(250,190,70),(255,225,90),(245,150,60)]),r,16),
      vigne=j((150,120,170) if r.random()<.5 else (110,170,90),r,16),estran=j((214,220,214),r,12),glace=j((226,240,250),r,6))
    veg=load(d,"zone_de_vegetation"); hyd=load(d,"surface_hydrographique")
    def area(feats,c):
        m=np.zeros((N,N),np.uint8); t.fill(m,feats); im[m>0]=c; return m>0
    z=cv2.resize(cv2.GaussianBlur(elev(d),(0,0),1.6),(N,N),interpolation=cv2.INTER_CUBIC)
    fm=area([f for f in veg if n(f).startswith(("Bois","Forêt","Peupleraie"))],col["foret"])
    if r.random()<.5: # semis de figurés de végétation
        for _ in range(9000):
            x,y=r.randrange(N),r.randrange(N)
            if fm[y,x]: cv2.circle(im,(x,y),r.choice([3,4]),tuple(int(v*.72) for v in col["foret"]),1,cv2.LINE_AA)
    lm=np.zeros((N,N),np.uint8); t.fill(lm,[f for f in veg if n(f).startswith("Lande")])
    for y0,x0 in np.argwhere(lm[::26,::26]): cv2.circle(im,(int(x0)*26+r.randint(-7,7),int(y0)*26+r.randint(-7,7)),2,tuple(int(v*.7) for v in col["foret"]),-1,cv2.LINE_AA)
    vm=np.zeros((N,N),np.uint8); t.fill(vm,[f for f in veg if n(f)=="Vigne"]); st=r.choice([12,16,20])
    for y0,x0 in np.argwhere(vm[::st,::st]): cv2.line(im,(int(x0)*st,int(y0)*st-3),(int(x0)*st+(0 if old else 2),int(y0)*st+3),col["vigne"],2,cv2.LINE_AA)
    om=np.zeros((N,N),np.uint8); t.fill(om,[f for f in veg if n(f)=="Verger"])
    for y0,x0 in np.argwhere(om[::22,::22]): cv2.circle(im,(int(x0)*22,int(y0)*22),3,tuple(int(v*.7) for v in col["foret"]),1,cv2.LINE_AA)
    # estran, marais, mer
    es=area(load(d,"zone_d_estran"),col["estran"])
    for y0,x0 in np.argwhere(es[::14,::14]): cv2.circle(im,(int(x0)*14+r.randint(-3,3),int(y0)*14+r.randint(-3,3)),1,tuple(int(v*.72) for v in col["estran"]),-1)
    mar=np.zeros((N,N),np.uint8); t.fill(mar,[f for f in hyd if n(f) in("Marais","Marais salant")])
    for y0,x0 in np.argwhere(mar[::18,::30]): cv2.line(im,(int(x0)*30,int(y0)*18),(int(x0)*30+18,int(y0)*18),col["trait"],1,cv2.LINE_AA)
    W=np.zeros((N,N),np.uint8); t.fill(W,[f for f in hyd if n(f) not in("Glacier, névé","Marais","Marais salant") and P(f)["persistance"]!="Intermittent"])
    if load(d,"limite_terre_mer"):
        c=np.zeros((N,N),np.uint8); t.fill(c,load(d,"commune")); W[(c==0)&~es]=1
    im[W>0]=col["eau"]; cs,_=cv2.findContours(W,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE); 
    g=area([f for f in hyd if n(f)=="Glacier, névé"],col["glace"])
    # estompage
    if r.random()<.75:
        gy,gx=np.gradient(z,SIZE/N*math.cos(math.radians(t.lat))); s=np.clip(1-r.uniform(.12,.45)*np.clip(gx*.7+gy*.7,0,1.2),.55,1)[...,None]
        im[:]=(im*s).astype(np.uint8)
    cv2.polylines(im,cs,True,col["trait"],2,cv2.LINE_AA)
    # courbes de niveau (équidistance 5/10 m, maîtresses)
    eq=5 if z.max()-z.min()<120 else 10
    for step,wd,al in((eq,1,.75),(eq*5,2,1)):
        q=np.floor(z/step).astype(np.int32); e=np.zeros((N,N),bool); e[:,1:]|=q[:,1:]!=q[:,:-1]; e[1:]|=q[1:]!=q[:-1]
        e=e&(W==0); m=e.astype(np.uint8)*255
        if wd>1: m=cv2.dilate(m,np.ones((2,2),np.uint8))
        m=(cv2.GaussianBlur(m,(3,3),.7)*al/255.)[...,None]; m=np.clip(m*1.3,0,1)
        c=np.where(g[...,None],np.array(col["trait"]),np.array(col["courbe"])); im[:]=(im*(1-m)+c*m).astype(np.uint8)
    t.draw(im,[f for f in load(d,"troncon_hydrographique") if n(f) not in("Conduite forcée","Conduit buse") and str(P(f)["position_par_rapport_au_sol"] or "0")[0]!="-"],col["trait"],r.choice([2,3]),True)
    bat=load(d,"batiment"); bi=[f for f in bat if n(f).startswith(("Industriel","Serre"))]; bo=[f for f in bat if not n(f).startswith(("Industriel","Serre"))]
    t.fill(im,bi,col["indus"],True); t.fill(im,bo,col["bati"],True)
    R=[f for f in load(d,"troncon_de_route") if not P(f)["fictif"]]; blk=j((60,55,55),r,20)
    path=[f for f in R if n(f) in("Chemin","Sentier","Escalier","Route empierrée")]; t.draw(im,path,blk,1,True)
    rd=[f for f in R if n(f) not in("Chemin","Sentier","Escalier","Route empierrée","Bac ou liaison maritime")]
    I=lambda *a:[f for f in rd if P(f)["importance"] in a and n(f)!="Type autoroutier"]; au=[f for f in rd if n(f)=="Type autoroutier"]
    for fs,wd,c in((I("5","6"),6,(255,255,255)),(I("4"),8,col["sec"] if r.random()<.6 else (255,255,255)),(I("3"),9,col["sec"]),(I("1","2"),11,col["prim"]),(au,13,col["auto"])):
        t.draw(im,fs,blk,wd*w,True); t.draw(im,fs,c,max(1,wd*w-r.choice([2,3])),True)
    if r.random()<.5: t.draw(im,au,(255,235,120),2,True)
    vf=[f for f in load(d,"troncon_de_voie_ferree") if (P(f)["position_par_rapport_au_sol"] or "0")!="-1" and n(f)!="Tramway"]
    t.draw(im,vf,(25,25,25),4*w,True)
    if r.random()<.5: t.draw(im,vf,(255,255,255),1,True)
    if r.random()<.6: # carroyage kilométrique bleu
        o=r.randrange(400)
        for q in range(o,N,int(1000/(SIZE/N*math.cos(math.radians(t.lat))))): cv2.line(im,(q,0),(q,N),(120,150,215),1); cv2.line(im,(0,q),(N,q),(120,150,215),1)
    if r.random()<.5: # itinéraires de randonnée, limites communales
        t.draw(im,r.sample(path,min(len(path),len(path)//6)),j((200,50,140),r),4,True)
    # toponymie + points cotés
    pil=Image.fromarray(im); dr=ImageDraw.Draw(pil); txt=Image.new("L",(N,N),0); dt=ImageDraw.Draw(txt); boxes=[]; fam=r.randrange(3)
    def put(s,xy,f,c,halo=True):
        x0,y0,x1,y1=dr.textbbox(xy,s,font=f,anchor="mm")
        if x0<0 or y0<0 or x1>N or y1>N or any(x0<b[2]+6 and x1>b[0]-6 and y0<b[3]+4 and y1>b[1]-4 for b in boxes): return
        boxes.append((x0,y0,x1,y1)); dr.text(xy,s,font=f,fill=c,anchor="mm",stroke_width=3 if halo else 0,stroke_fill=(255,255,255)); dt.text(xy,s,font=f,fill=255,anchor="mm")
    lab=[]
    for f in load(d,"zone_d_habitation"):
        g=f["geometry"]
        if not g or not P(f)["toponyme"]: continue
        a=np.array(sum(g["coordinates"],[])[0] if g["type"]=="MultiPolygon" else g["coordinates"][0] if g["type"]=="Polygon" else [g["coordinates"]],float); lab.append((int(P(f)["importance"] or 9),P(f)["toponyme"],tuple(t.px(a[:,:2]).mean(0)),"h"))
    for f in load(d,"toponymie"):
        g=f["geometry"]; c=P(f)["classe_de_l_objet"] or ""
        if not g or c in("Zone d'habitation","Commune","Bâtiment"): continue
        a=g["coordinates"]
        while isinstance(a[0],list) and isinstance(a[0][0],list): a=a[0]
        a=np.array(a if isinstance(a[0],list) else [a],float); lab.append((7,P(f)["graphie_du_toponyme"] or "",tuple(t.px(a[:,:2]).mean(0)),"e" if "ydro" in c or "eau" in c else "o"))
    lab.sort(key=lambda x:x[0])
    for i,s,xy,kd in lab[:700]:
        if kd=="h" and i<=3: put(s.upper() if r.random()<.75 else s,xy,font({1:74,2:60,3:44}.get(i,40),True,fam=fam),(15,15,15))
        elif kd=="h": put(s,xy,font(30 if i<=4 else 25,i<=4,fam=fam),(20,20,20))
        elif kd=="e": put(s,xy,font(27,ital=True,fam=1),col["trait"])
        elif r.random()<.45: put(s,xy,font(23,ital=True,fam=fam),(40,40,40))
    for _ in range(120):
        x,y=r.randrange(60,N-60),r.randrange(60,N-60); put(str(int(round(z[y,x]))),(x+24,y),font(20,fam=fam),(30,30,30)) 
    return np.asarray(pil),np.asarray(txt)
def main(a):
    root,k,s=a; p=f"{root}/{k}/synth{s}.png"
    if os.path.exists(p): return k
    im,tx=render(root,k,hash((k,s))&0xffff if 0 else sum(map(ord,k))*7+s*1013)
    Image.fromarray(im).save(p); Image.fromarray(cv2.resize(tx,(2048,2048),interpolation=cv2.INTER_AREA)).save(f"{root}/{k}/synth{s}_txt.png"); return k
if __name__=="__main__":
    from multiprocessing import Pool
    root=sys.argv[1]; ns=int(sys.argv[2]); ks=sys.argv[3:] or list(ALL)
    with Pool(4) as p:
        for k in p.imap_unordered(main,[(root,k,s) for k in ks for s in range(ns)]): print(k,end=" ",flush=True)
