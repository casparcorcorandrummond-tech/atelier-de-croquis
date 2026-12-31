# Architecture

Site statique (TypeScript, React, Vite). Tout le calcul se fait dans le navigateur.

```
image ─ ingest ─┬─ infer (worker, ONNX/WASM) ─ grilles surfaces + lignes ─┐
                └─ ocr (Tesseract, worker) ─ noms, cotes ─ georef ────────┤
                                                                         ▼
                      analyse (objets, mesures) ─ interpret (titre, légende)
                                                                         ▼
                          render (SVG) ─ Workspace (édition) ─ export
```

| Dossier | Rôle |
|---|---|
| `src/recognition/` | Contrôle des fichiers, type de document, réseau par tuiles, lecture du texte, calage |
| `src/reasoning/` | Mesures spatiales, ontologie, règles d'interprétation |
| `src/render/` | Figurés et rendu SVG déterministe |
| `src/export/` | PNG, SVG, PDF, fiche, modèle à recopier |
| `src/ui/` | Accueil, espace de travail, page Méthode |
| `src/core/` | Types, géométrie, enchaînement, sauvegarde |
| `ml/` | Corpus, entraînement, conversion, évaluation (développement seulement) |
| `archive/prototype-v1/` | Ancien outil, conservé pour comparaison |

## Décisions

- **ONNX Runtime en WebAssembly**, dans un worker : fonctionne sans WebGPU, l'interface reste fluide.
- **Réseau de segmentation plutôt que modèle de langage** : il localise, il est vérifiable et il pèse quelques mégaoctets. Un modèle multimodal local en pèserait des centaines et peut inventer.
- **Calage par les communes** : les noms lus sont comparés au référentiel embarqué ; une position cohérente d'au moins trois communes donne échelle et nord. Sinon rien n'est affiché.
- **Interprétation par règles** : chaque phrase remonte à une mesure (`Metrics`).
- **Chemins relatifs et cache local** : compatible GitHub Pages, utilisable hors connexion après la première génération.

Chaque objet porte identifiant, catégorie, géométrie, preuve, confiance, méthode et statut (`Feature` dans `src/core/types.ts`).
