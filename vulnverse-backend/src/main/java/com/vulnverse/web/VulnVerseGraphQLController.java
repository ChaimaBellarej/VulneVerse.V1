package com.vulnverse.web;

import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.AnalyseArchivee.Resume;
import com.vulnverse.service.HistoriqueAnalyses;
import org.springframework.graphql.data.method.annotation.SchemaMapping;
import com.vulnverse.security.Identite;
import org.springframework.security.core.AuthenticationException;
import com.vulnverse.entity.Projet;
import com.vulnverse.entity.ResultatAnalyse;
import com.vulnverse.entity.ResultatAnalyseProjet;
import com.vulnverse.entity.ResultatCorrections;
import com.vulnverse.service.AnalyseService;
import com.vulnverse.service.AnalyseProjetService;
import com.vulnverse.service.GestionDependances;
import com.vulnverse.service.GestionProjets;
import graphql.GraphQLError;
import graphql.GraphqlErrorBuilder;
import graphql.schema.DataFetchingEnvironment;
import org.springframework.dao.DataAccessException;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.GraphQlExceptionHandler;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.graphql.execution.ErrorType;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.TransactionException;

import java.util.List;
import java.util.NoSuchElementException;

@Controller
public class VulnVerseGraphQLController {
    private final AnalyseService analyse;
    private final GestionProjets projets;
    private final GestionDependances dependances;
    private final AnalyseProjetService analyseProjets;

    private final HistoriqueAnalyses historique;
    
    public VulnVerseGraphQLController(AnalyseService analyse, GestionProjets projets, GestionDependances dependances,
                                      AnalyseProjetService analyseProjets, HistoriqueAnalyses historique) {
        this.historique = historique;
        this.analyse = analyse;
        this.projets = projets;
        this.dependances = dependances;
        this.analyseProjets = analyseProjets;
    }

    @QueryMapping
    public List<Resume> historiqueAnalyses(@Argument String projetId) {
        return historique.historique(identifiant(projetId));
    }

    @QueryMapping
    public Resume obtenirAnalyse(@Argument String id) {
        return historique.obtenir(identifiant(id));
    }

    @QueryMapping
    public Resume derniereAnalyse(@Argument String projetId) {
        return historique.derniere(identifiant(projetId));
    }

    @QueryMapping
    public HistoriqueAnalyses.Tableau tableauAnalyses() {
        return historique.tableau();
    }

    @SchemaMapping(typeName = "AnalyseEnregistree", field = "bilan")
    public ResultatAnalyseProjet bilanEnregistre(Resume resume) {
        return historique.bilan(resume.id());
    }

    @QueryMapping
    public ResultatAnalyseProjet analyserProjet(@Argument String projetId, @Argument Boolean avecCorrections, @Argument String cleExecution) {
        return analyseProjets.analyserProjet(identifiant(projetId), Boolean.TRUE.equals(avecCorrections), cleExecution);
    }

    @QueryMapping
    public ResultatAnalyse analyserDependance(@Argument String groupId, @Argument String artifactId,
                                              @Argument String version) {
        Identite.id();
        return analyse.analyserDependance(groupId, artifactId, version);
    }

    @QueryMapping
    public ResultatCorrections rechercherCorrections(@Argument String groupId, @Argument String artifactId,
                                                    @Argument String version) {
        Identite.id();
        return analyse.rechercherCorrections(groupId, artifactId, version);
    }

    @QueryMapping
    public List<Projet> listerProjets() {
        return projets.listerTous();
    }

    @QueryMapping
    public Projet obtenirProjet(@Argument String id) {
        return projets.obtenirParId(identifiant(id)).orElseThrow(() -> absent(id));
    }

    @MutationMapping
    public Projet creerProjet(@Argument String nom, @Argument String description) {
        return projets.creer(champRequis("nom", nom), description);
    }

    @MutationMapping
    public Projet modifierProjet(@Argument String id, @Argument String nom, @Argument String description) {
        return projets.modifier(identifiant(id), champRequis("nom", nom), description).orElseThrow(() -> absent(id));
    }

    @MutationMapping
    public boolean supprimerProjet(@Argument String id) {
        if (!projets.supprimer(identifiant(id))) {
            throw absent(id);
        }
        return true;
    }

    @QueryMapping
    public List<Dependance> listerDependancesProjet(@Argument String projetId) {
        return dependances.lister(identifiant(projetId));
    }

    @QueryMapping
    public Dependance obtenirDependance(@Argument String id) {
        return dependances.obtenir(identifiant(id));
    }

    @MutationMapping
    public Dependance ajouterDependance(@Argument String projetId, @Argument String groupId,
                                       @Argument String artifactId, @Argument String version) {
        return dependances.ajouter(identifiant(projetId), coordonnee("groupId", groupId),
                coordonnee("artifactId", artifactId), coordonnee("version", version));
    }

    @MutationMapping
    public Dependance modifierDependance(@Argument String id, @Argument String groupId,
                                        @Argument String artifactId, @Argument String version) {
        return dependances.modifier(identifiant(id), coordonnee("groupId", groupId),
                coordonnee("artifactId", artifactId), coordonnee("version", version));
    }

    @MutationMapping
    public boolean supprimerDependance(@Argument String id) {
        return dependances.supprimer(identifiant(id));
    }

    @GraphQlExceptionHandler
    public GraphQLError anonyme(AuthenticationException e, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.UNAUTHORIZED).message("Connexion requise.").build();
    }

    private long identifiant(String id) {
        try {
            long valeur = Long.parseLong(id);
            if (valeur > 0) {
                return valeur;
            }
        } catch (NumberFormatException ignore) {

        }
        throw new IllegalArgumentException("L’identifiant doit être un entier strictement positif.");
    }

    private String champRequis(String champ, String valeur) {
        if (valeur == null || valeur.isBlank()) {
            throw new IllegalArgumentException("Le champ " + champ + " est obligatoire.");
        }
        return valeur.strip();
    }

    private String coordonnee(String champ, String valeur) {
        String texte = champRequis(champ, valeur);
        if (texte.codePointCount(0, texte.length()) > 255) {
            throw new IllegalArgumentException("Le champ " + champ + " est limité à 255 caractères.");
        }
        return texte;
    }

    private NoSuchElementException absent(String id) {
        return new NoSuchElementException("Projet introuvable pour l’identifiant " + id + ".");
    }

    @GraphQlExceptionHandler
    public GraphQLError argument(IllegalArgumentException erreur, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.BAD_REQUEST).message(erreur.getMessage()).build();
    }

    @GraphQlExceptionHandler
    public GraphQLError introuvable(NoSuchElementException erreur, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.NOT_FOUND).message(erreur.getMessage()).build();
    }

    @GraphQlExceptionHandler({DataAccessException.class, TransactionException.class})
    public GraphQLError persistance(RuntimeException erreur, DataFetchingEnvironment env) {
        return interne(erreur, "Impossible d’accéder aux projets et à leurs dépendances.", env);
    }

    @GraphQlExceptionHandler
    public GraphQLError externe(AnalyseService.ConsultationImpossible erreur, DataFetchingEnvironment env) {
        return interne(erreur, erreur.getMessage(), env);
    }

    private GraphQLError interne(RuntimeException erreur, String message, DataFetchingEnvironment env) {
        System.getLogger(getClass().getName()).log(System.Logger.Level.ERROR, message, erreur);
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.INTERNAL_ERROR).message(message).build();
    }
}
