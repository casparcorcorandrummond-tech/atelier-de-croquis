# Registre des données

## Sources

| Donnée | Producteur | Licence | Usage |
|---|---|---|---|
| Plan IGN v2, BDUNI J1 | IGN | Licence Ouverte 2.0 | Images d'entraînement et d'essai |
| BD TOPO V3 | IGN | Licence Ouverte 2.0 | Vérité terrain : surfaces, réseaux, bâti |
| RGE ALTI | IGN | Licence Ouverte 2.0 | Pentes, courbes des cartes synthétiques |
| BD ORTHO | IGN | Licence Ouverte 2.0 | Photographies |
| CoSIA 2021-2023 | IGN | Licence Ouverte 2.0 | Occupation du sol pour les photographies |
| SCAN 50 1950 | IGN | Licence Ouverte 2.0 | Cartes anciennes (essais) |
| Communes (nom, position, population) | IGN, Admin Express / BD TOPO | Licence Ouverte 2.0 | Calage et toponymie, embarqué |
| Modèle de langue français | Tesseract | Apache 2.0 | Lecture des noms |

**Non utilisés** : SCAN 25 et TOP 25 (accès restreint), copies d'étudiants, corrigés et croquis publiés (droits réservés). Le dépôt ne contient donc **aucun croquis corrigé par un enseignant**.

**Cartes synthétiques « façon 1/25 000 »** : dessinées par `ml/synth.py` à partir de la géométrie réelle de la BD TOPO et du relief réel. Ce ne sont pas des cartes de l'IGN ; leur symbolisation est une imitation.

## Références

Chaque référence couvre un carré d'environ 6,8 km. Pour toutes : source IGN, Licence Ouverte 2.0, documents Plan IGN v2 (trois échelles), BDUNI, SCAN 50 1950, orthophotographie et carte synthétique ; annotation dérivée de la BD TOPO (qualité : base nationale, généralisée à 5 m) ; structures annotées : eau, forêt, lande, vigne, bâti, activités, estran, glacier, axes, voies ferrées, cours d'eau, pentes ; **statut académique : non relu par un enseignant**. Un territoire de test ou de validation est toujours à 25 km au moins de tout territoire d'entraînement.

| Territoire | Longitude | Latitude | Thème | Jeu |
|---|---|---|---|---|
| Grenoble | 5.735 | 45.19 | Métropole et contrainte montagnarde | test |
| L'Aiguillon-la-Presqu'île | -1.33 | 46.325 | Littoraux | test |
| Lyon | 4.835 | 45.745 | La France en villes | test |
| Montbéliard | 6.8 | 47.51 | Ville moyenne et industrie | test |
| Châteauroux | 1.69 | 46.81 | Villes moyennes | test |
| Voves (Beauce) | 1.625 | 48.27 | Espaces ruraux | test |
| Saint-Émilion | -0.155 | 44.895 | Systèmes agricoles, vigne | test |
| Briançon | 6.64 | 44.9 | Montagnes | test |
| Fos-sur-Mer | 4.93 | 43.425 | Espaces productifs, port | test |
| Melun-Sénart | 2.57 | 48.6 | Espaces périurbains | test |
| Château-Thierry (vallée de la Marne) | 3.405 | 49.045 | Vallée et corridor | test |
| Gérardmer | 6.88 | 48.07 | Forêts, montagne | test |
| Saint-Malo | -2.01 | 48.64 | Littoraux | test |
| Boulogne-sur-Mer | 1.615 | 50.725 | Espaces productifs, port | test |
| Chamonix | 6.87 | 45.92 | Montagnes | test |
| Annecy | 6.13 | 45.9 | Montagnes, lac | validation |
| La Baule | -2.39 | 47.285 | Littoraux | validation |
| Cognac | -0.33 | 45.695 | Systèmes agricoles, vigne | validation |
| Saint-Brieuc | -2.765 | 48.515 | Littoraux | validation |
| Troyes | 4.075 | 48.3 | Villes moyennes | validation |
| Millau | 3.08 | 44.1 | Plateau et vallée | validation |
| Marseille | 5.38 | 43.3 | La France en villes | entraînement |
| Toulouse | 1.44 | 43.6 | La France en villes | entraînement |
| Pauillac | -0.7 | 45.17 | Systèmes agricoles, vigne | entraînement |
| Nantes | -1.555 | 47.21 | La France en villes | entraînement |
| Rennes | -1.68 | 48.11 | La France en villes | entraînement |
| Lille | 3.06 | 50.63 | La France en villes | entraînement |
| Strasbourg | 7.76 | 48.57 | Territoires transfrontaliers | entraînement |
| Nice | 7.25 | 43.7 | Littoraux | entraînement |
| Rouen | 1.09 | 49.43 | Vallée et corridor | entraînement |
| Le Havre | 0.15 | 49.49 | Espaces productifs, port | entraînement |
| Dunkerque | 2.33 | 51.02 | Espaces productifs, port | entraînement |
| Calais | 1.86 | 50.95 | Espaces productifs, port | entraînement |
| Royan | -1.03 | 45.64 | Littoraux | entraînement |
| Arcachon | -1.17 | 44.64 | Littoraux | entraînement |
| Biarritz | -1.54 | 43.48 | Littoraux | entraînement |
| Narbonne | 3.05 | 43.17 | Littoraux | entraînement |
| Sète | 3.69 | 43.41 | Littoraux | entraînement |
| Aigues-Mortes | 4.19 | 43.56 | Zones humides | entraînement |
| Fréjus | 6.75 | 43.43 | Littoraux | entraînement |
| Dijon | 5.04 | 47.32 | La France en villes | entraînement |
| Beaune | 4.81 | 47.02 | Systèmes agricoles, vigne | entraînement |
| Épernay | 3.96 | 49.04 | Systèmes agricoles, vigne | entraînement |
| Colmar | 7.3 | 48.08 | Systèmes agricoles, vigne | entraînement |
| Chablis | 3.8 | 47.81 | Systèmes agricoles, vigne | entraînement |
| Béziers | 3.2 | 43.33 | Systèmes agricoles, vigne | entraînement |
| Orange | 4.81 | 44.13 | Vallée et corridor | entraînement |
| Valence | 4.88 | 44.93 | Vallée et corridor | entraînement |
| Clermont-Ferrand | 3.08 | 45.78 | La France en villes | entraînement |
| Aurillac | 2.44 | 44.93 | Montagnes | entraînement |
| Bourg-Saint-Maurice | 6.77 | 45.62 | Montagnes | entraînement |
| Modane | 6.66 | 45.2 | Montagnes | entraînement |
| Val-d'Isère | 6.98 | 45.45 | Montagnes | entraînement |
| Gap | 6.08 | 44.56 | Montagnes | entraînement |
| Barcelonnette | 6.65 | 44.385 | Montagnes | entraînement |
| Bourg-d'Oisans | 6.08 | 45.02 | Montagnes | entraînement |
| La Grave | 6.3 | 45.03 | Montagnes | entraînement |
| Cauterets | -0.115 | 42.89 | Montagnes | entraînement |
| Foix | 1.605 | 42.965 | Montagnes | entraînement |
| Font-Romeu | 2.04 | 42.5 | Montagnes | entraînement |
| Corte | 9.15 | 42.305 | Montagnes | entraînement |
| Ajaccio | 8.74 | 41.93 | Littoraux | entraînement |
| Pontarlier | 6.355 | 46.905 | Montagnes | entraînement |
| Morez | 6.02 | 46.52 | Montagnes | entraînement |
| Limoges | 1.26 | 45.835 | Villes moyennes | entraînement |
| Ussel | 2.31 | 45.55 | Forêts | entraînement |
| Périgueux | 0.72 | 45.185 | Villes moyennes | entraînement |
| Cahors | 1.44 | 44.45 | Vallée et corridor | entraînement |
| Auch | 0.585 | 43.645 | Espaces ruraux | entraînement |
| Mont-de-Marsan | -0.5 | 43.89 | Forêts | entraînement |
| Sabres | -0.74 | 44.15 | Forêts | entraînement |
| Agen | 0.62 | 44.2 | Vallée et corridor | entraînement |
| Poitiers | 0.34 | 46.58 | Villes moyennes | entraînement |
| Niort | -0.465 | 46.325 | Villes moyennes | entraînement |
| Saumur | -0.08 | 47.26 | Vallée et corridor | entraînement |
| Tours | 0.69 | 47.39 | Vallée et corridor | entraînement |
| Romorantin | 1.745 | 47.36 | Forêts | entraînement |
| Nevers | 3.16 | 46.99 | Vallée et corridor | entraînement |
| Château-Chinon | 3.935 | 47.065 | Forêts | entraînement |
| Montluçon | 2.605 | 46.34 | Villes moyennes | entraînement |
| Amiens | 2.3 | 49.895 | Villes moyennes | entraînement |
| Lens | 2.83 | 50.43 | Espaces productifs, industrie | entraînement |
| Charleville-Mézières | 4.72 | 49.77 | Vallée et corridor | entraînement |
| Metz | 6.175 | 49.12 | Villes moyennes | entraînement |
| Forbach | 6.9 | 49.19 | Territoires transfrontaliers | entraînement |
| Nancy | 6.18 | 48.69 | Villes moyennes | entraînement |
| Caen | -0.36 | 49.185 | Villes moyennes | entraînement |
| Cherbourg | -1.62 | 49.64 | Espaces productifs, port | entraînement |
| Vire | -0.89 | 48.84 | Espaces ruraux, bocage | entraînement |
| Alençon | 0.09 | 48.43 | Espaces ruraux | entraînement |
| Laval | -0.77 | 48.07 | Espaces ruraux, bocage | entraînement |
| Lorient | -3.365 | 47.745 | Espaces productifs, port | entraînement |
| Brest | -4.49 | 48.39 | Espaces productifs, port | entraînement |
| Quimper | -4.1 | 47.995 | Villes moyennes | entraînement |
| Carhaix | -3.57 | 48.275 | Espaces ruraux, bocage | entraînement |
| Noirmoutier | -2.24 | 46.995 | Littoraux | entraînement |
| Cergy-Pontoise | 2.06 | 49.035 | Espaces périurbains | entraînement |
| Rambouillet | 1.83 | 48.64 | Forêts | entraînement |
| Roissy | 2.55 | 49.005 | Aéroport | entraînement |
| Pithiviers | 2.25 | 48.17 | Espaces ruraux | entraînement |
| Châlons-en-Champagne | 4.36 | 48.955 | Espaces ruraux | entraînement |
| Saint-Quentin | 3.29 | 49.845 | Espaces ruraux | entraînement |
| Perpignan | 2.89 | 42.7 | Villes moyennes | entraînement |
| Manosque | 5.79 | 43.83 | Vallée et corridor | entraînement |
| Alès | 4.08 | 44.125 | Villes moyennes | entraînement |
| Mende | 3.5 | 44.52 | Montagnes | entraînement |
| Saint-Étienne | 4.39 | 45.44 | Espaces productifs, industrie | entraînement |
| Roanne | 4.07 | 46.035 | Villes moyennes | entraînement |
| Bourg-en-Bresse | 5.225 | 46.205 | Villes moyennes | entraînement |
| Berck | 1.59 | 50.41 | Littoraux | entraînement |
| Le Crotoy | 1.62 | 50.215 | Littoraux | entraînement |
| Avranches | -1.36 | 48.685 | Littoraux | entraînement |
| Dieppe | 1.08 | 49.925 | Espaces productifs, port | entraînement |

Les images d'essai redistribuées sont dans `corpus/images/` : `*_plan.jpg` (Plan IGN), `*_photo.jpg` (BD ORTHO), `*_topo.jpg` (synthétique).
