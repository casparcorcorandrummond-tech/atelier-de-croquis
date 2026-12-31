# Sécurité et confidentialité

- **Aucun serveur applicatif.** Le site est un ensemble de fichiers statiques. L'image est décodée, analysée et dessinée dans l'onglet.
- **Aucune requête externe.** La politique de sécurité de contenu (`index.html`) limite scripts, connexions, images et polices à l'origine du site. Le parcours automatisé échoue si une requête quitte cette origine ou si une méthode autre que GET est utilisée.
- **Aucune mesure d'audience, aucun compte, aucun cookie.** Les projets sont gardés dans IndexedDB, sur l'appareil, et supprimables depuis l'accueil. Sur un poste partagé, supprimez-les après usage.
- **Contrôle des fichiers.** Type vérifié par signature, 60 Mo au plus, 120 mégapixels au plus, 300 pixels de côté au moins ; image réduite à 1 800 pixels avant calcul.
- **Projets importés.** La structure est vérifiée et les textes sont échappés avant d'entrer dans le SVG.
- **Exports.** Les SVG ne contiennent ni script ni lien externe.
- **Dépendances.** Versions figées par `package-lock.json`, servies par le site lui-même.

GitHub, qui héberge les fichiers, voit comme tout hébergeur l'adresse IP des visiteurs. Il ne reçoit pas les cartes.

Pour signaler une faille : onglet Security du dépôt, « Report a vulnerability » si l'option est active, sinon un ticket sans détail exploitable.
