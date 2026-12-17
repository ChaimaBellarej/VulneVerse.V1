# VulnVerse – Backend

Le backend utilise Java 21, Spring Boot, GraphQL et MySQL. Il gère les comptes, les projets, les dépendances et l’historique des analyses.

## Préparer la base de données

Avec MySQL 8, créer une base vide pour le projet.

```sql
CREATE DATABASE vulnverse CHARACTER SET utf8mb4;
USE vulnverse;
```

Dans MySQL Workbench, sélectionner cette base et exécuter une seule fois les fichiers suivants, dans cet ordre.

1. [schema.sql](src/main/resources/schema.sql) crée la table des projets.
2. [dependances.sql](src/main/resources/migration/dependances.sql) ajoute les dépendances.
3. [utilisateurs.sql](src/main/resources/migration/utilisateurs.sql) relie les projets aux comptes.
4. [historique-analyses.sql](src/main/resources/migration/historique-analyses.sql) permet de garder les résultats des analyses.

## Lancer le serveur

Dans `vulnverse-backend`, copier `.env.example` sous le nom `.env`. Renseigner `MYSQL_USER` et `MYSQL_PASSWORD` avec les identifiants MySQL locaux. Garder `VULNVERSE_FRONTEND_ORIGIN=http://localhost:5173` pour autoriser les appels depuis React.

Avec Java 21 et Maven installés, lancer la commande suivante.

```sh
mvn spring-boot:run
```

L’API reçoit les requêtes sur `http://localhost:8090/graphql`. Le [schéma GraphQL](src/main/resources/graphql/schema.graphqls) donne les opérations disponibles et leurs paramètres.

## Tester avec GraphiQL

Créer un compte et se connecter depuis le front. Dans le même navigateur, ouvrir [le jeton CSRF](http://localhost:8090/csrf) et copier la valeur de `token`. Dans [GraphiQL](http://localhost:8090/graphiql), ouvrir **Headers** et remplacer `JETON` par la valeur copiée.

```json
{"X-CSRF-TOKEN": "JETON"}
```

Après une nouvelle connexion, récupérer un nouveau jeton. Exécuter les exemples un par un.

### Créer un projet avec une mutation

Une mutation sert à effectuer une action, par exemple ajouter, modifier ou supprimer un projet. Ici, le serveur crée le projet et renvoie son identifiant et son nom.

```graphql
mutation CreerProjet {
  creerProjet(nom: "Bibliothèque", description: "Gestion des livres") {
    id
    nom
  }
}
```

### Retrouver le projet avec une query

Une query sert à demander des données. On choisit les champs à afficher entre les accolades.

```graphql
query MesProjets {
  listerProjets {
    id
    nom
    description
  }
}
```

### Ajouter une dépendance et lancer une analyse

Remplacer `"1"` dans les deux exemples par l’identifiant du projet créé.

```graphql
mutation AjouterJUnit {
  ajouterDependance(projetId: "1", groupId: "junit", artifactId: "junit", version: "4.13.2") {
    id
    artifactId
    version
  }
}
```

```graphql
query AnalyserProjet {
  analyserProjet(projetId: "1") {
    nomProjet
    nombreAnalysees
    nombreEchecs
    nombreVulnerabilitesTotal
  }
}
```

Dans cette API, `analyserProjet` est une query qui enregistre aussi le bilan dans l’historique. Vérifier `nombreEchecs` avant de lire le total. Une dépendance que le serveur n’a pas pu vérifier peut encore contenir des vulnérabilités.
