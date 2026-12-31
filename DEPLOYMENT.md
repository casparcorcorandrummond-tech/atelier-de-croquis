# Mise en ligne

Le flux `.github/workflows/pages.yml` teste et construit chaque envoi, puis publie `dist/` sur GitHub Pages quand la branche `main` change.

## Première activation (propriétaire du dépôt)

1. Settings → Pages → Build and deployment → Source : **GitHub Actions**.
2. Fusionner la branche de développement dans `main`.
3. Attendre la fin du flux « Essais et mise en ligne ». L'adresse attendue est `https://casparcorcorandrummond-tech.github.io/atelier-de-croquis/`.

## Construire localement

```bash
npm ci
```

```bash
npm run build
```

```bash
node scripts/serve.mjs 4173
```

Puis ouvrir `http://localhost:4173/atelier-de-croquis/`. Les chemins sont relatifs : le site marche sous n'importe quel sous-dossier.

Pour publier une mise à jour, changer aussi la version de cache `C` dans `public/sw.js`, afin que les visiteurs reçoivent les nouveaux modèles.

## Revenir à la version précédente

La version 2.0 correspond au commit `1161cec` de `main`. Pour la remettre en ligne sans réécrire l'historique :

```bash
git revert --no-edit 1161cec..main && git push origin main
```

Le format des projets enregistrés (`v: 2`) n'a pas changé : les champs ajoutés sont facultatifs.
