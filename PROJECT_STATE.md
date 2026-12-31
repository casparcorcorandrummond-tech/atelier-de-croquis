# État du projet

- **Phase** : version 2.1.0 (cartes).
- **Fait** : moteur, modèle carte, interprétation par thème et sujets croisés, journal des omissions, éditeur, exports, essais, documents.
- **Écarté pour l'instant** : photographies. Le modèle est entraîné (`ml/train.py --mode photo`) mais confond parfois mer et terre sur les territoires de test ; `photo.onnx` n'est pas livré et l'outil refuse clairement les photographies.
- **À faire** : essais sur de vraies TOP 25 ; relecture par des enseignants ; lecture intégrale des rapports de jury ; rappel des routes et des voies ferrées ; Safari, Firefox et téléphone réel.
- **Blocages** : SCAN 25 et TOP 25 en accès restreint ; ens-lyon.fr affiche un contrôle anti-robot, non contourné.
- **Retour en arrière** : voir `DEPLOYMENT.md`.
- **Décisions** : voir `ARCHITECTURE.md`. **Mesures** : voir `VALIDATION_REPORT.md`.
