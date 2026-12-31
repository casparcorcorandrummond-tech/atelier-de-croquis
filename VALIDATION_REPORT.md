# Rapport de validation

Mesures du 31 décembre 2026, dans Chromium, parcours complet de l'étudiant (dépôt, génération, export). **Aucun enseignant ni jury n'a relu ces croquis.** L'outil vise le niveau attendu à l'ENS ; rien ne démontre qu'il l'atteint.

## Quinze territoires jamais vus, deux cartes chacun (Plan IGN et imitation du 1/25 000)

Comparaison des croquis simplifiés, mode Concours, à la BD TOPO :

| Mesure | Résultat |
|---|---|
| Surface correctement classée | 80 % |
| Tracés de routes principales à moins de 60 m d'un axe réel | 96 % |
| Autoroutes : justesse / part retrouvée | 93 % / 92 % |
| Cours d'eau : justesse | 99 % |
| Voies ferrées : justesse / part retrouvée | 92 % / 63 % |
| Recouvrement (IoU) : estran, eau, bâti, vigne, ouvert, forêt | 0,81 ; 0,77 ; 0,62 ; 0,57 ; 0,53 ; 0,49 |
| Surfaces sans support suffisant | 1,4 sur 30 par croquis |
| Glaciers inventés | 0 |
| Noms de territoire faux | 0 sur 30 (absent sur 11) |
| Échelle établie | 5 cartes sur 30, erreur moyenne 4 %, maximum 7 % |
| Erreur JavaScript, requête externe | 0 |

Les scores de la partie synthétique ne préjugent pas du résultat sur une vraie carte TOP 25. Les « surfaces sans support » sont surtout des pentes proches du seuil de 20 % et, à Fos, des espaces ouverts là où la base décrit autre chose. Quelques tronçons de route ou de voie ferrée sont faux (Beauce, Gérardmer) : c'est une **erreur critique** au sens de notre grille, à repérer avec l'onglet Vérifier.

## Comparaison avec le prototype

| Carte | Prototype | Version 2 |
|---|---|---|
| Grenoble, synthétique | 49 % | 73 % |
| Grenoble, Plan IGN | 56 % | 71 % |
| L'Aiguillon, synthétique | 75 % (bâti absent) | 92 % |
| L'Aiguillon, Plan IGN | 84 % | 87 % |

Les classes du prototype sont plus grossières (vigne et estran regroupés), ce qui l'avantage. Images : `docs/comparaison/`.

## Note sur 100

Non attribuée : elle demanderait un jugement humain. Le protocole et la grille sont prêts dans `docs/relecture/`.

## Performance

Génération en 10 à 28 s, pendant qu'un entraînement occupait la machine ; modèle carte 3,9 Mo ; exports en 0,1 à 1,4 s. Non mesurés : téléphone réel, Firefox, Safari, mémoire.

## Non couvert par un essai automatique

Déplacement d'un toponyme, correction d'un tracé, échelle manuelle, changement de mode, arrêt en cours de calcul.
