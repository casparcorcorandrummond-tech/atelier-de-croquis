# Atelier de croquis

Un outil gratuit pour les étudiants de CPGE : déposez une carte topographique IGN, obtenez un croquis de géographie avec titre, problématique et légende organisée, corrigez-le, téléchargez-le.

- **Rien à installer**, ni compte, ni clé, ni paiement.
- **Votre image ne quitte pas votre appareil** : tout le calcul se fait dans le navigateur.
- **Chaque tracé a une preuve**, un degré de confiance, et se compare à la carte d'origine.
- Quatre modes : Synthèse (nouveau, à relire), Concours, Détaillé, Khôlle. Exports PDF, PNG, SVG, fiche de révision et modèle à recopier.

L'outil vise les exigences des épreuves de géographie, sans validation à ce jour par un jury ou un enseignant. Il n'est affilié ni à l'ENS de Lyon ni à l'IGN. Un croquis proposé est un point de départ à vérifier.

## Limites principales

- Les SCAN 25 et TOP 25 (accès restreint) ne sont **pas validés** : aucune vraie feuille entière n'a été testée. Les essais portent sur le Plan IGN, sur des imitations de cartes au 1/25 000 et sur deux petits extraits de TOP 25 publiés par l'IGN (448 × 401 et 634 × 879 pixels).
- L'échelle n'est affichée que si les noms de communes permettent de la calculer ; sinon, l'outil guide un calage en deux clics.
- Les photographies aériennes ne sont pas prises en charge : le modèle entraîné confond parfois mer et terre.
- Les cartes anciennes sont lues moins sûrement.
- En mode Concours, une partie des routes et des cours d'eau n'est pas dessinée. Les objets écartés sont listés dans l'onglet Vérifier.

Mesures et détail : [VALIDATION_REPORT.md](VALIDATION_REPORT.md), [MODEL_CARD.md](MODEL_CARD.md).

## Développement

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build && npm run e2e
```

[Architecture](ARCHITECTURE.md) · [Méthodologie](ACADEMIC_METHODOLOGY.md) · [Données](DATASET_REGISTER.md) · [Mise en ligne](DEPLOYMENT.md) · [Sécurité](SECURITY.md) · [État du projet](PROJECT_STATE.md)

## Licences

Code : MIT. Données : © IGN, Licence Ouverte 2.0. Lecture du texte : Tesseract, Apache 2.0.
