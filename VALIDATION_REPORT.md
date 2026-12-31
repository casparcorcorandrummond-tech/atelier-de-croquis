# Rapport de validation

Mesures du 31 décembre 2026, dans Chromium, parcours complet de l'étudiant (dépôt, génération, export). **Aucun enseignant ni jury n'a relu ces croquis.** L'outil vise le niveau attendu à l'ENS ; rien ne démontre qu'il l'atteint.

## Ce que ces essais prouvent, et ce qu'ils ne prouvent pas

- Ils mesurent la **lecture de la carte** par rapport à la BD TOPO. Les 36 cartes ont été lues **sans sujet saisi** : aucun chiffre ci-dessous ne mesure la qualité d'une démonstration.
- **Vraies cartes SCAN 25 et TOP 25 : format non validé.** Aucune feuille réelle entière n'a pu être testée (accès restreint). « 1/25 000 » désigne ici des imitations, sauf dans la section « Deux vrais extraits de TOP 25 ».
- Les seuils ont été réglés sur la validation et l'entraînement, jamais sur le test. Les cartes de test ont toutefois été regardées plus d'une fois pendant le développement ; trois territoires neufs (Le Puy-en-Velay, Morlaix, Laon) servent donc de contrôle supplémentaire.

## Deux vrais extraits de TOP 25 (version 2.2.1)

**Ce n'est pas une validation.** Deux images promotionnelles publiées par l'IGN, bien plus petites que les 1 200 pixels conseillés, qui ont servi à trouver **et** à régler les corrections. Elles ne disent rien d'une feuille A2 entière. Les images et les croquis qui en sont tirés ne sont pas dans le dépôt.

- Lac Chambon, 448 × 401 pixels : <https://boutique.ign.fr/media/wysiwyg/top25_1.jpg> (contexte : <https://boutique.ign.fr/cartes/cartes-randonnee-france/top25-seriebleue.html>).
- Pointe des Poulains, 634 × 879 pixels : <https://boutique.ign.fr/media/wysiwyg/extrait_top25_0822ot.jpg> (contexte : <https://boutique.ign.fr/nouvelles-top-25>).

Parcours complet dans Chromium, lecture des noms comprise. Territoires saisis : Chambon-sur-Lac, Sauzon. Sujets : « Tourisme en montagne », « Tourisme et littoral ».

| Constat à l'œil, carte en main | Version 2.2.0 | Version 2.2.1 |
|---|---|---|
| Chambon, type reconnu automatiquement | refusé : « photographie » | carte, type signalé incertain |
| Chambon, voies ferrées inventées (Concours ; Synthèse) | 2 ; 1 | 0 ; 0 |
| Chambon, peuplement | « Une ville étendue autour d'un cœur dense » | « Un peuplement en noyaux séparés » |
| Chambon, nom de la commune posé sur un hameau | oui | non |
| Chambon, route principale au nord du lac | dessinée | dessinée |
| Poulains, voies ferrées inventées (Concours) | 2 | 0 |
| Poulains, rivière inventée (Synthèse) | 1, « coupure à franchir » | 0 |
| Poulains, bâti inventé sur les rochers | 3 surfaces, un « pôle principal » | 0 |
| Poulains, route réelle (Synthèse) | absente | dessinée, à confirmer |

Causes trouvées : le **quadrillage de coordonnées** lu comme voie ferrée ou rivière, des chemins noirs lus comme rails, des hachures de rocher lues comme bâti, des courbes de niveau orangées lues comme routes.

**Ce qui reste faux ou manquant sur ces extraits**

- Poulains, Synthèse : 3 figurés seulement, loin des 8 à 11 visés. L'outil s'abstient au lieu de remplir : le hameau de l'est, le phare, le fort, le musée et le golf manquent, et le croquis le dit pour le bâti.
- Aucun pictogramme touristique (camping, baignade, voile, musée, GR) n'est lu : le sujet « tourisme » reste mal servi.
- Chambon : noms mal lus (« Base noutiqua ») ; campings et village de vacances confondus avec du bâti ordinaire ; « petites eaux morcelées » à vérifier ; en Concours, la zone humide de l'ouest est dessinée comme un plan d'eau et la route du nord présente une courte coupure.
- Poulains : « espace ouvert, probablement agricole » n'est pas établi par la carte (landes possibles) ; la plage de Petit Donnant manque.
- Sur une grande image, les hachures de rocher peuvent encore devenir du bâti : la règle, essayée sur l'imitation de Grenoble, y effaçait un quart du bâti réel ; elle est donc réservée aux petites images.

**Non-régression, 24 cartes du dépôt (21 Plan IGN, 3 imitations), 2.2.0 contre 2.2.1** : en Concours, mêmes longueurs de réseaux, mêmes légendes et mêmes titres sur les 24. En Synthèse, longueurs de routes, rails et cours d'eau inchangées ; seuls des libellés changent (« coupure à franchir » retirée quand aucun axe dessiné ne croise le cours d'eau, pôle sans nom). Six de ces cartes réduites à 800 pixels : routes du Plan IGN toutes gardées, mais une partie de la voie ferrée de Grenoble (0,40 à 0,26 largeur de carte) et de l'imitation de Boulogne, ainsi que plus de la moitié des routes de cette imitation en Concours, passent dans les objets écartés. `ml/score.py` n'a pas été relancé : les données BD TOPO ne sont pas dans le dépôt.

## Version 2.0 et version 2.1, mode Concours

| Mesure (moyenne par carte) | Test, 30 cartes : 2.0 | 2.1 | Territoires neufs, 6 cartes : 2.0 | 2.1 |
|---|---|---|---|---|
| Part de la carte couverte par une surface | 100 % | 100 % | 100 % | 100 % |
| Surface bien classée, omissions comptées fausses | 80 % | 79 % | 80 % | 79 % |
| Surfaces sans support réel, par croquis | 1,4 | **0,4** | 1,8 | **0** |
| Entrées de légende | 12,8 | **9,6** | – | 9,7 environ |
| Objets dessinés | 51 | **33** | – | – |
| Objets incertains | 13,5 | 8,5 | – | – |

La baisse des objets incertains vient surtout de la simplification : les objets écartés restent listés, ils ne sont pas devenus sûrs.

| Réseau, à 60 m près | Justesse 2.0 | 2.1 | Part retrouvée 2.0 | 2.1 |
|---|---|---|---|---|
| Autoroutes | 93 % | 93 % | 92 % | 92 % |
| Routes principales | 96 % | 98 % | 54 % | **50 %** |
| Voies ferrées | 92 % | 90 % | 63 % | **70 %** |
| Cours d'eau (ruisseaux compris) | 99 % | 99,5 % | 62 % | **56 %** |

| Surface, version 2.1 | Justesse | Part retrouvée |
|---|---|---|
| Estran | 89 % | 88 % |
| Eau | 76 % | 87 % |
| Bâti | 71 % | 80 % |
| Vigne | 79 % | 63 % |
| Forêt | 78 % | 53 % |
| Espace ouvert | 71 % | 61 % |

La simplification coûte environ un point de surface et une partie des routes et des ruisseaux : c'est le prix d'un croquis refaisable à la main.

## Version 2.2, mode Synthèse

Essai ciblé sur cinq cartes Plan IGN, sans nouveau calcul des scores de lecture (le modèle n'a pas changé). Images : `docs/comparaison/v22_*.jpg`.

| Carte | Sujet | Figurés visibles | Dessin estimé |
|---|---|---|---|
| Grenoble | Villes et transports | 10 | 17 à 27 min |
| La Baule | Habiter et aménager un littoral | 11 | 15 à 24 min |
| Millau | Habiter une vallée de montagne | 8 | 12 à 19 min |
| Annecy | Tourisme et transports en montagne | 11 | 15 à 24 min |
| Château-Thierry | Urbanisation et risque d'inondation | 9 | 10 à 16 min |

- **Le temps de dessin est calculé, jamais chronométré** : longueurs et surfaces sont mesurées, les vitesses de tracé sont supposées. L'objectif de 15 à 20 minutes n'est pas démontré ; Grenoble le dépasse probablement.
- **Vraies TOP 25 et SCAN 25 : toujours non validées**, aucune feuille n'étant accessible légalement ici.
- Ces cartes, dont certaines cartes de test, ont été regardées pendant la mise au point : ce n'est pas un essai à l'aveugle.
- **Blocage principal : la lecture des lignes.** Les voies ferrées s'interrompent (Annecy, Millau, Château-Thierry), une route de Millau s'arrête avant le bord. L'outil le signale et propose « Prolonger ».
- **Noms de rivières obliques** : l'Isère, le Tarn et la Marne sont lus ; le Drac et la Dourbie ne le sont pas. L'étudiant les saisit.
- L'Aiguillon : résultat plus faible (cours d'eau isolés, deux noms de communes serrés).

## Échelle et nord

- La version 2.0 imposait une rotation nulle et écrivait « nord vérifié » : c'était faux. La rotation est maintenant mesurée.
- Cartes de test : échelle et nord affichés sur 2 cartes sur 30 (5 auparavant), erreur moyenne d'échelle 2,7 %. Ailleurs, l'outil propose un calage en deux clics.
- Château-Thierry et Montbéliard, images réellement inclinées de 5° et 20° : aucun nord ni échelle affichés, aucun nord faux.
- Mots réellement lus à Château-Thierry, inclinés de 5° et −6° : rotation retrouvée à 3° près, échelle à 5 % près ; tournés de 25°, 90° et 180° : aucun nord.
- Exemples intégrés : valeurs exactes issues des métadonnées.

## Sujets

Essais automatiques sur dix thèmes, sur « villes et transports » et « tourisme et industrie » (parties, figurés, mesure de la relation, limites annoncées), et sur Grenoble dans le navigateur. Lecture à l'œil par le développeur sur La Baule, Annecy, Troyes, Saint-Brieuc, Millau et Cognac. Pour certains couples (« agriculture et transports »), l'outil ne sait pas mesurer la relation : il le dit et laisse la troisième partie à construire. **La valeur académique n'a été jugée par aucun enseignant.**

## Erreurs qui subsistent

- **Château-Thierry, Plan IGN** : environ 12 % de la carte est dit « versant boisé (pente estimée) » alors que la pente réelle y dépasse rarement 20 %.
- **Fos** : friches et zones portuaires lues comme espaces ouverts.
- Tronçons faux de route ou de voie ferrée sur Beauce, Boulogne, Châteauroux, Gérardmer, Grenoble, Lyon, Melun et Le Puy : **erreurs critiques** au sens de notre grille, à repérer dans l'onglet Vérifier.
- Territoire non nommé sur une partie des cartes : l'étudiant le saisit.

## Comparaison avec le prototype

| Carte | Prototype | Version 2.0 |
|---|---|---|
| Grenoble, synthétique | 49 % | 73 % |
| Grenoble, Plan IGN | 56 % | 71 % |
| L'Aiguillon, synthétique | 75 % (bâti absent) | 92 % |
| L'Aiguillon, Plan IGN | 84 % | 87 % |

Les classes du prototype sont plus grossières (vigne et estran regroupés), ce qui l'avantage. Images : `docs/comparaison/`.

## Note sur 100

Non attribuée : elle demanderait un jugement humain. Le protocole et la grille sont prêts dans `docs/relecture/`.

## Performance et essais logiciels

Génération en 9 à 26 s dans Chromium sur 4 cœurs ; modèle carte 3,9 Mo. 161 essais unitaires et 16 parcours de navigateur, dont un écran étroit simulé, réussis sur la version de production servie sous `/atelier-de-croquis/`. Exports PDF contrôlés à l'œil pour Grenoble, L'Aiguillon et Château-Thierry.

Non mesurés : téléphone réel, Firefox, Safari, mémoire.
