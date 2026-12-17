# VulnVerse

VulnVerse permet de vérifier les dépendances Maven d’un projet Java. On peut les ajouter une par une ou importer un fichier `pom.xml`. L’application consulte OSV.dev pour afficher les vulnérabilités connues. SmartFix permet ensuite de comparer les versions disponibles sur Maven Central.

## Lancer le projet

1. Suivre le [README du backend](vulnverse-backend/README.md) pour créer la base MySQL et démarrer Spring Boot.
2. Dans un autre terminal, suivre le [README du frontend](vulnverse-frontend/README.md) pour lancer React.
3. Ouvrir [VulnVerse](http://localhost:5173), créer un compte et se connecter.

Pour un premier essai, créer un projet nommé `Bibliothèque`, ajouter la dépendance `junit:junit:4.13.2` et lancer une analyse. Le résultat reste disponible dans l’historique du projet.

## Comment le front et le back communiquent

React envoie des requêtes GraphQL à Spring Boot. Par exemple, quand on enregistre un projet, le front envoie la mutation `creerProjet`. Quand on revient sur la liste, la query `listerProjets` récupère les projets du compte connecté.

Les [crédits des modèles graphiques](vulnverse-frontend/README.md#crédits) figurent dans le README du frontend.
