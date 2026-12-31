"""Territoires du corpus. Les découpages sont disjoints géographiquement (≥ 25 km entre
un territoire de test/validation et tout territoire d'entraînement ; vérifié par check())."""
import math
# id: (lon, lat, type, nom)
TEST = {
 "grenoble":(5.735,45.190,"metropole_alpine","Grenoble"),
 "aiguillon":(-1.330,46.325,"littoral","L'Aiguillon-la-Presqu'île"),
 "lyon":(4.835,45.745,"metropole","Lyon"),
 "montbeliard":(6.800,47.510,"ville_moyenne_industrielle","Montbéliard"),
 "chateauroux":(1.690,46.810,"ville_moyenne","Châteauroux"),
 "beauce_voves":(1.625,48.270,"rural_agricole","Voves (Beauce)"),
 "saint_emilion":(-0.155,44.895,"vignoble","Saint-Émilion"),
 "briancon":(6.640,44.900,"montagne","Briançon"),
 "fos":(4.930,43.425,"industrialo_portuaire","Fos-sur-Mer"),
 "melun_senart":(2.570,48.600,"periurbain","Melun-Sénart"),
 "chateau_thierry":(3.405,49.045,"vallee","Château-Thierry (vallée de la Marne)"),
 "gerardmer":(6.880,48.070,"foret_montagne","Gérardmer"),
 "saint_malo":(-2.010,48.640,"littoral_touristique","Saint-Malo"),
 "boulogne":(1.615,50.725,"port","Boulogne-sur-Mer"),
 "chamonix":(6.870,45.920,"haute_montagne","Chamonix"),
}
VAL = {
 "annecy":(6.130,45.900,"montagne_lac","Annecy"),
 "la_baule":(-2.390,47.285,"littoral_touristique","La Baule"),
 "cognac":(-0.330,45.695,"vignoble","Cognac"),
 "saint_brieuc":(-2.765,48.515,"littoral","Saint-Brieuc"),
 "troyes":(4.075,48.300,"ville_moyenne","Troyes"),
 "millau":(3.080,44.100,"plateau_vallee","Millau"),
}
# Ajoutés après l'entraînement et le réglage : contrôle indépendant de la version 2.1
INDEP = {
 "le_puy":(3.885,45.045,"ville_moyenne_relief","Le Puy-en-Velay"),
 "morlaix":(-3.830,48.580,"estuaire","Morlaix"),
 "laon":(3.620,49.565,"ville_plaine","Laon"),
}
TRAIN = {
 "marseille":(5.380,43.300,"metropole","Marseille"),"toulouse":(1.440,43.600,"metropole","Toulouse"),
 "bordeaux_medoc":(-0.700,45.170,"vignoble","Pauillac"),"nantes":(-1.555,47.210,"metropole","Nantes"),
 "rennes":(-1.680,48.110,"metropole","Rennes"),"lille":(3.060,50.630,"metropole","Lille"),
 "strasbourg":(7.760,48.570,"transfrontalier","Strasbourg"),"nice":(7.250,43.700,"littoral","Nice"),
 "rouen":(1.090,49.430,"vallee","Rouen"),"le_havre":(0.150,49.490,"port","Le Havre"),
 "dunkerque":(2.330,51.020,"port","Dunkerque"),"calais":(1.860,50.950,"port","Calais"),
 "royan":(-1.030,45.640,"littoral","Royan"),
 "arcachon":(-1.170,44.640,"littoral","Arcachon"),"biarritz":(-1.540,43.480,"littoral","Biarritz"),
 "narbonne":(3.050,43.170,"littoral","Narbonne"),"sete":(3.690,43.410,"littoral","Sète"),
 "aigues_mortes":(4.190,43.560,"zone_humide","Aigues-Mortes"),"frejus":(6.750,43.430,"littoral","Fréjus"),
 "dijon":(5.040,47.320,"metropole","Dijon"),"beaune":(4.810,47.020,"vignoble","Beaune"),
 "epernay":(3.960,49.040,"vignoble","Épernay"),"colmar":(7.300,48.080,"vignoble","Colmar"),
 "chablis":(3.800,47.810,"vignoble","Chablis"),"beziers":(3.200,43.330,"vignoble","Béziers"),
 "orange":(4.810,44.130,"vallee","Orange"),"valence":(4.880,44.930,"vallee","Valence"),
 "clermont":(3.080,45.780,"metropole","Clermont-Ferrand"),"aurillac":(2.440,44.930,"montagne","Aurillac"),
 "bourg_maurice":(6.770,45.620,"montagne","Bourg-Saint-Maurice"),"modane":(6.660,45.200,"montagne","Modane"),
 "val_isere":(6.980,45.450,"haute_montagne","Val-d'Isère"),"gap":(6.080,44.560,"montagne","Gap"),
 "barcelonnette":(6.650,44.385,"montagne","Barcelonnette"),"oisans":(6.080,45.020,"haute_montagne","Bourg-d'Oisans"),
 "la_grave":(6.300,45.030,"haute_montagne","La Grave"),"cauterets":(-0.115,42.890,"montagne","Cauterets"),
 "foix":(1.605,42.965,"montagne","Foix"),"font_romeu":(2.040,42.500,"montagne","Font-Romeu"),
 "corte":(9.150,42.305,"montagne","Corte"),"ajaccio":(8.740,41.930,"littoral","Ajaccio"),
 "pontarlier":(6.355,46.905,"montagne","Pontarlier"),"morez":(6.020,46.520,"montagne","Morez"),
 "limoges":(1.260,45.835,"ville_moyenne","Limoges"),"ussel":(2.310,45.550,"foret","Ussel"),
 "perigueux":(0.720,45.185,"ville_moyenne","Périgueux"),"cahors":(1.440,44.450,"vallee","Cahors"),
 "auch":(0.585,43.645,"rural_agricole","Auch"),"mont_marsan":(-0.500,43.890,"foret","Mont-de-Marsan"),
 "sabres":(-0.740,44.150,"foret","Sabres"),"agen":(0.620,44.200,"vallee","Agen"),
 "poitiers":(0.340,46.580,"ville_moyenne","Poitiers"),"niort":(-0.465,46.325,"ville_moyenne","Niort"),
 "saumur":(-0.080,47.260,"vallee","Saumur"),"tours":(0.690,47.390,"vallee","Tours"),
 "romorantin":(1.745,47.360,"foret","Romorantin"),"nevers":(3.160,46.990,"vallee","Nevers"),
 "chateau_chinon":(3.935,47.065,"foret","Château-Chinon"),"montlucon":(2.605,46.340,"ville_moyenne","Montluçon"),
 "amiens":(2.300,49.895,"ville_moyenne","Amiens"),"lens":(2.830,50.430,"industriel","Lens"),
 "charleville":(4.720,49.770,"vallee","Charleville-Mézières"),"metz":(6.175,49.120,"ville_moyenne","Metz"),
 "forbach":(6.900,49.190,"transfrontalier","Forbach"),"nancy":(6.180,48.690,"ville_moyenne","Nancy"),
 "caen":(-0.360,49.185,"ville_moyenne","Caen"),"cherbourg":(-1.620,49.640,"port","Cherbourg"),
 "vire":(-0.890,48.840,"rural_bocage","Vire"),"alencon":(0.090,48.430,"rural","Alençon"),
 "laval":(-0.770,48.070,"rural_bocage","Laval"),"lorient":(-3.365,47.745,"port","Lorient"),
 "brest":(-4.490,48.390,"port","Brest"),"quimper":(-4.100,47.995,"ville_moyenne","Quimper"),
 "carhaix":(-3.570,48.275,"rural_bocage","Carhaix"),"noirmoutier":(-2.240,46.995,"littoral","Noirmoutier"),
 "cergy":(2.060,49.035,"periurbain","Cergy-Pontoise"),"rambouillet":(1.830,48.640,"foret","Rambouillet"),
 "roissy":(2.550,49.005,"aeroport","Roissy"),"pithiviers":(2.250,48.170,"rural_agricole","Pithiviers"),
 "chalons":(4.360,48.955,"rural_agricole","Châlons-en-Champagne"),"saint_quentin":(3.290,49.845,"rural_agricole","Saint-Quentin"),
 "perpignan":(2.890,42.700,"ville_moyenne","Perpignan"),"manosque":(5.790,43.830,"vallee","Manosque"),
 "ales":(4.080,44.125,"ville_moyenne","Alès"),"mende":(3.500,44.520,"montagne","Mende"),
 "saint_etienne":(4.390,45.440,"industriel","Saint-Étienne"),"roanne":(4.070,46.035,"ville_moyenne","Roanne"),
 "bourg_bresse":(5.225,46.205,"ville_moyenne","Bourg-en-Bresse"),"berck":(1.590,50.410,"littoral","Berck"),
 "somme_crotoy":(1.620,50.215,"littoral","Le Crotoy"),"avranches":(-1.360,48.685,"littoral","Avranches") ,
 "dieppe":(1.080,49.925,"port","Dieppe"),
}
SIZE = 9783.93962  # 2048 px au niveau z15 (Web Mercator) ≈ 6,8 km au sol à 46° N
def merc(lon,lat):
    R=20037508.342789244
    return lon*R/180, math.log(math.tan((90+lat)*math.pi/360))/math.pi*R
def bbox(lon,lat,size=SIZE):
    x,y=merc(lon,lat); return x-size/2,y-size/2,x+size/2,y+size/2
def split_of(k): return "indep" if k in INDEP else "test" if k in TEST else "val" if k in VAL else "train"
ALL={**TRAIN,**VAL,**TEST,**INDEP}
def check():
    bad=[]
    for a,(x,y,*_) in {**TEST,**VAL}.items():
        for b,(u,v,*_) in TRAIN.items():
            d=math.hypot((x-u)*111.3*math.cos(math.radians(y)),(y-v)*111.3)
            if d<25: bad.append((a,b,round(d,1)))
    return bad
if __name__=="__main__": print(len(TRAIN),len(VAL),len(TEST),check())
