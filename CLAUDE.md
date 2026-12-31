# Consignes de travail

- Site 100 % navigateur, gratuit. Aucune requête externe à l'exécution (testé par `tests/e2e`), aucun service payant.
- Exactitude géographique d'abord : ne jamais dessiner un objet sans preuve, ni remplir une légende pour la forme.
- Une phrase d'interprétation = une mesure de `Metrics`. Pas de dynamique tirée d'une carte unique, pas de flèche automatique.
- SCAN 25 / TOP 25 : accès restreint, ne pas télécharger ni redistribuer.
- Ne jamais écrire qu'un jury ou un enseignant a validé l'outil tant que ce n'est pas le cas.
- Textes d'interface et documents en français simple.
- Avant de pousser : `npx tsc --noEmit`, `npm test`, `npm run build`, `npx playwright test --trace off`.
- Reconnaissance : après changement, `node scripts/run-benchmark.mjs URL IMAGES SORTIE ids…` puis `python ml/score.py IMAGES SORTIE ids…`. Régler les seuils sur la validation, jamais sur le test.
- État et suite : `PROJECT_STATE.md`.
