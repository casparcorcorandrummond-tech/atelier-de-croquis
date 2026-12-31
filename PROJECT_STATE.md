# État du projet

- **Phase** : version 2.2.0 (mode Synthèse) en ligne ; version 2.2.1 (vrais extraits de TOP 25) sur une branche de relecture, ni fusionnée ni publiée.
- **Fait** : moteur, modèle carte, interprétation par thème et sujets croisés, journal des omissions, éditeur, exports, essais, documents.
- **Écarté pour l'instant** : photographies. Le modèle est entraîné (`ml/train.py --mode photo`) mais confond parfois mer et terre sur les territoires de test ; `photo.onnx` n'est pas livré et l'outil refuse clairement les photographies.
- **À faire** : faire redessiner deux ou trois synthèses par des étudiants, chronomètre en main ; essais sur de vraies feuilles TOP 25 entières (seuls deux petits extraits promotionnels ont été essayés) ; lecture des pictogrammes touristiques ; hachures de rocher sur les grandes images ; relecture par des enseignants ; lecture intégrale des rapports de jury ; rappel des routes et des voies ferrées ; Safari, Firefox et téléphone réel.
- **Blocages** : SCAN 25 et TOP 25 en accès restreint ; ens-lyon.fr affiche un contrôle anti-robot, non contourné.
- **Retour en arrière** : voir `DEPLOYMENT.md`.
- **Décisions** : voir `ARCHITECTURE.md`. **Mesures** : voir `VALIDATION_REPORT.md`.
