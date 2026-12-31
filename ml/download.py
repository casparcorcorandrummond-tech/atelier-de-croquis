"""Télécharge rasters IGN ouverts (Licence Ouverte Etalab 2.0) + BD TOPO (vérité terrain) par territoire."""
import sys,json,gzip,os,time,urllib.request,urllib.parse,concurrent.futures as cf
from territories import ALL,bbox
OUT=sys.argv[1] if len(sys.argv)>1 else "data"
WMS="https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:3857"
WFS="https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&SRSNAME=EPSG:3857&OUTPUTFORMAT=application/json"
RAST=[("plan16","GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2",4096,"image/png"),("plan15","GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2",2048,"image/png"),
 ("plan14","GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2",1024,"image/png"),("bduni","GEOGRAPHICALGRIDSYSTEMS.MAPS.BDUNI.J1",2048,"image/png"),
 ("scan50","GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN50.1950",2048,"image/jpeg"),
 ("cosia","IGNF_COSIA_2021-2023",2048,"image/png"),("ortho","ORTHOIMAGERY.ORTHOPHOTOS",2048,"image/jpeg"),
 ("elev","ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES",1024,"image/x-bil;bits=32")]
VEC={"troncon_de_route":"nature,importance,fictif,position_par_rapport_au_sol,cpx_numero","batiment":"nature,hauteur,usage_1","zone_de_vegetation":"nature",
 "surface_hydrographique":"nature,persistance","troncon_hydrographique":"nature,persistance,fictif,position_par_rapport_au_sol,classe_de_largeur,cpx_toponyme_de_cours_d_eau",
 "zone_d_habitation":"nature,toponyme,importance","toponymie":"classe_de_l_objet,nature_de_l_objet,graphie_du_toponyme","troncon_de_voie_ferree":"nature,position_par_rapport_au_sol",
 "zone_d_activite_ou_d_interet":"categorie,nature,toponyme","zone_d_estran":"nature","limite_terre_mer":"type_de_limite","ligne_orographique":"nature","detail_orographique":"nature,toponyme","commune":"nom_officiel,population"}
def get(u,t=5):
    for i in range(t):
        try:
            with urllib.request.urlopen(u,timeout=90) as r: return r.read()
        except Exception as e:
            err=e; time.sleep(1.5*2**i)
    raise RuntimeError(f"{err} {u[:200]}")
def job(k,kind,name):
    lon,lat,*_=ALL[k]; b=bbox(lon,lat); d=f"{OUT}/{k}"; os.makedirs(d,exist_ok=True); bs=",".join(f"{v:.3f}" for v in b)
    if kind=="r":
        n,l,s,f=name; p=f"{d}/{n}."+{"image/png":"png","image/jpeg":"jpg"}.get(f,"bil")
        if os.path.exists(p): return
        if s<=2048: data=get(f"{WMS}&LAYERS={l}&BBOX={bs}&WIDTH={s}&HEIGHT={s}&FORMAT={urllib.parse.quote(f)}")
        else:
            from PIL import Image; import io
            im=Image.new("RGB",(s,s)); h=s//2; q=(b[2]-b[0])/2
            for i in (0,1):
                for j in (0,1):
                    bb=(b[0]+i*q,b[3]-(j+1)*q,b[0]+(i+1)*q,b[3]-j*q)
                    im.paste(Image.open(io.BytesIO(get(f"{WMS}&LAYERS={l}&BBOX={','.join(f'{v:.3f}' for v in bb)}&WIDTH={h}&HEIGHT={h}&FORMAT={f}"))).convert("RGB"),(i*h,j*h))
            im.save(p); return
        open(p+".tmp","wb").write(data); os.rename(p+".tmp",p)
    else:
        p=f"{d}/{name}.json.gz"
        if os.path.exists(p): return
        feats=[];i=0
        while True:
            j=json.loads(get(f"{WFS}&TYPENAMES=BDTOPO_V3:{name}&BBOX={bs},EPSG:3857&COUNT=5000&STARTINDEX={i}&SORTBY=cleabs" if name!="toponymie" else f"{WFS}&TYPENAMES=BDTOPO_V3:{name}&BBOX={bs},EPSG:3857&COUNT=5000&STARTINDEX={i}&SORTBY=cleabs_de_l_objet"))
            keep=VEC[name].split(",")
            for f in j["features"]: f["properties"]={a:f["properties"].get(a) for a in keep}; f.pop("id",None); f.pop("geometry_name",None); feats.append(f)
            i+=5000
            if len(j["features"])<5000: break
        with gzip.open(p+".tmp","wt",compresslevel=3) as g: json.dump(feats,g)
        os.rename(p+".tmp",p)
if __name__=="__main__":
    keys=sys.argv[2:] or list(ALL)
    J=[(k,"r",r) for k in keys for r in RAST]+[(k,"v",v) for k in keys for v in VEC]
    bad=0;done=0
    with cf.ThreadPoolExecutor(8) as ex:
        F={ex.submit(job,*a):a for a in J}
        for f in cf.as_completed(F):
            done+=1
            if f.exception(): bad+=1; print("ERR",F[f][0],F[f][2] if isinstance(F[f][2],str) else F[f][2][0],str(f.exception())[:200],flush=True)
            if done%200==0: print(done,len(J),flush=True)
    print("FIN",done,"erreurs",bad)
