# Journal des versions

## 2.2.2

- Moteur ONNX : téléchargement asynchrone du binaire WebAssembly, avec une seconde tentative en cas d’échec. Le moteur ne dépend plus du chargement XMLHttpRequest synchrone dans le Worker.
- Le stockage hors ligne reste facultatif : un refus ou un quota de cache ne bloque plus le chargement des fichiers en ligne.
- Correctif de chargement, sans changement des croquis ni des modèles.

## 2.2.1 (branche de relecture, non publiée)

Corrections tirées de deux vrais extraits de TOP 25 publiés par l'IGN, voir `VALIDATION_REPORT.md`.

- **Quadrillage de coordonnées** : il n'est plus pris pour une voie ferrée ou une rivière (toutes tailles d'image).
- **Voie ferrée** : un trait noir de largeur constante, sans barbules, est écarté s'il est aussi mal lu ou si l'image est petite ; il reste listé dans « Écartés du croquis » avec son motif.
- **Petites images (moins de 1 200 pixels)** : avertissement à l'accueil, dans l'onglet Vérifier et sur la feuille ; bâti, axes et cours d'eau « à confirmer » ; courbes de niveau et sentiers balisés ne deviennent plus des routes ; si le « bâti » lu est surtout de la hachure de rocher, aucun bâti n'est dessiné et l'outil le dit.
- **Pas de ville sans preuve** : « ville » et « cœur dense » exigent une commune d'au moins 2 000 habitants (seuil Insee) ; si la commune est inconnue, une image assez grande. Le nom saisi d'une petite commune n'est plus posé sur son plus gros hameau.
- **Cours d'eau** : « coupure à franchir » seulement si un axe dessiné le croise.
- **Synthèse** : une route principale bien lue qui s'arrête dans la carte n'est plus oubliée.
- Une carte sombre et boisée n'est plus refusée comme photographie.

## 2.2.0 (branche de relecture, non publiée)

- **Mode Synthèse** (à choisir ; Concours reste le mode par défaut) : une thèse, puis onze figurés visibles au plus, des masses simples et des blancs volontaires. Boutons « Essentiel » et « Contexte », temps de dessin estimé.
- **Réseaux continus** : routes, voies ferrées et cours d'eau sont suivis sur la carte de lecture brute, d'un bord à l'autre. L'appui est mesuré sur le tracé final ; une lacune trop longue est coupée et signalée, jamais comblée.
- **Rang des routes conservé** : une route secondaire qui prolonge une route principale reste dessinée comme secondaire.
- **Franchissements** : annoncés comme possibles, à vérifier. Un croisement ne prouve pas un pont.
- **Travail de l'étudiant** : nommer une rivière, noter une source, prolonger un tracé, ajouter un fait documenté (source obligatoire, citée sous le croquis).
- Corrigé dans tous les modes : le mot « littoral » dans le sujet ne transforme plus un lac inconnu en mer.

## 2.1.0

- **Mode Concours** resserré : environ dix figurés, limites simplifiées, petits ensembles regroupés.
- **Sujet traité par thème** : risques, ville, rural, transport, industrie, tourisme, montagne, littoral, vallée. Un sujet à deux thèmes donne une partie par thème, puis une partie sur leur relation mesurée. Si la carte ne montre pas l'objet du sujet, l'outil le dit.
- **Rien n'est retiré en silence** : les objets écartés sont listés avec leur motif et peuvent être remis ; les fragments minuscules sont comptés.
- **Nord mesuré** : la version précédente supposait le nord en haut et l'annonçait « vérifié ». La rotation est désormais calculée, avec sa marge ; sans calage fiable, aucun nord n'est affiché.
- **Échelle automatique** réservée aux calages sûrs (au moins cinq communes) : trois ou quatre noms donnaient jusqu'à 13 % d'erreur.
- Exemples intégrés : échelle, nord et source issus des métadonnées.
- Corrigé : lac d'Annecy nommé « mer » ; La Baule nommée « Villeneuve » ; entrée de légende en double ; pentes fortes annoncées à tort en relief modéré ; barre de progression à 100 % avant la fin ; calage qui effaçait les corrections.
- Photographies : modèle entraîné et mesuré, **non publié**, car trop peu sûr.

## 2.0.0

- Nouveau moteur de lecture : réseau de segmentation entraîné sur données IGN ouvertes, exécuté dans le navigateur ; remplace le tri par couleurs.
- Lecture des toponymes et calage par les communes ; l'échelle et le nord n'apparaissent que s'ils sont établis.
- Interprétation fondée sur des mesures ; fin des entrées de légende vides, des trois parties imposées et des flèches arbitraires.
- Garde-fou contre les glaciers inventés.
- Espace de travail : document et croquis côte à côte, preuves, correction, annulation, sauvegarde locale.
- Exports PDF, PNG, SVG, fiche, modèle à recopier, projet.
- Plus aucune dépendance à un assistant ou à un service externe.

## 1.x

Prototype à classement de couleurs, archivé dans `archive/prototype-v1/`.
