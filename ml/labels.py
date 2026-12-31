"""Construit les masques de vérité terrain (grille 2048², 4,777 m Mercator) depuis BD TOPO / CoSIA / RGE ALTI."""
import sys,json,gzip,math,os,numpy as np,cv2
from PIL import Image
from territories import ALL,bbox,SIZE
G=2048
SURF=["ouvert","eau","foret","lande","vigne","urbain","activites","estran","glacier","prairie","sol_nu"]
LINE=["autoroute","route_principale","route_secondaire","voie_ferree","cours_eau","batiment","pente20","pente50","texte"]
def load(d,n):
    p=f"{d}/{n}.json.gz"; return json.load(gzip.open(p)) if os.path.exists(p) else []
SH=4
class T:
    def __init__(s,k,g=G): s.k=k; lon,lat,*_=ALL[k]; s.lat=lat; s.b=bbox(lon,lat); s.g=g; s.f=g/SIZE
    def px(s,c): a=np.asarray(c,float)[:,:2]; return np.stack([(a[:,0]-s.b[0])*s.f,(s.b[3]-a[:,1])*s.f],1)
    def polys(s,feat):
        g=feat["geometry"]
        if not g: return []
        P=[g["coordinates"]] if g["type"]=="Polygon" else g["coordinates"] if g["type"]=="MultiPolygon" else []
        return [[np.round(s.px(r)*(1<<SH)).astype(np.int32) for r in p] for p in P]
    def lines(s,feat):
        g=feat["geometry"]
        if not g: return []
        L=[g["coordinates"]] if g["type"]=="LineString" else g["coordinates"] if g["type"]=="MultiLineString" else []
        return [np.round(s.px(l)*(1<<SH)).astype(np.int32) for l in L]
    def fill(s,m,feats,v=1,aa=False):
        for f in feats:
            for p in s.polys(f): cv2.fillPoly(m,p,v,cv2.LINE_AA if aa else cv2.LINE_8,SH)
    def draw(s,m,feats,v,w,aa=False):
        L=[l for f in feats for l in s.lines(f)]
        if L: cv2.polylines(m,L,False,v,max(1,int(round(w))),cv2.LINE_AA if aa else cv2.LINE_8,SH)
def blank(): return np.zeros((G,G),np.uint8)
def elev(d):
    z=np.fromfile(f"{d}/elev.bil","<f4").reshape(1024,1024); return np.where(z<-500,0,z)
COSIA={"batiment":(206,112,121),"impermeable":(166,170,183),"permeable":(152,119,82),"eau":(51,117,161),"feuillu":(76,145,41),"pelouse":(140,215,106),"culture":(222,207,85)}
def build(root,k):
    d=f"{root}/{k}"; t=T(k); P=lambda f:f["properties"]
    surf=blank(); veg=load(d,"zone_de_vegetation"); hyd=load(d,"surface_hydrographique")
    n=lambda f:(P(f)["nature"] or "")
    forest=[f for f in veg if n(f).startswith(("Bois","Forêt","Peupleraie"))]
    t.fill(surf,[f for f in veg if n(f).startswith("Lande")],3)
    t.fill(surf,[f for f in veg if n(f) in("Vigne","Verger")],4)
    m=blank(); t.fill(m,forest); surf[m>0]=2
    bat=load(d,"batiment"); b=blank(); t.fill(b,bat); lat=math.cos(math.radians(t.lat)); px=SIZE/G*lat
    # tissu bâti : fermeture ~40 m puis ouverture ~25 m (une ferme isolée ne fait pas une ville)
    kc=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(28/px)+1,)*2); ko=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(26/px)+1,)*2)
    u=cv2.morphologyEx(b,cv2.MORPH_CLOSE,kc); u=cv2.morphologyEx(u,cv2.MORPH_OPEN,ko)
    act=blank(); t.fill(act,[f for f in load(d,"zone_d_activite_ou_d_interet") if P(f)["categorie"]=="Industriel et commercial" and P(f)["nature"] not in("Marché","Aquaculture","Carrière")])
    big=blank(); t.fill(big,[f for f in bat if P(f)["nature"] in("Industriel, agricole ou commercial",) ])
    surf[(u>0)&(surf!=2)]=5
    lu=cv2.dilate(u,ko); surf[(act>0)&(surf!=2)]=6
    e=load(d,"zone_d_estran"); m=blank(); t.fill(m,e); marsh=[f for f in hyd if n(f) in("Marais","Marais salant")]; t.fill(m,marsh); surf[m>0]=7
    com=blank(); t.fill(com,load(d,"commune")); out=com==0
    sea=bool(load(d,"limite_terre_mer"))
    W=[f for f in hyd if n(f) not in("Glacier, névé","Marais","Marais salant") and P(f)["persistance"]!="Intermittent"]
    water=blank(); t.fill(water,W)
    if sea: water[out&(surf!=7)]=1
    surf[water>0]=1
    m=blank(); t.fill(m,[f for f in hyd if n(f)=="Glacier, névé"]); surf[m>0]=8
    if not sea: surf[out&(water==0)]=255
    else: surf[out&(water==0)&(surf!=7)]=255
    L=np.zeros((len(LINE),G,G),np.uint8); R=[f for f in load(d,"troncon_de_route") if not P(f)["fictif"]]
    hw=[f for f in R if n(f)=="Type autoroutier" or (n(f)=="Route à 2 chaussées" and P(f)["importance"]=="1")]
    t.draw(L[0],hw,1,5); t.draw(L[1],[f for f in R if n(f)!="Type autoroutier" and P(f)["importance"] in("1","2","3")],1,3)
    t.draw(L[2],[f for f in R if P(f)["importance"]=="4" and n(f)!="Type autoroutier"],1,3)
    vf=[f for f in load(d,"troncon_de_voie_ferree") if n(f) in("Voie ferrée principale","LGV","Voie de service") and (P(f)["position_par_rapport_au_sol"] or "0")!="-1"]
    t.draw(L[3],vf,1,3)
    t.draw(L[4],[f for f in load(d,"troncon_hydrographique") if n(f) not in("Conduite forcée","Conduit buse") and str(P(f)["position_par_rapport_au_sol"] or "0")[0]!="-"],1,3); L[4][water>0]=1
    L[5]=b
    z=cv2.GaussianBlur(elev(d),(0,0),3); gy,gx=np.gradient(z,SIZE/1024*lat); s=cv2.resize(np.hypot(gx,gy),(G,G)); L[6]=s>.2; L[7]=s>.5
    np.savez_compressed(f"{d}/labels.npz",surf=surf,line=np.packbits(L,axis=-1))
    # Vérité terrain des photographies aériennes : CoSIA (nomenclature IGN)
    return {SURF[i]:round(float((surf==i).mean()),3) for i in range(9)}
if __name__=="__main__":
    from multiprocessing import Pool
    root=sys.argv[1]; ks=sys.argv[2:] or [k for k in ALL if os.path.exists(f"{root}/{k}/zone_de_vegetation.json.gz")]
    with Pool(4) as p:
        for k,r in zip(ks,p.starmap(build,[(root,k) for k in ks])): print(k,{a:b for a,b in r.items() if b})
