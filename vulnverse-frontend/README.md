# VulnVerse – Frontend

L’interface est développée avec React, TypeScript, Vite et Tailwind CSS. Elle permet de gérer ses projets Java, d’importer un fichier `pom.xml` et de consulter les résultats des analyses.

## Démarrer

Lancer d’abord le [backend](../vulnverse-backend/README.md). Avec Node.js et npm installés, ouvrir un terminal dans `vulnverse-frontend`.

```sh
npm ci
npm run dev
```

Ouvrir [http://localhost:5173](http://localhost:5173). Par défaut, le front contacte le backend sur `http://localhost:8090`. Si le serveur change d’adresse, copier `.env.example` dans `.env.local`, modifier `VITE_BACKEND_URL` et redémarrer Vite.

## Exemple d’utilisation

1. Créer un compte, se connecter et créer un projet.
2. Importer un `pom.xml` ou saisir le groupe, le nom et la version d’une dépendance Maven.
3. Lancer l’analyse et consulter les avis de sécurité trouvés.
4. Ouvrir SmartFix pour comparer les versions proposées. On peut retrouver les analyses précédentes dans l’historique.

## Les appels GraphQL

Les appels se trouvent dans [src/lib/graphql](src/lib/graphql/). Le navigateur garde la session et le front récupère le jeton CSRF pour envoyer les requêtes.

Quand on ouvre la liste des projets, une **query** demande au serveur les données à afficher.

```graphql
query MesProjets {
  listerProjets {
    id
    nom
  }
}
```

Quand on valide le formulaire de création, une **mutation** envoie le nom saisi. Ici, `$nom` représente la valeur du champ du formulaire.

```graphql
mutation NouveauProjet($nom: String!) {
  creerProjet(nom: $nom) {
    id
    nom
  }
}
```

Pour tester cet exemple dans GraphiQL, mettre `{"nom": "Bibliothèque"}` dans **Variables**. Le serveur renvoie le nom et l’identifiant du nouveau projet.

## Crédits

Deux modèles distribués par ThemeWagon ont été adaptés pour l’interface React.

- [Automark](https://themewagon.com/themes/automark/) de **Themefisher** a servi de base à la page d’accueil, notamment aux sections et aux animations.
- [Smart Home Dashboard](https://themewagon.com/themes/smart-home/) de **CodesCandy** a servi de base au tableau de bord, au menu latéral et à la barre de navigation.

Les licences MIT des modèles, les polices et les crédits de GSAP sont dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
