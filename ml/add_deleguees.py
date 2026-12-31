"""Ajoute au référentiel les communes associées ou déléguées (noms encore portés par les cartes). usage : add_deleguees.py deleg.json communes.json"""
import json,sys
F=json.load(open(sys.argv[1]))["features"]; c=[r for r in json.load(open(sys.argv[2])) if not (len(r)>5)]
have={(r[0],round(r[2],1),round(r[3],1)) for r in c}; n=0
for f in F:
    p=f["properties"]; x,y=f["geometry"]["coordinates"]; k=p["nom_officiel"]
    if (k,round(x,1),round(y,1)) in have: continue
    c.append([k,p["code_insee_de_la_commune_associee_ou_deleguee"],round(x,4),round(y,4),0,1]); n+=1
json.dump(c,open(sys.argv[2],"w"),ensure_ascii=False,separators=(",",":")); print(n,"ajoutées",len(c))
