# Journal des versions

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
