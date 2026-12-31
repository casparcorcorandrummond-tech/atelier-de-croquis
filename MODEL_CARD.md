# Fiche du modèle « carte »

- **Rôle** : pour chaque point d'une carte, 11 types de surface et 9 attributs (axes, voies ferrées, cours d'eau, bâtiments, pentes, écritures).
- **Architecture** : U-Net résiduel léger, environ 1,95 million de paramètres, 3,9 Mo en ONNX (poids en demi-précision), exécuté en WebAssembly.
- **Entraînement réel** : 9 000 pas de 12 vignettes de 320 pixels, sur processeur, à partir de 92 territoires. Images : Plan IGN, BDUNI, SCAN 50 de 1950 et cartes synthétiques. Vérité terrain : BD TOPO et RGE ALTI.
- **Séparation** : 6 territoires de validation et 15 de test, à 25 km au moins de tout territoire d'entraînement.

## Validation (IoU, 1 = parfait)

| | Plan IGN fin | Plan IGN moyen | Synthétique 1/25 000 | BDUNI |
|---|---|---|---|---|
| Pixels exacts | 0,86 | 0,81 | 0,86 | 0,69 |
| IoU moyenne des surfaces | 0,79 | 0,69 | 0,74 | faible |

## Choix de l'architecture

À largeur comparable, le U-Net à convolutions pleines s'entraîne deux fois plus vite sur processeur que la variante MobileNet et trois fois plus vite que DeepLabV3+. Seule la **vitesse** a été comparée à ce stade, pas la précision. SegFormer et les modèles multimodaux n'ont pas été testés.

## Limites

- **SCAN 25 et TOP 25 jamais vus** : les scores synthétiques ne prouvent rien sur ces cartes.
- Confusions connues : forêt et bois urbains, espaces ouverts et friches des zones portuaires, seuil de pente de 20 %, tronçons de voie ferrée manqués.
- Cartes anciennes : expérimental, non mesuré.
