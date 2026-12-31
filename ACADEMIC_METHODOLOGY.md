# Méthodologie académique

L'Atelier n'est affilié ni à l'ENS de Lyon ni à l'IGN. Aucun jury ni enseignant n'a validé ses productions à ce jour.

## Comment les sources ont été consultées

`www.ens-lyon.fr` et `major-prepa.com` n'étaient pas accessibles depuis l'environnement de développement, et Géoconfluences y refuse les lectures automatiques. Les attentes ci-dessous viennent d'**extraits** de rapports obtenus par recherche web, **pas d'une lecture intégrale**. Vérifiez une citation dans le document d'origine avant de la reprendre.

## Attentes officielles (rapports de jury)

| Source | Ce que l'extrait établit | Traduction dans l'outil |
|---|---|---|
| ENS de Lyon 2025, Boulogne-sur-Mer au 1/25 000 ([rapport](https://www.ens-lyon.fr/sites/default/files/2025-11/G%C3%A9ographie%202025%20RELU.pdf)) | Légende construite et problématisée ; croquis sans échelle déploré ; croquis à commenter ; points cotés trop peu lus ; prudence sur la géologie et le déterminisme ; encre foncée et couleurs franches, car les copies sont numérisées | Parties de légende formulées en propositions ; échelle établie par calage ; lecture des cotes ; mise en garde contre le déterminisme ; palette contrastée |
| ENS de Lyon 2024, Montbéliard ([rapport](https://www.ens-lyon.fr/sites/default/files/2024-11/G%C3%A9ographie%202024_0.pdf)) | Rendre compte de l'ensemble de la carte | Toute la surface est classée ; le reste est signalé « non identifié » |
| ENS de Lyon 2023, Châteauroux ([rapport](https://www.ens-lyon.fr/sites/default/files/2023-12/Geographie-2023-V2.pdf)) | Croquis encore rendus sans échelle ni orientation | Échelle et nord affichés s'ils sont établis, sinon manque annoncé |
| ENS de Lyon 2022 ([rapport](https://www.ens-lyon.fr/sites/default/files/2022-11/G%C3%A9ographie%202022.pdf)) | Titre, orientation, légende et échelle pour toute production graphique | Présents dans tous les exports |
| ENS de Lyon 2021 ([rapport](https://www.ens-lyon.fr/sites/default/files/2021-11/G%C3%A9ographie_ENSL_2021.pdf)) | Mesurer les phénomènes (densité, emprise) ; toponymes précis | Chaque observation porte une mesure |
| Agrégation externe 2022 ([rapport](https://geoconfluences.ens-lyon.fr/fichiers/rapports-du-jury/agregation-externe-de-geographie/geo-2022.pdf)) | Le blanc doit être expliqué en légende ; un croquis ne peut être muet | Entrée de légende pour le blanc ; toponymes |
| Agrégation externe 2018, 2019, 2025 | Qualité plutôt que quantité ; titre problématisé ; dimension argumentative | 8 à 15 figurés en mode Concours ; titre propre au territoire |

L'agrégation est un autre concours : ses rapports complètent ceux de l'ENS, ils ne les remplacent pas.

## Conseils pédagogiques non officiels

Relèvent de l'usage des classes préparatoires et des manuels (par exemple Tiano et Loïzzo, *Le commentaire de carte topographique*, Armand Colin), non d'une norme : deux ou trois parties, surfaces d'abord, puis lignes et points, noms à l'horizontale, bleu réservé à l'eau.

## Règles appliquées par le moteur

1. **Une phrase, une mesure.** Le bâti est dit « concentré le long des axes » si sa part près des axes dépasse d'au moins 35 % celle de l'espace terrestre.
2. **Observer n'est pas interpréter.** Chaque objet est « observé », « référentiel », « interprété » ou « à confirmer ».
3. **Pas de dynamique tirée d'une seule date.** Périurbanisation, déprise et recul du trait de côte ne sont jamais affirmés.
4. **Pas de flèche automatique.** Une carte topographique ne montre pas de flux.
5. **Pas de glacier par défaut.** Il faut une forme reconnue et un point coté lu à 2 500 m ou plus.
6. **Pas d'entrée de légende vide.** Une entrée n'existe que si un objet dessiné la porte.
7. **Plan variable.** L'ordre et le nombre des parties dépendent du type d'espace mesuré.

La base utilisée par le logiciel est `src/reasoning/ontology.ts` ; les règles sont dans `src/reasoning/interpret.ts`.
